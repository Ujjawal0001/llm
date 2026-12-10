import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { checkDatabaseHealth, connectDatabase, disconnectDatabase } from '../../src/config/db.js';
import { getEnv, resetEnvCache } from '../../src/config/env.js';
import { OrganizationModel } from '../../src/models/organization.model.js';
import { RefreshTokenModel } from '../../src/models/refreshToken.model.js';
import { UserModel } from '../../src/models/user.model.js';

describe('MongoDB Atlas connectivity, models, and health endpoint', () => {
  const testRunId = crypto.randomBytes(6).toString('hex');
  const createdOrgIds: string[] = [];
  const createdUserIds: string[] = [];
  const createdTokenIds: string[] = [];

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_ACCESS_SECRET ||= 'test-secret-key-at-least-32-characters-long';
    process.env.FRONTEND_URL ||= 'http://localhost:3000';
    resetEnvCache();

    const env = getEnv();
    await connectDatabase(env.MONGO_URI);

    await Promise.all([
      OrganizationModel.syncIndexes(),
      UserModel.syncIndexes(),
      RefreshTokenModel.syncIndexes(),
    ]);
  });

  afterAll(async () => {
    if (createdTokenIds.length > 0) {
      await RefreshTokenModel.deleteMany({ _id: { $in: createdTokenIds } });
    }
    if (createdUserIds.length > 0) {
      await UserModel.deleteMany({ _id: { $in: createdUserIds } });
    }
    if (createdOrgIds.length > 0) {
      await OrganizationModel.deleteMany({ _id: { $in: createdOrgIds } });
    }
    await disconnectDatabase();
  });

  it('connects to MongoDB Atlas and passes ping health check', async () => {
    const health = await checkDatabaseHealth();
    expect(health.connected).toBe(true);
    expect(health.state).toBe('connected');
    expect(typeof health.latencyMs).toBe('number');
  });

  it('returns 200 OK on GET /api/v1/health when Atlas is connected', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database.connected).toBe(true);
  });

  it('creates Organization, User, and RefreshToken documents and rejects duplicates', async () => {
    const slug = `phase1-test-org-${testRunId}`;
    const org = await OrganizationModel.create({
      name: `Phase1 Test Org ${testRunId}`,
      slug,
      currency: 'INR',
      gstin: '27AAPFU0939F1ZV',
    });
    createdOrgIds.push(org.id);

    await expect(
      OrganizationModel.create({
        name: 'Duplicate Slug Org',
        slug,
        currency: 'USD',
      }),
    ).rejects.toMatchObject({ code: 11000 });

    const email = `owner-${testRunId}@ledgermind-test.com`;
    const user = await UserModel.create({
      organizationId: org._id,
      name: 'Test Owner',
      email,
      passwordHash: '$2a$12$abcdefghijklmnopqrstuvwx1234567890abcdef',
      role: 'OWNER',
    });
    createdUserIds.push(user.id);

    const fetchedUserWithoutHash = await UserModel.findById(user._id);
    expect(fetchedUserWithoutHash?.passwordHash).toBeUndefined();

    await expect(
      UserModel.create({
        organizationId: org._id,
        name: 'Duplicate Email User',
        email,
        passwordHash: '$2a$12$abcdefghijklmnopqrstuvwx1234567890abcdef',
        role: 'ADMIN',
      }),
    ).rejects.toMatchObject({ code: 11000 });

    const tokenHash = crypto.createHash('sha256').update(`token-${testRunId}`).digest('hex');
    const token = await RefreshTokenModel.create({
      userId: user._id,
      organizationId: org._id,
      tokenHash,
      familyId: `family-${testRunId}`,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
    createdTokenIds.push(token.id);

    await expect(
      RefreshTokenModel.create({
        userId: user._id,
        organizationId: org._id,
        tokenHash,
        familyId: `family-${testRunId}`,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      }),
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('rejects invalid model data during persistence', async () => {
    await expect(
      OrganizationModel.create({
        name: 'X',
        slug: 'Bad Slug',
      }),
    ).rejects.toThrow();
  });

  it('returns 503 on GET /api/v1/health when database is disconnected', async () => {
    await disconnectDatabase();
    const app = createApp();
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.data.status).toBe('degraded');
    expect(res.body.data.database.connected).toBe(false);

    const env = getEnv();
    await connectDatabase(env.MONGO_URI);
  });
});
