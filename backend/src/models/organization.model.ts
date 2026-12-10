import mongoose, { type Document, type Model, Schema } from 'mongoose';

export const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export interface IOrganization {
  name: string;
  slug: string;
  currency: SupportedCurrency;
  gstin?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrganizationDocument extends IOrganization, Document {}

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const organizationSchema = new Schema<OrganizationDocument>(
  {
    name: {
      type: String,
      required: [true, 'Organization name is required'],
      trim: true,
      minlength: [2, 'Organization name must be at least 2 characters'],
      maxlength: [120, 'Organization name cannot exceed 120 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Organization slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      minlength: [2, 'Organization slug must be at least 2 characters'],
      maxlength: [80, 'Organization slug cannot exceed 80 characters'],
      match: [SLUG_REGEX, 'Organization slug must contain lowercase letters, numbers, and hyphens only'],
    },
    currency: {
      type: String,
      enum: {
        values: SUPPORTED_CURRENCIES,
        message: 'Unsupported currency code',
      },
      default: 'INR',
      required: true,
    },
    gstin: {
      type: String,
      trim: true,
      uppercase: true,
      validate: {
        validator: (value: string | undefined) => !value || GSTIN_REGEX.test(value),
        message: 'GSTIN must be a valid 15-character Indian GSTIN',
      },
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'organizations',
  },
);

export const OrganizationModel: Model<OrganizationDocument> =
  (mongoose.models.Organization as Model<OrganizationDocument> | undefined) ??
  mongoose.model<OrganizationDocument>('Organization', organizationSchema);
