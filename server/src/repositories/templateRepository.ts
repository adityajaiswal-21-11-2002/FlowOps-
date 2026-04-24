import { prismaClient } from "../db/prismaClient";

export async function listTemplatesByWorkspace(workspaceId: string) {
  return prismaClient.process_templates.findMany({
    where: { workspace_id: workspaceId, is_active: true },
    orderBy: { name: "asc" },
  });
}
