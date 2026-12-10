import { beforeAll, describe, expect, it } from 'vitest';
import { parseEnv, resetEnvCache } from '../../src/config/env.js';
import {
  generateRefreshToken,
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
  hashPassword,
  hashRefreshToken,
  signAccessToken,
  verifyAccessToken,
  verifyPassword,
} from '../../src/utils/authTokens.js';

describe('Auth tokens and password security helpers', () => {
  beforeAll(() => {
    process.env.NODE_ENV = 'test';
    process.env.MONGO_URI = 'mongodb+srv://user:pass@cluster0.example.mongodb.net/ledgermind';
    process.env.JWT_ACCESS_SECRET = 'unit-test-secret-key-at-least-32-characters-long';
    process.env.JWT_ACCESS_EXPIRES_IN = '15m';
    process.env.REFRESH_TOKEN_EXPIRES_DAYS = '7';
    process.env.FRONTEND_URL = 'http://localhost:3000';
    resetEnvCache();
  });

  it('hashes passwords with bcrypt and verifies matching/non-matching passwords', async () => {
    const hash = await hashPassword('StrongPass123');
    expect(hash).not.toBe('StrongPass123');
    expect(hash.startsWith('$2')).toBe(true);

    expect(await verifyPassword('StrongPass123', hash)).toBe(true);
    expect(await verifyPassword('WrongPass123', hash)).toBe(false);
  });

  it('signs and verifies JWT access tokens', () => {
    const token = signAccessToken({
      userId: '507f1f77bcf86cd799439011',
      organizationId: '507f191e810c19729de860ea',
      role: 'OWNER',
    });

    const claims = verifyAccessToken(token);
    expect(claims.sub).toBe('507f1f77bcf86cd799439011');
    expect(claims.orgId).toBe('507f191e810c19729de860ea');
    expect(claims.role).toBe('OWNER');
    expect(claims.type).toBe('access');
  });

  it('rejects expired and tampered JWT access tokens', () => {
    const expired = signAccessToken(
      {
        userId: '507f1f77bcf86cd799439011',
        organizationId: '507f191e810c19729de860ea',
        role: 'ADMIN',
      },
      -10,
    );
    expect(() => verifyAccessToken(expired)).toThrow(/expired/i);

    const valid = signAccessToken({
      userId: '507f1f77bcf86cd799439011',
      organizationId: '507f191e810c19729de860ea',
      role: 'MEMBER',
    });
    const tampered = `${valid.slice(0, -4)}xxxx`;
    expect(() => verifyAccessToken(tampered)).toThrow(/Invalid access token/i);
  });

  it('generates opaque refresh tokens with deterministic SHA-256 digests', () => {
    const first = generateRefreshToken();
    const second = generateRefreshToken();

    expect(first.rawToken).not.toBe(second.rawToken);
    expect(first.tokenHash).toHaveLength(64);
    expect(hashRefreshToken(first.rawToken)).toBe(first.tokenHash);
  });

  it('configures secure cross-site HttpOnly cookies in production', () => {
    const prodEnv = parseEnv({
      NODE_ENV: 'production',
      MONGO_URI: 'mongodb+srv://user:pass@cluster0.example.mongodb.net/ledgermind',
      JWT_ACCESS_SECRET: 'prod-secret-key-at-least-32-characters-long',
      FRONTEND_URL: 'https://ledgermind.onrender.com',
    });

    const setOpts = getRefreshCookieOptions(prodEnv);
    const clearOpts = getClearRefreshCookieOptions(prodEnv);

    expect(setOpts.httpOnly).toBe(true);
    expect(setOpts.secure).toBe(true);
    expect(setOpts.sameSite).toBe('none');
    expect(setOpts.path).toBe('/api/v1/auth');

    expect(clearOpts.httpOnly).toBe(true);
    expect(clearOpts.secure).toBe(true);
    expect(clearOpts.sameSite).toBe('none');
    expect(clearOpts.path).toBe('/api/v1/auth');
  });
});
