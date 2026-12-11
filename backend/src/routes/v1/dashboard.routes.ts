import { Router } from 'express';
import { getDashboardOverviewController } from '../../controllers/dashboard.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';

export const dashboardRouter = Router();

dashboardRouter.use(authenticate);
dashboardRouter.get('/overview', getDashboardOverviewController);
