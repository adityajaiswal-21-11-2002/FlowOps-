import { Router } from "express";
import {
  addTemplateEdgeHandler,
  addTemplateStateHandler,
  createTemplateHandler,
  getTemplateHandler,
  listTemplatesHandler,
} from "../controllers/templateController";
import {
  authenticate as authenticateRequest,
  requireWorkspaceAccess as requireWorkspaceRole,
} from "../middleware/auth";

const templateRouter = Router({ mergeParams: true });

templateRouter.post("/", authenticateRequest, requireWorkspaceRole(["owner"]), createTemplateHandler);
templateRouter.get("/", authenticateRequest, requireWorkspaceRole(), listTemplatesHandler);
templateRouter.get("/:templateId", authenticateRequest, requireWorkspaceRole(), getTemplateHandler);
templateRouter.post("/:templateId/states", authenticateRequest, requireWorkspaceRole(["owner"]), addTemplateStateHandler);
templateRouter.post("/:templateId/edges", authenticateRequest, requireWorkspaceRole(["owner"]), addTemplateEdgeHandler);

export { templateRouter };
