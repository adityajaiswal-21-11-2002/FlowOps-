export { ApiError } from "../services/httpClient";
import {
  activityApi,
  templateApi,
  recordApi,
  reviewApi,
  sessionApi,
  workspaceApi,
} from "../services/domainApi";

export const authApi = sessionApi;
export const workspacesApi = workspaceApi;
export const recordsApi = recordApi;
export const auditApi = activityApi;

// Canonical naming aliases
export const sessionsApi = sessionApi;
export const templatesApi = templateApi;
export const reviewsApi = reviewApi;
