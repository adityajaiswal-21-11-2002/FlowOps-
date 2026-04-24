import { prismaClient } from "../db/prismaClient";

export async function listRecordsByWorkspace(workspaceId: string) {
  return prismaClient.records.findMany({
    where: { workspace_id: workspaceId },
    orderBy: { created_at: "desc" },
  });
}
