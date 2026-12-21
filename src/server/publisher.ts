/**
 * Server-side publishing for scheduled posts.
 *
 * The browser-side publisher cannot run on a schedule, and the tokens it uses
 * live in localStorage. This publishes from the server using the encrypted
 * platform connections, so a post scheduled for 3am actually goes out.
 */
import { graphGet, graphPost, MetaApiError } from './graphClient';
import { getConnection, q, ensureStoreReady, timestamp } from './store';
import { assertPublishable } from './governance';
import { createNotification } from './notifications';
import { logger } from './logging';
import { HttpError } from './http';

export interface PublishOutcome {
  platform: string;
  ok: boolean;
  remoteId?: string;
  permalink?: string;
  error?: string;
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Tunable so the test suite does not spend most of its time waiting. */
const CONTAINER_POLL_MS = Number(process.env.IG_CONTAINER_POLL_MS || 5_000);

/** Media must be fetchable by the platform, not a data URL or a localhost URL. */
const assertFetchable = (url: string | undefined, platform: string): string => {
  if (!url) throw new Error(`${platform} requires media, and this post has none.`);
  if (url.startsWith('data:') || url.startsWith('blob:')) {
    throw new Error(
      `${platform} fetches media from a URL and cannot read an embedded asset. ` +
      'Re-save the media so it is hosted, then reschedule.'
    );
  }
  if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/i.test(url)) {
    throw new Error(
      `${platform} cannot reach ${url}. Configure S3_BUCKET so media is served from a public URL.`
    );
  }
  return url;
};

/**
 * Instagram's two-phase publish, same as the interactive path: create a
 * container, wait for it to finish processing, then publish.
 */
const publishInstagram = async (brandId: string, post: any): Promise<PublishOutcome> => {
  const conn = await getConnection(brandId, 'instagram');
  if (!conn) return { platform: 'instagram', ok: false, error: 'No Instagram account is connected for this brand.' };

  const isVideo = post.media_type === 'video';
  const mediaUrl = assertFetchable(post.media_url, 'Instagram');

  const { data: container } = await graphPost<any>(`${conn.externalId}/media`, conn.accessToken,
    isVideo
      ? { media_type: 'REELS', video_url: mediaUrl, caption: post.content }
      : { image_url: mediaUrl, caption: post.content }
  );

  // Video needs transcoding; publishing before it finishes silently fails.
  const deadline = Date.now() + (isVideo ? 300_000 : 60_000);
  while (Date.now() < deadline) {
    const { data: status } = await graphGet<any>(container.id, conn.accessToken, { fields: 'status_code,status' });
    if (status?.status_code === 'FINISHED') break;
    if (status?.status_code === 'ERROR') {
      throw new Error(`Instagram could not process the media: ${status?.status || 'container returned ERROR'}`);
    }
    await sleep(CONTAINER_POLL_MS);
  }

  const { data: published } = await graphPost<any>(`${conn.externalId}/media_publish`, conn.accessToken, {
    creation_id: container.id
  });

  let permalink = '';
  try {
    const { data } = await graphGet<any>(published.id, conn.accessToken, { fields: 'permalink' });
    permalink = data?.permalink || '';
  } catch { /* a nicety, not a failure */ }

  return { platform: 'instagram', ok: true, remoteId: published.id, permalink };
};

/** Publishes to the Facebook Page behind the brand's Meta connection. */
const publishFacebook = async (brandId: string, post: any): Promise<PublishOutcome> => {
  const pageConn = await getConnection(brandId, 'facebook_page');
  const conn = pageConn || (await getConnection(brandId, 'meta_ads')) || (await getConnection(brandId, 'instagram'));
  const pageId = pageConn?.externalId || conn?.metadata?.pageId;
  if (!conn || !pageId) {
    return { platform: 'facebook', ok: false, error: 'No Facebook Page is linked to this brand.' };
  }

  const hasMedia = Boolean(post.media_url) && post.media_type !== 'none';
  const data = hasMedia
    ? await graphPost<any>(`${pageId}/photos`, conn.accessToken, {
        url: assertFetchable(post.media_url, 'Facebook'),
        caption: post.content
      })
    : await graphPost<any>(`${pageId}/feed`, conn.accessToken, { message: post.content });

  return { platform: 'facebook', ok: true, remoteId: data.data?.id || data.data?.post_id };
};

