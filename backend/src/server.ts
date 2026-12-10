import type { Server } from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { getEnv } from './config/env.js';
import { logger } from './config/logger.js';

async function startServer(): Promise<void> {
  const env = getEnv();

  await connectDatabase(env.MONGO_URI);

  const app = createApp();
  const server: Server = app.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, env: env.NODE_ENV },
      'LedgerMind backend server is listening',
    );
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutdown signal received, closing server');
    server.close(async (closeErr) => {
      if (closeErr) {
        logger.error({ err: closeErr }, 'Error closing HTTP server');
        process.exit(1);
      }

      try {
        await disconnectDatabase();
        process.exit(0);
      } catch (dbErr) {
        logger.error({ err: dbErr }, 'Error disconnecting from MongoDB Atlas');
        process.exit(1);
      }
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startServer().catch((err: unknown) => {
  logger.error({ err }, 'Failed to start LedgerMind backend');
  process.exit(1);
});
