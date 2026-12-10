import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  loginController,
  logoutController,
  meController,
  refreshController,
  registerController,
} from '../../controllers/auth.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { loginSchema, registerSchema } from '../../validators/auth.validators.js';

export const authRouter = Router();

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts, please try again later',
    },
  },
});

authRouter.post(
  '/register',
  authRateLimiter,
  validateRequest({ body: registerSchema }),
  registerController,
);

authRouter.post(
  '/login',
  authRateLimiter,
  validateRequest({ body: loginSchema }),
  loginController,
);

authRouter.post('/refresh', authRateLimiter, refreshController);
authRouter.post('/logout', logoutController);
authRouter.get('/me', authenticate, meController);
