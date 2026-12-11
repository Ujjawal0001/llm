import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import { MongoClient, ObjectId } from 'mongodb';
import { expect, test } from '@playwright/test';

dotenv.config({ path: path.resolve(__dirname, '../../backend/.env'), quiet: true });

test.describe('Phase 3 — SaaS Dashboard Browser E2E', () => {
  const runId = crypto.randomBytes(4).toString('hex');
  const ownerEmail = `e2e-owner-${runId}@ledgermind-test.com`;
  const memberEmail = `e2e-member-${runId}@ledgermind-test.com`;
  const orgName = `Phase3 E2E Org ${runId}`;
  const updatedOrgName = `Phase3 E2E Updated ${runId}`;

  test.afterAll(async () => {
    const mongoUri = process.env.MONGO_URI;
    if (!mongoUri) {
      return;
    }

    const client = new MongoClient(mongoUri);
    try {
      await client.connect();
      const db = client.db();
      const users = await db
        .collection('users')
        .find({ email: { $in: [ownerEmail, memberEmail] } })
        .toArray();
      const orgIds = Array.from(
        new Set(users.map((u) => u.organizationId).filter(Boolean)),
      ) as ObjectId[];

      if (orgIds.length > 0) {
        await Promise.all([
          db.collection('activity_logs').deleteMany({ organizationId: { $in: orgIds } }),
          db.collection('notifications').deleteMany({ organizationId: { $in: orgIds } }),
          db.collection('refresh_tokens').deleteMany({ organizationId: { $in: orgIds } }),
          db.collection('users').deleteMany({ organizationId: { $in: orgIds } }),
          db.collection('organizations').deleteMany({ _id: { $in: orgIds } }),
        ]);
      }
    } finally {
      await client.close();
    }
  });

  test('redirects unauthenticated users, registers org, renders Recharts & real KPIs, updates settings, handles mobile layout, and logs out cleanly', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const unexpectedConsoleErrors: string[] = [];
    const serverErrors: string[] = [];

    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Browser logs a generic 401 console entry when initial unauthenticated /auth/refresh runs
        if (!text.includes('401 (Unauthorized)')) {
          unexpectedConsoleErrors.push(text);
        }
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Unauthenticated access to / redirects to /login
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole('heading', { name: /Sign in to your workspace/i }),
    ).toBeVisible();

    // 2. Navigate to /register and create a new workspace
    await page.getByRole('link', { name: /Create organization/i }).click();
    await expect(page).toHaveURL(/\/register$/);

    await page.getByLabel(/Business \/ Organization Name/i).fill(orgName);
    await page.getByLabel(/Currency/i).selectOption('INR');
    await page.getByLabel(/Your Full Name/i).fill('E2E Owner');
    await page.getByLabel(/Work Email/i).fill(ownerEmail);
    await page.getByLabel(/^Password$/i).fill('Password123');
    await page.getByRole('button', { name: /Create workspace/i }).click();

    await expect(page).toHaveURL(/\/$/);

    // 3. Verify Dashboard Overview KPI cards, Recharts SVG, Recent Activity & Empty Vendor state
    await expect(page.getByText('Total Invoices')).toBeVisible();
    await expect(page.getByText('Total Expenses')).toBeVisible();
    await expect(page.getByText('Pending Payments')).toBeVisible();
    await expect(page.getByText('Reconciliation Issues')).toBeVisible();
    await expect(page.getByText('0 invoices recorded')).toBeVisible();
    await expect(page.getByText('0 expenses recorded')).toBeVisible();

    // Verify Recharts SVG rendered with positive size
    const chartSvg = page.locator('svg.recharts-surface').first();
    await expect(chartSvg).toBeVisible();
    const chartBox = await chartSvg.boundingBox();
    expect(chartBox).not.toBeNull();
    expect(chartBox!.width).toBeGreaterThan(200);
    expect(chartBox!.height).toBeGreaterThan(100);

    // Verify Recent Activity and Vendor empty state
    await expect(page.getByText(`Created workspace ${orgName} (INR)`)).toBeVisible();
    await expect(page.getByText('No vendors registered yet')).toBeVisible();

    // 4. Verify Notifications popover & Mark as read
    await page.getByRole('button', { name: /Toggle notifications/i }).click();
    await expect(page.getByText('Welcome to LedgerMind')).toBeVisible();
    await page.getByRole('button', { name: /Mark as read/i }).click();
    await expect(page.getByText('0 unread')).toBeVisible();

    // 5. Navigate to Organization Settings & update org + add member
    await page.getByRole('link', { name: 'Organization Settings', exact: true }).click();
    await expect(page).toHaveURL(/\/settings$/);

    await page.getByLabel(/Organization Name/i).fill(updatedOrgName);
    await page.getByRole('button', { name: /Save changes/i }).click();
    await expect(
      page.getByText(/Organization settings updated and synced to MongoDB Atlas/i),
    ).toBeVisible();

    await page.getByPlaceholder('Full name').fill('E2E Member');
    await page.getByPlaceholder('member@company.com').fill(memberEmail);
    await page.getByPlaceholder('Temp password').fill('Password123');
    await page.getByRole('button', { name: /Add member/i }).click();
    await expect(page.getByRole('cell', { name: 'E2E Member' })).toBeVisible();

    // 6. Verify Sidebar navigation to Invoices & Profile
    await page.getByRole('link', { name: /^Invoices/i }).click();
    await expect(page).toHaveURL(/\/invoices$/);
    await expect(page.getByText('Invoices module scheduled for Phase 4')).toBeVisible();

    await page.getByRole('link', { name: /User Profile/i }).click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByText(updatedOrgName).first()).toBeVisible();

    // 7. Verify Tablet (768x1024) & Mobile (375x812) responsive layout + drawer
    await page.setViewportSize({ width: 768, height: 1024 });
    const tabletOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(tabletOverflow).toBe(false);

    await page.setViewportSize({ width: 375, height: 812 });
    const openNavBtn = page.getByRole('button', { name: /Open navigation/i });
    await expect(openNavBtn).toBeVisible();
    await openNavBtn.click();
    await page.getByRole('link', { name: /^Dashboard$/i }).click();
    await expect(page).toHaveURL(/\/$/);

    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);

    // 8. Sign out from mobile drawer & confirm auth redirect persists
    await openNavBtn.click();
    await page.getByRole('button', { name: /Sign out/i }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);

    expect(pageErrors).toEqual([]);
    expect(unexpectedConsoleErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });
});
