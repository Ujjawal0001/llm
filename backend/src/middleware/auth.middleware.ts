import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/appError.js';
import { verifyAccessToken } from '../utils/authTokens.js';

/**
 * Authenticates requests using a Bearer JWT access token and populates `req.auth`
 * with the verified userId, organizationId, and role.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(AppError.unauthorized('Missing or invalid Authorization header'));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next(AppError.unauthorized('Access token is required'));
    return;
  }

  try {
    const claims = verifyAccessToken(token);
    req.auth = {
      userId: claims.sub,
      organizationId: claims.orgId,
      role: claims.role,
    };
    next();
  } catch (error) {
    next(error);
  }
}
