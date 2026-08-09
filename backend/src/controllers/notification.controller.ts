import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { ok, paginated, parsePagination } from '../utils/response';
import { ApiError } from '../utils/ApiError';

export const listNotifications = asyncHandler(async (req: Request, res: Response) => {
  const { page, pageSize, skip } = parsePagination(req.query as Record<string, unknown>);
  const unreadOnly = req.query.unreadOnly === 'true';

  const where = { userId: req.user!.id, ...(unreadOnly ? { isRead: false } : {}) };

  const [items, total] = await prisma.$transaction([
    prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
    prisma.notification.count({ where }),
  ]);

  paginated(res, items, { page, pageSize, total });
});

export const getUnreadCount = asyncHandler(async (req: Request, res: Response) => {
  const count = await prisma.notification.count({ where: { userId: req.user!.id, isRead: false } });
  ok(res, { count });
});

export const markAsRead = asyncHandler(async (req: Request, res: Response) => {
  const notification = await prisma.notification.findUnique({ where: { id: req.params.id } });
  if (!notification || notification.userId !== req.user!.id) {
    throw ApiError.notFound('Notification not found');
  }

  const updated = await prisma.notification.update({ where: { id: req.params.id }, data: { isRead: true } });
  ok(res, updated);
});

export const markAllAsRead = asyncHandler(async (req: Request, res: Response) => {
  await prisma.notification.updateMany({ where: { userId: req.user!.id, isRead: false }, data: { isRead: true } });
  ok(res, { message: 'All notifications marked as read' });
});
