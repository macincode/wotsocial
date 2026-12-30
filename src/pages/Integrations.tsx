import { useEffect, useState, type ReactNode } from 'react';
import { Save, Key, Shield, AlertCircle, Share2, Instagram, Facebook, Twitter, Linkedin } from 'lucide-react';
import { ContentConnections } from '../components/ContentConnections';
import { useActiveBrandId } from '../hooks/useActiveBrandId';
import { describeError, socialApi, SocialPlatform, PublicConnection } from '../services/integrationsApi';
import { PageHeader } from '../components/ui';

type SocialForm = {
  twitterToken: string;
  twitterSecret: string;
  linkedinToken: string;
  linkedinUrn: string;
  facebookToken: string;
  facebookPageId: string;
  instagramToken: string;
  instagramAccountId: string;
};

const emptyForm = (): SocialForm => ({
  twitterToken: '', twitterSecret: '', linkedinToken: '', linkedinUrn: '',
  facebookToken: '', facebookPageId: '', instagramToken: '', instagramAccountId: ''
});

export function Integrations() {
  const activeBrandId = useActiveBrandId();
  const [geminiKey, setGeminiKey] = useState('');
  const [claudeKey, setClaudeKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState<SocialForm>(emptyForm);
  const [status, setStatus] = useState<Record<string, PublicConnection | null>>({});
  const [socialMessage, setSocialMessage] = useState<string | null>(null);
  const [socialError, setSocialError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const key = localStorage.getItem('gemini_api_key');
    if (key) setGeminiKey(key);
    const cKey = localStorage.getItem('claude_api_key');
    if (cKey) setClaudeKey(cKey);
  }, []);

  useEffect(() => {
    const scrollToHash = () => {
      const id = window.location.hash.replace('#', '');
      if (id !== 'wordpress' && id !== 'shopify') return;
      window.requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    };
    scrollToHash();
    const timer = window.setTimeout(scrollToHash, 80);
    window.addEventListener('hashchange', scrollToHash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('hashchange', scrollToHash);
    };
  }, []);

  const loadSocial = async (brandId: string) => {
    if (!brandId) {
      setStatus({});
      return;
    }
    try {
      const res = await socialApi.list(brandId);
      const next: Record<string, PublicConnection | null> = {};
      for (const row of res.connections) next[row.platform] = row.connection;
      setStatus(next);
      setSocialError(null);
    } catch (err) {
      setSocialError(describeError(err));
    }
  };

  useEffect(() => {
    void loadSocial(activeBrandId);
  }, [activeBrandId]);

  const handleSave = () => {
    const saveItem = (key: string, value: string) => {
      if (value) localStorage.setItem(key, value.trim());
      else localStorage.removeItem(key);
    };
    saveItem('gemini_api_key', geminiKey);
    saveItem('claude_api_key', claudeKey);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const savePlatform = async (platform: SocialPlatform) => {
    if (!activeBrandId) {
      setSocialError('Select a brand before saving a social token.');
      return;
    }
    const payload =
      platform === 'twitter' ? { accessToken: form.twitterToken, accessSecret: form.twitterSecret }
      : platform === 'linkedin' ? { accessToken: form.linkedinToken, personUrn: form.linkedinUrn }
      : platform === 'facebook_page' ? { accessToken: form.facebookToken, pageId: form.facebookPageId }
      : { accessToken: form.instagramToken, instagramAccountId: form.instagramAccountId };

    if (!payload.accessToken.trim()) {
      setSocialError('Paste the token before saving.');
      return;
    }

    setBusy(platform);
    setSocialError(null);
    setSocialMessage(null);
    try {
      await socialApi.save({ brandId: activeBrandId, platform, ...payload });
      setForm(emptyForm());
      await loadSocial(activeBrandId);
      setSocialMessage('Token saved in the encrypted vault. Only a masked preview is shown.');
    } catch (err) {
      setSocialError(describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const testPlatform = async (platform: SocialPlatform) => {
    if (!activeBrandId) return;
    setBusy(`test-${platform}`);
    setSocialError(null);
    setSocialMessage(null);
    try {
      await socialApi.test(activeBrandId, platform);
      await loadSocial(activeBrandId);
      setSocialMessage('Connection test succeeded.');
    } catch (err) {
      setSocialError(describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const disconnectPlatform = async (platform: SocialPlatform) => {
    if (!activeBrandId) return;
    setBusy(`del-${platform}`);
    setSocialError(null);
    try {
      await socialApi.disconnect(activeBrandId, platform);
      await loadSocial(activeBrandId);
      setSocialMessage('Disconnected.');
    } catch (err) {
      setSocialError(describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const field = (value: string, onChange: (v: string) => void, placeholder: string) => (
    <input
      type="password"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg focus:ring-2 focus:ring-ink outline-none"
      placeholder={placeholder}
    />
  );

  const platformCard = (
    platform: SocialPlatform,
    title: string,
    Icon: typeof Twitter,
    fields: ReactNode
  ) => {
    const conn = status[platform];
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Icon className="w-4 h-4 text-ink-3" />
            <h3 className="font-medium text-ink-2">{title}</h3>
          </div>
          {conn ? (
            <span className="text-[11px] font-semibold text-ok bg-ok-soft border border-ok-line rounded-full px-2 py-0.5">
              Saved {conn.tokenPreview}
            </span>
          ) : (
            <span className="text-[11px] font-semibold text-ink-4">Not connected</span>
          )}
        </div>
        {fields}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => savePlatform(platform)}
            disabled={busy === platform}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-accent text-accent-contrast hover:bg-accent-hover disabled:opacity-50"
          >
            {busy === platform ? 'Saving…' : 'Save to vault'}
          </button>
          <button
            type="button"
            onClick={() => testPlatform(platform)}
            disabled={!conn || busy === `test-${platform}`}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-line hover:bg-sunk disabled:opacity-50"
          >
            Test
          </button>
          <button
            type="button"
            onClick={() => disconnectPlatform(platform)}
            disabled={!conn || busy === `del-${platform}`}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-line hover:bg-sunk disabled:opacity-50"
          >
            Disconnect
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-12">
      <PageHeader
        title="Integrations"
        description="Connect the models, platforms and content sources this workspace uses."
      />

      <div className="bg-surface border text-ink-2 border-line rounded-2xl p-6 shadow-sm space-y-6">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-accent-soft text-accent rounded-xl">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-semibold">Where your credentials live</h2>
            <p className="text-ink-3 text-sm mt-1">
              The AI keys below stay in this browser and are sent straight to Gemini or Claude — they never reach our
              server. Social tokens are different: publishing runs on the server, so Twitter, LinkedIn, Facebook and
              Instagram credentials are encrypted per brand and only a masked preview is shown back to you.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-surface border border-line rounded-2xl p-6 shadow-sm space-y-6">
        <div className="flex items-center gap-3 border-b border-line pb-4">
          <Key className="w-5 h-5 text-ink-4" />
          <h2 className="text-lg font-semibold text-ink">AI Generation & Analytics</h2>
        </div>

        <div className="space-y-4">
          <div className="space-y-2 max-w-2xl">
            <label className="text-sm font-medium text-ink-2">Gemini API Key</label>
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              className="w-full px-4 py-2 border border-line-strong rounded-lg focus:ring-2 focus:ring-ink focus:border-transparent outline-none transition-all"
              placeholder="AIzaSy..."
            />
            <p className="text-xs text-ink-3 flex items-center gap-1 mt-1">
              <AlertCircle className="w-3 h-3 flex-shrink-0" />
              Required for Gemini AI content generation, search, and video features. Get key from <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">Google AI Studio</a>.
            </p>
          </div>

          <div className="space-y-2 max-w-2xl pt-4 border-t border-line">
            <label className="text-sm font-medium text-ink-2">Anthropic Claude API Key</label>
            <input
              type="password"
              value={claudeKey}
              onChange={(e) => setClaudeKey(e.target.value)}
              className="w-full px-4 py-2 border border-line-strong rounded-lg focus:ring-2 focus:ring-ink focus:border-transparent outline-none transition-all"
              placeholder="sk-ant-api03-..."
            />
            <p className="text-xs text-ink-3 flex items-center gap-1 mt-1">
              <AlertCircle className="w-3 h-3 flex-shrink-0" />
              Used for Claude 3.5 Sonnet & Claude 3 Opus agent steps. Get key from <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">Anthropic Console</a>.
            </p>
          </div>

          <div className="space-y-2 max-w-2xl pt-4 border-t border-line">
            <label className="text-sm font-medium text-ink-2">Video engines</label>
            <p className="text-xs text-ink-3 flex items-start gap-1 mt-1">
              <AlertCircle className="w-3 h-3 flex-shrink-0 mt-0.5" />
              <span>
                Seedance and HeyGen keys are set per brand in the{' '}
                <a href="/video-studio" className="text-accent hover:underline">AI Video Studio</a>,
                not here. They are held encrypted on the server rather than in this browser,
                because rendering runs server-side and has to continue after you close the tab.
              </span>
            </p>
          </div>
        </div>
      </div>

      <div className="bg-surface border border-line rounded-2xl p-6 shadow-sm space-y-6">
        <div className="flex items-center gap-3 border-b border-line pb-4">
          <Share2 className="w-5 h-5 text-ink-4" />
          <h2 className="text-lg font-semibold text-ink">Social Media API Credentials</h2>
        </div>

        <p className="text-sm text-ink-3 pb-2">
          Tokens are stored for the active brand. Switch brands in the navbar to manage another account.
        </p>

        {!activeBrandId && (
          <p className="text-sm text-warn">Create or select a brand before saving social tokens.</p>
        )}
        {socialError && <p className="text-sm text-danger">{socialError}</p>}
        {socialMessage && <p className="text-sm text-ok">{socialMessage}</p>}

        {platformCard('twitter', 'Twitter (X)', Twitter, (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-ink-3">Bearer Token / API Key</label>
              {field(form.twitterToken, (v) => setForm({ ...form, twitterToken: v }), 'Enter consumer key or bearer token')}
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-ink-3">API Secret / Access Secret</label>
              {field(form.twitterSecret, (v) => setForm({ ...form, twitterSecret: v }), 'Enter API secret')}
            </div>
          </div>
        ))}

        <hr className="border-line" />

        {platformCard('linkedin', 'LinkedIn', Linkedin, (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-ink-3">User Access Token</label>
              {field(form.linkedinToken, (v) => setForm({ ...form, linkedinToken: v }), 'Enter LinkedIn access token')}
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-ink-3">Person URN</label>
              <input
                type="text"
                value={form.linkedinUrn}
                onChange={(e) => setForm({ ...form, linkedinUrn: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg focus:ring-2 focus:ring-ink outline-none"
                placeholder="Numeric id or urn:li:person:…"
              />
            </div>
          </div>
        ))}

        <hr className="border-line" />

        {platformCard('facebook_page', 'Facebook', Facebook, (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-ink-3">Page Access Token</label>
              {field(form.facebookToken, (v) => setForm({ ...form, facebookToken: v }), 'Enter Facebook Page access token')}
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-ink-3">Page ID</label>
              <input
                type="text"
                value={form.facebookPageId}
                onChange={(e) => setForm({ ...form, facebookPageId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg focus:ring-2 focus:ring-ink outline-none"
                placeholder="Facebook Page id"
              />
            </div>
          </div>
        ))}

        <hr className="border-line" />

        {platformCard('instagram', 'Instagram', Instagram, (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-ink-3">Graph API Access Token</label>
              {field(form.instagramToken, (v) => setForm({ ...form, instagramToken: v }), 'Enter Instagram Graph API token')}
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-ink-3">Instagram account ID</label>
              <input
                type="text"
                value={form.instagramAccountId}
                onChange={(e) => setForm({ ...form, instagramAccountId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg focus:ring-2 focus:ring-ink outline-none"
                placeholder="Instagram Business account id"
              />
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-3 pt-2">
        <div>
          <h2 className="text-base font-bold text-ink">Content sources</h2>
          <p className="text-xs text-ink-3">
            Connect a blog to publish to, and a store to promote from. These are saved per brand.
          </p>
        </div>
        <ContentConnections />
      </div>

      <div className="flex justify-end sticky bottom-4">
        <button
          onClick={handleSave}
          className={`inline-flex items-center gap-2 px-6 py-3 font-medium rounded-xl transition-all shadow-lg ${saved ? 'bg-ok text-white' : 'bg-accent text-accent-contrast hover:bg-accent-hover'}`}
        >
          <Save className="w-4 h-4" />
          {saved ? 'AI keys saved' : 'Save AI keys'}
        </button>
      </div>
    </div>
  );
}
