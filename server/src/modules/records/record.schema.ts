import { z } from "zod";

export const createRecordSchema = z.object({
  template_id: z.string().uuid(),
  title: z.string().min(1).max(500).trim(),
  description: z.string().optional(),
  metadata: z.record(z.unknown()).default({}),
});

export const transitionRecordSchema = z.object({
  transition_id: z.string().uuid(),
  version: z.number().int().positive(),
  idempotency_key: z.string().max(255).optional(),
});
