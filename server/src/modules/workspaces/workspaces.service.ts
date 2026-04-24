import { pool, query, withTransaction } from "../../db";
import { prismaClient } from "../../db/prismaClient";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../utils/errors";
import { Workspace, WorkspaceMembership, WorkspaceRole } from "../../types";
import { createAuditLog } from "../audit/audit.service";
import {
  PaginationParams,
  paginationToSql,
  buildPaginatedResult,
} from "../../utils/pagination";

export async function createWorkspaceRecord(
  name: string,
  slug: string,
  createdBy: string,
): Promise<Workspace> {
  return withTransaction(async (client) => {
    const existingResult = await client.query<{ id: string }>(
      `SELECT id FROM workspaces WHERE slug = $1 LIMIT 1`,
      [slug],
    );
    if (existingResult.rows[0]) {
      throw new ConflictError(`Workspace slug '${slug}' is already taken`);
    }

    const workspaceResult = await client.query<Workspace>(
      `INSERT INTO workspaces (name, slug)
       VALUES ($1, $2)
       RETURNING id, name, slug, created_at, updated_at`,
      [name, slug],
    );
    const workspace = workspaceResult.rows[0]!;

    await client.query(
      `INSERT INTO workspace_memberships (workspace_id, user_id, role)
       VALUES ($1, $2, 'owner')`,
      [workspace.id, createdBy],
    );

    await createAuditLog(
      {
        workspaceId: workspace.id,
        actorId: createdBy,
        action: "workspace.created",
        entityType: "workspace",
        entityId: workspace.id,
        afterState: { name, slug },
      },
      client,
    );

    return workspace;
  });
}

export async function getWorkspaces(userId: string, pagination: PaginationParams) {
  const { limit, offset } = paginationToSql(pagination);

  const [countResult, data] = await Promise.all([
    pool.query<{ count: string }>(
      `SELECT COUNT(*) as count FROM workspaces t
       JOIN workspace_memberships m ON t.id = m.workspace_id
       WHERE m.user_id = $1`,
      [userId],
    ),
    query<Workspace & { role: WorkspaceRole }>(
      `SELECT t.*, m.role FROM workspaces t
       JOIN workspace_memberships m ON t.id = m.workspace_id
       WHERE m.user_id = $1
       ORDER BY t.name ASC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset],
    ),
  ]);

  const total = parseInt(countResult.rows[0]?.count ?? "0", 10);
  return buildPaginatedResult(data, total, pagination);
}

export async function getWorkspace(workspaceId: string): Promise<Workspace> {
  const workspace = await prismaClient.workspaces.findUnique({
    where: { id: workspaceId },
    select: { id: true, name: true, slug: true, created_at: true, updated_at: true },
  });
  if (!workspace) throw new NotFoundError("Workspace", workspaceId);
  return workspace as Workspace;
}

export async function getMembers(
  workspaceId: string,
  pagination: PaginationParams,
) {
  const { limit, offset } = paginationToSql(pagination);

  const [countResult, data] = await Promise.all([
    pool.query<{ count: string }>(
      `SELECT COUNT(*) as count FROM workspace_memberships WHERE workspace_id = $1`,
      [workspaceId],
    ),
    query<WorkspaceMembership & { email: string; full_name: string }>(
      `SELECT m.id, m.workspace_id, m.user_id, m.role, m.created_at, m.updated_at,
              u.email, u.full_name
       FROM workspace_memberships m
       JOIN users u ON m.user_id = u.id
       WHERE m.workspace_id = $1
       ORDER BY u.full_name ASC
       LIMIT $2 OFFSET $3`,
      [workspaceId, limit, offset],
    ),
  ]);

  const total = parseInt(countResult.rows[0]?.count ?? "0", 10);
  return buildPaginatedResult(data, total, pagination);
}

export async function addMember(
  workspaceId: string,
  email: string,
  role: WorkspaceRole,
  actorId: string,
): Promise<WorkspaceMembership> {
  return withTransaction(async (client) => {
    const userResult = await client.query<{ id: string }>(
      `SELECT id FROM users WHERE email = $1 LIMIT 1`,
      [email],
    );
    const user = userResult.rows[0] ?? null;
    if (!user) {
      throw new NotFoundError("User with email", email);
    }
    const userId = user.id;

    const existingResult = await client.query<{ id: string }>(
      `SELECT id
       FROM workspace_memberships
       WHERE workspace_id = $1 AND user_id = $2
       LIMIT 1`,
      [workspaceId, userId],
    );
    if (existingResult.rows[0]) {
      throw new ConflictError("User is already a contributor of this workspace");
    }

    const memberResult = await client.query<WorkspaceMembership>(
      `INSERT INTO workspace_memberships (workspace_id, user_id, role)
       VALUES ($1, $2, $3::workspace_role)
       RETURNING id, workspace_id, user_id, role, created_at, updated_at`,
      [workspaceId, userId, role],
    );
    const member = memberResult.rows[0]!;

    await createAuditLog(
      {
        workspaceId,
        actorId,
        action: "workspace.membership_added",
        entityType: "user",
        entityId: userId,
        afterState: { role },
      },
      client,
    );

    return member;
  });
}

export async function updateMember(
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
  actorId: string,
): Promise<WorkspaceMembership> {
  return withTransaction(async (client) => {
    const existingResult = await client.query<WorkspaceMembership>(
      `SELECT id, workspace_id, user_id, role, created_at, updated_at
       FROM workspace_memberships
       WHERE workspace_id = $1 AND user_id = $2
       LIMIT 1`,
      [workspaceId, userId],
    );
    const existing = existingResult.rows[0] ?? null;
    if (!existing) {
      throw new NotFoundError("Membership");
    }

    if (existing.role === "owner" && role !== "owner") {
      const ownerCountResult = await client.query<{ count: string }>(
        `SELECT COUNT(*)::text as count
         FROM workspace_memberships
         WHERE workspace_id = $1 AND role = 'owner'`,
        [workspaceId],
      );
      const ownerCount = Number(ownerCountResult.rows[0]?.count ?? "0");
      if (ownerCount <= 1) {
        throw new ForbiddenError("Cannot demote the last owner of a workspace");
      }
    }

    const updatedResult = await client.query<WorkspaceMembership>(
      `UPDATE workspace_memberships
       SET role = $1::workspace_role
       WHERE workspace_id = $2 AND user_id = $3
       RETURNING id, workspace_id, user_id, role, created_at, updated_at`,
      [role, workspaceId, userId],
    );
    const updated = updatedResult.rows[0]!;

    await createAuditLog(
      {
        workspaceId,
        actorId,
        action: "workspace.membership_updated",
        entityType: "user",
        entityId: userId,
        beforeState: { role: existing.role },
        afterState: { role },
      },
      client,
    );

    return updated;
  });
}
