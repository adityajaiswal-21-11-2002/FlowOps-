import { prismaClient } from "../db/prismaClient";

export async function listReviewsByWorkspace(workspaceId: string) {
  return prismaClient.review_requests.findMany({
    where: { workspace_id: workspaceId },
    orderBy: { created_at: "desc" },
  });
}
