import { ActivityLogModel } from '../models/activityLog.model.js';
import { OrganizationModel } from '../models/organization.model.js';
import { UserModel } from '../models/user.model.js';
import { AppError } from '../utils/appError.js';
import { hashPassword } from '../utils/authTokens.js';
import type {
  CreateMemberInput,
  UpdateMemberRoleInput,
  UpdateOrganizationInput,
} from '../validators/organization.validators.js';
import {
  toSafeOrganization,
  toSafeUser,
  type SafeOrganizationDto,
  type SafeUserDto,
} from './auth.service.js';

/**
 * Fetches the authenticated user's organization by JWT organizationId.
 */
export async function getCurrentOrganization(
  organizationId: string,
): Promise<SafeOrganizationDto> {
  const org = await OrganizationModel.findById(organizationId);
  if (!org) {
    throw AppError.notFound('Organization not found');
  }
  return toSafeOrganization(org);
}

/**
 * Updates mutable settings on the authenticated user's organization.
 */
export async function updateCurrentOrganization(
  organizationId: string,
  input: UpdateOrganizationInput,
): Promise<SafeOrganizationDto> {
  const org = await OrganizationModel.findByIdAndUpdate(
    organizationId,
    {
      $set: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.currency !== undefined ? { currency: input.currency } : {}),
        ...(input.gstin !== undefined ? { gstin: input.gstin } : {}),
      },
    },
    { new: true, runValidators: true },
  );

  if (!org) {
    throw AppError.notFound('Organization not found');
  }

  await ActivityLogModel.create({
    organizationId: org._id,
    actorName: 'Organization Admin',
    action: 'ORGANIZATION_UPDATED',
    resourceType: 'Organization',
    resourceId: org.id,
    summary: `Updated organization settings for ${org.name}`,
  });

  return toSafeOrganization(org);
}

/**
 * Lists all users belonging strictly to the authenticated organization.
 */
export async function listOrganizationMembers(
  organizationId: string,
): Promise<SafeUserDto[]> {
  const members = await UserModel.find({ organizationId }).sort({ createdAt: -1 });
  return members.map(toSafeUser);
}

/**
 * Creates a new member user inside the authenticated user's organization.
 * Organization scope is strictly enforced from the verified JWT context.
 */
export async function createOrganizationMember(
  organizationId: string,
  input: CreateMemberInput,
): Promise<SafeUserDto> {
  const existingUser = await UserModel.exists({ email: input.email });
  if (existingUser) {
    throw AppError.conflict('A user with this email already exists');
  }

  const passwordHash = await hashPassword(input.password);
  const member = await UserModel.create({
    organizationId,
    name: input.name,
    email: input.email,
    passwordHash,
    role: input.role,
  });

  await ActivityLogModel.create({
    organizationId: member.organizationId,
    actorName: 'Organization Admin',
    action: 'MEMBER_ADDED',
    resourceType: 'User',
    resourceId: member.id,
    summary: `Added ${member.name} (${member.role}) to workspace`,
  });

  return toSafeUser(member);
}

/**
 * Updates a member's role within the authenticated user's organization.
 * Cross-organization IDs return 404 to prevent tenant enumeration.
 */
export async function updateOrganizationMemberRole(
  organizationId: string,
  memberId: string,
  actorUserId: string,
  input: UpdateMemberRoleInput,
): Promise<SafeUserDto> {
  if (memberId === actorUserId) {
    throw AppError.badRequest('You cannot change your own role');
  }

  const target = await UserModel.findOne({ _id: memberId, organizationId });
  if (!target) {
    throw AppError.notFound('Organization member not found');
  }

  if (target.role === 'OWNER') {
    throw AppError.forbidden('Owner role cannot be reassigned via this endpoint');
  }

  target.role = input.role;
  await target.save();

  return toSafeUser(target);
}
