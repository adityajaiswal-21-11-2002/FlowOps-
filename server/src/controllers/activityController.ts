import { Request, Response } from "express";
import { paginationSchema } from "../utils/pagination";
import { listActivityFeed } from "../services/activityFeedService";
import { successEnvelope } from "../utils/httpEnvelope";
import { activityFiltersValidator } from "../validators/activityValidators";

export async function listActivityHandler(req: Request, res: Response) {
  const pagination = paginationSchema.parse(req.query);
  const filters = activityFiltersValidator.parse(req.query);
  const result = await listActivityFeed(
    req.workspaceId!,
    {
      action: filters.action,
      entityType: filters.entity_type,
      entityId: filters.entity_id,
      actorId: filters.actor_id,
      from: filters.from ? new Date(filters.from) : undefined,
      to: filters.to ? new Date(filters.to) : undefined,
    },
    pagination,
  );
  res.json(successEnvelope(result));
}
