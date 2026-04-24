import { buildQueryString, httpRequest } from "./httpClient";

export const sessionApi = {
  register: (data: { email: string; password: string; full_name: string }) =>
    httpRequest<{
      user: { id: string; email: string; full_name: string };
      token: string;
    }>("/accounts", { method: "POST", body: data }),
  login: (data: { email: string; password: string }) =>
    httpRequest<{
      user: { id: string; email: string; full_name: string };
      token: string;
    }>("/session/login", { method: "POST", body: data }),
  me: () =>
    httpRequest<{ id: string; email: string; full_name: string }>(
      "/session/me",
    ),
};

export const workspaceApi = {
  list: (params?: { page?: number; limit?: number }) =>
    httpRequest<{
      data: Array<{ id: string; name: string; slug: string; role: string }>;
      pagination: unknown;
    }>(`/workspaces${buildQueryString(params)}`),
  get: (workspaceId: string) =>
    httpRequest<{ id: string; name: string; slug: string }>(`/workspaces/${workspaceId}`),
  create: (data: { name: string; slug: string }) =>
    httpRequest<{ id: string; name: string; slug: string }>("/workspaces", {
      method: "POST",
      body: data,
    }),
  getMembers: (workspaceId: string, params?: { page?: number }) =>
    httpRequest<{
      data: Array<{
        id: string;
        user_id: string;
        role: string;
        email: string;
        full_name: string;
      }>;
      pagination: unknown;
    }>(`/workspaces/${workspaceId}/participants${buildQueryString(params)}`),
  addMember: (
    workspaceId: string,
    data: { email: string; role: string },
  ) =>
    httpRequest(`/workspaces/${workspaceId}/participants`, {
      method: "POST",
      body: data,
    }),
  updateMember: (workspaceId: string, userId: string, role: string) =>
    httpRequest(`/workspaces/${workspaceId}/participants/${userId}`, {
      method: "PATCH",
      body: { role },
    }),
};

export const templateApi = {
  list: (workspaceId: string, params?: { page?: number }) =>
    httpRequest<{ data: unknown[]; pagination: unknown }>(
      `/workspaces/${workspaceId}/template-definitions${buildQueryString(params)}`,
    ),
  get: (workspaceId: string, templateId: string) =>
    httpRequest<{ template: unknown; states: unknown[]; transitions: unknown[] }>(
      `/workspaces/${workspaceId}/template-definitions/${templateId}`,
    ),
  create: (workspaceId: string, data: unknown) =>
    httpRequest(`/workspaces/${workspaceId}/template-definitions`, {
      method: "POST",
      body: data,
    }),
};

export const recordApi = {
  list: (
    workspaceId: string,
    params?: {
      page?: number;
      limit?: number;
      template_id?: string;
      state_id?: string;
      search?: string;
    },
  ) =>
    httpRequest<{ data: unknown[]; pagination: unknown }>(
      `/workspaces/${workspaceId}/records${buildQueryString(params)}`,
    ),
  get: (workspaceId: string, recordId: string) =>
    httpRequest<{
      record: unknown;
      transitions: unknown[];
      pendingApprovals: unknown[];
    }>(`/workspaces/${workspaceId}/records/${recordId}`),
  create: (
    workspaceId: string,
    data: { template_id: string; title: string; description?: string },
  ) =>
    httpRequest(`/workspaces/${workspaceId}/records`, {
      method: "POST",
      body: data,
    }),
  transition: (
    workspaceId: string,
    recordId: string,
    data: { transition_id: string; version: number; idempotency_key?: string },
  ) =>
    httpRequest<{ record?: unknown; approvalRequest?: unknown }>(
      `/workspaces/${workspaceId}/records/${recordId}/record-transitions`,
      { method: "POST", body: data },
    ),
};

export const reviewApi = {
  list: (
    workspaceId: string,
    params?: { page?: number; record_id?: string; status?: string },
  ) =>
    httpRequest<{ data: unknown[]; pagination: unknown }>(
      `/workspaces/${workspaceId}/reviews${buildQueryString(params)}`,
    ),
  get: (workspaceId: string, reviewId: string) =>
    httpRequest<unknown>(`/workspaces/${workspaceId}/reviews/${reviewId}`),
  resolve: (
    workspaceId: string,
    reviewId: string,
    data: { decision: "approved" | "rejected"; comment?: string },
  ) =>
    httpRequest(`/workspaces/${workspaceId}/reviews/${reviewId}/decisions`, {
      method: "POST",
      body: data,
    }),
  listDelegations: (workspaceId: string) =>
    httpRequest<unknown[]>(`/workspaces/${workspaceId}/reviews/delegations/me`),
  createDelegation: (
    workspaceId: string,
    data: { delegate_email: string; valid_until?: string; reason?: string },
  ) =>
    httpRequest(`/workspaces/${workspaceId}/reviews/delegations`, {
      method: "POST",
      body: data,
    }),
  revokeDelegation: (workspaceId: string, delegationId: string) =>
    httpRequest(`/workspaces/${workspaceId}/reviews/delegations/${delegationId}`, {
      method: "DELETE",
    }),
};

export const activityApi = {
  list: (workspaceId: string, params?: Record<string, string>) =>
    httpRequest<{ data: unknown[]; pagination: unknown }>(
      `/workspaces/${workspaceId}/activity-stream${buildQueryString(params)}`,
    ),
};
