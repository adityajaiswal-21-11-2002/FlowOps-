import { Pool, PoolClient } from "pg";
import bcrypt from "bcryptjs";
import { config } from "../config";

const pool = new Pool({ connectionString: config.databaseUrl });

const SEED_PASSWORD = "Portal@2026!";

async function upsertUser(
  client: PoolClient,
  email: string,
  fullName: string,
  passwordHash: string,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    `INSERT INTO users (email, password_hash, full_name)
     VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET
       full_name = EXCLUDED.full_name,
       password_hash = EXCLUDED.password_hash
     RETURNING id`,
    [email, passwordHash, fullName],
  );
  return result.rows[0]!.id;
}

async function createTemplateWithFlow(
  client: PoolClient,
  workspaceId: string,
  createdByUserId: string,
): Promise<{ templateId: string; initialStateId: string }> {
  const templateResult = await client.query<{ id: string }>(
    `INSERT INTO process_templates (workspace_id, name, description, created_by_user_id)
     VALUES ($1, 'Operational Change Control', 'Change control template with approval gate', $2)
     RETURNING id`,
    [workspaceId, createdByUserId],
  );
  const templateId = templateResult.rows[0]!.id;

  const statesResult = await client.query<{ id: string; name: string }>(
    `INSERT INTO process_stages (template_id, workspace_id, name, is_initial, is_terminal, position_order) VALUES
       ($1, $2, 'Backlog', true, false, 0),
       ($1, $2, 'Review', false, false, 1),
       ($1, $2, 'Approved', false, false, 2),
       ($1, $2, 'Implemented', false, true, 3),
       ($1, $2, 'Rejected', false, true, 4)
     RETURNING id, name`,
    [templateId, workspaceId],
  );

  const stateMap = new Map(statesResult.rows.map((state) => [state.name, state.id]));
  const backlogId = stateMap.get("Backlog")!;
  const reviewId = stateMap.get("Review")!;
  const approvedId = stateMap.get("Approved")!;
  const implementedId = stateMap.get("Implemented")!;
  const rejectedId = stateMap.get("Rejected")!;

  await client.query(
    `INSERT INTO process_moves
       (template_id, workspace_id, from_stage_id, to_stage_id, name, requires_approval, approval_strategy, allowed_roles)
     VALUES
       ($1, $2, $3, $4, 'Submit for Review', false, 'none', ARRAY['owner','contributor']::workspace_role[]),
       ($1, $2, $4, $5, 'Approve Change', true, 'single', ARRAY['owner','reviewer']::workspace_role[]),
       ($1, $2, $4, $7, 'Reject Change', true, 'single', ARRAY['owner','reviewer']::workspace_role[]),
       ($1, $2, $5, $6, 'Implement Change', false, 'none', ARRAY['owner','contributor']::workspace_role[]),
       ($1, $2, $7, $3, 'Rework Change', false, 'none', ARRAY['owner','contributor']::workspace_role[])`,
    [templateId, workspaceId, backlogId, reviewId, approvedId, implementedId, rejectedId],
  );

  return { templateId, initialStateId: backlogId };
}

async function seed() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    console.log("Seeding database with new dataset...");

    const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);

    const ownerId = await upsertUser(client, "lead@novaops.io", "Riya Lead", passwordHash);
    const reviewerId = await upsertUser(client, "reviewer@novaops.io", "Owen Reviewer", passwordHash);
    const contributorId = await upsertUser(client, "member@novaops.io", "Mina Contributor", passwordHash);
    const observerId = await upsertUser(client, "observer@novaops.io", "Noah Observer", passwordHash);
    const sharedOwnerId = await upsertUser(client, "admin@lumengrid.io", "Ava Workspace Admin", passwordHash);

    console.log("Users upserted");

    const operationsWorkspace = await client.query<{ id: string }>(
      `INSERT INTO workspaces (name, slug)
       VALUES ('NovaOps Operations', 'novaops-operations')
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
    );
    const operationsWorkspaceId = operationsWorkspace.rows[0]!.id;

    const platformWorkspace = await client.query<{ id: string }>(
      `INSERT INTO workspaces (name, slug)
       VALUES ('LumenGrid Platform', 'lumengrid-platform')
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
    );
    const platformWorkspaceId = platformWorkspace.rows[0]!.id;

    await client.query(
      `INSERT INTO workspace_memberships (workspace_id, user_id, role) VALUES
         ($1, $2, 'owner'),
         ($1, $3, 'reviewer'),
         ($1, $4, 'contributor'),
         ($1, $5, 'observer'),
         ($6, $7, 'owner'),
         ($6, $2, 'reviewer')
       ON CONFLICT (workspace_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
      [operationsWorkspaceId, ownerId, reviewerId, contributorId, observerId, platformWorkspaceId, sharedOwnerId],
    );

    console.log("Workspaces and memberships upserted");

    const opsFlow = await createTemplateWithFlow(client, operationsWorkspaceId, ownerId);
    const platformFlow = await createTemplateWithFlow(client, platformWorkspaceId, sharedOwnerId);

    await client.query(
      `INSERT INTO records (workspace_id, template_id, current_stage_id, title, description, created_by_user_id) VALUES
         ($1, $2, $3, 'Quarterly Access Review', 'Review access rights for production systems', $4),
         ($1, $2, $3, 'Incident Playbook Update', 'Update incident response playbook for on-call teams', $5),
         ($1, $2, $3, 'Third-Party Risk Intake', 'Initial risk intake for new payment provider', $4),
         ($6, $7, $8, 'Data Pipeline Rollout', 'Approve phased rollout for new warehouse pipeline', $9),
         ($6, $7, $8, 'API Rate Limit Policy', 'Introduce platform-wide rate limiting defaults', $9)`,
      [
        operationsWorkspaceId,
        opsFlow.templateId,
        opsFlow.initialStateId,
        ownerId,
        contributorId,
        platformWorkspaceId,
        platformFlow.templateId,
        platformFlow.initialStateId,
        sharedOwnerId,
      ],
    );

    await client.query(
      `INSERT INTO review_delegations (workspace_id, delegator_id, delegate_id, reason)
       VALUES ($1, $2, $3, 'Coverage during planned leave')
       ON CONFLICT (workspace_id, delegator_id, delegate_id, is_active) DO NOTHING`,
      [operationsWorkspaceId, reviewerId, ownerId],
    );

    console.log("Templates, records, and delegations seeded");
    await client.query("COMMIT");
    console.log("\nSeed complete!");
    console.log("Seed credentials (all users use same password):");
    console.log("  lead@novaops.io / Portal@2026!");
    console.log("  reviewer@novaops.io / Portal@2026!");
    console.log("  member@novaops.io / Portal@2026!");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

