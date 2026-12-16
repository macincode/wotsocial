/**
 * In-app notification inbox endpoints.
 */
import { Router, Request, Response } from 'express';
import { asyncHandler, notFound, requireParam } from './http';
import { assertOwnsBrand, requireUser } from './authMiddleware';
import {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead
} from './notifications';

const router = Router();

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const user = requireUser(req);
  const brandId = typeof req.query.brandId === 'string' && req.query.brandId.trim()
    ? await assertOwnsBrand(req, req.query.brandId.trim())
    : undefined;
  const unreadOnly = req.query.unreadOnly === 'true' || req.query.unreadOnly === '1';
  const status = typeof req.query.status === 'string' ? (req.query.status as any) : undefined;
  const severity = typeof req.query.severity === 'string' ? (req.query.severity as any) : undefined;
  const category = typeof req.query.category === 'string' ? (req.query.category as any) : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const days = req.query.days ? Number(req.query.days) : undefined;
  const limit = req.query.limit ? Number(req.query.limit) : undefined;
  const offset = req.query.offset ? Number(req.query.offset) : undefined;

  const result = await listNotifications(user, {
    brandId,
    unreadOnly,
    status,
    severity,
    category,
    search,
    days,
    limit,
    offset
  });
  res.json(result);
}));

router.post('/read-all', asyncHandler(async (req: Request, res: Response) => {
  const user = requireUser(req);
  const rawBrandId = String(req.body?.brandId || req.query.brandId || '').trim();
  const brandId = rawBrandId ? await assertOwnsBrand(req, rawBrandId) : undefined;

  const updated = await markAllNotificationsRead(user, brandId);
  res.json({ success: true, updated });
}));

router.post('/:id/read', asyncHandler(async (req: Request, res: Response) => {
  const user = requireUser(req);
  const id = requireParam(req.params.id, 'id');

  const notification = await markNotificationRead(user, id);
  if (!notification) throw notFound('Notification not found.');

  res.json({ success: true, notification });
}));

export default router;
