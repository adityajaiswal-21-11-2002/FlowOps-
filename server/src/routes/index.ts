import { Router } from "express";
import { accountRouter, sessionRouter } from "./sessionRoutes";
import { workspaceRouter } from "./workspaceRoutes";
import { templateRouter } from "./templateRoutes";
import { recordRouter } from "./recordRoutes";
import { reviewRouter } from "./reviewRoutes";
import { activityRouter } from "./activityRoutes";

const apiRouter = Router();

apiRouter.use("/session", sessionRouter);
apiRouter.use("/accounts", accountRouter);
apiRouter.use("/workspaces", workspaceRouter);
apiRouter.use("/workspaces/:workspaceId/template-definitions", templateRouter);
apiRouter.use("/workspaces/:workspaceId/records", recordRouter);
apiRouter.use("/workspaces/:workspaceId/reviews", reviewRouter);
apiRouter.use("/workspaces/:workspaceId/activity-stream", activityRouter);

export { apiRouter };
