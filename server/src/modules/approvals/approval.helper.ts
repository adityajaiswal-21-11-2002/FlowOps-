import { performTransition } from "../records/records.service";
import { RecordEntity, TemplateTransition } from "../../types";
import { createAuditLog } from "../audit/audit.service";

// Resolve whether a request reaches approval threshold
export async function checkAndResolveApproval(
  approvalRequestId: string,
  workspaceId: string,
  transition: TemplateTransition,
  record: RecordEntity,
  actorId: string,
  client: import("pg").PoolClient,
): Promise<void> {
  const votesResult = await client.query<{ decision: "approved" | "rejected"; count: string }>(
    `SELECT decision::text as decision, COUNT(*)::text as count
     FROM review_votes
     WHERE approval_request_id = $1 AND workspace_id = $2
     GROUP BY decision`,
    [approvalRequestId, workspaceId],
  );
  const approveCount =
    Number(votesResult.rows.find((v) => v.decision === "approved")?.count ?? 0);
  const rejectCount =
    Number(votesResult.rows.find((v) => v.decision === "rejected")?.count ?? 0);

  let finalDecision: "approved" | "rejected" | null = null;

  const strategy = transition.approval_strategy;

  if (strategy === "single") {
    if (approveCount >= 1) finalDecision = "approved";
    else if (rejectCount >= 1) finalDecision = "rejected";
  } else if (strategy === "quorum") {
    const quorum = transition.quorum_count ?? 1;
    if (approveCount >= quorum) finalDecision = "approved";
    else if (rejectCount >= quorum) finalDecision = "rejected";
  } else if (strategy === "all") {
    const requestResult = await client.query<{ required_approvals_snapshot: number | null }>(
      `SELECT required_approvals_snapshot
       FROM review_requests
       WHERE id = $1 AND workspace_id = $2
       LIMIT 1`,
      [approvalRequestId, workspaceId],
    );
    const snapshottedRequired = requestResult.rows[0]?.required_approvals_snapshot;

    let requiredApprovals = snapshottedRequired;
    if (requiredApprovals == null) {
      // Backward compatibility for older rows created before snapshot support.
      const eligibleResult = await client.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM workspace_memberships
         WHERE workspace_id = $1 AND role IN ('owner', 'reviewer')`,
        [workspaceId],
      );
      requiredApprovals = Number(eligibleResult.rows[0]?.count ?? 0);
    }

    if (approveCount >= requiredApprovals) finalDecision = "approved";
    else if (rejectCount > 0) finalDecision = "rejected"; // any rejection blocks
  }

  if (finalDecision) {
    await client.query(
      `UPDATE review_requests
       SET status = $1, resolved_at = NOW(), updated_at = NOW()
       WHERE id = $2`,
      [finalDecision, approvalRequestId],
    );

    await createAuditLog(
      {
        workspaceId,
        action: "approval_request.resolved",
        entityType: "approval_request",
        entityId: approvalRequestId,
        afterState: { decision: finalDecision },
      },
      client,
    );

    if (finalDecision === "approved") {
      // Perform the actual record transition
      await performTransition(
        client,
        record,
        transition,
        actorId,
        workspaceId,
      );
    }
  }
}

