import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { OrganizationModel } from '../../src/models/organization.model.js';
import { RefreshTokenModel } from '../../src/models/refreshToken.model.js';
import { UserModel } from '../../src/models/user.model.js';

describe('Mongoose model schema validation', () => {
  it('validates Organization schema fields', () => {
    const validOrg = new OrganizationModel({
      name: 'Acme Financials Pvt Ltd',
      slug: 'acme-financials',
      currency: 'INR',
      gstin: '27AAPFU0939F1ZV',
    });
    expect(validOrg.validateSync()).toBeUndefined();

    const invalidOrg = new OrganizationModel({
      name: 'A',
      slug: 'Invalid Slug!',
      currency: 'JPY',
      gstin: 'BADGSTIN',
    });
    const err = invalidOrg.validateSync();
    expect(err).toBeDefined();
    expect(err?.errors.name).toBeDefined();
    expect(err?.errors.slug).toBeDefined();
    expect(err?.errors.currency).toBeDefined();
    expect(err?.errors.gstin).toBeDefined();
  });

  it('validates User schema fields', () => {
    const validUser = new UserModel({
      organizationId: new mongoose.Types.ObjectId(),
      name: 'Riya Sharma',
      email: 'riya@acme.com',
      passwordHash: '$2a$12$abcdefghijklmnopqrstuvwx1234567890abcdef',
      role: 'OWNER',
    });
    expect(validUser.validateSync()).toBeUndefined();

    const invalidUser = new UserModel({
      name: 'R',
      email: 'not-an-email',
      passwordHash: 'short',
      role: 'SUPERADMIN',
    });
    const err = invalidUser.validateSync();
    expect(err).toBeDefined();
    expect(err?.errors.organizationId).toBeDefined();
    expect(err?.errors.name).toBeDefined();
    expect(err?.errors.email).toBeDefined();
    expect(err?.errors.passwordHash).toBeDefined();
    expect(err?.errors.role).toBeDefined();
  });

  it('validates RefreshToken schema fields', () => {
    const validToken = new RefreshTokenModel({
      userId: new mongoose.Types.ObjectId(),
      organizationId: new mongoose.Types.ObjectId(),
      tokenHash: 'a'.repeat(64),
      familyId: 'family-uuid-1234',
      expiresAt: new Date(Date.now() + 86400_000),
    });
    expect(validToken.validateSync()).toBeUndefined();

    const invalidToken = new RefreshTokenModel({
      tokenHash: 'too-short',
    });
    const err = invalidToken.validateSync();
    expect(err).toBeDefined();
    expect(err?.errors.userId).toBeDefined();
    expect(err?.errors.organizationId).toBeDefined();
    expect(err?.errors.tokenHash).toBeDefined();
    expect(err?.errors.familyId).toBeDefined();
    expect(err?.errors.expiresAt).toBeDefined();
  });
});