/** Brand vault first, then the workspace env var used before Integrations wrote tokens. */
const publishTwitter = async (brandId: string, post: any): Promise<PublishOutcome> => {
  const conn = await getConnection(brandId, 'twitter');
  const token = conn?.accessToken || process.env.TWITTER_API_KEY;
  if (!token) return { platform: 'twitter', ok: false, error: 'No Twitter token is stored for this brand.' };

  const res = await fetch('https://api.twitter.com/2/tweets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ text: post.content })
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.detail || body?.title || `Twitter returned HTTP ${res.status}`);
  return { platform: 'twitter', ok: true, remoteId: body?.data?.id };
};

const publishLinkedIn = async (brandId: string, post: any): Promise<PublishOutcome> => {
  const conn = await getConnection(brandId, 'linkedin');
  const token = conn?.accessToken || process.env.LINKEDIN_ACCESS_TOKEN;
  const urn = conn?.metadata?.personUrn || conn?.externalId || process.env.LINKEDIN_PERSON_URN;
  if (!token || !urn) {
    return { platform: 'linkedin', ok: false, error: 'No LinkedIn token and person URN are stored for this brand.' };
  }

  const res = await fetch('https://api.linkedin.com/v2/ugcPosts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'X-Restli-Protocol-Version': '2.0.0'
    },
    body: JSON.stringify({
      author: `urn:li:person:${urn}`,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: { text: post.content },
          shareMediaCategory: 'NONE'
        }
      },
      visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' }
    })
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.message || `LinkedIn returned HTTP ${res.status}`);
  return { platform: 'linkedin', ok: true, remoteId: body?.id };
};

const publishOne = async (brandId: string, platform: string, post: any): Promise<PublishOutcome> => {
  const name = platform.toLowerCase();
  try {
    if (name.includes('instagram')) return await publishInstagram(brandId, post);
    if (name.includes('facebook')) return await publishFacebook(brandId, post);
    if (name.includes('twitter') || name === 'x') return await publishTwitter(brandId, post);
    if (name.includes('linkedin')) return await publishLinkedIn(brandId, post);
    return { platform: name, ok: false, error: `${platform} is not supported for scheduled publishing.` };
  } catch (err: any) {
    return {
      platform: name,
      ok: false,
      error: err instanceof MetaApiError ? err.toClientMessage() : (err?.message || String(err))
    };
  }
};

const platformsOf = (post: any): string[] => {
  try {
    const platforms = typeof post.platforms === 'string' ? JSON.parse(post.platforms || '[]') : (post.platforms || []);
    return platforms.length ? platforms : ['instagram'];
  } catch {
    return ['instagram'];
  }
};

const deliverPost = async (post: any): Promise<PublishOutcome[]> => {
  const outcomes: PublishOutcome[] = [];
  for (const platform of platformsOf(post)) {
    outcomes.push(await publishOne(post.brand_id, platform, post));
  }
  return outcomes;
};

const finishPublish = async (post: any, outcomes: PublishOutcome[], scheduled: boolean) => {
  const anySucceeded = outcomes.some(o => o.ok);
  const errors = outcomes.filter(o => !o.ok).map(o => `${o.platform}: ${o.error}`).join(' | ');

  await q(
    `UPDATE posts SET status = $1, updated_at = $2 WHERE id = $3`,
    [anySucceeded ? 'published' : 'failed', timestamp(), post.id]
  );

  const succeededPlatforms = outcomes.filter(o => o.ok).map(o => o.platform);
  await createNotification({
    brandId: post.brand_id,
    type: anySucceeded ? 'post.published' : 'post.failed',
    severity: anySucceeded && !errors ? 'success' : anySucceeded ? 'warning' : 'error',
    title: anySucceeded
      ? `${scheduled ? 'Scheduled post' : 'Post'} published (${succeededPlatforms.join(', ')})`
      : scheduled ? 'Scheduled post failed to publish' : 'Post failed to publish',
    message: errors || String(post.content || '').slice(0, 140) || 'Post published.',
    link: '/schedule',
    metadata: { postId: post.id, platforms: succeededPlatforms }
  });

  if (errors) logger.error(`Post ${post.id}: ${errors}`);
  return { anySucceeded, errors };
};

