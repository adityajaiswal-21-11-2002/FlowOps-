import { z } from "zod";
import { query, withTransaction } from "../../db";
import { prismaClient } from "../../db/prismaClient";
import {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  ValidationError,
} from "../../utils/errors";
import {
  ApprovalDelegation,
  ApprovalRequest,
  RecordEntity,
  WorkspaceRole,
  TemplateTransition,
} from "../../types";
import { createAuditLog } from "../audit/audit.service";
import { checkAndResolveApproval } from "./approval.helper";
import { canCreateDelegation, canResolveReview } from "../../utils/permissions";
import {
  PaginationParams,
  paginationToSql,
  buildPaginatedResult,
} from "../../utils/pagination";

export const resolveApprovalSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  comment: z.string().max(2000).optional(),
});

export const castVoteSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  comment: z.string().max(2000).optional(),
});

export const createDelegationSchema = z.object({
  delegate_email: z.string().email(),
  valid_until: z.string().datetime().optional(),
  reason: z.string().max(1000).optional(),
});

type VoteSubmissionMode = "decision" | "vote";

async function submitApprovalVote(
  workspaceId: string,
  approvalRequestId: string,
  actorId: string,
  decision: "approved" | "rejected",
  comment: string | undefined,
  mode: VoteSubmissionMode,
): Promise<ApprovalRequest> {
  const isDecisionMode = mode === "decision";

  return withTransaction(async (client) => {
    const requestResult = await client.query<ApprovalRequest>(
      `SELECT * FROM review_requests WHERE id = $1 AND workspace_id = $2 FOR UPDATE`,
      [approvalRequestId, workspaceId],
    );
    const approvalRequest = requestResult.rows[0];
    if (!approvalRequest) {
      throw new NotFoundError("Approval request", approvalRequestId);
    }
    if (approvalRequest.status !== "pending") {
      throw new ConflictError(
        `Approval request is already ${approvalRequest.status}`,
      );
    }

    const membershipResult = await client.query<{ role: WorkspaceRole }>(
      `SELECT role
       FROM workspace_memberships
       WHERE workspace_id = $1 AND user_id = $2
       LIMIT 1`,
      [workspaceId, actorId],
    );
    const actorRole = membershipResult.rows[0]?.role;

    let delegatedFromId: string | null = null;
    if (!canResolveReview(actorRole)) {
      if (isDecisionMode) {
        throw new ForbiddenError(
          "Only reviewers and owners can resolve approval requests",
        );
      }

      const delegationResult = await client.query<{ delegator_id: string }>(
        `SELECT d.delegator_id
         FROM review_delegations d
         JOIN workspace_memberships m ON m.user_id = d.delegator_id AND m.workspace_id = d.workspace_id
         WHERE d.workspace_id = $1
           AND d.delegate_id = $2
           AND d.is_active = true
           AND m.role IN ('owner', 'reviewer')
           AND (d.valid_until IS NULL OR d.valid_until >= NOW())
         ORDER BY d.created_at DESC
         LIMIT 1`,
        [workspaceId, actorId],
      );
      delegatedFromId = delegationResult.rows[0]?.delegator_id ?? null;
      if (!delegatedFromId) {
        throw new ForbiddenError(
          "Only reviewers/owners (or active delegates) can vote",
        );
      }
    }

    const authorityId = delegatedFromId ?? actorId;
    const existingVote = await client.query<{ id: string }>(
      isDecisionMode
        ? `SELECT id
           FROM review_votes
           WHERE approval_request_id = $1
             AND workspace_id = $2
             AND voter_id = $3
           LIMIT 1`
        : `SELECT id
           FROM review_votes
           WHERE approval_request_id = $1
             AND workspace_id = $2
             AND (voter_id = $3 OR delegated_from_id = $3)
           LIMIT 1`,
      [approvalRequestId, workspaceId, authorityId],
    );
    if (existingVote.rows[0]) {
      throw new ConflictError(
        isDecisionMode
          ? "You have already submitted a decision for this request"
          : "A vote has already been recorded for this reviewer authority",
      );
    }

    if (isDecisionMode) {
      await createAuditLog(
        {
          workspaceId,
          actorId,
          action: "approval_vote.cast",
          entityType: "approval_request",
          entityId: approvalRequestId,
          afterState: { decision, comment: comment ?? null },
        },
        client,
      );
    }

    await client.query(
      `INSERT INTO review_votes
         (approval_request_id, workspace_id, voter_id, delegated_from_id, decision, comment)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        approvalRequestId,
        workspaceId,
        actorId,
        delegatedFromId,
        decision,
        comment ?? null,
      ],
    );

    if (!isDecisionMode) {
      await createAuditLog(
        {
          workspaceId,
          actorId,
          action: "approval_vote.cast",
          entityType: "approval_request",
          entityId: approvalRequestId,
          afterState: { decision, delegated_from_id: delegatedFromId },
        },
        client,
      );
    }

    const transitionResult = await client.query<TemplateTransition>(
      `SELECT *
       FROM process_moves
       WHERE id = $1 AND workspace_id = $2
       LIMIT 1`,
      [approvalRequest.transition_id, workspaceId],
    );
    const transition = transitionResult.rows[0] ?? null;
    if (!transition) throw new NotFoundError("Transition");

    const recordResult = await client.query<RecordEntity>(
      `SELECT * FROM records WHERE id = $1 AND workspace_id = $2 FOR UPDATE`,
      [approvalRequest.record_id, workspaceId],
    );
    const record = recordResult.rows[0];
    if (!record) throw new NotFoundError("Record");

    await checkAndResolveApproval(
      approvalRequestId,
      workspaceId,
      transition,
      record,
      actorId,
      client,
    );

    const refreshedResult = await client.query<ApprovalRequest>(
      `SELECT *
       FROM review_requests
       WHERE id = $1 AND workspace_id = $2
       LIMIT 1`,
      [approvalRequestId, workspaceId],
    );
    const refreshed = refreshedResult.rows[0] ?? null;
    if (!refreshed) throw new NotFoundError("Approval request", approvalRequestId);
    return refreshed;
  });
}

export async function resolveApproval(
  workspaceId: string,
  approvalRequestId: string,
  actorId: string,
  decision: "approved" | "rejected",
  comment?: string,
): Promise<ApprovalRequest> {
  return submitApprovalVote(
    workspaceId,
    approvalRequestId,
    actorId,
    decision,
    comment,
    "decision",
  );
}

export async function castApprovalVote(
  workspaceId: string,
  approvalRequestId: string,
  actorId: string,
  decision: "approved" | "rejected",
  comment?: string,
): Promise<ApprovalRequest> {
  return submitApprovalVote(
    workspaceId,
    approvalRequestId,
    actorId,
    decision,
    comment,
    "vote",
  );
}

export async function getMyDelegations(workspaceId: string, actorId: string) {
  const delegations = await prismaClient.review_delegations.findMany({
    where: { workspace_id: workspaceId, delegator_id: actorId },
    include: { delegate: { select: { email: true, full_name: true } } },
    orderBy: { created_at: "desc" },
  });
  return delegations.map((d) => ({
    ...d,
    delegate_email: d.delegate.email,
    delegate_name: d.delegate.full_name,
  }));
}

export async function createDelegation(
  workspaceId: string,
  actorId: string,
  delegateEmail: string,
  validUntil?: string,
  reason?: string,
) {
  return withTransaction(async (client) => {
    const actorMembershipResult = await client.query<{ role: WorkspaceRole }>(
      `SELECT role
       FROM workspace_memberships
       WHERE workspace_id = $1 AND user_id = $2
       LIMIT 1`,
      [workspaceId, actorId],
    );
    const actorRole = actorMembershipResult.rows[0]?.role;
    if (!canCreateDelegation(actorRole)) {
      throw new ForbiddenError("Only reviewers/owners can create delegations");
    }

    const delegateUserResult = await client.query<{ id: string }>(
      `SELECT id FROM users WHERE email = $1 LIMIT 1`,
      [delegateEmail],
    );
    const delegateId = delegateUserResult.rows[0]?.id;
    if (!delegateId) {
      throw new NotFoundError("User with email", delegateEmail);
    }
    if (delegateId === actorId) {
      throw new ValidationError("You cannot delegate to yourself");
    }

    const delegateMembershipResult = await client.query<{ id: string }>(
      `SELECT id
       FROM workspace_memberships
       WHERE workspace_id = $1 AND user_id = $2
       LIMIT 1`,
      [workspaceId, delegateId],
    );
    if (!delegateMembershipResult.rows[0]) {
      throw new ForbiddenError(
        "Delegate user must be a contributor of the same workspace",
      );
    }

    const resultRow = await client.query<ApprovalDelegation>(
      `INSERT INTO review_delegations
         (workspace_id, delegator_id, delegate_id, valid_until, reason)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [workspaceId, actorId, delegateId, validUntil ? new Date(validUntil) : null, reason ?? null],
    );
    const result = resultRow.rows[0]!;

    await createAuditLog(
      {
        workspaceId,
        actorId,
        action: "delegation.created",
        entityType: "approval_delegation",
        entityId: result.id,
        afterState: { delegate_id: delegateId, valid_until: validUntil ?? null },
      },
      client,
    );

    return result;
  });
}

