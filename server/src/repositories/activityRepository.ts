import { prismaClient } from "../db/prismaClient";

export async function listActivityByWorkspace(workspaceId: string) {
  return prismaClient.activity_logs.findMany({
    where: { workspace_id: workspaceId },
    orderBy: { created_at: "desc" },
  });
}