/**
 * Publishes one post immediately, used by Scheduler "Publish Now".
 *
 * Approval is checked before the claim so a blocked post stays in its current
 * status instead of being marked failed by a button click.
 */
export const publishPostNow = async (postId: string): Promise<{
  postId: string;
  brandId: string;
  status: string;
  outcomes: PublishOutcome[];
}> => {
  await ensureStoreReady();
  const rows = await q<any>(`SELECT * FROM posts WHERE id = $1`, [postId]);
  const post = rows[0];
  if (!post) throw new HttpError(404, 'That post does not exist.');
  if (post.status === 'published' || post.status === 'publishing') {
    throw new HttpError(409, 'That post has already gone out.');
  }

  await assertPublishable(post);

  await q(
    `UPDATE posts SET status = 'publishing', updated_at = $1 WHERE id = $2 AND status = $3`,
    [timestamp(), post.id, post.status]
  );
  const claimed = await q<any>(`SELECT status FROM posts WHERE id = $1`, [post.id]);
  if (claimed[0]?.status !== 'publishing') {
    throw new HttpError(409, 'That post is already being published.');
  }

  const outcomes = await deliverPost(post);
  const { anySucceeded } = await finishPublish(post, outcomes, false);
  return {
    postId: post.id,
    brandId: post.brand_id,
    status: anySucceeded ? 'published' : 'failed',
    outcomes
  };
};

/**
 * Publishes everything that is due.
 *
 * A post is claimed before it is sent, so two overlapping cron runs cannot
 * publish the same thing twice — the window between "due" and "sent" is the
 * whole risk here, and double-posting is the failure users notice.
 */
export const publishDuePosts = async (options: { limit?: number } = {}): Promise<{
  considered: number;
  published: number;
  failed: number;
  results: { postId: string; brandId: string; outcomes: PublishOutcome[] }[];
}> => {
  await ensureStoreReady();
  const now = timestamp();
  const limit = options.limit ?? 25;

  const due = await q<any>(
    `SELECT * FROM posts
      WHERE status = 'scheduled' AND scheduled_time IS NOT NULL AND scheduled_time <= $1
      ORDER BY scheduled_time ASC`,
    [now]
  );
  const batch = due.slice(0, limit);

  const results: { postId: string; brandId: string; outcomes: PublishOutcome[] }[] = [];
  let published = 0;
  let failed = 0;

  for (const post of batch) {
    // Claim it first. If another run already moved it on, skip.
    const claim = await q<any>(
      `UPDATE posts SET status = 'publishing', updated_at = $1 WHERE id = $2 AND status = 'scheduled'`,
      [timestamp(), post.id]
    );
    const stillScheduled = await q<any>(`SELECT status FROM posts WHERE id = $1`, [post.id]);
    if (stillScheduled[0]?.status !== 'publishing') continue;

    // Approval is enforced here, not only in the interface: a post can reach
    // the scheduler through the API or an agent without ever being reviewed.
    try {
      await assertPublishable(post);
    } catch (err: any) {
      await q(`UPDATE posts SET status = 'failed', updated_at = $1 WHERE id = $2`, [timestamp(), post.id]);
      failed++;
      const errMsg = err?.message || 'Not approved for publishing.';
      results.push({
        postId: post.id,
        brandId: post.brand_id,
        outcomes: [{ platform: 'approval', ok: false, error: errMsg }]
      });
      await createNotification({
        brandId: post.brand_id,
        type: 'post.failed',
        severity: 'error',
        title: 'Scheduled post blocked or failed',
        message: errMsg,
        link: '/schedule',
        metadata: { postId: post.id }
      });
      continue;
    }

    const outcomes = await deliverPost(post);
    const { anySucceeded } = await finishPublish(post, outcomes, true);

    if (anySucceeded) published++; else failed++;
    results.push({ postId: post.id, brandId: post.brand_id, outcomes });
  }

  return { considered: due.length, published, failed, results };
};