export async function revokeDelegation(
  workspaceId: string,
  delegationId: string,
  actorId: string,
) {
  return withTransaction(async (client) => {
    const row = await client.query<ApprovalDelegation>(
      `SELECT * FROM review_delegations
       WHERE id = $1 AND workspace_id = $2
       FOR UPDATE`,
      [delegationId, workspaceId],
    );
    const delegation = row.rows[0];
    if (!delegation) throw new NotFoundError("Delegation", delegationId);
    if (!delegation.is_active) return delegation;

    const actorMembershipResult = await client.query<{ role: WorkspaceRole }>(
      `SELECT role
       FROM workspace_memberships
       WHERE workspace_id = $1 AND user_id = $2
       LIMIT 1`,
      [workspaceId, actorId],
    );
    const actorRole = actorMembershipResult.rows[0]?.role;
    const canRevoke =
      delegation.delegator_id === actorId ||
      actorRole === "owner";
    if (!canRevoke) {
      throw new ForbiddenError("Only delegator or owner can revoke delegation");
    }

    const updated = await client.query<ApprovalDelegation>(
      `UPDATE review_delegations
       SET is_active = false
       WHERE id = $1
       RETURNING *`,
      [delegationId],
    );

    await createAuditLog(
      {
        workspaceId,
        actorId,
        action: "delegation.revoked",
        entityType: "approval_delegation",
        entityId: delegationId,
      },
      client,
    );
    return updated.rows[0]!;
  });
}

