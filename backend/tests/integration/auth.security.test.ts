import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { connectDatabase, disconnectDatabase } from '../../src/config/db.js';
import { getEnv, resetEnvCache } from '../../src/config/env.js';
import { ActivityLogModel } from '../../src/models/activityLog.model.js';
import { NotificationModel } from '../../src/models/notification.model.js';
import { OrganizationModel } from '../../src/models/organization.model.js';
import { RefreshTokenModel } from '../../src/models/refreshToken.model.js';
import { UserModel } from '../../src/models/user.model.js';
import {
  hashRefreshToken,
  REFRESH_COOKIE_NAME,
  signAccessToken,
} from '../../src/utils/authTokens.js';

function extractRefreshCookie(setCookieHeader: string[] | string | undefined): string {
  const cookies = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];

  const target = cookies.find((c) => c.startsWith(`${REFRESH_COOKIE_NAME}=`));
  if (!target) {
    throw new Error('Refresh cookie not found in Set-Cookie header');
  }
  const valuePart = target.split(';')[0] ?? '';
  return valuePart.slice(`${REFRESH_COOKIE_NAME}=`.length);
}

describe('Phase 2 — Authentication, Rotation, RBAC, and Multi-Tenant Security', () => {
  const runId = crypto.randomBytes(5).toString('hex');
  const createdOrgIds: string[] = [];
  const app = createApp();

  const orgAOwnerEmail = `owner-a-${runId}@ledgermind-test.com`;
  const orgBOwnerEmail = `owner-b-${runId}@ledgermind-test.com`;
  const orgAAdminEmail = `admin-a-${runId}@ledgermind-test.com`;
  const orgAMemberEmail = `member-a-${runId}@ledgermind-test.com`;

  let orgAId = '';
  let orgBId = '';
  let orgAOwnerToken = '';
  let orgBOwnerToken = '';
  let orgAAdminToken = '';
  let orgAMemberToken = '';
  let orgAMemberId = '';
  let orgBMemberId = '';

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
    if (createdOrgIds.length > 0) {
      await ActivityLogModel.deleteMany({ organizationId: { $in: createdOrgIds } });
      await NotificationModel.deleteMany({ organizationId: { $in: createdOrgIds } });
      await RefreshTokenModel.deleteMany({ organizationId: { $in: createdOrgIds } });
      await UserModel.deleteMany({ organizationId: { $in: createdOrgIds } });
      await OrganizationModel.deleteMany({ _id: { $in: createdOrgIds } });
    }
    await disconnectDatabase();
  });

  it('registers organizations and owners with HttpOnly refresh cookies and excludes password hashes', async () => {
    const resA = await request(app).post('/api/v1/auth/register').send({
      organizationName: `Alpha Corp ${runId}`,
      currency: 'INR',
      gstin: '27AAPFU0939F1ZV',
      name: 'Alpha Owner',
      email: orgAOwnerEmail,
      password: 'Password123',
    });

    expect(resA.status).toBe(201);
    expect(resA.body.success).toBe(true);
    expect(typeof resA.body.data.accessToken).toBe('string');
    expect(resA.body.data.user.role).toBe('OWNER');
    expect(resA.body.data.user.passwordHash).toBeUndefined();

    const rawSetCookie = resA.headers['set-cookie'];
    const setCookies = Array.isArray(rawSetCookie) ? rawSetCookie : [];
    expect(setCookies.length).toBeGreaterThan(0);
    expect(setCookies[0]).toContain(`${REFRESH_COOKIE_NAME}=`);
    expect(setCookies[0]).toContain('HttpOnly');
    expect(setCookies[0]).toContain('Path=/api/v1/auth');

    orgAId = resA.body.data.organization.id;
    orgAOwnerToken = resA.body.data.accessToken;
    createdOrgIds.push(orgAId);

    const resB = await request(app).post('/api/v1/auth/register').send({
      organizationName: `Beta Corp ${runId}`,
      currency: 'USD',
      name: 'Beta Owner',
      email: orgBOwnerEmail,
      password: 'Password123',
    });

    expect(resB.status).toBe(201);
    orgBId = resB.body.data.organization.id;
    orgBOwnerToken = resB.body.data.accessToken;
    createdOrgIds.push(orgBId);
  });

  it('rejects duplicate email and duplicate explicit organization slug', async () => {
    const dupEmail = await request(app).post('/api/v1/auth/register').send({
      organizationName: `Another Corp ${runId}`,
      name: 'Dup User',
      email: orgAOwnerEmail,
      password: 'Password123',
    });
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.body.error.code).toBe('CONFLICT');

    const orgA = await OrganizationModel.findById(orgAId);
    const dupSlug = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'Unique Name',
      organizationSlug: orgA?.slug,
      name: 'Another Owner',
      email: `unique-${runId}@ledgermind-test.com`,
      password: 'Password123',
    });
    expect(dupSlug.status).toBe(409);
  });

  it('rejects invalid login credentials identically for wrong password and unknown email', async () => {
    const wrongPassword = await request(app).post('/api/v1/auth/login').send({
      email: orgAOwnerEmail,
      password: 'WrongPassword123',
    });
    expect(wrongPassword.status).toBe(401);

    const unknownEmail = await request(app).post('/api/v1/auth/login').send({
      email: `nobody-${runId}@ledgermind-test.com`,
      password: 'Password123',
    });
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it('rotates refresh tokens and revokes the entire token family on reuse detection', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: orgAOwnerEmail,
      password: 'Password123',
    });
    expect(loginRes.status).toBe(200);
    const initialCookie = extractRefreshCookie(loginRes.headers['set-cookie']);

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${initialCookie}`);

    expect(refreshRes.status).toBe(200);
    expect(typeof refreshRes.body.data.accessToken).toBe('string');
    const rotatedCookie = extractRefreshCookie(refreshRes.headers['set-cookie']);
    expect(rotatedCookie).not.toBe(initialCookie);

    // Replay attack with the previously rotated (old) refresh token
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${initialCookie}`);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.message).toMatch(/reuse/i);

    // The legitimate rotated token in the same family must also now be revoked
    const afterReplayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${rotatedCookie}`);
    expect(afterReplayRes.status).toBe(401);
  });

  it('rejects expired refresh tokens and expired JWT access tokens', async () => {
    const owner = await UserModel.findOne({ email: orgAOwnerEmail });
    expect(owner).toBeTruthy();

    const expiredJwt = signAccessToken(
      {
        userId: owner!.id,
        organizationId: orgAId,
        role: 'OWNER',
      },
      -5,
    );

    const meExpired = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredJwt}`);
    expect(meExpired.status).toBe(401);

    const expiredRaw = crypto.randomBytes(32).toString('hex');
    await RefreshTokenModel.create({
      userId: owner!._id,
      organizationId: owner!.organizationId,
      tokenHash: hashRefreshToken(expiredRaw),
      familyId: `expired-family-${runId}`,
      expiresAt: new Date(Date.now() - 60_000),
    });

    const refreshExpired = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${expiredRaw}`);
    expect(refreshExpired.status).toBe(401);
  });

  it('revokes session tokens and clears refresh cookie on logout', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: orgAOwnerEmail,
      password: 'Password123',
    });
    const cookie = extractRefreshCookie(loginRes.headers['set-cookie']);

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${cookie}`);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.data.loggedOut).toBe(true);

    const postLogoutRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${cookie}`);
    expect(postLogoutRefresh.status).toBe(401);
  });

  it('rejects unauthenticated requests to protected endpoints', async () => {
    const noHeader = await request(app).get('/api/v1/auth/me');
    expect(noHeader.status).toBe(401);

    const badBearer = await request(app)
      .get('/api/v1/organizations/current')
      .set('Authorization', 'Bearer not-a-real-jwt');
    expect(badBearer.status).toBe(401);
  });

  it('enforces RBAC across OWNER, ADMIN, and MEMBER roles', async () => {
    // OWNER creates ADMIN and MEMBER in Org A
    const createAdminRes = await request(app)
      .post('/api/v1/organizations/members')
      .set('Authorization', `Bearer ${orgAOwnerToken}`)
      .send({
        name: 'Alpha Admin',
        email: orgAAdminEmail,
        password: 'Password123',
        role: 'ADMIN',
      });
    expect(createAdminRes.status).toBe(201);

    const createMemberRes = await request(app)
      .post('/api/v1/organizations/members')
      .set('Authorization', `Bearer ${orgAOwnerToken}`)
      .send({
        name: 'Alpha Member',
        email: orgAMemberEmail,
        password: 'Password123',
        role: 'MEMBER',
      });
    expect(createMemberRes.status).toBe(201);
    orgAMemberId = createMemberRes.body.data.member.id;

    // Login as ADMIN and MEMBER
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: orgAAdminEmail,
      password: 'Password123',
    });
    orgAAdminToken = adminLogin.body.data.accessToken;

    const memberLogin = await request(app).post('/api/v1/auth/login').send({
      email: orgAMemberEmail,
      password: 'Password123',
    });
    orgAMemberToken = memberLogin.body.data.accessToken;

    // MEMBER can view own profile & organization, but cannot manage org or members
    const memberMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${orgAMemberToken}`);
    expect(memberMe.status).toBe(200);

    const memberListMembers = await request(app)
      .get('/api/v1/organizations/members')
      .set('Authorization', `Bearer ${orgAMemberToken}`);
    expect(memberListMembers.status).toBe(403);

    const memberUpdateOrg = await request(app)
      .patch('/api/v1/organizations/current')
      .set('Authorization', `Bearer ${orgAMemberToken}`)
      .send({ name: 'Hijacked Name' });
    expect(memberUpdateOrg.status).toBe(403);

    // ADMIN can list members and update org, but cannot reassign member roles (OWNER-only)
    const adminListMembers = await request(app)
      .get('/api/v1/organizations/members')
      .set('Authorization', `Bearer ${orgAAdminToken}`);
    expect(adminListMembers.status).toBe(200);

    const adminRoleChange = await request(app)
      .patch(`/api/v1/organizations/members/${orgAMemberId}/role`)
      .set('Authorization', `Bearer ${orgAAdminToken}`)
      .send({ role: 'ADMIN' });
    expect(adminRoleChange.status).toBe(403);

    // OWNER can reassign member role
    const ownerRoleChange = await request(app)
      .patch(`/api/v1/organizations/members/${orgAMemberId}/role`)
      .set('Authorization', `Bearer ${orgAOwnerToken}`)
      .send({ role: 'ADMIN' });
    expect(ownerRoleChange.status).toBe(200);
    expect(ownerRoleChange.body.data.member.role).toBe('ADMIN');
  });

  it('prevents cross-organization data access and ignores frontend-supplied organizationId', async () => {
    // Org B OWNER creates a member in Org B
    const orgBMemberRes = await request(app)
      .post('/api/v1/organizations/members')
      .set('Authorization', `Bearer ${orgBOwnerToken}`)
      .send({
        name: 'Beta Member',
        email: `member-b-${runId}@ledgermind-test.com`,
        password: 'Password123',
        role: 'MEMBER',
      });
    expect(orgBMemberRes.status).toBe(201);
    orgBMemberId = orgBMemberRes.body.data.member.id;

    // Org A OWNER tries to spoof organizationId: orgBId in request body when creating a member
    const spoofCreateRes = await request(app)
      .post('/api/v1/organizations/members')
      .set('Authorization', `Bearer ${orgAOwnerToken}`)
      .send({
        organizationId: orgBId,
        name: 'Spoof Attempt User',
        email: `spoof-${runId}@ledgermind-test.com`,
        password: 'Password123',
        role: 'MEMBER',
      });
    expect(spoofCreateRes.status).toBe(201);
    expect(spoofCreateRes.body.data.member.organizationId).toBe(orgAId);

    // Org A OWNER listing members must only see Org A members, never Org B members
    const orgAMembersRes = await request(app)
      .get('/api/v1/organizations/members')
      .set('Authorization', `Bearer ${orgAOwnerToken}`);
    expect(orgAMembersRes.status).toBe(200);
    const returnedIds = (orgAMembersRes.body.data.members as Array<{ id: string; organizationId: string }>).map(
      (m) => m.id,
    );
    expect(returnedIds).not.toContain(orgBMemberId);
    for (const member of orgAMembersRes.body.data.members as Array<{ organizationId: string }>) {
      expect(member.organizationId).toBe(orgAId);
    }

    // Org A OWNER attempting to modify Org B member by ID must get 404 Not Found
    const crossTenantPatch = await request(app)
      .patch(`/api/v1/organizations/members/${orgBMemberId}/role`)
      .set('Authorization', `Bearer ${orgAOwnerToken}`)
      .send({ role: 'ADMIN' });
    expect(crossTenantPatch.status).toBe(404);
  });
});
