import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../models/user.model.js';
import type { AuthContext } from '../types/auth.js';
import { AppError } from '../utils/appError.js';

/**
 * Enforces role-based access control against the authenticated user's JWT role.
 */
export function requireRoles(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(AppError.unauthorized('Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      next(AppError.forbidden('You do not have permission to perform this action'));
      return;
    }

    next();
  };
}

/**
 * Returns the authenticated tenant context (`userId`, `organizationId`, `role`)
 * derived strictly from the verified JWT — never from client-supplied inputs.
 */
export function getTenantContext(req: Request): AuthContext {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  return req.auth;
}
