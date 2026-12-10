import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { errorHandler, notFoundHandler } from '../../src/middleware/error.middleware.js';
import { validateRequest } from '../../src/middleware/validate.middleware.js';
import { AppError } from '../../src/utils/appError.js';

function createTestApp() {
  const app = express();
  app.use(express.json());

  app.post(
    '/items',
    validateRequest({
      body: z.object({
        name: z.string().min(2),
        amount: z.number().int().positive(),
      }),
    }),
    (req, res) => {
      res.status(201).json({ success: true, data: req.body });
    },
  );

  app.get('/app-error', (_req, _res, next) => {
    next(AppError.conflict('Duplicate item detected', { field: 'code' }));
  });

  app.get('/unexpected-error', (_req, _res, next) => {
    next(new Error('Internal secret database string'));
  });

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

describe('Request validation and centralized error handling', () => {
  const app = createTestApp();

  it('passes valid request bodies and strips unknown fields', async () => {
    const res = await request(app)
      .post('/items')
      .send({ name: 'Paper', amount: 100, extraField: 'ignored' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      success: true,
      data: { name: 'Paper', amount: 100 },
    });
  });

  it('returns 400 VALIDATION_ERROR on invalid Zod payload', async () => {
    const res = await request(app)
      .post('/items')
      .send({ name: 'A', amount: -5 });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
  });

  it('formats AppError cleanly', async () => {
    const res = await request(app).get('/app-error');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'CONFLICT',
        message: 'Duplicate item detected',
        details: { field: 'code' },
      },
    });
  });

  it('hides unexpected error internals behind 500 INTERNAL_ERROR', async () => {
    const res = await request(app).get('/unexpected-error');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
      },
    });
  });

  it('returns 404 NOT_FOUND for unknown routes', async () => {
    const res = await request(app).get('/non-existent-route');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
