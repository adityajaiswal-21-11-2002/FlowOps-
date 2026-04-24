import { Router } from "express";
import {
  createRecordHandler,
  getRecordHandler,
  listRecordsHandler,
  transitionRecordHandler,
} from "../controllers/recordController";
import {
  authenticate as authenticateRequest,
  requireWorkspaceAccess as requireWorkspaceRole,
} from "../middleware/auth";

const recordRouter = Router({ mergeParams: true });

recordRouter.post("/", authenticateRequest, requireWorkspaceRole(["owner", "contributor", "reviewer"]), createRecordHandler);
recordRouter.get("/", authenticateRequest, requireWorkspaceRole(), listRecordsHandler);
recordRouter.get("/:recordId", authenticateRequest, requireWorkspaceRole(), getRecordHandler);
recordRouter.post("/:recordId/record-transitions", authenticateRequest, requireWorkspaceRole(["owner", "contributor", "reviewer"]), transitionRecordHandler);

export { recordRouter };
