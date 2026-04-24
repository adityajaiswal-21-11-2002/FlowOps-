import { Request, Response } from "express";
import { paginationSchema } from "../utils/pagination";
import {
  castReviewVote,
  createReviewDelegation,
  getReviewById,
  listReviews,
  listMyReviewDelegations,
  revokeReviewDelegation,
  submitReviewDecision,
} from "../services/reviewDecisionService";
import {
  castVoteSchema,
  createDelegationSchema,
  resolveApprovalSchema,
} from "../modules/approvals/approvals.service";
import { successEnvelope } from "../utils/httpEnvelope";

export async function listReviewsHandler(req: Request, res: Response) {
  const pagination = paginationSchema.parse(req.query);
  const result = await listReviews(
    req.workspaceId!,
    {
      recordId: req.query["record_id"] as string | undefined,
      status: req.query["status"] as string | undefined,
    },
    pagination,
  );
  res.json(successEnvelope(result));
}

export async function getReviewHandler(req: Request, res: Response) {
  const result = await getReviewById(req.workspaceId!, req.params["reviewId"]!);
  res.json(successEnvelope(result));
}

export async function decisionReviewHandler(req: Request, res: Response) {
  const payload = resolveApprovalSchema.parse(req.body);
  const result = await submitReviewDecision(
    req.workspaceId!,
    req.params["reviewId"]!,
    req.userId!,
    payload,
  );
  res.json(successEnvelope(result));
}

export async function voteReviewHandler(req: Request, res: Response) {
  const payload = castVoteSchema.parse(req.body);
  const result = await castReviewVote(
    req.workspaceId!,
    req.params["reviewId"]!,
    req.userId!,
    payload,
  );
  res.json(successEnvelope(result));
}

export async function listDelegationsHandler(req: Request, res: Response) {
  const result = await listMyReviewDelegations(req.workspaceId!, req.userId!);
  res.json(successEnvelope(result));
}

export async function createDelegationHandler(req: Request, res: Response) {
  const payload = createDelegationSchema.parse(req.body);
  const result = await createReviewDelegation(req.workspaceId!, req.userId!, payload);
  res.status(201).json(successEnvelope(result));
}

export async function revokeDelegationHandler(req: Request, res: Response) {
  const result = await revokeReviewDelegation(
    req.workspaceId!,
    req.params["delegationId"]!,
    req.userId!,
  );
  res.json(successEnvelope(result));
}

