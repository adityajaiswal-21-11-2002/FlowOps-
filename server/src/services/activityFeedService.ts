import { getAuditLogs } from "../modules/audit/audit.service";
import { PaginationParams } from "../utils/pagination";
import { AuditAction } from "../types";

export async function listActivityFeed(
  workspaceId: string,
  filters: {
    action?: AuditAction;
    entityType?: string;
    entityId?: string;
    actorId?: string;
    from?: Date;
    to?: Date;
  },
  pagination: PaginationParams,
) {
  return getAuditLogs(workspaceId, filters, pagination);
}
