import {
  createRecord as createRecordEntry,
  getRecord,
  getRecords,
  requestTransition,
} from "../modules/records/records.service";
import { PaginationParams } from "../utils/pagination";
import { WorkspaceRole } from "../types";
import { z } from "zod";
import { createRecordSchema, transitionRecordSchema } from "../modules/records/record.schema";

export async function createRecord(
  workspaceId: string,
  actorId: string,
  payload: z.infer<typeof createRecordSchema>,
) {
  return createRecordEntry(workspaceId, actorId, payload);
}

export async function listRecords(
  workspaceId: string,
  filters: { templateId?: string; stateId?: string; search?: string },
  pagination: PaginationParams,
) {
  return getRecords(workspaceId, filters, pagination);
}

export async function getRecordById(workspaceId: string, recordId: string) {
  return getRecord(workspaceId, recordId);
}

export async function executeRecordTransition(
  workspaceId: string,
  recordId: string,
  actorId: string,
  actorRole: WorkspaceRole,
  payload: z.infer<typeof transitionRecordSchema>,
) {
  return requestTransition(
    workspaceId,
    recordId,
    actorId,
    actorRole,
    payload.transition_id,
    payload.version,
    payload.idempotency_key,
  );
}