export async function getApprovalRequests(
  workspaceId: string,
  filters: { recordId?: string; status?: string },
  pagination: PaginationParams,
) {
  const { limit, offset } = paginationToSql(pagination);
  const conditions: string[] = ["rr.workspace_id = $1"];
  const filterParams: unknown[] = [workspaceId];
  let idx = 2;

  if (filters.recordId) {
    conditions.push(`rr.record_id = $${idx++}`);
    filterParams.push(filters.recordId);
  }
  if (filters.status) {
    conditions.push(`rr.status = $${idx++}`);
    filterParams.push(filters.status as ApprovalRequest["status"]);
  }

  const whereClause = conditions.join(" AND ");
  const countRows = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count
     FROM review_requests rr
     WHERE ${whereClause}`,
    filterParams,
  );
  const total = Number(countRows[0]?.count ?? 0);

  const data = await query<
    ApprovalRequest & {
      record_title: string;
      requester_name: string;
      to_state_name: string;
    }
  >(
    `SELECT
       rr.*,
       r.title AS record_title,
       u.full_name AS requester_name,
       ps.name AS to_state_name
     FROM review_requests rr
     JOIN records r ON r.id = rr.record_id
     JOIN users u ON u.id = rr.requested_by_user_id
     JOIN process_moves pm ON pm.id = rr.transition_id
     JOIN process_stages ps ON ps.id = pm.to_stage_id
     WHERE ${whereClause}
     ORDER BY rr.created_at DESC
     LIMIT $${idx} OFFSET $${idx + 1}`,
    [...filterParams, limit, offset],
  );

  return buildPaginatedResult(data, total, pagination);
}

export async function getApprovalRequest(workspaceId: string, requestId: string) {
  const request = await prismaClient.review_requests.findFirst({
    where: { id: requestId, workspace_id: workspaceId },
  });
  if (!request) throw new NotFoundError("Approval request", requestId);
  const [record, user, move] = await Promise.all([
    prismaClient.records.findUnique({ where: { id: request.record_id }, select: { title: true } }),
    prismaClient.users.findUnique({ where: { id: request.requested_by_user_id }, select: { full_name: true } }),
    prismaClient.process_moves.findUnique({ where: { id: request.transition_id }, select: { to_stage_id: true } }),
  ]);
  const stage = move
    ? await prismaClient.process_stages.findUnique({
        where: { id: move.to_stage_id },
        select: { name: true },
      })
    : null;
  return {
    ...request,
    record_title: record?.title ?? "",
    requester_name: user?.full_name ?? "",
    to_state_name: stage?.name ?? "",
  };
}

