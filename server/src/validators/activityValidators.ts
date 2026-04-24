import { z } from "zod";

export const activityFiltersValidator = z.object({
  action: z
    .enum([
      "user.registered",
      "user.logged_in",
      "workspace.created",
      "workspace.membership_added",
      "workspace.membership_updated",
      "template.created",
      "template.updated",
      "template.state_added",
      "template.transition_added",
      "record.created",
      "record.transition_requested",
      "record.transitioned",
      "approval_request.created",
      "approval_request.cancelled",
      "approval_vote.cast",
      "approval_request.resolved",
      "delegation.created",
      "delegation.revoked",
    ])
    .optional(),
  entity_type: z.string().optional(),
  entity_id: z.string().uuid().optional(),
  actor_id: z.string().uuid().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});
