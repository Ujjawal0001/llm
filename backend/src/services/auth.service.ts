import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { getEnv } from '../config/env.js';
import { ActivityLogModel } from '../models/activityLog.model.js';
import { NotificationModel } from '../models/notification.model.js';
import { OrganizationModel, type OrganizationDocument } from '../models/organization.model.js';
import { RefreshTokenModel } from '../models/refreshToken.model.js';
import { UserModel, type UserDocument, type UserRole } from '../models/user.model.js';
import type { AuthContext } from '../types/auth.js';
import { AppError } from '../utils/appError.js';
import {
  generateRefreshToken,
  hashPassword,
  hashRefreshToken,
  signAccessToken,
  verifyPassword,
} from '../utils/authTokens.js';
import type { LoginInput, RegisterInput } from '../validators/auth.validators.js';

export interface ClientMetadata {
  userAgent?: string;
  ipAddress?: string;
}

export interface SafeUserDto {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
}

export interface SafeOrganizationDto {
  id: string;
  name: string;
  slug: string;
  currency: string;
  gstin?: string;
  isActive: boolean;
  createdAt: Date;
}

export interface AuthSessionResult {
  accessToken: string;
  rawRefreshToken: string;
  user: SafeUserDto;
  organization: SafeOrganizationDto;
}

export function toSafeUser(user: UserDocument): SafeUserDto {
  return {
    id: user.id,
    organizationId: user.organizationId.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    ...(user.lastLoginAt ? { lastLoginAt: user.lastLoginAt } : {}),
    createdAt: user.createdAt,
  };
}

export function toSafeOrganization(org: OrganizationDocument): SafeOrganizationDto {
  return {
    id: org.id,
    name: org.name,
    slug: org.slug,
    currency: org.currency,
    ...(org.gstin ? { gstin: org.gstin } : {}),
    isActive: org.isActive,
    createdAt: org.createdAt,
  };
}

function slugifyName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base.length >= 2 ? base : `org-${crypto.randomBytes(3).toString('hex')}`;
}

async function resolveUniqueOrgSlug(
  organizationName: string,
  requestedSlug?: string,
): Promise<string> {
  if (requestedSlug) {
    const existing = await OrganizationModel.exists({ slug: requestedSlug });
    if (existing) {
      throw AppError.conflict('Organization slug is already in use');
    }
    return requestedSlug;
  }

  const baseSlug = slugifyName(organizationName);
  const existing = await OrganizationModel.exists({ slug: baseSlug });
  if (!existing) {
    return baseSlug;
  }

  return `${baseSlug.slice(0, 70)}-${crypto.randomBytes(3).toString('hex')}`;
}

async function createRefreshTokenRecord(
  userId: mongoose.Types.ObjectId,
  organizationId: mongoose.Types.ObjectId,
  familyId: string,
  meta: ClientMetadata,
  session?: mongoose.ClientSession,
): Promise<{ rawToken: string; tokenHash: string }> {
  const env = getEnv();
  const { rawToken, tokenHash } = generateRefreshToken();
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

  await RefreshTokenModel.create(
    [
      {
        userId,
        organizationId,
        tokenHash,
        familyId,
        expiresAt,
        ...(meta.userAgent ? { userAgent: meta.userAgent.slice(0, 512) } : {}),
        ...(meta.ipAddress ? { ipAddress: meta.ipAddress.slice(0, 64) } : {}),
      },
    ],
    session ? { session } : undefined,
  );

  return { rawToken, tokenHash };
}

/**
 * Registers a new business organization and its initial OWNER account inside a transaction,
 * returning an access token and rotated HTTP-only refresh token.
 */
export async function registerOrganizationAndOwner(
  input: RegisterInput,
  meta: ClientMetadata,
): Promise<AuthSessionResult> {
  const existingUser = await UserModel.exists({ email: input.email });
  if (existingUser) {
    throw AppError.conflict('An account with this email already exists');
  }

  const slug = await resolveUniqueOrgSlug(input.organizationName, input.organizationSlug);
  const passwordHash = await hashPassword(input.password);
  const familyId = crypto.randomUUID();

  const session = await mongoose.startSession();
  try {
    let createdOrg: OrganizationDocument | null = null;
    let createdUser: UserDocument | null = null;
    let rawRefreshToken = '';

    await session.withTransaction(async () => {
      const [org] = await OrganizationModel.create(
        [
          {
            name: input.organizationName,
            slug,
            currency: input.currency,
            ...(input.gstin ? { gstin: input.gstin } : {}),
          },
        ],
        { session },
      );

      if (!org) {
        throw AppError.internal('Failed to create organization');
      }

      const [user] = await UserModel.create(
        [
          {
            organizationId: org._id,
            name: input.name,
            email: input.email,
            passwordHash,
            role: 'OWNER',
            lastLoginAt: new Date(),
          },
        ],
        { session },
      );

      if (!user) {
        throw AppError.internal('Failed to create owner account');
      }

      const tokenPair = await createRefreshTokenRecord(
        user._id as mongoose.Types.ObjectId,
        org._id as mongoose.Types.ObjectId,
        familyId,
        meta,
        session,
      );

      await ActivityLogModel.create(
        [
          {
            organizationId: org._id,
            actorUserId: user._id,
            actorName: user.name,
            action: 'ORGANIZATION_CREATED',
            resourceType: 'Organization',
            resourceId: org.id,
            summary: `Created workspace ${org.name} (${org.currency})`,
          },
        ],
        { session },
      );

      await NotificationModel.create(
        [
          {
            organizationId: org._id,
            title: 'Welcome to LedgerMind',
            message: `${org.name} workspace is active. Configure organization settings or add team members to get started.`,
            type: 'SUCCESS',
            category: 'ONBOARDING',
          },
        ],
        { session },
      );

      createdOrg = org;
      createdUser = user;
      rawRefreshToken = tokenPair.rawToken;
    });

    if (!createdOrg || !createdUser) {
      throw AppError.internal('Registration transaction did not complete');
    }

    const orgDoc = createdOrg as OrganizationDocument;
    const userDoc = createdUser as UserDocument;
    const accessToken = signAccessToken({
      userId: userDoc.id,
      organizationId: orgDoc.id,
      role: userDoc.role,
    });

    return {
      accessToken,
      rawRefreshToken,
      user: toSafeUser(userDoc),
      organization: toSafeOrganization(orgDoc),
    };
  } finally {
    await session.endSession();
  }
}

