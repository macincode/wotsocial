import React, { useEffect, useState } from 'react';
import { auth } from '../auth';
import { getBrands, getSavedTrends, getPosts } from '../dbAdapter';
import { authApi, roleLabel, ActiveSession, TeamUser } from '../services/authApi';
import {
  User, Shield, Check, Camera, Key, Briefcase, BarChart3, Sparkles, Lock, ArrowRight, MonitorSmartphone
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/ui';

const TEAM_ROLES = ['admin', 'reviewer', 'editor', 'viewer'];

export function Profile() {
  const navigate = useNavigate();
  const [user, setUser] = useState(auth.currentUser);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [organization, setOrganization] = useState('');
  const [photoURL, setPhotoURL] = useState('');

  const [brandCount, setBrandCount] = useState(0);
  const [trendCount, setTrendCount] = useState(0);
  const [postCount, setPostCount] = useState(0);
  const [hasGemini, setHasGemini] = useState(false);
  const [hasClaude, setHasClaude] = useState(false);

  const [policyText, setPolicyText] = useState('At least 12 characters, mixing three of lowercase, uppercase, numbers, and symbols.');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);

  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);

  const [team, setTeam] = useState<TeamUser[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('editor');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);

  const mustChangePassword = Boolean(user?.mustChangePassword);
  const isAdmin = user?.role === 'admin';

  const applyUser = (next: typeof user) => {
    setUser(next);
    setDisplayName(next?.displayName || '');
    setOrganization(next?.organization || '');
    setPhotoURL(next?.photoURL || '');
  };

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(next => applyUser(next));

    const loadData = async () => {
      try {
        const refreshed = await auth.refresh();
        applyUser(refreshed);

        const [brands, posts, policy] = await Promise.all([
          getBrands(),
          getPosts(),
          authApi.passwordPolicy().catch(() => null)
        ]);
        setBrandCount(brands.length);
        setPostCount(posts.length);
        const trendLists = await Promise.all(brands.map(brand => getSavedTrends(brand.id).catch(() => [])));
        setTrendCount(trendLists.reduce((sum, list) => sum + list.length, 0));
        setHasGemini(!!localStorage.getItem('gemini_api_key'));
        setHasClaude(!!localStorage.getItem('claude_api_key'));
        if (policy) setPolicyText(`Use at least ${policy.minLength} characters. ${policy.requirement}`);

        if (!refreshed?.mustChangePassword) {
          setSessions(await authApi.sessions());
          if (refreshed?.role === 'admin') setTeam(await authApi.users());
        }
      } catch (err) {
        console.error('Error loading profile:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
    return unsubscribe;
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setProfileError(null);
    try {
      const updated = await authApi.updateProfile({ displayName, organization, photoURL });
      applyUser({ ...updated, mustChangePassword: auth.mustChangePassword });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not save the profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 140_000) {
      setProfileError('Use a photo smaller than 140 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => setPhotoURL(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    if (newPassword !== confirmPassword) {
      setPasswordError('The new password and confirmation do not match.');
      return;
    }
    setPasswordSaving(true);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSaved(true);
      applyUser(auth.currentUser);
      setSessions(await authApi.sessions().catch(() => []));
      if (auth.currentUser?.role === 'admin') setTeam(await authApi.users().catch(() => []));
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Could not change the password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleRevokeAll = async () => {
    setRevoking(true);
    setSessionError(null);
    try {
      await authApi.revokeAllSessions();
      navigate('/login', { replace: true });
    } catch (err) {
      setSessionError(err instanceof Error ? err.message : 'Could not sign out everywhere.');
      setRevoking(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteBusy(true);
    setInviteError(null);
    setTemporaryPassword(null);
    try {
      const result = await authApi.inviteUser({
        email: inviteEmail,
        displayName: inviteName,
        role: inviteRole
      });
      setTemporaryPassword(result.temporaryPassword);
      setInviteEmail('');
      setInviteName('');
      setTeam(await authApi.users());
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Could not invite that user.');
    } finally {
      setInviteBusy(false);
    }
  };

  if (loading) return <div className="p-8 font-sans text-ink-3">Loading Profile Hub...</div>;

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16 font-sans">
      <PageHeader
        title="Account Profile & Workspace Settings"
        description="Manage your identity, password, sessions, and team access."
        actions={
          <span className="text-xs font-bold uppercase tracking-wider bg-ok-soft text-ok border border-ok-line px-3 py-1 rounded-full flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-ok" />
            {roleLabel(user?.role)} active
          </span>
        }
      />

      {mustChangePassword && (
        <div className="bg-warn-soft border border-warn-line rounded-2xl p-5 text-sm text-warn">
          Change the temporary password before using the rest of the workspace.
        </div>
      )}

      {!mustChangePassword && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-surface border border-line rounded-2xl p-6 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-accent-soft text-accent rounded-xl">
              <Briefcase className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-bold text-ink">{brandCount}</div>
              <div className="text-xs font-semibold text-ink-3 uppercase tracking-wider">Active Brands</div>
            </div>
          </div>
          <div className="bg-surface border border-line rounded-2xl p-6 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-accent-soft text-accent rounded-xl">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-bold text-ink">{postCount}</div>
              <div className="text-xs font-semibold text-ink-3 uppercase tracking-wider">Posts & Assets Created</div>
            </div>
          </div>
          <div className="bg-surface border border-line rounded-2xl p-6 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-warn-soft text-warn rounded-xl">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-bold text-ink">{trendCount}</div>
              <div className="text-xs font-semibold text-ink-3 uppercase tracking-wider">Saved Trend Ideas</div>
            </div>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          {!mustChangePassword && (
            <div className="bg-surface border border-line rounded-2xl p-8 shadow-sm space-y-6">
              <div className="flex items-center gap-6 border-b border-line pb-6">
                <div className="relative group shrink-0">
                  <div className="w-20 h-20 rounded-full bg-sunk border-2 border-line flex items-center justify-center overflow-hidden">
                    {photoURL ? (
                      <img src={photoURL} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-10 h-10 text-ink-4" />
                    )}
                  </div>
                  <label className="absolute inset-0 flex items-center justify-center bg-ink/50 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                    <Camera className="w-5 h-5" />
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                </div>

                <div>
                  <h3 className="font-bold text-xl text-ink">{displayName || 'Account'}</h3>
                  <p className="text-xs text-ink-3 mt-0.5">{user?.email}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-accent text-accent-contrast px-2.5 py-0.5 rounded">{roleLabel(user?.role)}</span>
                    <span className="text-[10px] text-ink-4 font-mono">ID: {user?.uid?.slice(0, 10)}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-ink-2">Display Full Name</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs border border-line-strong rounded-xl outline-none focus:ring-2 focus:ring-ink"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-ink-2">Email Address (Primary Login)</label>
                  <input
                    type="email"
                    value={user?.email || ''}
                    disabled
                    className="w-full px-3.5 py-2.5 text-xs border border-line bg-sunk text-ink-3 rounded-xl cursor-not-allowed"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-ink-2">Organization Name</label>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs border border-line-strong rounded-xl outline-none focus:ring-2 focus:ring-ink"
                  />
                </div>

                {profileError && <p className="text-xs text-danger">{profileError}</p>}

                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="w-full py-3 bg-accent hover:bg-accent-hover text-accent-contrast font-bold text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-2"
                >
                  {saved ? <Check className="w-4 h-4 text-ok" /> : null}
                  {saved ? 'Changes Saved!' : saving ? 'Saving...' : 'Save Profile Changes'}
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handlePasswordChange} className="bg-surface border border-line rounded-2xl p-8 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-ink" />
              <h3 className="font-bold text-ink text-sm uppercase tracking-wider">
                {mustChangePassword ? 'Set a new password' : 'Change password'}
              </h3>
            </div>
            <p className="text-xs text-ink-3">{policyText}</p>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="w-full px-3.5 py-2.5 text-xs border border-line-strong rounded-xl outline-none focus:ring-2 focus:ring-ink"
            />
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password"
              className="w-full px-3.5 py-2.5 text-xs border border-line-strong rounded-xl outline-none focus:ring-2 focus:ring-ink"
            />
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              className="w-full px-3.5 py-2.5 text-xs border border-line-strong rounded-xl outline-none focus:ring-2 focus:ring-ink"
            />
            {passwordError && <p className="text-xs text-danger">{passwordError}</p>}
            {passwordSaved && <p className="text-xs text-ok">Password updated. Other sessions were signed out.</p>}
            <button
              type="submit"
              disabled={passwordSaving}
              className="w-full py-3 bg-accent hover:bg-accent-hover text-accent-contrast font-bold text-xs rounded-xl transition-all shadow-sm"
            >
              {passwordSaving ? 'Updating...' : 'Update password'}
            </button>
          </form>
        </div>

        {!mustChangePassword && (
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-surface border border-line rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h3 className="font-bold text-ink text-xs uppercase tracking-wider flex items-center gap-2">
                  <Key className="w-4 h-4 text-warn" />
                  API Connection Status
                </h3>
                <button
                  onClick={() => navigate('/integrations')}
                  className="text-xs font-bold text-accent hover:text-accent-ink flex items-center gap-1"
                >
                  Manage <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between p-3 bg-sunk rounded-xl border border-line">
                  <span className="font-semibold text-ink-2">Google Gemini</span>
                  <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${hasGemini ? 'bg-ok-soft text-ok' : 'bg-warn-soft text-warn'}`}>
                    {hasGemini ? 'Connected' : 'Missing Key'}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 bg-sunk rounded-xl border border-line">
                  <span className="font-semibold text-ink-2">Anthropic Claude AI</span>
                  <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${hasClaude ? 'bg-ok-soft text-ok' : 'bg-warn-soft text-warn'}`}>
                    {hasClaude ? 'Connected' : 'Optional'}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 bg-sunk rounded-xl border border-line">
                  <span className="font-semibold text-ink-2">Video engines</span>
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-sunk text-ink-3 border border-line">
                    Per brand
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-surface border border-line rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-line pb-3">
                <MonitorSmartphone className="w-4 h-4 text-ink" />
                <h3 className="font-bold text-ink text-xs uppercase tracking-wider">Active sessions</h3>
              </div>
              {sessionError && <p className="text-xs text-danger">{sessionError}</p>}
              <div className="space-y-3">
                {sessions.filter(s => !s.revoked).map(session => (
                  <div key={session.id} className="p-3 bg-sunk rounded-xl border border-line text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink truncate">{session.userAgent || 'Unknown device'}</span>
                      {session.current && <span className="text-[10px] font-bold uppercase text-ok">This device</span>}
                    </div>
                    <p className="text-ink-3">{session.ip || 'Unknown IP'}</p>
                    <p className="text-ink-4">Last seen {session.lastSeenAt ? new Date(session.lastSeenAt).toLocaleString() : '—'}</p>
                    <p className="text-ink-4">Expires {session.expiresAt ? new Date(session.expiresAt).toLocaleString() : '—'}</p>
                  </div>
                ))}
                {!sessions.filter(s => !s.revoked).length && (
                  <p className="text-xs text-ink-3">No active sessions found.</p>
                )}
              </div>
              <button
                onClick={handleRevokeAll}
                disabled={revoking}
                className="w-full py-2.5 bg-danger-soft hover:bg-danger hover:text-white text-danger font-bold text-xs rounded-xl border border-danger-line transition-all"
              >
                {revoking ? 'Signing out...' : 'Sign out everywhere'}
              </button>
            </div>
          </div>
        )}
      </div>

      {!mustChangePassword && isAdmin && (
        <div className="bg-surface border border-line rounded-2xl p-8 shadow-sm space-y-6">
          <div>
            <h3 className="font-bold text-ink text-sm uppercase tracking-wider">Team members</h3>
            <p className="text-xs text-ink-3 mt-1">Invite people with a temporary password. There is no public signup.</p>
          </div>

          <form onSubmit={handleInvite} className="grid md:grid-cols-4 gap-3">
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Email"
              className="px-3.5 py-2.5 text-xs border border-line-strong rounded-xl outline-none focus:ring-2 focus:ring-ink"
            />
            <input
              type="text"
              required
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Display name"
              className="px-3.5 py-2.5 text-xs border border-line-strong rounded-xl outline-none focus:ring-2 focus:ring-ink"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="px-3.5 py-2.5 text-xs border border-line-strong rounded-xl outline-none focus:ring-2 focus:ring-ink"
            >
              {TEAM_ROLES.map(role => <option key={role} value={role}>{roleLabel(role)}</option>)}
            </select>
            <button
              type="submit"
              disabled={inviteBusy}
              className="py-2.5 bg-accent text-accent-contrast font-bold text-xs rounded-xl"
            >
              {inviteBusy ? 'Inviting...' : 'Invite user'}
            </button>
          </form>
          {inviteError && <p className="text-xs text-danger">{inviteError}</p>}
          {temporaryPassword && (
            <div className="bg-warn-soft border border-warn-line rounded-xl p-4 text-xs text-warn">
              Temporary password, shown once: <span className="font-mono font-bold">{temporaryPassword}</span>
            </div>
          )}

          <div className="space-y-3">
            {team.map(member => (
              <div key={member.id} className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 bg-sunk rounded-xl border border-line">
                <div>
                  <p className="text-sm font-semibold text-ink">{member.displayName}</p>
                  <p className="text-xs text-ink-3">{member.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={TEAM_ROLES.includes(member.role) ? member.role : 'editor'}
                    onChange={async (e) => {
                      try {
                        await authApi.updateUser(member.id, { role: e.target.value });
                        setTeam(await authApi.users());
                      } catch (err) {
                        setInviteError(err instanceof Error ? err.message : 'Could not update that account.');
                      }
                    }}
                    className="px-3 py-2 text-xs border border-line-strong rounded-xl"
                  >
                    {TEAM_ROLES.map(role => <option key={role} value={role}>{roleLabel(role)}</option>)}
                  </select>
                  <button
                    onClick={async () => {
                      try {
                        await authApi.updateUser(member.id, { disabled: !member.disabled });
                        setTeam(await authApi.users());
                      } catch (err) {
                        setInviteError(err instanceof Error ? err.message : 'Could not update that account.');
                      }
                    }}
                    className="px-3 py-2 text-xs font-bold rounded-xl border border-line bg-surface"
                  >
                    {member.disabled ? 'Reactivate' : 'Deactivate'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
