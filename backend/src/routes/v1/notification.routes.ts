import { Router } from 'express';
import {
  listNotificationsController,
  markAllNotificationsReadController,
  markNotificationReadController,
} from '../../controllers/notification.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';

export const notificationRouter = Router();

notificationRouter.use(authenticate);
notificationRouter.get('/', listNotificationsController);
notificationRouter.post('/read-all', markAllNotificationsReadController);
notificationRouter.patch('/:notificationId/read', markNotificationReadController);
