import { z } from "zod";
import { pool, query, queryOne, withTransaction } from "../../db";
import {
  NotFoundError,
  ValidationError,
  ConflictError,
} from "../../utils/errors";
import { Template, TemplateState, TemplateTransition } from "../../types";
import { createAuditLog } from "../audit/audit.service";
import {
  PaginationParams,
  paginationToSql,
  buildPaginatedResult,
} from "../../utils/pagination";
import {
  createTemplateSchema,
  addTemplateStateSchema,
  addTemplateTransitionSchema,
} from "./templates.schema";
import { validateTemplateDefinition } from "./templates.helper";

const DEFAULT_TEMPLATE_STATES = [
  { name: "Backlog", is_initial: true, is_terminal: false, position_order: 0 },
  { name: "Review", is_initial: false, is_terminal: false, position_order: 1 },
  { name: "Approved", is_initial: false, is_terminal: false, position_order: 2 },
  { name: "Implemented", is_initial: false, is_terminal: true, position_order: 3 },
  { name: "Rejected", is_initial: false, is_terminal: true, position_order: 4 },
] as const;

const DEFAULT_TEMPLATE_TRANSITIONS = [
  {
    from_state: "Backlog",
    to_state: "Review",
    name: "Start",
    requires_approval: false,
    approval_strategy: "none" as const,
    quorum_count: undefined,
    allowed_roles: ["owner", "contributor"] as const,
  },
  {
    from_state: "Review",
    to_state: "Approved",
    name: "Approve",
    requires_approval: true,
    approval_strategy: "single" as const,
    quorum_count: undefined,
    allowed_roles: ["owner", "reviewer"] as const,
  },
  {
    from_state: "Approved",
    to_state: "Implemented",
    name: "Implement",
    requires_approval: false,
    approval_strategy: "none" as const,
    quorum_count: undefined,
    allowed_roles: ["owner", "contributor"] as const,
  },
  {
    from_state: "Review",
    to_state: "Rejected",
    name: "Reject",
    requires_approval: true,
    approval_strategy: "single" as const,
    quorum_count: undefined,
    allowed_roles: ["owner", "reviewer"] as const,
  },
  {
    from_state: "Rejected",
    to_state: "Backlog",
    name: "Reopen",
    requires_approval: false,
    approval_strategy: "none" as const,
    quorum_count: undefined,
    allowed_roles: ["owner", "contributor"] as const,
  },
] as const;

export async function createTemplate(
  workspaceId: string,
  actorId: string,
  data: z.infer<typeof createTemplateSchema>,
): Promise<{
  template: Template;
  states: TemplateState[];
  transitions: TemplateTransition[];
}> {
  const statesInput = data.states ?? [...DEFAULT_TEMPLATE_STATES];
  const transitionsInput = data.transitions ?? [...DEFAULT_TEMPLATE_TRANSITIONS];

  validateTemplateDefinition(statesInput, transitionsInput);

  return withTransaction(async (client) => {
    const existing = await client.query<{ id: string }>(
      `SELECT id
       FROM process_templates
       WHERE workspace_id = $1 AND name = $2 AND is_active = true
       LIMIT 1`,
      [workspaceId, data.name],
    );
    if (existing.rows[0]) {
      throw new ConflictError(
        `Template '${data.name}' already exists in this workspace`,
      );
    }

    const templateResult = await client.query<Template>(
      `INSERT INTO process_templates (workspace_id, name, description, created_by_user_id)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [workspaceId, data.name, data.description ?? null, actorId],
    );
    const template = templateResult.rows[0]!;

    const stateMap = new Map<string, string>();
    const states: TemplateState[] = [];
    for (const s of statesInput) {
      const stateResult = await client.query<TemplateState>(
        `INSERT INTO process_stages
           (template_id, workspace_id, name, description, is_initial, is_terminal, position_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          template.id,
          workspaceId,
          s.name,
          null,
          s.is_initial,
          s.is_terminal,
          s.position_order,
        ],
      );
      const state = stateResult.rows[0]!;
      stateMap.set(s.name, state.id);
      states.push(state);
    }

    const transitions: TemplateTransition[] = [];
    for (const t of transitionsInput) {
      const fromId = stateMap.get(t.from_state)!;
      const toId = stateMap.get(t.to_state)!;
      const transitionResult = await client.query<TemplateTransition>(
        `INSERT INTO process_moves
           (template_id, workspace_id, from_stage_id, to_stage_id, name, requires_approval, approval_strategy, quorum_count, allowed_roles)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::workspace_role[])
         RETURNING *`,
        [
          template.id,
          workspaceId,
          fromId,
          toId,
          t.name ?? null,
          t.requires_approval,
          t.approval_strategy,
          t.quorum_count ?? null,
          t.allowed_roles ? [...t.allowed_roles] : null,
        ],
      );
      const transition = transitionResult.rows[0]!;
      transitions.push(transition);
    }

    await createAuditLog(
      {
        workspaceId,
        actorId,
        action: "template.created",
        entityType: "template",
        entityId: template.id,
        afterState: {
          name: template.name,
          stateCount: states.length,
          transitionCount: transitions.length,
        },
      },
      client,
    );

    return { template, states, transitions };
  });
}

