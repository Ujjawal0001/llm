import mongoose from 'mongoose';
import { logger } from './logger.js';

const READY_STATE_LABELS: Record<number, string> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export interface DatabaseHealth {
  connected: boolean;
  readyState: number;
  state: string;
  latencyMs?: number;
}

let listenersAttached = false;

function attachConnectionListeners(): void {
  if (listenersAttached) {
    return;
  }
  listenersAttached = true;

  mongoose.connection.on('error', (err) => {
    logger.error({ err }, 'MongoDB connection error');
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB connection disconnected');
  });
}

/**
 * Establishes a Mongoose connection to the configured MongoDB Atlas cluster.
 */
export async function connectDatabase(mongoUri: string): Promise<typeof mongoose> {
  attachConnectionListeners();

  mongoose.set('strictQuery', true);

  const connection = await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    maxPoolSize: 10,
  });

  logger.info(
    {
      host: connection.connection.host,
      database: connection.connection.name,
    },
    'Connected to MongoDB Atlas',
  );

  return connection;
}

/**
 * Gracefully closes the active Mongoose connection.
 */
export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB Atlas');
  }
}

/**
 * Checks Mongoose connection state and executes an admin ping when connected.
 */
export async function checkDatabaseHealth(): Promise<DatabaseHealth> {
  const readyState = mongoose.connection.readyState;
  const state = READY_STATE_LABELS[readyState] ?? 'unknown';

  if (readyState !== 1 || !mongoose.connection.db) {
    return {
      connected: false,
      readyState,
      state,
    };
  }

  const startedAt = performance.now();
  await mongoose.connection.db.admin().ping();
  const latencyMs = Math.round((performance.now() - startedAt) * 100) / 100;

  return {
    connected: true,
    readyState,
    state,
    latencyMs,
  };
}
