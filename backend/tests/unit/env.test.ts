import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const VALID_BASE_ENV: NodeJS.ProcessEnv = {
  NODE_ENV: 'development',
  PORT: '5000',
  MONGO_URI: 'mongodb+srv://user:pass@cluster0.example.mongodb.net/ledgermind',
  JWT_ACCESS_SECRET: 'a-very-secure-secret-key-at-least-32-characters-long',
  JWT_ACCESS_EXPIRES_IN: '15m',
  REFRESH_TOKEN_EXPIRES_DAYS: '7',
  FRONTEND_URL: 'http://localhost:3000',
  LOG_LEVEL: 'info',
};

describe('Environment configuration validation', () => {
  it('parses a valid MongoDB Atlas configuration', () => {
    const parsed = parseEnv(VALID_BASE_ENV);

    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.PORT).toBe(5000);
    expect(parsed.REFRESH_TOKEN_EXPIRES_DAYS).toBe(7);
    expect(parsed.FRONTEND_URL).toBe('http://localhost:3000');
  });

  it('rejects missing MONGO_URI', () => {
    const { MONGO_URI: _removed, ...rest } = VALID_BASE_ENV;
    expect(() => parseEnv(rest)).toThrow(/MONGO_URI/);
  });

  it('rejects invalid MONGO_URI protocol', () => {
    expect(() =>
      parseEnv({
        ...VALID_BASE_ENV,
        MONGO_URI: 'postgres://user:pass@host:5432/db',
      }),
    ).toThrow(/MONGO_URI/);
  });

  it('rejects localhost MongoDB URIs to enforce online Atlas usage', () => {
    expect(() =>
      parseEnv({
        ...VALID_BASE_ENV,
        MONGO_URI: 'mongodb://localhost:27017/ledgermind',
      }),
    ).toThrow(/Atlas/);

    expect(() =>
      parseEnv({
        ...VALID_BASE_ENV,
        MONGO_URI: 'mongodb://127.0.0.1:27017/ledgermind',
      }),
    ).toThrow(/Atlas/);
  });

  it('rejects short JWT_ACCESS_SECRET', () => {
    expect(() =>
      parseEnv({
        ...VALID_BASE_ENV,
        JWT_ACCESS_SECRET: 'too-short',
      }),
    ).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('rejects invalid FRONTEND_URL and PORT', () => {
    expect(() =>
      parseEnv({
        ...VALID_BASE_ENV,
        FRONTEND_URL: 'not-a-url',
        PORT: '99999',
      }),
    ).toThrow(/Invalid environment configuration/);
  });
});
