import { PoolClient } from "pg";
import { z } from "zod";
import { pool, query, queryOne, withTransaction } from "../../db";
import { prismaClient } from "../../db/prismaClient";
import {
  NotFoundError,
  ValidationError,
  OptimisticLockError,
} from "../../utils/errors";
import {
  RecordEntity,
  TemplateTransition,
  WorkspaceRole,
} from "../../types";
import { createAuditLog } from "../audit/audit.service";
import {
  PaginationParams,
  paginationToSql,
  buildPaginatedResult,
} from "../../utils/pagination";
import { createRecordSchema } from "./record.schema";
import { assertTransitionAllowedForRole } from "./transitionPolicy";

export async function createRecord(
  workspaceId: string,
  actorId: string,
  data: z.infer<typeof createRecordSchema>,
): Promise<RecordEntity> {
  return withTransaction(async (client) => {
    const templateResult = await client.query<{ id: string }>(
      `SELECT id
       FROM process_templates
       WHERE id = $1 AND workspace_id = $2 AND is_active = true
       LIMIT 1`,
      [data.template_id, workspaceId],
    );
    const template = templateResult.rows[0] ?? null;
    if (!template) throw new NotFoundError("Template", data.template_id);

    const initialStateResult = await client.query<{ id: string; name: string }>(
      `SELECT id, name
       FROM process_stages
       WHERE template_id = $1 AND workspace_id = $2 AND is_initial = true
       LIMIT 1`,
      [data.template_id, workspaceId],
    );
    const initialState = initialStateResult.rows[0] ?? null;
    if (!initialState) {
      throw new ValidationError("Template has no initial state");
    }

    const recordResult = await client.query<RecordEntity>(
      `INSERT INTO records
         (workspace_id, template_id, current_stage_id, title, description, metadata, created_by_user_id)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
       RETURNING *`,
      [
        workspaceId,
        data.template_id,
        initialState.id,
        data.title,
        data.description ?? null,
        JSON.stringify(data.metadata ?? {}),
        actorId,
      ],
    );
    const record = recordResult.rows[0]!;

    await createAuditLog(
      {
        workspaceId,
        actorId,
        action: "record.created",
        entityType: "record",
        entityId: record.id,
        afterState: {
          title: record.title,
          initial_state: initialState.name,
        },
      },
      client,
    );

    return record;
  });
}