export async function getTemplates(
  workspaceId: string,
  pagination: PaginationParams,
) {
  const { limit, offset } = paginationToSql(pagination);

  const [countResult, data] = await Promise.all([
    pool.query<{ count: string }>(
      `SELECT COUNT(*) as count FROM process_templates WHERE workspace_id = $1 AND is_active = true`,
      [workspaceId],
    ),
    query<Template>(
      `SELECT w.*, u.full_name as created_by_user_id_name
       FROM process_templates w
       JOIN users u ON w.created_by_user_id = u.id
       WHERE w.workspace_id = $1 AND w.is_active = true
       ORDER BY w.name ASC
       LIMIT $2 OFFSET $3`,
      [workspaceId, limit, offset],
    ),
  ]);

  const total = parseInt(countResult.rows[0]?.count ?? "0", 10);
  return buildPaginatedResult(data, total, pagination);
}

export async function getTemplate(workspaceId: string, templateId: string) {
  const template = await queryOne<Template>(
    `SELECT w.*, u.full_name as created_by_user_id_name
     FROM process_templates w
     JOIN users u ON w.created_by_user_id = u.id
     WHERE w.id = $1 AND w.workspace_id = $2`,
    [templateId, workspaceId],
  );
  if (!template) throw new NotFoundError("Template", templateId);

  const [states, transitions] = await Promise.all([
    query<TemplateState>(
      `SELECT * FROM process_stages WHERE template_id = $1 ORDER BY position_order, name`,
      [templateId],
    ),
    query<
      TemplateTransition & { from_state_name: string; to_state_name: string }
    >(
      `SELECT t.*, fs.name as from_state_name, ts.name as to_state_name
       FROM process_moves t
       JOIN process_stages fs ON t.from_stage_id = fs.id
       JOIN process_stages ts ON t.to_stage_id = ts.id
       WHERE t.template_id = $1`,
      [templateId],
    ),
  ]);

  return { template, states, transitions };
}

export async function addState(
  workspaceId: string,
  templateId: string,
  actorId: string,
  data: z.infer<typeof addTemplateStateSchema>,
): Promise<TemplateState> {
  return withTransaction(async (client) => {
    const wf = await client.query<{ id: string }>(
      `SELECT id FROM process_templates WHERE id = $1 AND workspace_id = $2 LIMIT 1`,
      [templateId, workspaceId],
    );
    if (!wf.rows[0]) throw new NotFoundError("Template", templateId);

    if (data.is_initial) {
      const existing = await client.query<{ id: string }>(
        `SELECT id FROM process_stages WHERE template_id = $1 AND is_initial = true LIMIT 1`,
        [templateId],
      );
      if (existing.rows[0]) {
        throw new ValidationError("Template already has an initial state");
      }
    }

    const stateResult = await client.query<TemplateState>(
      `INSERT INTO process_stages
         (template_id, workspace_id, name, description, is_initial, is_terminal, position_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        templateId,
        workspaceId,
        data.name,
        data.description ?? null,
        data.is_initial,
        data.is_terminal,
        data.position_order,
      ],
    );
    const state = stateResult.rows[0]!;

    await createAuditLog(
      {
        workspaceId,
        actorId,
        action: "template.state_added",
        entityType: "template",
        entityId: templateId,
        afterState: data,
      },
      client,
    );

    return state;
  });
}

export async function addTransition(
  workspaceId: string,
  templateId: string,
  actorId: string,
  data: z.infer<typeof addTemplateTransitionSchema>,
): Promise<TemplateTransition> {
  return withTransaction(async (client) => {
    const states = await client.query<{ id: string }>(
      `SELECT id
       FROM process_stages
       WHERE id = ANY($1::uuid[]) AND template_id = $2 AND workspace_id = $3`,
      [[data.from_stage_id, data.to_stage_id], templateId, workspaceId],
    );
    if (states.rows.length !== 2) {
      throw new ValidationError(
        "One or both states not found in this template",
      );
    }

    if (data.requires_approval && data.approval_strategy === "none") {
      throw new ValidationError(
        "approval_strategy required when requires_approval is true",
      );
    }

    const transitionResult = await client.query<TemplateTransition>(
      `INSERT INTO process_moves
         (template_id, workspace_id, from_stage_id, to_stage_id, name, requires_approval, approval_strategy, quorum_count, allowed_roles)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::workspace_role[])
       RETURNING *`,
      [
        templateId,
        workspaceId,
        data.from_stage_id,
        data.to_stage_id,
        data.name ?? null,
        data.requires_approval,
        data.approval_strategy,
        data.quorum_count ?? null,
        data.allowed_roles ?? null,
      ],
    );
    const transition = transitionResult.rows[0]!;

    await createAuditLog(
      {
        workspaceId,
        actorId,
        action: "template.transition_added",
        entityType: "template",
        entityId: templateId,
        afterState: data,
      },
      client,
    );

    return transition;
  });
}
