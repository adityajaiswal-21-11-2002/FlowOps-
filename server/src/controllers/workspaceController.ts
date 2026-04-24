import { Request, Response } from "express";
import { paginationSchema } from "../utils/pagination";
import {
  addMemberSchema,
  createWorkspaceSchema,
  updateMembershipSchema,
} from "../modules/workspaces/workspace.schema";
import {
  createWorkspace,
  createWorkspaceParticipant,
  getWorkspaceById,
  listWorkspaceParticipants,
  listWorkspacesForUser,
  updateWorkspaceParticipant,
} from "../services/workspaceService";
import { successEnvelope } from "../utils/httpEnvelope";

export async function createWorkspaceHandler(req: Request, res: Response) {
  const payload = createWorkspaceSchema.parse(req.body);
  const workspace = await createWorkspace(req.userId!, payload);
  res.status(201).json(successEnvelope(workspace));
}

export async function listWorkspaceHandler(req: Request, res: Response) {
  const pagination = paginationSchema.parse(req.query);
  const result = await listWorkspacesForUser(req.userId!, pagination);
  res.json(successEnvelope(result));
}

export async function getWorkspaceHandler(req: Request, res: Response) {
  const workspace = await getWorkspaceById(req.workspaceId!);
  res.json(successEnvelope(workspace));
}

export async function listParticipantsHandler(req: Request, res: Response) {
  const pagination = paginationSchema.parse(req.query);
  const result = await listWorkspaceParticipants(req.workspaceId!, pagination);
  res.json(successEnvelope(result));
}

export async function createParticipantHandler(req: Request, res: Response) {
  const payload = addMemberSchema.parse(req.body);
  const participant = await createWorkspaceParticipant(
    req.workspaceId!,
    req.userId!,
    payload,
  );
  res.status(201).json(successEnvelope(participant));
}

export async function updateParticipantHandler(req: Request, res: Response) {
  const payload = updateMembershipSchema.parse(req.body);
  const participant = await updateWorkspaceParticipant(
    req.workspaceId!,
    req.params["userId"]!,
    req.userId!,
    payload,
  );
  res.json(successEnvelope(participant));
}

