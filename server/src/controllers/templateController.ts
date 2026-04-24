import { Request, Response } from "express";
import {
  addTemplateStateSchema,
  addTemplateTransitionSchema,
  createTemplateSchema,
} from "../modules/templates/templates.schema";
import { paginationSchema } from "../utils/pagination";
import {
  appendTemplateEdge,
  appendTemplateState,
  createTemplateDefinition,
  getTemplateDefinition,
  listTemplateDefinitions,
} from "../services/templateDefinitionService";
import { successEnvelope } from "../utils/httpEnvelope";

export async function createTemplateHandler(req: Request, res: Response) {
  const payload = createTemplateSchema.parse(req.body);
  const result = await createTemplateDefinition(req.workspaceId!, req.userId!, payload);
  res.status(201).json(successEnvelope(result));
}

export async function listTemplatesHandler(req: Request, res: Response) {
  const pagination = paginationSchema.parse(req.query);
  const result = await listTemplateDefinitions(req.workspaceId!, pagination);
  res.json(successEnvelope(result));
}

export async function getTemplateHandler(req: Request, res: Response) {
  const result = await getTemplateDefinition(req.workspaceId!, req.params["templateId"]!);
  res.json(successEnvelope(result));
}

export async function addTemplateStateHandler(req: Request, res: Response) {
  const payload = addTemplateStateSchema.parse(req.body);
  const result = await appendTemplateState(
    req.workspaceId!,
    req.params["templateId"]!,
    req.userId!,
    payload,
  );
  res.status(201).json(successEnvelope(result));
}

export async function addTemplateEdgeHandler(req: Request, res: Response) {
  const payload = addTemplateTransitionSchema.parse(req.body);
  const result = await appendTemplateEdge(
    req.workspaceId!,
    req.params["templateId"]!,
    req.userId!,
    payload,
  );
  res.status(201).json(successEnvelope(result));
}
