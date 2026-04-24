import {
  addMember,
  createWorkspaceRecord,
  getMembers,
  getWorkspace,
  getWorkspaces,
  updateMember,
} from "../modules/workspaces/workspaces.service";
import { PaginationParams } from "../utils/pagination";
import { WorkspaceRole } from "../types";

export async function createWorkspace(
  ownerId: string,
  payload: { name: string; slug: string },
) {
  return createWorkspaceRecord(payload.name, payload.slug, ownerId);
}

export async function listWorkspacesForUser(
  userId: string,
  pagination: PaginationParams,
) {
  return getWorkspaces(userId, pagination);
}

export async function getWorkspaceById(workspaceId: string) {
  return getWorkspace(workspaceId);
}

export async function listWorkspaceParticipants(
  workspaceId: string,
  pagination: PaginationParams,
) {
  return getMembers(workspaceId, pagination);
}

export async function createWorkspaceParticipant(
  workspaceId: string,
  actorId: string,
  payload: { email: string; role: WorkspaceRole },
) {
  return addMember(workspaceId, payload.email, payload.role, actorId);
}

export async function updateWorkspaceParticipant(
  workspaceId: string,
  userId: string,
  actorId: string,
  payload: { role: WorkspaceRole },
) {
  return updateMember(workspaceId, userId, payload.role, actorId);
}
