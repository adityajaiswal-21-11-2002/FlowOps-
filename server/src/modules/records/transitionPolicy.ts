import { WorkspaceRole, TemplateTransition } from "../../types";
import { ForbiddenError } from "../../utils/errors";
import { canProgressRecord } from "../../utils/permissions";

export function assertTransitionAllowedForRole(
  transition: TemplateTransition,
  actorRole: WorkspaceRole,
): void {
  if (!canProgressRecord(actorRole)) {
    throw new ForbiddenError(
      `Role '${actorRole}' cannot progress records in this template`,
    );
  }

  if (
    transition.allowed_roles &&
    !transition.allowed_roles.includes(actorRole)
  ) {
    throw new ForbiddenError(
      `Your role '${actorRole}' is not allowed for this transition`,
    );
  }
}
