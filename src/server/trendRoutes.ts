/**
 * Saved Trends Vault.
 *
 * Trends used to live in the browser's localStorage, so they vanished with
 * site data and never followed the user to another device. They are now rows
 * scoped to the signed-in user and the brand they were saved against.
 */
import { Router, Request, Response } from 'express';
import { saveRow, selectRows, q, ensureStoreReady, timestamp } from './store';
import { asyncHandler, badRequest, notFound, requireParam, currentUserId } from './http';
import { requireOwnedBrand, assertOwnsBrand, audit } from './authMiddleware';
import { randomId } from './crypto';

const router = Router();

const TREND_TYPES = new Set(['trend', 'news', 'holiday', 'topic']);

const rowToTrend = (row: any) => ({
  id: row.id,
  brandId: row.brand_id,
  title: row.title,
  description: row.description,
  type: row.type,
  category: row.category || undefined,
  savedAt: row.saved_at
});

const normalizeType = (value: unknown) => {
  const type = String(value || 'trend').trim().toLowerCase();
  if (!TREND_TYPES.has(type)) {
    throw badRequest('Trend type must be trend, news, holiday or topic.');
  }
  return type;
};

const ownedTrend = async (req: Request, id: string) => {
  await ensureStoreReady();
  const rows = await selectRows<any>('saved_trends', 'id = $1', [id]);
  if (!rows.length) throw notFound('That saved trend does not exist.');

  const trend = rows[0];
  if (trend.user_id !== currentUserId(req)) throw notFound('That saved trend does not exist.');
  await assertOwnsBrand(req, String(trend.brand_id || ''));
  return trend;
};

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const rows = await selectRows<any>(
    'saved_trends',
    'brand_id = $1 AND user_id = $2',
    [brandId, currentUserId(req)],
    'ORDER BY saved_at DESC LIMIT 500'
  );
  res.json({ trends: rows.map(rowToTrend) });
}));

router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const userId = currentUserId(req);
  const title = String(req.body?.title || '').trim().slice(0, 200);
  const description = String(req.body?.description || '').trim().slice(0, 4000);
  if (!title) throw badRequest('`title` is required.');
  if (!description) throw badRequest('`description` is required.');

  const type = normalizeType(req.body?.type);
  const category = req.body?.category != null ? String(req.body.category).trim().slice(0, 80) : '';

  const existing = await selectRows<any>(
    'saved_trends',
    'brand_id = $1 AND user_id = $2 AND LOWER(title) = LOWER($3)',
    [brandId, userId, title]
  );
  if (existing[0]) {
    res.json({ success: true, trend: rowToTrend(existing[0]), duplicate: true });
    return;
  }

  const id = randomId('trend');
  const savedAt = timestamp();
  await saveRow('saved_trends', {
    id,
    user_id: userId,
    brand_id: brandId,
    title,
    description,
    type,
    category,
    saved_at: savedAt
  });

  audit(req, { action: 'trends.save', targetType: 'trend', targetId: id, brandId, detail: { title, type } });
  res.json({
    success: true,
    trend: { id, brandId, title, description, type, category: category || undefined, savedAt },
    duplicate: false
  });
}));

router.patch('/:id', asyncHandler(async (req: Request, res: Response) => {
  const trend = await ownedTrend(req, req.params.id);
  const title = req.body?.title !== undefined
    ? String(req.body.title || '').trim().slice(0, 200)
    : trend.title;
  const description = req.body?.description !== undefined
    ? String(req.body.description || '').trim().slice(0, 4000)
    : trend.description;
  if (!title) throw badRequest('`title` is required.');
  if (!description) throw badRequest('`description` is required.');

  const type = req.body?.type !== undefined ? normalizeType(req.body.type) : trend.type;
  const category = req.body?.category !== undefined
    ? String(req.body.category || '').trim().slice(0, 80)
    : (trend.category || '');

  await q(
    'UPDATE saved_trends SET title = $1, description = $2, type = $3, category = $4 WHERE id = $5',
    [title, description, type, category, trend.id]
  );

  audit(req, {
    action: 'trends.update', targetType: 'trend', targetId: trend.id, brandId: trend.brand_id
  });
  res.json({
    success: true,
    trend: rowToTrend({ ...trend, title, description, type, category })
  });
}));

router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  const trend = await ownedTrend(req, requireParam(req.params.id, 'id'));
  await q('DELETE FROM saved_trends WHERE id = $1', [trend.id]);
  audit(req, {
    action: 'trends.delete', targetType: 'trend', targetId: trend.id, brandId: trend.brand_id
  });
  res.json({ success: true });
}));

export default router;
