import type { NextFunction, Request, Response } from 'express';
import { getTenantContext } from '../middleware/rbac.middleware.js';
import {
  createOrganizationMember,
  getCurrentOrganization,
  listOrganizationMembers,
  updateCurrentOrganization,
  updateOrganizationMemberRole,
} from '../services/organization.service.js';
import type {
  CreateMemberInput,
  UpdateMemberRoleInput,
  UpdateOrganizationInput,
} from '../validators/organization.validators.js';

export async function getCurrentOrganizationController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { organizationId } = getTenantContext(req);
    const organization = await getCurrentOrganization(organizationId);
    res.status(200).json({
      success: true,
      data: { organization },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateCurrentOrganizationController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { organizationId } = getTenantContext(req);
    const organization = await updateCurrentOrganization(
      organizationId,
      req.body as UpdateOrganizationInput,
    );
    res.status(200).json({
      success: true,
      data: { organization },
    });
  } catch (error) {
    next(error);
  }
}

export async function listMembersController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { organizationId } = getTenantContext(req);
    const members = await listOrganizationMembers(organizationId);
    res.status(200).json({
      success: true,
      data: { members },
    });
  } catch (error) {
    next(error);
  }
}

export async function createMemberController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { organizationId } = getTenantContext(req);
    const member = await createOrganizationMember(
      organizationId,
      req.body as CreateMemberInput,
    );
    res.status(201).json({
      success: true,
      data: { member },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMemberRoleController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { organizationId, userId } = getTenantContext(req);
    const memberId = req.params.memberId ?? '';
    const member = await updateOrganizationMemberRole(
      organizationId,
      memberId,
      userId,
      req.body as UpdateMemberRoleInput,
    );
    res.status(200).json({
      success: true,
      data: { member },
    });
  } catch (error) {
    next(error);
  }
}
