import { query } from "../db";

export async function listUserWorkspaces(userId: string) {
  return query<
    {
      id: string;
      name: string;
      slug: string;
      created_at: Date;
      updated_at: Date;
      role: string;
    }
  >(
    `SELECT w.*, m.role
     FROM workspaces w
     JOIN workspace_memberships m ON w.id = m.workspace_id
     WHERE m.user_id = $1
     ORDER BY w.name ASC`,
    [userId],
  );
}

export async function getWorkspaceMembership(workspaceId: string, userId: string) {
  const rows = await query<{
    id: string;
    workspace_id: string;
    user_id: string;
    role: string;
    created_at: Date;
    updated_at: Date;
  }>(
    `SELECT *
     FROM workspace_memberships
     WHERE workspace_id = $1 AND user_id = $2
     LIMIT 1`,
    [workspaceId, userId],
  );
  return rows[0] ?? null;
}
