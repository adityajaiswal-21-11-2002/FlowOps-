export interface HttpEnvelope<TPayload> {
  ok: boolean;
  payload: TPayload;
  meta?: Record<string, unknown>;
}

export function successEnvelope<TPayload>(
  payload: TPayload,
  meta?: Record<string, unknown>,
): HttpEnvelope<TPayload> {
  return { ok: true, payload, meta };
}
