import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { UnauthorizedError, ForbiddenError } from '../utils/errors';
import { WorkspaceRole } from '../types';
import { queryOne } from '../db';

interface JwtPayload {
  userId: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      workspaceId?: string;
      workspaceRole?: WorkspaceRole;
      traceId?: string;
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or invalid authorization header');
  }

  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, config.jwt.secret) as JwtPayload;
    req.userId = payload.userId;
    next();
  } catch {
    throw new UnauthorizedError('Invalid or expired token');
  }
}

export function requireWorkspaceAccess(roles?: WorkspaceRole[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const workspaceId = req.params["workspaceId"];
    if (!workspaceId) {
      throw new ForbiddenError("Workspace context required");
    }

    const membership = await queryOne<{ role: WorkspaceRole; workspace_id: string }>(
      `SELECT role, workspace_id FROM workspace_memberships WHERE workspace_id = $1 AND user_id = $2`,
      [workspaceId, req.userId]
    );

    if (!membership) {
      throw new ForbiddenError('You do not have access to this workspace');
    }

    if (roles && !roles.includes(membership.role)) {
      throw new ForbiddenError(`Required role: ${roles.join(' or ')}`);
    }

    req.workspaceId = membership.workspace_id;
    req.workspaceRole = membership.role;
    next();
  };
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.workspaceRole !== 'owner') {
    throw new ForbiddenError('Admin role required');
  }
  next();
}

