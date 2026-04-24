import { Router } from "express";
import {
  createParticipantHandler,
  createWorkspaceHandler,
  getWorkspaceHandler,
  listParticipantsHandler,
  listWorkspaceHandler,
  updateParticipantHandler,
} from "../controllers/workspaceController";
import {
  authenticate as authenticateRequest,
  requireWorkspaceAccess as requireWorkspaceRole,
} from "../middleware/auth";

const workspaceRouter = Router();

workspaceRouter.post("/", authenticateRequest, createWorkspaceHandler);
workspaceRouter.get("/", authenticateRequest, listWorkspaceHandler);
workspaceRouter.get(
  "/:workspaceId",
  authenticateRequest,
  requireWorkspaceRole(),
  getWorkspaceHandler,
);
workspaceRouter.get(
  "/:workspaceId/participants",
  authenticateRequest,
  requireWorkspaceRole(),
  listParticipantsHandler,
);
workspaceRouter.post(
  "/:workspaceId/participants",
  authenticateRequest,
  requireWorkspaceRole(["owner"]),
  createParticipantHandler,
);
workspaceRouter.patch(
  "/:workspaceId/participants/:userId",
  authenticateRequest,
  requireWorkspaceRole(["owner"]),
  updateParticipantHandler,
);

export { workspaceRouter };
