import { Request, Response } from "express";
import { successEnvelope } from "../utils/httpEnvelope";
import {
  createAccountSession,
  fetchCurrentSession,
  startSession,
} from "../services/sessionService";
import {
  createAccountValidator,
  loginSessionValidator,
} from "../validators/sessionValidators";

export async function registerAccount(req: Request, res: Response) {
  const payload = createAccountValidator.parse(req.body);
  const created = await createAccountSession(payload);
  res.status(201).json(successEnvelope(created));
}

export async function loginAccount(req: Request, res: Response) {
  const payload = loginSessionValidator.parse(req.body);
  const session = await startSession(payload);
  res.json(successEnvelope(session));
}

export async function getCurrentSession(req: Request, res: Response) {
  const profile = await fetchCurrentSession(req.userId!);
  res.json(successEnvelope(profile));
}
