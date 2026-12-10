import { z } from 'zod';
import { SUPPORTED_CURRENCIES } from '../models/organization.model.js';
import { passwordPolicySchema } from './auth.validators.js';

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

export const updateOrganizationSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(120, 'Organization name cannot exceed 120 characters')
      .optional(),
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .optional()
      .transform((val) => (val === '' ? undefined : val))
      .refine((val) => !val || GSTIN_REGEX.test(val), 'GSTIN must be a valid 15-character Indian GSTIN'),
  })
  .refine(
    (data) => data.name !== undefined || data.currency !== undefined || data.gstin !== undefined,
    { message: 'At least one organization field must be provided for update' },
  );

export const createMemberSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Member name must be at least 2 characters')
    .max(100, 'Member name cannot exceed 100 characters'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address')
    .max(254),
  password: passwordPolicySchema,
  role: z.enum(['ADMIN', 'MEMBER']).default('MEMBER'),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(['ADMIN', 'MEMBER']),
});

export const memberIdParamsSchema = z.object({
  memberId: z.string().regex(OBJECT_ID_REGEX, 'Invalid member identifier'),
});

export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type CreateMemberInput = z.infer<typeof createMemberSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
