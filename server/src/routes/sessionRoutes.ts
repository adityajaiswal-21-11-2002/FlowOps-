import { Router } from "express";
import {
  getCurrentSession,
  loginAccount,
  registerAccount,
} from "../controllers/sessionController";
import { authenticate as authenticateRequest } from "../middleware/auth";

const sessionRouter = Router();
const accountRouter = Router();

sessionRouter.post("/login", loginAccount);
sessionRouter.get("/me", authenticateRequest, getCurrentSession);

accountRouter.post("/", registerAccount);

export { sessionRouter, accountRouter };
