import { z } from "zod";
import {
  addState,
  addTransition,
  createTemplate,
  getTemplate,
  getTemplates,
} from "../modules/templates/templates.service";
import {
  addTemplateStateSchema,
  addTemplateTransitionSchema,
  createTemplateSchema,
} from "../modules/templates/templates.schema";
import { PaginationParams } from "../utils/pagination";

export async function createTemplateDefinition(
  workspaceId: string,
  actorId: string,
  payload: z.infer<typeof createTemplateSchema>,
) {
  return createTemplate(workspaceId, actorId, payload);
}

export async function listTemplateDefinitions(
  workspaceId: string,
  pagination: PaginationParams,
) {
  return getTemplates(workspaceId, pagination);
}

export async function getTemplateDefinition(workspaceId: string, templateId: string) {
  return getTemplate(workspaceId, templateId);
}

export async function appendTemplateState(
  workspaceId: string,
  templateId: string,
  actorId: string,
  payload: z.infer<typeof addTemplateStateSchema>,
) {
  return addState(workspaceId, templateId, actorId, payload);
}

export async function appendTemplateEdge(
  workspaceId: string,
  templateId: string,
  actorId: string,
  payload: z.infer<typeof addTemplateTransitionSchema>,
) {
  return addTransition(workspaceId, templateId, actorId, payload);
}
