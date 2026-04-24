const API_ROOT = "/api";

interface HttpRequestOptions {
  method?: string;
  body?: unknown;
}

interface ApiEnvelope<TPayload> {
  ok: boolean;
  payload: TPayload;
  meta?: Record<string, unknown>;
  issue?: { code?: string; message?: string };
}

function readToken() {
  return localStorage.getItem("token");
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
  }
}

export function buildQueryString(
  params?: Record<string, string | number | boolean | undefined | null>,
) {
  if (!params) return "";
  const compact = Object.fromEntries(
    Object.entries(params).filter(([, value]) => {
      return value !== undefined && value !== null && value !== "";
    }),
  ) as Record<string, string>;
  const query = new URLSearchParams(compact).toString();
  return query ? `?${query}` : "";
}

export async function httpRequest<TPayload>(
  path: string,
  options: HttpRequestOptions = {},
): Promise<TPayload> {
  const token = readToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const response = await fetch(`${API_ROOT}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const body = await response
    .json()
    .catch(() => ({ message: response.statusText })) as ApiEnvelope<TPayload> & {
    message?: string;
    error?: string;
  };

  if (!response.ok) {
    const message =
      body.issue?.message ?? body.message ?? "Request failed unexpectedly";
    const code = body.issue?.code ?? body.error;
    throw new ApiError(response.status, message, code);
  }

  // New backend response envelope.
  if (typeof body === "object" && body !== null && "payload" in body) {
    return (body as ApiEnvelope<TPayload>).payload;
  }
  return body as TPayload;
}
