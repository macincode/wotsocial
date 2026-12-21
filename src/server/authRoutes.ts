/**
 * Sign-in, sign-out and account security.
 *
 * Login previously returned a bare user object that the browser kept in
 * localStorage and the server never checked again. It now issues a real
 * session token, and every other endpoint requires one.
 */
import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { q, ensureStoreReady } from './store';
import {
  createSession, resolveSession, revokeSession, revokeAllSessionsForUser,
  listSessionsForUser, recordLoginAttempt, isLockedOut, sessionConfig
} from './sessions';
import { bearerToken, requireUser, requireRole, clientIp, audit } from './authMiddleware';
import { createNotification } from './notifications';
import { asyncHandler, badRequest, HttpError, requireParam } from './http';
import { randomId } from './crypto';

const router = Router();

/** Long enough to resist guessing without being unusable. */
const MIN_PASSWORD_LENGTH = 12;
const MAX_PHOTO_CHARS = 200_000;
const TEAM_ROLES = ['admin', 'reviewer', 'editor', 'viewer'] as const;

const assessPassword = (password: string): string | null => {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(re => re.test(password)).length;
  if (classes < 3) {
    return 'Mix at least three of: lowercase, uppercase, numbers, symbols.';
  }
  if (/^(.)\1+$/.test(password)) return 'That password is a single repeated character.';
  return null;
};

const publicUser = (row: any) => ({
  uid: row.id,
  email: row.email,
  displayName: row.name,
  role: row.role || 'user',
  organization: row.organization || '',
  photoURL: row.photo_url || ''
});

const loadUserRow = async (id: string) => {
  const rows = await q<any>('SELECT * FROM users WHERE id = $1 LIMIT 1', [id]);
  return rows[0] || null;
};

const temporaryPassword = () => `Tmp-${crypto.randomBytes(9).toString('base64url')}9a`;

const assertTeamRole = (role: string) => {
  if (!TEAM_ROLES.includes(role as typeof TEAM_ROLES[number])) {
    throw badRequest('Role must be admin, reviewer, editor, or viewer.');
  }
};

const activeAdminCount = async () => {
  const rows = await q<any>(
    `SELECT id FROM users WHERE role = 'admin' AND (disabled IS NULL OR disabled = '0')`
  );
  return rows.length;
};

/* ------------------------------------------------------------------ */
/* Sign in                                                             */
/* ------------------------------------------------------------------ */

