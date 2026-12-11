import crypto from 'node:crypto';
import mongoose, { Types } from 'mongoose';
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

describe('Phase 3 — Dashboard Overview & Notifications APIs', () => {
  const runId = crypto.randomBytes(5).toString('hex');
  const createdOrgIds: string[] = [];
  const app = createApp();

  let orgAId = '';
  let orgBId = '';
  let orgAToken = '';
  let orgBToken = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_ACCESS_SECRET ||= 'test-secret-key-at-least-32-characters-long';
    process.env.FRONTEND_URL ||= 'http://localhost:3000';
    resetEnvCache();

    const env = getEnv();
    await connectDatabase(env.MONGO_URI);

    const [resA, resB] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({
        organizationName: `Dash Alpha ${runId}`,
        currency: 'INR',
        name: 'Dash Owner A',
        email: `dash-a-${runId}@ledgermind-test.com`,
        password: 'Password123',
      }),
      request(app).post('/api/v1/auth/register').send({
        organizationName: `Dash Beta ${runId}`,
        currency: 'USD',
        name: 'Dash Owner B',
        email: `dash-b-${runId}@ledgermind-test.com`,
        password: 'Password123',
      }),
    ]);

    orgAId = resA.body.data.organization.id;
    orgAToken = resA.body.data.accessToken;
    orgBId = resB.body.data.organization.id;
    orgBToken = resB.body.data.accessToken;
    createdOrgIds.push(orgAId, orgBId);
  });

  afterAll(async () => {
    const db = mongoose.connection.db;
    const orgObjectIds = createdOrgIds.map((id) => new Types.ObjectId(id));
    if (db && orgObjectIds.length > 0) {
      await Promise.all([
        db.collection('invoices').deleteMany({ organizationId: { $in: orgObjectIds } }),
        db.collection('expenses').deleteMany({ organizationId: { $in: orgObjectIds } }),
        db.collection('vendors').deleteMany({ organizationId: { $in: orgObjectIds } }),
        db.collection('reconciliations').deleteMany({ organizationId: { $in: orgObjectIds } }),
      ]);
    }

    if (createdOrgIds.length > 0) {
      await ActivityLogModel.deleteMany({ organizationId: { $in: createdOrgIds } });
      await NotificationModel.deleteMany({ organizationId: { $in: createdOrgIds } });
      await RefreshTokenModel.deleteMany({ organizationId: { $in: createdOrgIds } });
      await UserModel.deleteMany({ organizationId: { $in: createdOrgIds } });
      await OrganizationModel.deleteMany({ _id: { $in: createdOrgIds } });
    }
    await disconnectDatabase();
  });

  it('returns real zeroed KPIs, 6 monthly buckets, and onboarding activity for a fresh org', async () => {
    const res = await request(app)
      .get('/api/v1/dashboard/overview')
      .set('Authorization', `Bearer ${orgAToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.currency).toBe('INR');
    expect(res.body.data.kpis).toEqual({
      totalInvoices: { count: 0, totalMinor: 0 },
      totalExpenses: { count: 0, totalMinor: 0 },
      pendingPayments: { count: 0, totalMinor: 0 },
      reconciliationIssues: { count: 0 },
    });
    expect(res.body.data.monthlySeries).toHaveLength(6);
    expect(res.body.data.vendorOverview).toEqual([]);
    expect(res.body.data.recentActivity.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.recentActivity[0].action).toBe('ORGANIZATION_CREATED');
  });

  it('aggregates tenant-scoped financial records accurately without leaking other organizations', async () => {
    const db = mongoose.connection.db!;
    const orgAObj = new Types.ObjectId(orgAId);
    const orgBObj = new Types.ObjectId(orgBId);
    const vendorAId = new Types.ObjectId();
    const vendorBId = new Types.ObjectId();
    const now = new Date();

    await db.collection('vendors').insertMany([
      { _id: vendorAId, organizationId: orgAObj, name: 'CloudCorp India', status: 'ACTIVE' },
      { _id: vendorBId, organizationId: orgBObj, name: 'Secret Beta Vendor', status: 'ACTIVE' },
    ]);

    await db.collection('invoices').insertMany([
      {
        organizationId: orgAObj,
        vendorId: vendorAId,
        totalMinor: 250000,
        paidMinor: 100000,
        status: 'PARTIALLY_PAID',
        issueDate: now,
      },
      {
        organizationId: orgBObj,
        vendorId: vendorBId,
        totalMinor: 9999999,
        paidMinor: 0,
        status: 'PENDING',
        issueDate: now,
      },
    ]);

    await db.collection('expenses').insertMany([
      { organizationId: orgAObj, amountMinor: 45000, incurredAt: now },
      { organizationId: orgBObj, amountMinor: 888888, incurredAt: now },
    ]);

    await db.collection('reconciliations').insertMany([
      { organizationId: orgAObj, status: 'MISMATCHED' },
      { organizationId: orgBObj, status: 'MISMATCHED' },
    ]);

    const resA = await request(app)
      .get('/api/v1/dashboard/overview')
      .set('Authorization', `Bearer ${orgAToken}`);

    expect(resA.status).toBe(200);
    expect(resA.body.data.kpis).toEqual({
      totalInvoices: { count: 1, totalMinor: 250000 },
      totalExpenses: { count: 1, totalMinor: 45000 },
      pendingPayments: { count: 1, totalMinor: 150000 },
      reconciliationIssues: { count: 1 },
    });
    expect(resA.body.data.vendorOverview).toHaveLength(1);
    expect(resA.body.data.vendorOverview[0].name).toBe('CloudCorp India');
    expect(resA.body.data.vendorOverview[0].totalSpendMinor).toBe(250000);
  });

  it('lists and marks organization notifications read while isolating across tenants', async () => {
    const listA = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(listA.status).toBe(200);
    expect(listA.body.data.unreadCount).toBe(1);
    const notifAId = listA.body.data.notifications[0].id as string;

    // Org B cannot mark Org A's notification as read
    const crossRead = await request(app)
      .patch(`/api/v1/notifications/${notifAId}/read`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(crossRead.status).toBe(404);

    // Org A marks own notification read
    const markRead = await request(app)
      .patch(`/api/v1/notifications/${notifAId}/read`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(markRead.status).toBe(200);
    expect(markRead.body.data.notification.isRead).toBe(true);

    const listAAfter = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(listAAfter.body.data.unreadCount).toBe(0);
  });
});