/**
 * Authenticates an existing user with email and password and issues a new token session.
 */
export async function loginUser(
  input: LoginInput,
  meta: ClientMetadata,
): Promise<AuthSessionResult> {
  const user = await UserModel.findOne({ email: input.email }).select('+passwordHash');
  if (!user || !user.isActive) {
    throw AppError.unauthorized('Invalid email or password');
  }

  const isPasswordValid = await verifyPassword(input.password, user.passwordHash);
  if (!isPasswordValid) {
    throw AppError.unauthorized('Invalid email or password');
  }

  const organization = await OrganizationModel.findById(user.organizationId);
  if (!organization || !organization.isActive) {
    throw AppError.forbidden('Organization account is inactive');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const familyId = crypto.randomUUID();
  const { rawToken } = await createRefreshTokenRecord(
    user._id as mongoose.Types.ObjectId,
    organization._id as mongoose.Types.ObjectId,
    familyId,
    meta,
  );

  const accessToken = signAccessToken({
    userId: user.id,
    organizationId: organization.id,
    role: user.role,
  });

  return {
    accessToken,
    rawRefreshToken: rawToken,
    user: toSafeUser(user),
    organization: toSafeOrganization(organization),
  };
}

/**
 * Rotates a valid HTTP-only refresh token and revokes the entire token family
 * if token reuse (replay attack) is detected.
 */
export async function rotateRefreshToken(
  rawToken: string | undefined,
  meta: ClientMetadata,
): Promise<AuthSessionResult> {
  if (!rawToken) {
    throw AppError.unauthorized('Refresh token is required');
  }

  const tokenHash = hashRefreshToken(rawToken);
  const existingToken = await RefreshTokenModel.findOne({ tokenHash });
  if (!existingToken) {
    throw AppError.unauthorized('Invalid refresh token');
  }

  if (existingToken.revokedAt !== null) {
    await RefreshTokenModel.updateMany(
      { familyId: existingToken.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    throw AppError.unauthorized('Refresh token reuse detected. Please log in again.');
  }

  if (existingToken.expiresAt <= new Date()) {
    existingToken.revokedAt = new Date();
    await existingToken.save();
    throw AppError.unauthorized('Refresh token has expired');
  }

  const [user, organization] = await Promise.all([
    UserModel.findOne({
      _id: existingToken.userId,
      organizationId: existingToken.organizationId,
    }),
    OrganizationModel.findById(existingToken.organizationId),
  ]);

  if (!user || !user.isActive || !organization || !organization.isActive) {
    throw AppError.unauthorized('Account or organization is inactive');
  }

  const env = getEnv();
  const nextPair = generateRefreshToken();
  const rotated = await RefreshTokenModel.findOneAndUpdate(
    { _id: existingToken._id, revokedAt: null },
    {
      $set: {
        revokedAt: new Date(),
        replacedByTokenHash: nextPair.tokenHash,
      },
    },
    { new: true },
  );

  if (!rotated) {
    await RefreshTokenModel.updateMany(
      { familyId: existingToken.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    throw AppError.unauthorized('Refresh token reuse detected. Please log in again.');
  }

  await RefreshTokenModel.create({
    userId: user._id,
    organizationId: organization._id,
    tokenHash: nextPair.tokenHash,
    familyId: existingToken.familyId,
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000),
    ...(meta.userAgent ? { userAgent: meta.userAgent.slice(0, 512) } : {}),
    ...(meta.ipAddress ? { ipAddress: meta.ipAddress.slice(0, 64) } : {}),
  });

  const accessToken = signAccessToken({
    userId: user.id,
    organizationId: organization.id,
    role: user.role,
  });

  return {
    accessToken,
    rawRefreshToken: nextPair.rawToken,
    user: toSafeUser(user),
    organization: toSafeOrganization(organization),
  };
}

/**
 * Revokes the active refresh token family on logout.
 */
export async function logoutUser(rawToken: string | undefined): Promise<void> {
  if (!rawToken) {
    return;
  }

  const tokenHash = hashRefreshToken(rawToken);
  const existingToken = await RefreshTokenModel.findOne({ tokenHash });
  if (!existingToken) {
    return;
  }

  await RefreshTokenModel.updateMany(
    { familyId: existingToken.familyId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}

/**
 * Retrieves the authenticated user's profile and organization scoped by JWT identity.
 */
export async function getUserProfile(auth: AuthContext): Promise<{
  user: SafeUserDto;
  organization: SafeOrganizationDto;
}> {
  const [user, organization] = await Promise.all([
    UserModel.findOne({ _id: auth.userId, organizationId: auth.organizationId }),
    OrganizationModel.findById(auth.organizationId),
  ]);

  if (!user || !user.isActive || !organization || !organization.isActive) {
    throw AppError.unauthorized('Authenticated account not found');
  }

  return {
    user: toSafeUser(user),
    organization: toSafeOrganization(organization),
  };
}
