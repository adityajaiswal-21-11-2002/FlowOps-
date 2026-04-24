import { Router } from "express";
import { listActivityHandler } from "../controllers/activityController";
import {
  authenticate as authenticateRequest,
  requireWorkspaceAccess as requireWorkspaceRole,
} from "../middleware/auth";

const activityRouter = Router({ mergeParams: true });

activityRouter.get("/", authenticateRequest, requireWorkspaceRole(), listActivityHandler);

export { activityRouter };