router.post('/login', asyncHandler(async (req: Request, res: Response) => {
  await ensureStoreReady();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const ip = clientIp(req);

  if (!email || !password) throw badRequest('Enter your email and password.');

  const lock = await isLockedOut(email);
  if (lock.locked) {
    const lockedUsers = await q<any>('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [email]);
    if (lockedUsers[0]?.id) {
      await createNotification({
        userId: lockedUsers[0].id,
        type: 'auth.lockout',
        severity: 'warning',
        title: 'Sign-in temporarily locked',
        message: `Too many failed sign-in attempts from ${ip || 'unknown IP'}.`,
        link: '/profile',
        dedupeKey: `lockout:${lockedUsers[0].id}:${new Date().toISOString().slice(0, 13)}`
      });
    }
    throw new HttpError(
      429,
      `Too many failed sign-in attempts. Try again in ${lock.retryAfterMinutes} minute${lock.retryAfterMinutes === 1 ? '' : 's'}.`,
      { code: 'LOCKED_OUT', retryAfterMinutes: lock.retryAfterMinutes }
    );
  }

  const rows = await q<any>('SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1', [email]);
  const user = rows[0];

  // Hash even when the user is unknown, so a missing account and a wrong
  // password take the same time and cannot be told apart by timing.
  const hash = user?.password_hash || '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinv';
  const ok = await bcrypt.compare(password, hash);

  if (!user || !ok) {
    await recordLoginAttempt(email, ip, false);
    throw new HttpError(401, 'That email and password do not match.', { code: 'BAD_CREDENTIALS' });
  }

  if (user.disabled === '1') {
    throw new HttpError(403, 'This account has been deactivated.', { code: 'ACCOUNT_DISABLED' });
  }

  await recordLoginAttempt(email, ip, true);

  const { token, expiresAt } = await createSession(
    { id: user.id, email: user.email, name: user.name, role: user.role || 'user' },
    { userAgent: req.header('user-agent') || '', ip }
  );

  req.user = { id: user.id, email: user.email, name: user.name, role: user.role || 'user' };
  audit(req, { action: 'auth.login', targetType: 'user', targetId: user.id });

  res.json({
    success: true,
    token,
    expiresAt,
    // `mustChangePassword` is set on accounts still using a generated
    // first-boot credential; the UI keeps nagging until it is cleared.
    mustChangePassword: user.must_change_password === '1',
    user: publicUser(user)
  });
}));

/* ------------------------------------------------------------------ */
/* Session lifecycle                                                   */
/* ------------------------------------------------------------------ */

/** Lets the client confirm a stored token is still good on page load. */
router.get('/session', asyncHandler(async (req: Request, res: Response) => {
  const user = requireUser(req);
  await ensureStoreReady();
  const row = await loadUserRow(user.id);
  if (!row) throw new HttpError(401, 'Your session has expired or was signed out. Sign in again.', { code: 'SESSION_INVALID' });
  res.json({
    user: publicUser(row),
    mustChangePassword: row.must_change_password === '1'
  });
}));

/** Succeeds even for a token that is already invalid — signing out should
 *  never fail and leave a client believing it is still signed in. */
router.post('/logout', asyncHandler(async (req: Request, res: Response) => {
  const token = bearerToken(req);
  if (token) {
    const session = await resolveSession(token);
    if (session) {
      await revokeSession(session.id);
      req.user = session.user;
      audit(req, { action: 'auth.logout', targetType: 'session', targetId: session.id });
    }
  }
  res.json({ success: true });
}));

router.get('/sessions', asyncHandler(async (req: Request, res: Response) => {
  const user = requireUser(req);
  const sessions = await listSessionsForUser(user.id);
  res.json({
    sessions: sessions.map(s => ({
      id: s.id,
      current: s.id === req.sessionId,
      userAgent: s.user_agent,
      ip: s.ip,
      createdAt: s.created_at,
      lastSeenAt: s.last_seen_at,
      expiresAt: s.expires_at,
      revoked: s.revoked === '1'
    })),
    policy: sessionConfig
  });
}));

router.post('/sessions/revoke-all', asyncHandler(async (req: Request, res: Response) => {
  const user = requireUser(req);
  const count = await revokeAllSessionsForUser(user.id);
  audit(req, { action: 'auth.revoke_all_sessions', targetType: 'user', targetId: user.id, detail: { count } });
  res.json({
    success: true,
    revoked: count,
    message: `Signed out of ${count} session${count === 1 ? '' : 's'}. You will need to sign in again.`
  });
}));

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

router.patch('/profile', asyncHandler(async (req: Request, res: Response) => {
  const user = requireUser(req);
  await ensureStoreReady();

  const displayName = String(req.body?.displayName ?? '').trim();
  const organization = String(req.body?.organization ?? '').trim();
  const photoURL = req.body?.photoURL == null ? null : String(req.body.photoURL);

  if (!displayName) throw badRequest('Enter a display name.');
  if (displayName.length > 120) throw badRequest('Display name must be 120 characters or fewer.');
  if (organization.length > 160) throw badRequest('Organization must be 160 characters or fewer.');
  if (photoURL && photoURL.length > MAX_PHOTO_CHARS) {
    throw badRequest('That photo is too large. Use a smaller image.');
  }

  const current = await loadUserRow(user.id);
  if (!current) throw new HttpError(404, 'Account not found.');

  await q(
    `UPDATE users SET name = $1, organization = $2, photo_url = $3 WHERE id = $4`,
    [displayName, organization, photoURL == null ? (current.photo_url || '') : photoURL, user.id]
  );

  const updated = await loadUserRow(user.id);
  req.user = { id: user.id, email: user.email, name: displayName, role: user.role };
  audit(req, { action: 'auth.profile_update', targetType: 'user', targetId: user.id });

  res.json({ success: true, user: publicUser(updated) });
}));

/* ------------------------------------------------------------------ */
/* Password                                                            */
/* ------------------------------------------------------------------ */

router.post('/change-password', asyncHandler(async (req: Request, res: Response) => {
  const user = requireUser(req);
  await ensureStoreReady();

  const currentPassword = requireParam(req.body?.currentPassword, 'currentPassword');
  const newPassword = String(req.body?.newPassword || '');

  const complaint = assessPassword(newPassword);
  if (complaint) throw badRequest(complaint);
  if (currentPassword === newPassword) throw badRequest('The new password must differ from the current one.');

  const rows = await q<any>('SELECT password_hash FROM users WHERE id = $1', [user.id]);
  if (!rows.length) throw new HttpError(404, 'Account not found.');

  const ok = await bcrypt.compare(currentPassword, rows[0].password_hash);
  if (!ok) throw new HttpError(401, 'Your current password is not correct.');

  await q(
    `UPDATE users SET password_hash = $1, must_change_password = '0' WHERE id = $2`,
    [await bcrypt.hash(newPassword, 12), user.id]
  );

  // A password change invalidates every other session, which is the point of
  // changing it after a suspected compromise.
  await revokeAllSessionsForUser(user.id);
  const { token, expiresAt } = await createSession(user, {
    userAgent: req.header('user-agent') || '',
    ip: clientIp(req)
  });

  audit(req, { action: 'auth.change_password', targetType: 'user', targetId: user.id });

  await createNotification({
    userId: user.id,
    type: 'auth.password_changed',
    severity: 'info',
    title: 'Password changed',
    message: 'Your password was updated and all other active sessions were signed out.',
    link: '/profile'
  });

  const updated = await loadUserRow(user.id);
  res.json({
    success: true,
    token,
    expiresAt,
    mustChangePassword: false,
    user: updated ? publicUser(updated) : undefined,
    message: 'Password changed. All other sessions have been signed out.'
  });
}));

router.get('/password-policy', (_req: Request, res: Response) => {
  res.json({
    minLength: MIN_PASSWORD_LENGTH,
    requirement: 'At least three of: lowercase, uppercase, numbers, symbols.',
    lockout: {
      maxAttempts: sessionConfig.maxFailedAttempts,
      windowMinutes: sessionConfig.lockoutWindowMinutes
    }
  });
});

/* ------------------------------------------------------------------ */
/* Team                                                                */
/* ------------------------------------------------------------------ */

router.get('/users', requireRole('admin'), asyncHandler(async (_req: Request, res: Response) => {
  await ensureStoreReady();
  const rows = await q<any>(
    `SELECT id, email, name, role, disabled, must_change_password, created_at
       FROM users ORDER BY created_at ASC`
  );
  res.json({
    users: rows.map(row => ({
      id: row.id,
      email: row.email,
      displayName: row.name,
      role: row.role || 'user',
      disabled: row.disabled === '1',
      mustChangePassword: row.must_change_password === '1',
      createdAt: row.created_at
    }))
  });
}));

router.post('/users', requireRole('admin'), asyncHandler(async (req: Request, res: Response) => {
  const actor = requireUser(req);
  await ensureStoreReady();

  const email = String(req.body?.email || '').trim().toLowerCase();
  const displayName = String(req.body?.displayName || '').trim();
  const role = String(req.body?.role || 'editor').trim();

  if (!email || !email.includes('@')) throw badRequest('Enter a valid email address.');
  if (!displayName) throw badRequest('Enter a display name.');
  assertTeamRole(role);

  const existing = await q<any>('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [email]);
  if (existing.length) throw badRequest('That email already has an account.');

  const password = temporaryPassword();
  const complaint = assessPassword(password);
  if (complaint) throw new HttpError(500, 'Could not generate a temporary password.');

  const id = randomId('user');
  await q(
    `INSERT INTO users (id, email, password_hash, name, role, must_change_password, organization, photo_url, disabled)
     VALUES ($1,$2,$3,$4,$5,'1','','','0')`,
    [id, email, await bcrypt.hash(password, 12), displayName, role]
  );

  audit(req, { action: 'auth.user_invite', targetType: 'user', targetId: id, detail: { email, role, invitedBy: actor.email } });

  res.json({
    success: true,
    user: { id, email, displayName, role, disabled: false, mustChangePassword: true },
    temporaryPassword: password,
    message: 'Share this temporary password once. The new user must change it at first sign-in.'
  });
}));

router.patch('/users/:id', requireRole('admin'), asyncHandler(async (req: Request, res: Response) => {
  const actor = requireUser(req);
  await ensureStoreReady();

  const target = await loadUserRow(req.params.id);
  if (!target) throw new HttpError(404, 'That account does not exist.');

  const nextRole = req.body?.role == null ? target.role : String(req.body.role).trim();
  const nextDisabled = req.body?.disabled == null ? target.disabled === '1' : Boolean(req.body.disabled);

  if (req.body?.role != null) assertTeamRole(nextRole);

  const losingAdmin =
    target.role === 'admin' &&
    target.disabled !== '1' &&
    (nextRole !== 'admin' || nextDisabled);

  if (losingAdmin && (await activeAdminCount()) <= 1) {
    throw badRequest('Keep at least one active admin account.');
  }
  if (target.id === actor.id && nextDisabled) {
    throw badRequest('You cannot deactivate your own account.');
  }

  await q(
    `UPDATE users SET role = $1, disabled = $2 WHERE id = $3`,
    [nextRole, nextDisabled ? '1' : '0', target.id]
  );

  if (nextDisabled) await revokeAllSessionsForUser(target.id);

  audit(req, {
    action: nextDisabled ? 'auth.user_disable' : 'auth.user_update',
    targetType: 'user',
    targetId: target.id,
    detail: { role: nextRole, disabled: nextDisabled }
  });

  const updated = await loadUserRow(target.id);
  res.json({
    success: true,
    user: {
      id: updated.id,
      email: updated.email,
      displayName: updated.name,
      role: updated.role,
      disabled: updated.disabled === '1',
      mustChangePassword: updated.must_change_password === '1'
    }
  });
}));

/* ------------------------------------------------------------------ */
/* Audit trail                                                         */
/* ------------------------------------------------------------------ */

router.get('/audit', asyncHandler(async (req: Request, res: Response) => {
  const user = requireUser(req);
  await ensureStoreReady();

  const action = String(req.query.action || '').trim();
  const actor = String(req.query.actor || '').trim();
  const brandId = String(req.query.brandId || '').trim();
  const from = String(req.query.from || '').trim();
  const to = String(req.query.to || '').trim();

  const clauses: string[] = [];
  const params: any[] = [];

  if (user.role !== 'admin') {
    clauses.push(`user_id = $${params.length + 1}`);
    params.push(user.id);
  }
  if (action) {
    clauses.push(`action = $${params.length + 1}`);
    params.push(action);
  }
  if (actor) {
    clauses.push(`actor = $${params.length + 1}`);
    params.push(actor);
  }
  if (brandId) {
    clauses.push(`brand_id = $${params.length + 1}`);
    params.push(brandId);
  }
  if (from) {
    clauses.push(`created_at >= $${params.length + 1}`);
    params.push(from);
  }
  if (to) {
    clauses.push(`created_at <= $${params.length + 1}`);
    params.push(to);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = await q<any>(`SELECT * FROM audit_log ${where} ORDER BY created_at DESC LIMIT 200`, params);

  res.json({
    entries: rows.map(r => ({
      id: r.id, actor: r.actor, action: r.action,
      targetType: r.target_type, targetId: r.target_id,
      brandId: r.brand_id, ip: r.ip, createdAt: r.created_at
    })),
    scope: user.role === 'admin' ? 'workspace' : 'self'
  });
}));

export default router;
