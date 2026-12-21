import { auth, User } from '../auth';
import { authFetch } from '../apiClient';

const readError = async (res: Response, fallback: string) => {
  const body = await res.json().catch(() => ({} as { error?: string }));
  throw new Error(body?.error || fallback);
};

export interface PasswordPolicy {
  minLength: number;
  requirement: string;
}

export interface ActiveSession {
  id: string;
  current: boolean;
  userAgent: string;
  ip: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  revoked: boolean;
}

export interface TeamUser {
  id: string;
  email: string;
  displayName: string;
  role: string;
  disabled: boolean;
  mustChangePassword: boolean;
  createdAt?: string;
}

export interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  targetType: string;
  targetId: string;
  brandId: string;
  ip: string;
  createdAt: string;
}

export const authApi = {
  async passwordPolicy(): Promise<PasswordPolicy> {
    const res = await authFetch('/api/auth/password-policy');
    if (!res.ok) await readError(res, 'Could not load the password policy.');
    return res.json();
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const res = await authFetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword })
    });
    const body = await res.json().catch(() => ({} as { error?: string; token?: string; user?: User }));
    if (!res.ok) throw new Error(body?.error || 'Could not change the password.');
    if (body.token && body.user) {
      auth.applySession(body.token, { ...body.user, mustChangePassword: false });
    } else {
      await auth.refresh();
    }
  },

  async updateProfile(input: { displayName: string; organization: string; photoURL: string }): Promise<User> {
    const res = await authFetch('/api/auth/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input)
    });
    const body = await res.json().catch(() => ({} as { error?: string; user?: User }));
    if (!res.ok) throw new Error(body?.error || 'Could not save the profile.');
    const user = { ...body.user, mustChangePassword: auth.mustChangePassword };
    auth.applyUser(user);
    return user;
  },

  async sessions(): Promise<ActiveSession[]> {
    const res = await authFetch('/api/auth/sessions');
    if (!res.ok) await readError(res, 'Could not load sessions.');
    const body = await res.json();
    return body.sessions || [];
  },

  async revokeAllSessions(): Promise<void> {
    const res = await authFetch('/api/auth/sessions/revoke-all', { method: 'POST' });
    if (!res.ok) await readError(res, 'Could not sign out the other sessions.');
    auth.handleUnauthorized();
  },

  async audit(filters: { action?: string; actor?: string; brandId?: string; from?: string; to?: string } = {}) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    const query = params.toString();
    const res = await authFetch(`/api/auth/audit${query ? `?${query}` : ''}`);
    if (!res.ok) await readError(res, 'Could not load the audit log.');
    return res.json() as Promise<{ entries: AuditEntry[]; scope: 'workspace' | 'self' }>;
  },

  async users(): Promise<TeamUser[]> {
    const res = await authFetch('/api/auth/users');
    if (!res.ok) await readError(res, 'Could not load team members.');
    const body = await res.json();
    return body.users || [];
  },

  async inviteUser(input: { email: string; displayName: string; role: string }) {
    const res = await authFetch('/api/auth/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input)
    });
    const body = await res.json().catch(() => ({} as { error?: string; user: TeamUser; temporaryPassword: string; message: string }));
    if (!res.ok) throw new Error(body?.error || 'Could not invite that user.');
    return body as { user: TeamUser; temporaryPassword: string; message: string };
  },

  async updateUser(id: string, patch: { role?: string; disabled?: boolean }) {
    const res = await authFetch(`/api/auth/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch)
    });
    const body = await res.json().catch(() => ({} as { error?: string; user: TeamUser }));
    if (!res.ok) throw new Error(body?.error || 'Could not update that account.');
    return body.user as TeamUser;
  }
};

export const roleLabel = (role?: string) => {
  if (!role || role === 'user') return 'Editor';
  return role.charAt(0).toUpperCase() + role.slice(1);
};
