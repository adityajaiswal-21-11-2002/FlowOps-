import { Router } from "express";
import {
  createDelegationHandler,
  decisionReviewHandler,
  getReviewHandler,
  listDelegationsHandler,
  listReviewsHandler,
  revokeDelegationHandler,
  voteReviewHandler,
} from "../controllers/reviewController";
import {
  authenticate as authenticateRequest,
  requireWorkspaceAccess as requireWorkspaceRole,
} from "../middleware/auth";

const reviewRouter = Router({ mergeParams: true });

reviewRouter.get("/", authenticateRequest, requireWorkspaceRole(), listReviewsHandler);
reviewRouter.get("/delegations/me", authenticateRequest, requireWorkspaceRole(), listDelegationsHandler);
reviewRouter.post("/delegations", authenticateRequest, requireWorkspaceRole(["owner", "reviewer"]), createDelegationHandler);
reviewRouter.delete("/delegations/:delegationId", authenticateRequest, requireWorkspaceRole(), revokeDelegationHandler);
reviewRouter.get("/:reviewId", authenticateRequest, requireWorkspaceRole(), getReviewHandler);
reviewRouter.post("/:reviewId/decisions", authenticateRequest, requireWorkspaceRole(["owner", "reviewer"]), decisionReviewHandler);
reviewRouter.post("/:reviewId/votes", authenticateRequest, requireWorkspaceRole(), voteReviewHandler);

export { reviewRouter };
