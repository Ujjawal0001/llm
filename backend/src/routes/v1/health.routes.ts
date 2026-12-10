import { Router } from 'express';
import { checkDatabaseHealth } from '../../config/db.js';
import { getEnv } from '../../config/env.js';

export const healthRouter = Router();

/**
 * Health check endpoint verifying service uptime and MongoDB Atlas connectivity.
 */
healthRouter.get('/', async (_req, res, next) => {
  try {
    const env = getEnv();
    const database = await checkDatabaseHealth();
    const statusCode = database.connected ? 200 : 503;

    res.status(statusCode).json({
      success: database.connected,
      data: {
        status: database.connected ? 'ok' : 'degraded',
        service: 'ledgermind-backend',
        environment: env.NODE_ENV,
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
        database,
      },
    });
  } catch (error) {
    next(error);
  }
});