export async function getRecords(
  workspaceId: string,
  filters: { templateId?: string; stateId?: string; search?: string },
  pagination: PaginationParams,
) {
  const conditions: string[] = ["i.workspace_id = $1"];
  const params: unknown[] = [workspaceId];
  let idx = 2;

  if (filters.templateId) {
    conditions.push(`i.template_id = $${idx++}`);
    params.push(filters.templateId);
  }
  if (filters.stateId) {
    conditions.push(`i.current_stage_id = $${idx++}`);
    params.push(filters.stateId);
  }
  if (filters.search) {
    conditions.push(`(i.title ILIKE $${idx} OR i.description ILIKE $${idx})`);
    params.push(`%${filters.search}%`);
    idx++;
  }

  const where = conditions.join(" AND ");
  const { limit, offset } = paginationToSql(pagination);

  const [countResult, data] = await Promise.all([
    pool.query<{ count: string }>(
      `SELECT COUNT(*) as count FROM records i WHERE ${where}`,
      params,
    ),
    query<
      RecordEntity & {
        current_state_name: string;
        template_name: string;
        created_by_user_id_name: string;
      }
    >(
      `SELECT i.*,
              s.name as current_state_name,
              s.is_terminal,
              w.name as template_name,
              u.full_name as created_by_user_id_name
       FROM records i
       JOIN process_stages s ON i.current_stage_id = s.id
       JOIN process_templates w ON i.template_id = w.id
       JOIN users u ON i.created_by_user_id = u.id
       WHERE ${where}
       ORDER BY i.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset],
    ),
  ]);

  const total = parseInt(countResult.rows[0]?.count ?? "0", 10);
  return buildPaginatedResult(data, total, pagination);
}

export async function getRecord(workspaceId: string, recordId: string) {
  const record = await queryOne<
    RecordEntity & {
      current_state_name: string;
      template_name: string;
      is_terminal: boolean;
      created_by_user_id_name: string;
    }
  >(
    `SELECT i.*,
            s.name as current_state_name,
            s.is_terminal,
            w.name as template_name,
            u.full_name as created_by_user_id_name
     FROM records i
     JOIN process_stages s ON i.current_stage_id = s.id
     JOIN process_templates w ON i.template_id = w.id
     JOIN users u ON i.created_by_user_id = u.id
     WHERE i.id = $1 AND i.workspace_id = $2`,
    [recordId, workspaceId],
  );
  if (!record) throw new NotFoundError("Record", recordId);

  const transitions = await query<
    TemplateTransition & { to_state_name: string }
  >(
    `SELECT t.*, s.name as to_state_name
     FROM process_moves t
     JOIN process_stages s ON t.to_stage_id = s.id
     WHERE t.from_stage_id = $1 AND t.template_id = $2 AND t.workspace_id = $3`,
    [record.current_stage_id, record.template_id, workspaceId],
  );

  const pendingApprovals = await prismaClient.review_requests.findMany({
    where: { record_id: recordId, workspace_id: workspaceId, status: "pending" },
    select: { id: true, status: true, created_at: true },
  });

  return { record, transitions, pendingApprovals };
}

export async function requestTransition(
  workspaceId: string,
  recordId: string,
  actorId: string,
  actorRole: WorkspaceRole,
  transitionId: string,
  version: number,
  idempotencyKey?: string,
): Promise<{ record?: RecordEntity; approvalRequest?: { id: string; status: string } }> {
  return withTransaction(async (client) => {
    if (idempotencyKey) {
      const existing = await client.query<{ id: string; status: string }>(
        `SELECT id, status FROM review_requests WHERE workspace_id = $1 AND idempotency_key = $2`,
        [workspaceId, idempotencyKey],
      );
      if (existing.rows[0]) {
        return { approvalRequest: existing.rows[0] };
      }
    }

    const recordResult = await client.query<RecordEntity>(
      `SELECT * FROM records WHERE id = $1 AND workspace_id = $2 FOR UPDATE`,
      [recordId, workspaceId],
    );
    const record = recordResult.rows[0];
    if (!record) throw new NotFoundError("Record", recordId);

    if (record.version !== version) {
      throw new OptimisticLockError();
    }

    const transitionResult = await client.query<TemplateTransition>(
      `SELECT * FROM process_moves
       WHERE id = $1 AND template_id = $2 AND from_stage_id = $3 AND workspace_id = $4`,
      [transitionId, record.template_id, record.current_stage_id, workspaceId],
    );
    const transition = transitionResult.rows[0];
    if (!transition) {
      throw new ValidationError("Invalid transition from current state");
    }

    assertTransitionAllowedForRole(transition, actorRole);

    await client.query(
      `UPDATE review_requests SET status = 'superseded', resolved_at = NOW()
       WHERE record_id = $1 AND workspace_id = $2 AND status = 'pending'`,
      [recordId, workspaceId],
    );

    if (transition.requires_approval) {
      let requiredApprovalsSnapshot: number | null = null;
      if (transition.approval_strategy === "all") {
        const eligibleResult = await client.query<{ count: string }>(
          `SELECT COUNT(*)::text AS count
           FROM workspace_memberships
           WHERE workspace_id = $1 AND role IN ('owner', 'reviewer')`,
          [workspaceId],
        );
        requiredApprovalsSnapshot = Number(eligibleResult.rows[0]?.count ?? 0);
      }

      const approvalResult = await client.query<{ id: string; status: string }>(
        `INSERT INTO review_requests
           (workspace_id, record_id, transition_id, requested_by_user_id, idempotency_key, required_approvals_snapshot)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, status`,
        [
          workspaceId,
          recordId,
          transitionId,
          actorId,
          idempotencyKey ?? null,
          requiredApprovalsSnapshot,
        ],
      );

      await createAuditLog(
        {
          workspaceId,
          actorId,
          action: "record.transition_requested",
          entityType: "record",
          entityId: recordId,
          afterState: { transition_id: transitionId },
        },
        client,
      );

      await createAuditLog(
        {
          workspaceId,
          actorId,
          action: "approval_request.created",
          entityType: "approval_request",
          entityId: approvalResult.rows[0]!.id,
        },
        client,
      );

      return { approvalRequest: approvalResult.rows[0] };
    }

    const transitioned = await performTransition(
      client,
      record,
      transition,
      actorId,
      workspaceId,
    );
    return { record: transitioned.record };
  });
}

export async function performTransition(
  client: PoolClient,
  record: RecordEntity,
  transition: TemplateTransition,
  actorId: string,
  workspaceId: string,
): Promise<{ record: RecordEntity }> {
  const updatedResult = await client.query<RecordEntity>(
    `UPDATE records
     SET current_stage_id = $1, version = version + 1, updated_at = NOW()
     WHERE id = $2 AND workspace_id = $3 AND version = $4
     RETURNING *`,
    [transition.to_stage_id, record.id, workspaceId, record.version],
  );

  if (!updatedResult.rowCount || updatedResult.rowCount === 0) {
    throw new OptimisticLockError();
  }

  await createAuditLog(
    {
      workspaceId,
      actorId,
      action: "record.transitioned",
      entityType: "record",
      entityId: record.id,
      beforeState: { state_id: record.current_stage_id },
      afterState: { state_id: transition.to_stage_id },
      metadata: { transition_id: transition.id },
    },
    client,
  );

  return { record: updatedResult.rows[0]! };
}
