import pino from 'pino';

const isTest = process.env.NODE_ENV === 'test';
const level = isTest
  ? process.env.TEST_LOG_LEVEL || 'silent'
  : process.env.LOG_LEVEL || 'info';

/**
 * Application-wide structured JSON logger with automatic redaction of sensitive fields.
 */
export const logger = pino({
  level,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.tokenHash',
      '*.refreshToken',
      '*.MONGO_URI',
      '*.JWT_ACCESS_SECRET',
      '*.GEMINI_API_KEY',
      '*.CLOUDINARY_API_SECRET',
    ],
    censor: '[REDACTED]',
  },
  base: {
    service: 'ledgermind-backend',
  },
});
