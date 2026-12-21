/**
 * Manual social tokens for publishing.
 *
 * Instagram and Meta Ads already have OAuth/connect flows. Integrations still
 * collected Twitter, LinkedIn, Facebook and Instagram tokens into the browser,
 * while the server publisher never read them. These routes put those tokens
 * in the encrypted per-brand vault and return only a masked preview.
 */
import { Router, Request, Response } from 'express';
import {
  upsertConnection, getConnection, deleteConnection, toPublicConnection,
  markConnectionError, markConnectionVerified, Platform
} from './store';
import { graphGet, MetaApiError } from './graphClient';
import { asyncHandler, badRequest, requireParam, currentUserId } from './http';
import { requireOwnedBrand, audit, assertCanWrite } from './authMiddleware';

const router = Router();

const SOCIAL_PLATFORMS = ['twitter', 'linkedin', 'facebook_page', 'instagram'] as const;
type SocialPlatform = typeof SOCIAL_PLATFORMS[number];

const isSocialPlatform = (value: string): value is SocialPlatform =>
  (SOCIAL_PLATFORMS as readonly string[]).includes(value);

const platformLabel = (platform: SocialPlatform) =>
  platform === 'facebook_page' ? 'Facebook' : platform === 'instagram' ? 'Instagram'
    : platform === 'twitter' ? 'Twitter' : 'LinkedIn';

async function probe(platform: SocialPlatform, token: string, metadata: Record<string, any>) {
  if (platform === 'twitter') {
    const res = await fetch('https://api.twitter.com/2/users/me', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw badRequest(body?.detail || body?.title || `Twitter returned HTTP ${res.status}`);
    return {
      externalId: String(body?.data?.id || 'twitter'),
      name: body?.data?.name || 'Twitter',
      username: body?.data?.username
    };
  }

  if (platform === 'linkedin') {
    const res = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw badRequest(body?.message || `LinkedIn returned HTTP ${res.status}`);
    const urn = metadata.personUrn || body?.sub;
    return {
      externalId: String(urn || 'linkedin'),
      name: body?.name || 'LinkedIn',
      username: body?.email
    };
  }

  const path = platform === 'instagram' && metadata.instagramAccountId
    ? String(metadata.instagramAccountId)
    : 'me';
  const { data } = await graphGet<any>(path, token, {
    fields: platform === 'instagram' ? 'id,username,name' : 'id,name'
  });
  return {
    externalId: String(data?.id || platform),
    name: data?.name || platformLabel(platform),
    username: data?.username
  };
}

router.get('/connections', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const connections = [];
  for (const platform of SOCIAL_PLATFORMS) {
    const conn = await getConnection(brandId, platform);
    connections.push({
      platform,
      connected: Boolean(conn),
      connection: conn ? toPublicConnection(conn) : null
    });
  }
  res.json({ connections });
}));

router.post('/connections', asyncHandler(async (req: Request, res: Response) => {
  assertCanWrite(req);
  const userId = currentUserId(req);
  const brandId = await requireOwnedBrand(req);
  const platform = String(req.body?.platform || '');
  if (!isSocialPlatform(platform)) throw badRequest('Choose Twitter, LinkedIn, Facebook, or Instagram.');

  const accessToken = requireParam(req.body.accessToken, 'accessToken');
  const metadata: Record<string, any> = {};
  if (req.body.accessSecret) metadata.accessSecret = String(req.body.accessSecret);
  if (req.body.personUrn) metadata.personUrn = String(req.body.personUrn).replace(/^urn:li:person:/, '');
  if (req.body.pageId) metadata.pageId = String(req.body.pageId);
  if (req.body.instagramAccountId) metadata.instagramAccountId = String(req.body.instagramAccountId);

  const identity = {
    externalId: String(req.body.externalId || req.body.pageId || req.body.instagramAccountId || metadata.personUrn || platform),
    name: platformLabel(platform),
    username: undefined as string | undefined
  };

  const connection = await upsertConnection({
    userId,
    brandId,
    platform,
    externalId: identity.externalId,
    name: identity.name,
    username: identity.username,
    accessToken,
    metadata
  });

  audit(req, { action: 'social.connect', targetType: 'connection', targetId: connection.id, brandId, detail: { platform } });
  res.json({ success: true, connection: toPublicConnection(connection) });
}));

router.post('/connections/:platform/test', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const platform = String(req.params.platform || '');
  if (!isSocialPlatform(platform)) throw badRequest('Unknown platform.');

  const conn = await getConnection(brandId, platform);
  if (!conn) throw badRequest(`No ${platformLabel(platform)} token is stored for this brand.`);

  try {
    const identity = await probe(platform, conn.accessToken, conn.metadata || {});
    await markConnectionVerified(conn.id);
    res.json({ success: true, ok: true, identity });
  } catch (err: any) {
    const message = err instanceof MetaApiError ? err.toClientMessage() : (err?.message || 'Connection test failed.');
    await markConnectionError(conn.id, message);
    throw badRequest(message);
  }
}));

router.delete('/connections/:platform', asyncHandler(async (req: Request, res: Response) => {
  assertCanWrite(req);
  const brandId = await requireOwnedBrand(req);
  const platform = String(req.params.platform || '');
  if (!isSocialPlatform(platform)) throw badRequest('Unknown platform.');
  await deleteConnection(brandId, platform as Platform);
  audit(req, { action: 'social.disconnect', targetType: 'connection', brandId, detail: { platform } });
  res.json({ success: true });
}));

export default router;
