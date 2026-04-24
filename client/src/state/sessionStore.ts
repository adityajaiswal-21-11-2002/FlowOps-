import { User, Workspace } from "../types";

const TOKEN_KEY = "token";
const WORKSPACE_KEY = "currentWorkspace";

export function loadToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function loadWorkspace(): Workspace | null {
  const saved = localStorage.getItem(WORKSPACE_KEY);
  return saved ? (JSON.parse(saved) as Workspace) : null;
}

export function saveWorkspace(workspace: Workspace | null) {
  if (!workspace) {
    localStorage.removeItem(WORKSPACE_KEY);
    return;
  }
  localStorage.setItem(WORKSPACE_KEY, JSON.stringify(workspace));
}

export interface SessionState {
  token: string | null;
  user: User | null;
  currentWorkspace: Workspace | null;
}
