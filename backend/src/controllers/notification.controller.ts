import type { NextFunction, Request, Response } from 'express';
import { getTenantContext } from '../middleware/rbac.middleware.js';
import {
  listOrganizationNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service.js';

export async function listNotificationsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { organizationId } = getTenantContext(req);
    const result = await listOrganizationNotifications(organizationId);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function markNotificationReadController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { organizationId } = getTenantContext(req);
    const notificationId = req.params.notificationId ?? '';
    const notification = await markNotificationRead(organizationId, notificationId);
    res.status(200).json({
      success: true,
      data: { notification },
    });
  } catch (error) {
    next(error);
  }
}

export async function markAllNotificationsReadController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { organizationId } = getTenantContext(req);
    const modifiedCount = await markAllNotificationsRead(organizationId);
    res.status(200).json({
      success: true,
      data: { modifiedCount },
    });
  } catch (error) {
    next(error);
  }
}
