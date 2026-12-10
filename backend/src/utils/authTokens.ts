import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { CookieOptions } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { getEnv, type EnvConfig } from '../config/env.js';
import { USER_ROLES, type UserRole } from '../models/user.model.js';
import { AppError } from './appError.js';

export const REFRESH_COOKIE_NAME = 'ledgermind_refresh_token';

const accessTokenPayloadSchema = z.object({
  sub: z.string().min(1),
  orgId: z.string().min(1),
  role: z.enum(USER_ROLES),
  type: z.literal('access'),
});

export type AccessTokenClaims = z.infer<typeof accessTokenPayloadSchema>;

/**
 * Hashes a plaintext password using bcryptjs.
 */
export async function hashPassword(password: string): Promise<string> {
  const rounds = process.env.NODE_ENV === 'test' ? 10 : 12;
  return bcrypt.hash(password, rounds);
}

/**
 * Compares a plaintext password against a stored bcrypt hash.
 */
export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

/**
 * Signs a short-lived JWT access token bound to a user, organization, and role.
 */
export function signAccessToken(
  payload: { userId: string; organizationId: string; role: UserRole },
  expiresInOverride?: string | number,
): string {
  const env = getEnv();
  const options: SignOptions = {
    expiresIn: (expiresInOverride ?? env.JWT_ACCESS_EXPIRES_IN) as SignOptions['expiresIn'],
  };

  return jwt.sign(
    {
      sub: payload.userId,
      orgId: payload.organizationId,
      role: payload.role,
      type: 'access',
    },
    env.JWT_ACCESS_SECRET,
    options,
  );
}

/**
 * Verifies a JWT access token signature, expiration, and structured claims.
 */
export function verifyAccessToken(token: string): AccessTokenClaims {
  const env = getEnv();
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    const parsed = accessTokenPayloadSchema.safeParse(decoded);
    if (!parsed.success) {
      throw AppError.unauthorized('Invalid access token claims');
    }
    return parsed.data;
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    if (err instanceof jwt.TokenExpiredError) {
      throw AppError.unauthorized('Access token has expired');
    }
    throw AppError.unauthorized('Invalid access token');
  }
}

/**
 * Generates a high-entropy opaque refresh token along with its SHA-256 hash.
 */
export function generateRefreshToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(48).toString('hex');
  return {
    rawToken,
    tokenHash: hashRefreshToken(rawToken),
  };
}

/**
 * Computes the SHA-256 hex digest of an opaque refresh token for database storage.
 */
export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Returns secure HTTP-only cookie options for setting the refresh token cookie.
 */
export function getRefreshCookieOptions(env: EnvConfig): CookieOptions {
  const isProd = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/api/v1/auth',
    maxAge: env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  };
}

/**
 * Returns matching cookie options for clearing the refresh token cookie on logout.
 */
export function getClearRefreshCookieOptions(env: EnvConfig): CookieOptions {
  const isProd = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/api/v1/auth',
  };
}
