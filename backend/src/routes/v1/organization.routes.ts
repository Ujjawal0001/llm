import { Router } from 'express';
import {
  createMemberController,
  getCurrentOrganizationController,
  listMembersController,
  updateCurrentOrganizationController,
  updateMemberRoleController,
} from '../../controllers/organization.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireRoles } from '../../middleware/rbac.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import {
  createMemberSchema,
  memberIdParamsSchema,
  updateMemberRoleSchema,
  updateOrganizationSchema,
} from '../../validators/organization.validators.js';

export const organizationRouter = Router();

organizationRouter.use(authenticate);

organizationRouter.get('/current', getCurrentOrganizationController);
organizationRouter.patch(
  '/current',
  requireRoles('OWNER', 'ADMIN'),
  validateRequest({ body: updateOrganizationSchema }),
  updateCurrentOrganizationController,
);

organizationRouter.get(
  '/members',
  requireRoles('OWNER', 'ADMIN'),
  listMembersController,
);

organizationRouter.post(
  '/members',
  requireRoles('OWNER', 'ADMIN'),
  validateRequest({ body: createMemberSchema }),
  createMemberController,
);

organizationRouter.patch(
  '/members/:memberId/role',
  requireRoles('OWNER'),
  validateRequest({ params: memberIdParamsSchema, body: updateMemberRoleSchema }),
  updateMemberRoleController,
);
