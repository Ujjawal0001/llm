import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const LOCAL_HOST_PATTERN = /^mongodb(?:\+srv)?:\/\/(?:[^/@]+@)?(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?(?:\/|\?|$)/i;

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGO_URI: z
    .string({ required_error: 'MONGO_URI is required' })
    .trim()
    .min(1, 'MONGO_URI cannot be empty')
    .refine(
      (uri) => uri.startsWith('mongodb+srv://') || uri.startsWith('mongodb://'),
      'MONGO_URI must start with mongodb+srv:// or mongodb://',
    )
    .refine(
      (uri) => !LOCAL_HOST_PATTERN.test(uri),
      'MONGO_URI must point to an online MongoDB Atlas cluster, not localhost',
    ),
  JWT_ACCESS_SECRET: z
    .string({ required_error: 'JWT_ACCESS_SECRET is required' })
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters long'),
  JWT_ACCESS_EXPIRES_IN: z.string().trim().min(1).default('15m'),
  REFRESH_TOKEN_EXPIRES_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  FRONTEND_URL: z
    .string({ required_error: 'FRONTEND_URL is required' })
    .trim()
    .url('FRONTEND_URL must be a valid URL'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  GEMINI_API_KEY: z.string().trim().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().trim().optional(),
  CLOUDINARY_API_KEY: z.string().trim().optional(),
  CLOUDINARY_API_SECRET: z.string().trim().optional(),
});

export type EnvConfig = z.infer<typeof envSchema>;

/**
 * Validates and parses an environment record against the backend configuration schema.
 * Throws a descriptive error listing every invalid or missing variable.
 */
export function parseEnv(rawEnv: NodeJS.ProcessEnv): EnvConfig {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return result.data;
}

let cachedEnv: EnvConfig | null = null;

/**
 * Returns the validated process environment configuration (cached after first parse).
 */
export function getEnv(): EnvConfig {
  if (!cachedEnv) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}

/**
 * Clears the cached environment configuration (intended for test isolation).
 */
export function resetEnvCache(): void {
  cachedEnv = null;
}
