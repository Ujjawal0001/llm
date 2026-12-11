import { Types } from 'mongoose';
import {
  NotificationModel,
  type NotificationDocument,
  type NotificationType,
} from '../models/notification.model.js';
import { AppError } from '../utils/appError.js';

export interface NotificationDto {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  category: string;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
}

function toNotificationDto(doc: NotificationDocument): NotificationDto {
  return {
    id: doc.id,
    title: doc.title,
    message: doc.message,
    type: doc.type,
    category: doc.category,
    isRead: doc.isRead,
    ...(doc.readAt ? { readAt: doc.readAt } : {}),
    createdAt: doc.createdAt,
  };
}

/**
 * Lists organization-scoped notifications ordered newest-first alongside the unread count.
 */
export async function listOrganizationNotifications(
  organizationId: string,
  limit = 20,
): Promise<{ notifications: NotificationDto[]; unreadCount: number }> {
  const orgObjectId = new Types.ObjectId(organizationId);
  const [docs, unreadCount] = await Promise.all([
    NotificationModel.find({ organizationId: orgObjectId })
      .sort({ createdAt: -1 })
      .limit(limit),
    NotificationModel.countDocuments({ organizationId: orgObjectId, isRead: false }),
  ]);

  return {
    notifications: docs.map(toNotificationDto),
    unreadCount,
  };
}

/**
 * Marks a single organization-scoped notification as read.
 */
export async function markNotificationRead(
  organizationId: string,
  notificationId: string,
): Promise<NotificationDto> {
  if (!Types.ObjectId.isValid(notificationId)) {
    throw AppError.badRequest('Invalid notification identifier');
  }

  const updated = await NotificationModel.findOneAndUpdate(
    {
      _id: new Types.ObjectId(notificationId),
      organizationId: new Types.ObjectId(organizationId),
    },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true },
  );

  if (!updated) {
    throw AppError.notFound('Notification not found');
  }

  return toNotificationDto(updated);
}

/**
 * Marks all unread notifications in the authenticated organization as read.
 */
export async function markAllNotificationsRead(organizationId: string): Promise<number> {
  const result = await NotificationModel.updateMany(
    { organizationId: new Types.ObjectId(organizationId), isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
  );
  return result.modifiedCount;
}
