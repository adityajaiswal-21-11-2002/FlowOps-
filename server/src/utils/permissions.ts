import { WorkspaceRole } from "../types";

export function canManageWorkspace(role?: WorkspaceRole): boolean {
  return role === "owner";
}

export function canResolveReview(role?: WorkspaceRole): boolean {
  return role === "owner" || role === "reviewer";
}

export function canProgressRecord(role?: WorkspaceRole): boolean {
  return role === "owner" || role === "reviewer" || role === "contributor";
}

export function canCreateDelegation(role?: WorkspaceRole): boolean {
  return role === "owner" || role === "reviewer";
}

