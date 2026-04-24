import { Request, Response } from "express";
import { paginationSchema } from "../utils/pagination";
import { createRecordSchema, transitionRecordSchema } from "../modules/records/record.schema";
import {
  createRecord,
  executeRecordTransition,
  getRecordById,
  listRecords,
} from "../services/recordLifecycleService";
import { successEnvelope } from "../utils/httpEnvelope";

function sanitizeQueryValue(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  if (!normalized || normalized === "undefined" || normalized === "null") {
    return undefined;
  }
  return normalized;
}

export async function createRecordHandler(req: Request, res: Response) {
  const payload = createRecordSchema.parse(req.body);
  const record = await createRecord(req.workspaceId!, req.userId!, payload);
  res.status(201).json(successEnvelope(record));
}

export async function listRecordsHandler(req: Request, res: Response) {
  const pagination = paginationSchema.parse(req.query);
  const filters = {
    templateId: sanitizeQueryValue(req.query["template_id"]),
    stateId: sanitizeQueryValue(req.query["state_id"]),
    search: sanitizeQueryValue(req.query["search"]),
  };
  const result = await listRecords(req.workspaceId!, filters, pagination);
  res.json(successEnvelope(result));
}

export async function getRecordHandler(req: Request, res: Response) {
  const result = await getRecordById(req.workspaceId!, req.params["recordId"]!);
  res.json(successEnvelope(result));
}

export async function transitionRecordHandler(req: Request, res: Response) {
  const payload = transitionRecordSchema.parse(req.body);
  const result = await executeRecordTransition(
    req.workspaceId!,
    req.params["recordId"]!,
    req.userId!,
    req.workspaceRole!,
    payload,
  );
  res.json(successEnvelope(result));
}

