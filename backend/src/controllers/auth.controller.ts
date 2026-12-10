import type { NextFunction, Request, Response } from 'express';
import { getEnv } from '../config/env.js';
import { getTenantContext } from '../middleware/rbac.middleware.js';
import {
  getUserProfile,
  loginUser,
  logoutUser,
  registerOrganizationAndOwner,
  rotateRefreshToken,
  type ClientMetadata,
} from '../services/auth.service.js';
import {
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
  REFRESH_COOKIE_NAME,
} from '../utils/authTokens.js';
import type { LoginInput, RegisterInput } from '../validators/auth.validators.js';

function extractClientMetadata(req: Request): ClientMetadata {
  const userAgentHeader = req.headers['user-agent'];
  return {
    userAgent: typeof userAgentHeader === 'string' ? userAgentHeader : undefined,
    ipAddress: req.ip,
  };
}

function getRefreshCookie(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const raw = cookies?.[REFRESH_COOKIE_NAME];
  return typeof raw === 'string' && raw.length > 0 ? raw : undefined;
}

export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const env = getEnv();
    const result = await registerOrganizationAndOwner(
      req.body as RegisterInput,
      extractClientMetadata(req),
    );

    res.cookie(REFRESH_COOKIE_NAME, result.rawRefreshToken, getRefreshCookieOptions(env));
    res.status(201).json({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
        organization: result.organization,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const env = getEnv();
    const result = await loginUser(req.body as LoginInput, extractClientMetadata(req));

    res.cookie(REFRESH_COOKIE_NAME, result.rawRefreshToken, getRefreshCookieOptions(env));
    res.status(200).json({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
        organization: result.organization,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function refreshController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const env = getEnv();
  try {
    const rawToken = getRefreshCookie(req);
    const result = await rotateRefreshToken(rawToken, extractClientMetadata(req));

    res.cookie(REFRESH_COOKIE_NAME, result.rawRefreshToken, getRefreshCookieOptions(env));
    res.status(200).json({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
        organization: result.organization,
      },
    });
  } catch (error) {
    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions(env));
    next(error);
  }
}

export async function logoutController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const env = getEnv();
    const rawToken = getRefreshCookie(req);
    await logoutUser(rawToken);

    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions(env));
    res.status(200).json({
      success: true,
      data: {
        loggedOut: true,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function meController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const auth = getTenantContext(req);
    const profile = await getUserProfile(auth);

    res.status(200).json({
      success: true,
      data: profile,
    });
  } catch (error) {
    next(error);
  }
}
