import {
  castApprovalVote,
  castVoteSchema,
  createDelegation,
  createDelegationSchema,
  getApprovalRequest,
  getApprovalRequests,
  getMyDelegations,
  revokeDelegation,
  resolveApproval,
  resolveApprovalSchema,
} from "../modules/approvals/approvals.service";
import { PaginationParams } from "../utils/pagination";
import { z } from "zod";

export async function listReviews(
  workspaceId: string,
  filters: { recordId?: string; status?: string },
  pagination: PaginationParams,
) {
  return getApprovalRequests(workspaceId, filters, pagination);
}

export async function getReviewById(workspaceId: string, reviewId: string) {
  return getApprovalRequest(workspaceId, reviewId);
}

export async function submitReviewDecision(
  workspaceId: string,
  reviewId: string,
  actorId: string,
  payload: z.infer<typeof resolveApprovalSchema>,
) {
  return resolveApproval(
    workspaceId,
    reviewId,
    actorId,
    payload.decision,
    payload.comment,
  );
}

export async function castReviewVote(
  workspaceId: string,
  reviewId: string,
  actorId: string,
  payload: z.infer<typeof castVoteSchema>,
) {
  return castApprovalVote(
    workspaceId,
    reviewId,
    actorId,
    payload.decision,
    payload.comment,
  );
}

export async function listMyReviewDelegations(
  workspaceId: string,
  actorId: string,
) {
  return getMyDelegations(workspaceId, actorId);
}

export async function createReviewDelegation(
  workspaceId: string,
  actorId: string,
  payload: z.infer<typeof createDelegationSchema>,
) {
  return createDelegation(
    workspaceId,
    actorId,
    payload.delegate_email,
    payload.valid_until,
    payload.reason,
  );
}

export async function revokeReviewDelegation(
  workspaceId: string,
  delegationId: string,
  actorId: string,
) {
  return revokeDelegation(workspaceId, delegationId, actorId);
}
