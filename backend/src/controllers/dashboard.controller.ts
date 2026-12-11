import type { NextFunction, Request, Response } from 'express';
import { getTenantContext } from '../middleware/rbac.middleware.js';
import { getDashboardOverview } from '../services/dashboard.service.js';

export async function getDashboardOverviewController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { organizationId } = getTenantContext(req);
    const overview = await getDashboardOverview(organizationId);
    res.status(200).json({
      success: true,
      data: overview,
    });
  } catch (error) {
    next(error);
  }
}
