import { z } from 'zod';
import { SUPPORTED_CURRENCIES } from '../models/organization.model.js';

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const passwordPolicySchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password cannot exceed 128 characters')
  .refine((val) => /[A-Z]/.test(val), 'Password must include at least one uppercase letter')
  .refine((val) => /[a-z]/.test(val), 'Password must include at least one lowercase letter')
  .refine((val) => /[0-9]/.test(val), 'Password must include at least one number');

export const registerSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(2, 'Organization name must be at least 2 characters')
    .max(120, 'Organization name cannot exceed 120 characters'),
  organizationSlug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, 'Organization slug must be at least 2 characters')
    .max(80, 'Organization slug cannot exceed 80 characters')
    .regex(SLUG_REGEX, 'Organization slug must contain lowercase letters, numbers, and hyphens only')
    .optional(),
  currency: z.enum(SUPPORTED_CURRENCIES).default('INR'),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .optional()
    .transform((val) => (val === '' ? undefined : val))
    .refine((val) => !val || GSTIN_REGEX.test(val), 'GSTIN must be a valid 15-character Indian GSTIN'),
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name cannot exceed 100 characters'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address')
    .max(254, 'Email cannot exceed 254 characters'),
  password: passwordPolicySchema,
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address')
    .max(254),
  password: z.string().min(1, 'Password is required').max(128),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
