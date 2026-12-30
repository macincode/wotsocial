/**
 * AI Video Studio.
 *
 * This page used to offer three engines — "Google Veo 3.1", Seedance and
 * OpenArt — and deliver none of them. The Veo option did not call Veo; it fell
 * through to the Seedance path, which called `api.seedance.ai`, a host with no
 * DNS record. OpenArt's was `api.openart.ai`, likewise. Keys sat in
 * localStorage and the call went straight from the browser.
 *
 * It now starts a render on the server, which holds the key in the encrypted
 * vault, polls the provider, and saves the finished file into the media
 * library. A render survives this tab being closed.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getBrandById, getBrands, addPost, Brand } from '../dbAdapter';
import {
  PageHeader, TabNav, Card, CardHeader, Button, Banner, Badge, EmptyState,
  SectionLabel, Field, Input, Textarea, Select, LoadingPage
} from '../components/ui';
import {
  videoGenApi, watchJob, VideoProviderInfo, VideoProviderId, VideoJob,
  JOB_STATE_LABEL
} from '../services/videoGenApi';
import {
  describeError, tiktokApi, youtubeApi, videoPublications, PublicConnection, TikTokProfile, YouTubeChannel, VideoPublication
} from '../services/integrationsApi';
import { FourStageVideoPipeline } from '../components/FourStageVideoPipeline';
import {
  Film, Sparkles, Clapperboard, Calendar, History, Plug, Loader2,
  CheckCircle2, AlertTriangle, Trash2, Clock, Download, KeyRound, Layers, Send, Youtube
} from 'lucide-react';

type Tab = 'pipeline' | 'create' | 'renders' | 'engines' | 'tiktok' | 'youtube';

const YOUTUBE_PRIVACY = [
  { id: 'private', label: 'Private' },
  { id: 'unlisted', label: 'Unlisted' },
  { id: 'public', label: 'Public' }
] as const;

const TIKTOK_PRIVACY = [
  { id: 'SELF_ONLY', label: 'Only me' },
  { id: 'MUTUAL_FOLLOW_FRIENDS', label: 'Friends' },
  { id: 'FOLLOWER_OF_CREATOR', label: 'Followers' },
  { id: 'PUBLIC_TO_EVERYONE', label: 'Everyone' }
];

const TIKTOK_TERMINAL = new Set(['PUBLISH_COMPLETE', 'FAILED', 'SEND_TO_USER_INBOX']);

const STYLE_PRESETS = [
  { id: 'cinematic', label: 'Cinematic', suffix: 'Cinematic, shallow depth of field, warm natural light, steady camera.' },
  { id: 'documentary', label: 'Documentary', suffix: 'Observational, handheld, natural light, unglamorous and real.' },
  { id: 'product', label: 'Product', suffix: 'Clean studio lighting, seamless backdrop, slow orbit around the product.' },
  { id: 'energetic', label: 'Energetic', suffix: 'Fast cuts, saturated colour, dynamic camera movement, high contrast.' }
];

const DURATIONS = [4, 5, 8, 10, 15, 20, 30];

const STATE_TONE = {
  queued: 'neutral',
  rendering: 'accent',
  completed: 'ok',
  failed: 'danger'
} as const;

const when = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? String(iso)
    : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export function VideoStudio() {
  const navigate = useNavigate();
  const [brand, setBrand] = useState<Brand | null>(null);
  const [loading, setLoading] = useState(true);
  const [noBrands, setNoBrands] = useState(false);
  const [tab, setTab] = useState<Tab>('pipeline');

  const [providers, setProviders] = useState<VideoProviderInfo[]>([]);
  const [jobs, setJobs] = useState<VideoJob[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const report = useCallback((kind: 'error' | 'notice', message: string) => {
    // One of the two is true of the last action, never both.
    setError(kind === 'error' ? message : null);
    setNotice(kind === 'notice' ? message : null);
  }, []);

  // Composition
  const [providerId, setProviderId] = useState<VideoProviderId>('seedance');
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('cinematic');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [resolution, setResolution] = useState('720p');
  const [durationSeconds, setDurationSeconds] = useState(5);

  const [starting, setStarting] = useState(false);
  const [activeJob, setActiveJob] = useState<VideoJob | null>(null);
  const [scheduling, setScheduling] = useState(false);

  const [tiktokConnected, setTiktokConnected] = useState(false);
  const [tiktokConnection, setTiktokConnection] = useState<PublicConnection | null>(null);
  const [tiktokProfile, setTiktokProfile] = useState<TikTokProfile | null>(null);
  const [tiktokError, setTiktokError] = useState<string | null>(null);
  const [tiktokPublications, setTiktokPublications] = useState<VideoPublication[]>([]);
  const [tiktokVideoUrl, setTiktokVideoUrl] = useState('');
  const [tiktokCaption, setTiktokCaption] = useState('');

  const [youtubeConnected, setYoutubeConnected] = useState(false);
  const [youtubeConnection, setYoutubeConnection] = useState<PublicConnection | null>(null);
  const [youtubeChannel, setYoutubeChannel] = useState<YouTubeChannel | null>(null);
  const [youtubeError, setYoutubeError] = useState<string | null>(null);
  const [youtubePublications, setYoutubePublications] = useState<VideoPublication[]>([]);
  const [youtubeVideoUrl, setYoutubeVideoUrl] = useState('');
  const [youtubeTitle, setYoutubeTitle] = useState('');
  const [youtubeDescription, setYoutubeDescription] = useState('');

  // Renders outlive this component; aborting only stops us watching.
  const watchAbort = useRef<AbortController | null>(null);
  useEffect(() => () => watchAbort.current?.abort(), []);

  const provider = useMemo(
    () => providers.find(p => p.id === providerId) || null,
    [providers, providerId]
  );

  /* ---------------------------------------------------------------- */
  /* Loading                                                           */
  /* ---------------------------------------------------------------- */

  const loadForBrand = useCallback(async (brandId: string) => {
    try {
      const [p, j] = await Promise.all([
        videoGenApi.providers(brandId),
        videoGenApi.jobs(brandId)
      ]);
      setProviders(p.providers);
      setJobs(j.jobs);

      // Land on an engine the brand can actually use.
      const connected = p.providers.find(x => x.connected);
      if (connected) setProviderId(prev => (p.providers.find(x => x.id === prev)?.connected ? prev : connected.id));

      try {
        const [tt, yt, pubs] = await Promise.all([
          tiktokApi.connection(brandId),
          youtubeApi.connection(brandId),
          videoPublications(brandId)
        ]);
        setTiktokConnected(tt.connected);
        setTiktokConnection(tt.connection);
        setTiktokProfile(tt.profile);
        setTiktokError(tt.error || null);
        setTiktokPublications((pubs.publications || []).filter(row => row.platform === 'tiktok'));
        setYoutubeConnected(yt.connected);
        setYoutubeConnection(yt.connection);
        setYoutubeChannel(yt.channel);
        setYoutubeError(yt.error || null);
        setYoutubePublications((pubs.publications || []).filter(row => row.platform === 'youtube'));
      } catch (err) {
        setTiktokConnected(false);
        setTiktokConnection(null);
        setTiktokProfile(null);
        setTiktokError(describeError(err));
        setTiktokPublications([]);
        setYoutubeConnected(false);
        setYoutubeConnection(null);
        setYoutubeChannel(null);
        setYoutubeError(describeError(err));
        setYoutubePublications([]);
      }
    } catch (err) {
      setError(describeError(err));
    }
  }, []);

  const boot = useCallback(async () => {
    setLoading(true);
    const list = await getBrands();
    if (!list.length) { setNoBrands(true); setLoading(false); return; }

    const activeId = localStorage.getItem('activeBrandId') || list[0].id;
    const found = (await getBrandById(activeId)) || list[0];
    localStorage.setItem('activeBrandId', found.id);
    setBrand(found);
    setTiktokVideoUrl('');
    setTiktokCaption('');
    setYoutubeVideoUrl('');
    setYoutubeTitle('');
    setYoutubeDescription('');
    await loadForBrand(found.id);
    setLoading(false);
  }, [loadForBrand]);

  useEffect(() => { boot(); }, [boot]);

  useEffect(() => {
    const onChange = () => boot();
    window.addEventListener('activeBrandChanged', onChange);
    return () => window.removeEventListener('activeBrandChanged', onChange);
  }, [boot]);

  // Keep the resolution legal when the engine changes under it.
  useEffect(() => {
    if (provider && !provider.resolutions.includes(resolution)) setResolution(provider.resolutions[0]);
    if (provider && !provider.aspectRatios.includes(aspectRatio)) setAspectRatio(provider.aspectRatios[0]);
  }, [provider, resolution, aspectRatio]);

  // Pick up anything still rendering from a previous visit.
  useEffect(() => {
    if (!brand) return;
    const inFlight = jobs.find(j => j.state === 'queued' || j.state === 'rendering');
    if (!inFlight || activeJob) return;
    setActiveJob(inFlight);
    watchAbort.current = new AbortController();
    watchJob(brand.id, inFlight.id, setActiveJob, { signal: watchAbort.current.signal })
      .then(final => { setActiveJob(final); loadForBrand(brand.id); })
      .catch(() => {});
  }, [brand, jobs, activeJob, loadForBrand]);

  /* ---------------------------------------------------------------- */
  /* Actions                                                           */
  /* ---------------------------------------------------------------- */

  const composedPrompt = useMemo(() => {
    const preset = STYLE_PRESETS.find(s => s.id === style);
    const voice = brand?.brandTone ? ` Brand tone: ${brand.brandTone}.` : '';
    return [prompt.trim(), preset?.suffix, voice.trim()].filter(Boolean).join(' ');
  }, [prompt, style, brand]);

  const start = async () => {
    if (!brand || !provider) return;
    if (!prompt.trim()) { report('error', 'Describe the shot you want before rendering.'); return; }

    setStarting(true);
    setActiveJob(null);
    try {
      const res = await videoGenApi.generate({
        brandId: brand.id,
        provider: provider.id,
        prompt: composedPrompt,
        aspectRatio,
        resolution,
        durationSeconds
      });

      report('notice', res.message);
      setActiveJob(res.job);

      watchAbort.current?.abort();
      watchAbort.current = new AbortController();
      const final = await watchJob(brand.id, res.job.id, setActiveJob, {
        signal: watchAbort.current.signal
      });

      setActiveJob(final);
      if (final.state === 'failed') report('error', final.error || 'The render failed.');
      else report('notice', 'Render finished and saved to your media library.');
      await loadForBrand(brand.id);
    } catch (err) {
      report('error', describeError(err));
    } finally {
      setStarting(false);
    }
  };

  const sendToSchedule = async (job: VideoJob) => {
    if (!brand || !job.videoUrl) return;
    setScheduling(true);
    try {
      const at = new Date();
      at.setDate(at.getDate() + 1);
      at.setHours(10, 0, 0, 0);

      await addPost({
        brandId: brand.id,
        content: job.prompt.slice(0, 280),
        mediaUrl: job.videoUrl,
        mediaType: 'video',
        platforms: ['instagram'],
        // Left as a draft on purpose: a generated video should be looked at,
        // and where the brand requires review it has to go through it.
        status: 'suggested',
        scheduledTime: at.toISOString()
      });

      navigate('/schedule');
    } catch (err) {
      report('error', describeError(err));
    } finally {
      setScheduling(false);
    }
  };

  const sendToTikTok = (job: VideoJob) => {
    if (!job.videoUrl) return;
    setTiktokVideoUrl(job.videoUrl);
    if (!tiktokCaption.trim()) setTiktokCaption(job.prompt.slice(0, 2200));
    setTab('tiktok');
  };

  const sendToYouTube = (job: VideoJob) => {
    if (!job.videoUrl) return;
    setYoutubeVideoUrl(job.videoUrl);
    if (!youtubeTitle.trim()) setYoutubeTitle(job.prompt.slice(0, 100));
    if (!youtubeDescription.trim()) setYoutubeDescription(job.prompt.slice(0, 5000));
    setTab('youtube');
  };

  if (loading) return <LoadingPage label="Loading the video studio…" />;

  if (noBrands) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-6">
        <PageHeader eyebrow="Video" title="AI Video Studio" />
        <Card padded={false}>
          <EmptyState
            icon={Film}
            title="No brands yet"
            description="A render is generated against a brand's voice and saved to its media library. Create one first."
            action={<Button variant="accent" onClick={() => navigate('/brand-setup')}>Create a brand</Button>}
          />
        </Card>
      </div>
    );
  }

  const anyConnected = providers.some(p => p.connected);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        eyebrow="Video"
        title="AI Video Studio"
        description={`Renders run on the server against ${brand?.name || 'your brand'}'s voice, and land in the media library ready to schedule. Closing this tab does not stop one.`}
      />

      {error && <Banner kind="error" message={error} onDismiss={() => setError(null)} />}
      {notice && <Banner kind="success" message={notice} onDismiss={() => setNotice(null)} />}

      {!anyConnected && tab !== 'pipeline' && tab !== 'tiktok' && tab !== 'youtube' && (
        <Banner
          kind="warning"
          message="No video engine is connected for this brand."
          detail="Add a key under Engines. Each one bills you directly, so the key is yours and is stored encrypted."
          action={
            <Button size="sm" className="mt-2" onClick={() => setTab('engines')}>Set up an engine</Button>
          }
        />
      )}

      <TabNav
        active={tab}
        onChange={id => setTab(id as Tab)}
        tabs={[
          { id: 'pipeline', label: '4-Stage Pipeline', icon: Layers },
          { id: 'create', label: 'Create', icon: Sparkles },
          { id: 'renders', label: 'Renders', icon: History, count: jobs.length },
          { id: 'tiktok', label: 'TikTok', icon: Send, count: tiktokPublications.length },
          { id: 'youtube', label: 'YouTube', icon: Youtube, count: youtubePublications.length },
          { id: 'engines', label: 'Engines', icon: Plug, count: providers.filter(p => p.connected).length }
        ]}
      />

      {tab === 'pipeline' && brand && <FourStageVideoPipeline brand={brand} />}

      {tab === 'create' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Card className="space-y-5">
              <CardHeader
                icon={Clapperboard}
                title="The shot"
                description="Describe what should be on screen. The brand's tone and your chosen style are appended automatically."
              />

              <Field label="Engine" hint={provider?.description}>
                <Select
                  value={providerId}
                  onChange={e => setProviderId(e.target.value as VideoProviderId)}
                >
                  {providers.map(p => (
                    <option key={p.id} value={p.id} disabled={!p.connected}>
                      {p.label}{p.connected ? '' : ' — not connected'}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Prompt" required hint="One scene. Say what is in frame, what moves, and how it is lit.">
                <Textarea
                  rows={5}
                  value={prompt}
                  onChange={e => setPrompt(e.target.value)}
                  placeholder="Slow push in on a flat white being set down on a reclaimed oak counter, morning light raking across the foam."
                />
              </Field>

              <Field label="Style">
                <div className="flex flex-wrap gap-2">
                  {STYLE_PRESETS.map(preset => (
                    <button
                      key={preset.id}
                      onClick={() => setStyle(preset.id)}
                      className={
                        'rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors ' +
                        (style === preset.id
                          ? 'border-accent-line bg-accent-soft text-accent-ink'
                          : 'border-line bg-surface text-ink-3 hover:bg-sunk')
                      }
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </Field>

              <div className="grid gap-5 sm:grid-cols-3">
                <Field label="Aspect">
                  <Select value={aspectRatio} onChange={e => setAspectRatio(e.target.value)}>
                    {(provider?.aspectRatios || ['16:9']).map(r => <option key={r} value={r}>{r}</option>)}
                  </Select>
                </Field>
                <Field label="Resolution">
                  <Select value={resolution} onChange={e => setResolution(e.target.value)}>
                    {(provider?.resolutions || ['720p']).map(r => <option key={r} value={r}>{r}</option>)}
                  </Select>
                </Field>
                <Field label="Duration">
                  <Select
                    value={String(durationSeconds)}
                    onChange={e => setDurationSeconds(Number(e.target.value))}
                  >
                    {DURATIONS.filter(d => d <= (provider?.maxDurationSeconds ?? 30)).map(d => (
                      <option key={d} value={d}>{d}s</option>
                    ))}
                  </Select>
                </Field>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="accent"
                  icon={Sparkles}
                  onClick={start}
                  loading={starting}
                  disabled={!provider?.connected || !prompt.trim()}
                >
                  Render
                </Button>
                {!provider?.connected && (
                  <span className="text-[11px] font-semibold text-warn">
                    {provider?.label} is not connected.
                  </span>
                )}
              </div>
            </Card>

            {composedPrompt && (
              <Card className="space-y-2">
                <SectionLabel>What gets sent</SectionLabel>
                <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-ink-3">
                  {composedPrompt}
                </p>
              </Card>
            )}
          </div>

          <div className="lg:col-span-5">
            <RenderPanel
              job={activeJob}
              onSchedule={sendToSchedule}
              onTikTok={sendToTikTok}
              onYouTube={sendToYouTube}
              scheduling={scheduling}
            />
          </div>
        </div>
      )}

      {tab === 'renders' && (
        <RenderHistory
          jobs={jobs}
          onSchedule={sendToSchedule}
          onTikTok={sendToTikTok}
          onYouTube={sendToYouTube}
          scheduling={scheduling}
        />
      )}

      {tab === 'tiktok' && brand && (
        <TikTokPanel
          brandId={brand.id}
          jobs={jobs}
          connected={tiktokConnected}
          connection={tiktokConnection}
          profile={tiktokProfile}
          connectionError={tiktokError}
          publications={tiktokPublications}
          videoUrl={tiktokVideoUrl}
          caption={tiktokCaption}
          onVideoUrl={setTiktokVideoUrl}
          onCaption={setTiktokCaption}
          onChanged={async (message) => {
            report('notice', message);
            await loadForBrand(brand.id);
          }}
          onError={(message) => report('error', message)}
        />
      )}

      {tab === 'youtube' && brand && (
        <YouTubePanel
          brandId={brand.id}
          jobs={jobs}
          connected={youtubeConnected}
          connection={youtubeConnection}
          channel={youtubeChannel}
          connectionError={youtubeError}
          publications={youtubePublications}
          videoUrl={youtubeVideoUrl}
          title={youtubeTitle}
          description={youtubeDescription}
          onVideoUrl={setYoutubeVideoUrl}
          onTitle={setYoutubeTitle}
          onDescription={setYoutubeDescription}
          onChanged={async (message) => {
            report('notice', message);
            await loadForBrand(brand.id);
          }}
          onError={(message) => report('error', message)}
        />
      )}

      {tab === 'engines' && (
        <Engines
          brandId={brand?.id || ''}
          providers={providers}
          onChanged={async (message) => {
            report('notice', message);
            if (brand) await loadForBrand(brand.id);
          }}
          onError={(message) => report('error', message)}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The render in progress                                              */
/* ------------------------------------------------------------------ */

function RenderPanel({
  job, onSchedule, onTikTok, onYouTube, scheduling
}: {
  job: VideoJob | null;
  onSchedule: (job: VideoJob) => void;
  onTikTok: (job: VideoJob) => void;
  onYouTube: (job: VideoJob) => void;
  scheduling: boolean;
}) {
  if (!job) {
    return (
      <Card padded={false} className="h-full">
        <EmptyState
          icon={Film}
          title="Nothing rendering"
          description="Describe a shot and render it. Progress shows here, and the finished file is saved to your media library."
        />
      </Card>
    );
  }

  const pending = job.state === 'queued' || job.state === 'rendering';

  return (
    <Card className="space-y-4">
      <CardHeader
        icon={Film}
        title="This render"
        actions={<Badge tone={STATE_TONE[job.state]}>{JOB_STATE_LABEL[job.state]}</Badge>}
      />

      <div className="overflow-hidden rounded-xl border border-line bg-sunk">
        {job.state === 'completed' && job.videoUrl ? (
          <video src={job.videoUrl} controls className="aspect-video w-full bg-black object-contain" />
        ) : (
          <div className="flex aspect-video flex-col items-center justify-center gap-3 text-center">
            {pending ? (
              <>
                <Loader2 className="h-6 w-6 animate-spin text-accent" />
                <p className="text-xs font-bold text-ink-2">
                  {job.state === 'queued' ? 'Waiting for the engine' : 'Rendering'}
                </p>
                <p className="max-w-[34ch] text-[11px] leading-relaxed text-ink-4">
                  This takes minutes, not seconds. You can leave the page — it finishes either way.
                </p>
              </>
            ) : (
              <>
                <AlertTriangle className="h-6 w-6 text-danger" />
                <p className="max-w-[36ch] px-4 text-[11px] leading-relaxed text-danger">
                  {job.error || 'The render failed.'}
                </p>
              </>
            )}
          </div>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
        <Detail label="Engine" value={job.provider} />
        <Detail label="Format" value={`${job.resolution} · ${job.aspectRatio} · ${job.durationSeconds}s`} />
        <Detail label="Started" value={when(job.createdAt)} />
        <Detail
          label="Cost"
          value={job.estimatedCost === null ? 'On your plan' : `~$${job.estimatedCost.toFixed(2)}`}
        />
      </dl>

      {job.state === 'completed' && job.videoUrl && (
        <div className="flex flex-wrap gap-2">
          <Button variant="accent" icon={Calendar} loading={scheduling} onClick={() => onSchedule(job)}>
            Send to schedule
          </Button>
          <Button icon={Send} onClick={() => onTikTok(job)}>
            Send to TikTok
          </Button>
          <Button icon={Youtube} onClick={() => onYouTube(job)}>
            Send to YouTube
          </Button>
          <a href={job.videoUrl} download target="_blank" rel="noreferrer">
            <Button icon={Download}>Download</Button>
          </a>
        </div>
      )}
    </Card>
  );
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="font-bold uppercase tracking-wide text-ink-4">{label}</dt>
      <dd className="break-words font-semibold text-ink-2">{value}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* History                                                             */
/* ------------------------------------------------------------------ */

function RenderHistory({
  jobs, onSchedule, onTikTok, onYouTube, scheduling
}: {
  jobs: VideoJob[];
  onSchedule: (job: VideoJob) => void;
  onTikTok: (job: VideoJob) => void;
  onYouTube: (job: VideoJob) => void;
  scheduling: boolean;
}) {
  if (!jobs.length) {
    return (
      <Card padded={false}>
        <EmptyState icon={History} title="No renders yet" description="Everything you generate is listed here." />
      </Card>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {jobs.map(job => (
        <Card key={job.id} className="flex flex-col gap-3">
          <div className="overflow-hidden rounded-lg border border-line bg-sunk">
            {job.state === 'completed' && job.videoUrl ? (
              <video src={job.videoUrl} controls className="aspect-video w-full bg-black object-contain" />
            ) : (
              <div className="flex aspect-video items-center justify-center">
                {job.state === 'failed'
                  ? <AlertTriangle className="h-5 w-5 text-danger" />
                  : <Loader2 className="h-5 w-5 animate-spin text-accent" />}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={STATE_TONE[job.state]}>{JOB_STATE_LABEL[job.state]}</Badge>
            <Badge tone="neutral">{job.provider}</Badge>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-ink-4">
              <Clock className="h-3 w-3" />{when(job.createdAt)}
            </span>
          </div>

          <p className="line-clamp-3 break-words text-[11px] leading-relaxed text-ink-3">{job.prompt}</p>

          {job.error && (
            <p className="break-words text-[11px] leading-relaxed text-danger">{job.error}</p>
          )}

          {job.state === 'completed' && job.videoUrl && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" icon={Calendar} loading={scheduling} onClick={() => onSchedule(job)}>
                Schedule
              </Button>
              <Button size="sm" icon={Send} onClick={() => onTikTok(job)}>
                Send to TikTok
              </Button>
              <Button size="sm" icon={Youtube} onClick={() => onYouTube(job)}>
                Send to YouTube
              </Button>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Engines                                                             */
/* ------------------------------------------------------------------ */

function Engines({
  brandId, providers, onChanged, onError
}: {
  brandId: string;
  providers: VideoProviderInfo[];
  onChanged: (message: string) => Promise<void> | void;
  onError: (message: string) => void;
}) {
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const connect = async (provider: VideoProviderInfo) => {
    const apiKey = (keys[provider.id] || '').trim();
    if (!apiKey) { onError(`Paste your ${provider.credentialLabel} first.`); return; }

    setBusy(provider.id);
    try {
      await videoGenApi.connect(brandId, provider.id, apiKey);
      // Not kept in component state a moment longer than needed.
      setKeys(k => ({ ...k, [provider.id]: '' }));
      await onChanged(`${provider.label} connected.`);
    } catch (err) {
      onError(describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const disconnect = async (provider: VideoProviderInfo) => {
    setBusy(provider.id);
    try {
      await videoGenApi.disconnect(brandId, provider.id);
      await onChanged(`${provider.label} disconnected.`);
    } catch (err) {
      onError(describeError(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      {providers.map(provider => (
        <Card key={provider.id} className="space-y-5">
          <CardHeader
            icon={Film}
            title={provider.label}
            description={provider.description}
            actions={
              provider.connected
                ? <Badge tone="ok">Connected</Badge>
                : <Badge tone="warn">Not connected</Badge>
            }
          />

          {provider.connected ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <SectionLabel>Key in use</SectionLabel>
                <p className="font-mono text-xs text-ink-2">{provider.connection?.tokenPreview || '••••'}</p>
              </div>
              <Button
                variant="danger"
                icon={Trash2}
                loading={busy === provider.id}
                onClick={() => disconnect(provider)}
              >
                Disconnect
              </Button>
            </div>
          ) : (
            <>
              <Field label={provider.credentialLabel} hint={provider.credentialHint} required>
                <Input
                  type="password"
                  autoComplete="off"
                  value={keys[provider.id] || ''}
                  onChange={e => setKeys(k => ({ ...k, [provider.id]: e.target.value }))}
                  placeholder="Paste your key"
                />
              </Field>
              <Button
                variant="accent"
                icon={KeyRound}
                loading={busy === provider.id}
                onClick={() => connect(provider)}
              >
                Connect {provider.label}
              </Button>
            </>
          )}

          <p className="text-[11px] leading-relaxed text-ink-4">
            Up to {provider.maxDurationSeconds}s · {provider.resolutions.join(', ')} ·{' '}
            {provider.aspectRatios.join(', ')}
          </p>
        </Card>
      ))}

      {/* Said here rather than left as a mystery, because this page used to
          offer OpenArt and silently did nothing. */}
      <Card className="space-y-2">
        <CardHeader icon={AlertTriangle} title="About OpenArt" />
        <p className="text-xs leading-relaxed text-ink-3">
          OpenArt has no public generation API — it offers a web app, an OAuth MCP server and a CLI,
          none of which takes an API key a server can use on your behalf. It is not listed above
          because there is nothing to connect. This studio previously offered it and called a host
          that does not exist, so no OpenArt render ever ran.
        </p>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* TikTok                                                              */
/* ------------------------------------------------------------------ */

function TikTokPanel({
  brandId, jobs, connected, connection, profile, connectionError, publications,
  videoUrl, caption, onVideoUrl, onCaption, onChanged, onError
}: {
  brandId: string;
  jobs: VideoJob[];
  connected: boolean;
  connection: PublicConnection | null;
  profile: TikTokProfile | null;
  connectionError: string | null;
  publications: VideoPublication[];
  videoUrl: string;
  caption: string;
  onVideoUrl: (value: string) => void;
  onCaption: (value: string) => void;
  onChanged: (message: string) => Promise<void> | void;
  onError: (message: string) => void;
}) {
  const [accessToken, setAccessToken] = useState('');
  const [refreshToken, setRefreshToken] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [directPost, setDirectPost] = useState(false);
  const [privacyLevel, setPrivacyLevel] = useState('SELF_ONLY');
  const [disableComment, setDisableComment] = useState(false);
  const [disableDuet, setDisableDuet] = useState(false);
  const [disableStitch, setDisableStitch] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<{
    mode: string;
    note: string;
    publishId: string;
    status?: string;
    failReason?: string;
  } | null>(null);

  const completedJobs = jobs.filter(job => job.state === 'completed' && job.videoUrl);

  const connect = async () => {
    if (!accessToken.trim()) {
      onError('Paste a TikTok access token first.');
      return;
    }
    setConnecting(true);
    try {
      const res = await tiktokApi.connect({
        brandId,
        accessToken: accessToken.trim(),
        refreshToken: refreshToken.trim() || undefined
      });
      setAccessToken('');
      setRefreshToken('');
      await onChanged(`TikTok connected${res.profile.displayName ? ` as ${res.profile.displayName}` : ''}.`);
    } catch (err) {
      onError(describeError(err));
    } finally {
      setConnecting(false);
    }
  };

  const disconnect = async () => {
    setConnecting(true);
    try {
      await tiktokApi.disconnect(brandId);
      setPublishResult(null);
      await onChanged('TikTok disconnected. Stored credentials were deleted.');
    } catch (err) {
      onError(describeError(err));
    } finally {
      setConnecting(false);
    }
  };

  const pollStatus = async (publishId: string) => {
    const started = Date.now();
    while (Date.now() - started < 45_000) {
      try {
        const res = await tiktokApi.status(publishId, brandId);
        setPublishResult(prev => prev ? { ...prev, status: res.status, failReason: res.failReason } : prev);
        if (TIKTOK_TERMINAL.has(res.status)) return res;
      } catch {
        // Keep polling; a single status miss is not a failed upload.
      }
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
    return null;
  };

  const publish = async () => {
    if (!connected) {
      onError('Connect a TikTok account before publishing.');
      return;
    }
    if (!videoUrl.trim()) {
      onError('Choose a completed render or paste a public video URL.');
      return;
    }
    setPublishing(true);
    setPublishResult(null);
    try {
      const res = await tiktokApi.publish({
        brandId,
        videoUrl: videoUrl.trim(),
        caption: caption.slice(0, 2200),
        directPost,
        privacyLevel: directPost ? privacyLevel : undefined,
        disableComment: directPost ? disableComment : undefined,
        disableDuet: directPost ? disableDuet : undefined,
        disableStitch: directPost ? disableStitch : undefined
      });
      setPublishResult({ mode: res.mode, note: res.note, publishId: res.publishId });
      if (res.publishId) await pollStatus(res.publishId);
      await onChanged(res.note);
    } catch (err) {
      onError(describeError(err));
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-5">
        <Card className="space-y-5">
          <CardHeader
            icon={Send}
            title="TikTok connection"
            description="Paste a TikTok access token. It is verified, then stored encrypted on the server."
            actions={connected ? <Badge tone="ok">Connected</Badge> : <Badge tone="warn">Not connected</Badge>}
          />

          {connection && (
            <div className={`rounded-xl border p-4 ${connected ? 'border-ok-line bg-ok-soft' : 'border-danger-line bg-danger-soft'}`}>
              <p className="text-xs font-bold text-ink">
                {connected
                  ? (profile?.displayName || connection.name)
                  : 'Connection needs attention'}
              </p>
              <p className="mt-1 text-[11px] text-ink-3">
                {profile?.followerCount != null ? `${profile.followerCount} followers` : connection.tokenPreview}
                {connection.lastVerifiedAt ? ` · verified ${when(connection.lastVerifiedAt)}` : ''}
              </p>
              {!connected && connectionError && (
                <p className="mt-1 text-[11px] font-semibold text-danger">{connectionError}</p>
              )}
              <Button className="mt-3" size="sm" variant="danger" icon={Trash2} loading={connecting} onClick={disconnect}>
                Disconnect
              </Button>
            </div>
          )}

          {!connected && !connection && (
            <Banner
              kind="warning"
              message="TikTok is not connected for this brand."
              detail="Connect a creator account to send inbox drafts or direct posts."
            />
          )}

          <Field label="Access token" required hint="Needs video.publish or inbox upload scopes from the TikTok developer console.">
            <Input
              type="password"
              autoComplete="off"
              value={accessToken}
              onChange={e => setAccessToken(e.target.value)}
              placeholder="Paste the TikTok access token"
            />
          </Field>
          <Field label="Refresh token" hint="Optional. Stored with the connection if you have one.">
            <Input
              type="password"
              autoComplete="off"
              value={refreshToken}
              onChange={e => setRefreshToken(e.target.value)}
              placeholder="Optional refresh token"
            />
          </Field>
          <Button variant="accent" icon={KeyRound} loading={connecting} onClick={connect}>
            Connect TikTok
          </Button>
        </Card>
      </div>

      <div className="space-y-6 lg:col-span-7">
        <Card className="space-y-5">
          <CardHeader
            icon={Film}
            title="Publish to TikTok"
            description="Inbox drafts are the default. Direct posting is opt-in and starts as Only me."
          />

          {!connected && (
            <Banner
              kind="warning"
              message="Connect TikTok before publishing."
              detail="The publish button stays disabled until this brand has a live creator connection."
            />
          )}

          <Field
            label="Completed render"
            hint="TikTok pulls the file from a public URL. Localhost and data URLs are refused unless media is hosted."
          >
            <Select
              value={completedJobs.some(job => job.videoUrl === videoUrl) ? videoUrl : ''}
              onChange={e => onVideoUrl(e.target.value)}
            >
              <option value="">Paste a URL below, or pick a render</option>
              {completedJobs.map(job => (
                <option key={job.id} value={job.videoUrl || ''}>
                  {job.prompt.slice(0, 72) || job.id}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Video URL" required>
            <Input
              value={videoUrl}
              onChange={e => onVideoUrl(e.target.value)}
              placeholder="https://cdn.example.com/video.mp4"
            />
          </Field>

          <Field label="Caption" hint={`${caption.length}/2200`}>
            <Textarea
              rows={4}
              maxLength={2200}
              value={caption}
              onChange={e => onCaption(e.target.value)}
              placeholder="Write the TikTok caption"
            />
          </Field>

          <Field label="Mode">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDirectPost(false)}
                className={
                  'rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors ' +
                  (!directPost
                    ? 'border-accent-line bg-accent-soft text-accent-ink'
                    : 'border-line bg-surface text-ink-3 hover:bg-sunk')
                }
              >
                Send to TikTok inbox
              </button>
              <button
                type="button"
                onClick={() => setDirectPost(true)}
                className={
                  'rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors ' +
                  (directPost
                    ? 'border-accent-line bg-accent-soft text-accent-ink'
                    : 'border-line bg-surface text-ink-3 hover:bg-sunk')
                }
              >
                Direct post
              </button>
            </div>
          </Field>

          {!directPost ? (
            <p className="text-[11px] leading-relaxed text-ink-4">
              An unapproved TikTok app can send the video to the creator inbox. They finish and publish it from the TikTok app.
            </p>
          ) : (
            <div className="space-y-4">
              <Field label="Privacy">
                <Select value={privacyLevel} onChange={e => setPrivacyLevel(e.target.value)}>
                  {TIKTOK_PRIVACY.map(level => (
                    <option key={level.id} value={level.id}>{level.label}</option>
                  ))}
                </Select>
              </Field>
              <label className="flex items-center gap-2 text-xs font-semibold text-ink-2">
                <input type="checkbox" checked={disableComment} onChange={e => setDisableComment(e.target.checked)} />
                Disable comments
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-ink-2">
                <input type="checkbox" checked={disableDuet} onChange={e => setDisableDuet(e.target.checked)} />
                Disable duet
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-ink-2">
                <input type="checkbox" checked={disableStitch} onChange={e => setDisableStitch(e.target.checked)} />
                Disable stitch
              </label>
            </div>
          )}

          <Button
            variant="accent"
            icon={Send}
            loading={publishing}
            disabled={!connected || !videoUrl.trim()}
            onClick={publish}
          >
            {directPost ? 'Direct post to TikTok' : 'Send to TikTok inbox'}
          </Button>

          {publishResult && (
            <div className="rounded-xl border border-line bg-sunk p-4 text-xs">
              <p className="font-bold text-ink">{publishResult.mode === 'direct_post' ? 'Direct post' : 'Inbox draft'}</p>
              <p className="mt-1 text-ink-3">{publishResult.note}</p>
              <p className="mt-1 font-mono text-[11px] text-ink-4">Publish ID {publishResult.publishId}</p>
              {publishResult.status && (
                <p className="mt-1 font-semibold text-ink-2">Status: {publishResult.status}</p>
              )}
              {publishResult.failReason && (
                <p className="mt-1 text-danger">{publishResult.failReason}</p>
              )}
            </div>
          )}
        </Card>

        <Card className="space-y-4">
          <CardHeader icon={History} title="Recent TikTok publications" />
          {publications.length === 0 ? (
            <EmptyState title="No TikTok publications yet" description="Inbox drafts and direct posts for this brand show up here." />
          ) : (
            <div className="space-y-3">
              {publications.map(row => (
                <div key={row.id} className="rounded-xl border border-line p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={row.status === 'FAILED' ? 'danger' : row.status === 'SENT_TO_INBOX' || row.status === 'PUBLISHED' ? 'ok' : 'accent'}>
                      {row.status}
                    </Badge>
                    <span className="text-[10px] font-semibold text-ink-4">{when(row.createdAt)}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs text-ink-2">{row.caption || 'No caption'}</p>
                  {row.publishId && <p className="mt-1 font-mono text-[10px] text-ink-4">{row.publishId}</p>}
                  {row.error && <p className="mt-1 text-[11px] text-danger">{row.error}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* YouTube                                                             */
/* ------------------------------------------------------------------ */

function YouTubePanel({
  brandId, jobs, connected, connection, channel, connectionError, publications,
  videoUrl, title, description, onVideoUrl, onTitle, onDescription, onChanged, onError
}: {
  brandId: string;
  jobs: VideoJob[];
  connected: boolean;
  connection: PublicConnection | null;
  channel: YouTubeChannel | null;
  connectionError: string | null;
  publications: VideoPublication[];
  videoUrl: string;
  title: string;
  description: string;
  onVideoUrl: (value: string) => void;
  onTitle: (value: string) => void;
  onDescription: (value: string) => void;
  onChanged: (message: string) => Promise<void> | void;
  onError: (message: string) => void;
}) {
  const [refreshToken, setRefreshToken] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [privacyStatus, setPrivacyStatus] = useState<'private' | 'unlisted' | 'public'>('private');
  const [tagsText, setTagsText] = useState('');
  const [madeForKids, setMadeForKids] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<{
    note: string;
    permalink: string;
    privacyStatus: string;
    videoId: string;
  } | null>(null);

  const completedJobs = jobs.filter(job => job.state === 'completed' && job.videoUrl);

  const connect = async () => {
    if (!refreshToken.trim()) {
      onError('Paste a YouTube refresh token first.');
      return;
    }
    setConnecting(true);
    try {
      const res = await youtubeApi.connect({ brandId, refreshToken: refreshToken.trim() });
      setRefreshToken('');
      await onChanged(`YouTube connected${res.channel.title ? ` as ${res.channel.title}` : ''}.`);
    } catch (err) {
      onError(describeError(err));
    } finally {
      setConnecting(false);
    }
  };

  const disconnect = async () => {
    setConnecting(true);
    try {
      await youtubeApi.disconnect(brandId);
      setPublishResult(null);
      await onChanged('YouTube disconnected. Stored credentials were deleted.');
    } catch (err) {
      onError(describeError(err));
    } finally {
      setConnecting(false);
    }
  };

  const publish = async () => {
    if (!connected) {
      onError('Connect a YouTube channel before uploading.');
      return;
    }
    if (!videoUrl.trim()) {
      onError('Choose a completed render or paste a public video URL.');
      return;
    }
    if (!title.trim()) {
      onError('A YouTube title is required.');
      return;
    }
    setPublishing(true);
    setPublishResult(null);
    try {
      const tags = tagsText.split(',').map(tag => tag.trim()).filter(Boolean).slice(0, 20);
      const res = await youtubeApi.publish({
        brandId,
        videoUrl: videoUrl.trim(),
        title: title.trim().slice(0, 100),
        description: description.slice(0, 5000),
        privacyStatus,
        tags: tags.length ? tags : undefined,
        madeForKids
      });
      setPublishResult({
        note: res.note,
        permalink: res.permalink,
        privacyStatus: res.privacyStatus,
        videoId: res.videoId
      });
      await onChanged(res.note);
    } catch (err) {
      onError(describeError(err));
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-5">
        <Card className="space-y-5">
          <CardHeader
            icon={Youtube}
            title="YouTube connection"
            description="Paste a Google refresh token with YouTube upload access. It is verified, then stored encrypted on the server."
            actions={connected ? <Badge tone="ok">Connected</Badge> : <Badge tone="warn">Not connected</Badge>}
          />

          {connection && (
            <div className={`rounded-xl border p-4 ${connected ? 'border-ok-line bg-ok-soft' : 'border-danger-line bg-danger-soft'}`}>
              <p className="text-xs font-bold text-ink">
                {connected
                  ? (channel?.title || connection.name)
                  : 'Connection needs attention'}
              </p>
              <p className="mt-1 text-[11px] text-ink-3">
                {channel?.subscribers != null ? `${channel.subscribers} subscribers` : connection.tokenPreview}
                {channel?.videoCount != null ? ` · ${channel.videoCount} videos` : ''}
                {connection.lastVerifiedAt ? ` · verified ${when(connection.lastVerifiedAt)}` : ''}
              </p>
              {!connected && connectionError && (
                <p className="mt-1 text-[11px] font-semibold text-danger">{connectionError}</p>
              )}
              <Button className="mt-3" size="sm" variant="danger" icon={Trash2} loading={connecting} onClick={disconnect}>
                Disconnect
              </Button>
            </div>
          )}

          {!connected && !connection && (
            <Banner
              kind="warning"
              message="YouTube is not connected for this brand."
              detail="Connect a channel to upload videos. Uploads default to private."
            />
          )}

          <Field
            label="Refresh token"
            required
            hint="Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server, plus the youtube.upload scope."
          >
            <Input
              type="password"
              autoComplete="off"
              value={refreshToken}
              onChange={e => setRefreshToken(e.target.value)}
              placeholder="Paste the Google refresh token"
            />
          </Field>
          <Button variant="accent" icon={KeyRound} loading={connecting} onClick={connect}>
            Connect YouTube
          </Button>
        </Card>
      </div>

      <div className="space-y-6 lg:col-span-7">
        <Card className="space-y-5">
          <CardHeader
            icon={Film}
            title="Upload to YouTube"
            description="Uploads default to private. Public or unlisted is an explicit choice."
          />

          {!connected && (
            <Banner
              kind="warning"
              message="Connect YouTube before uploading."
              detail="The upload button stays disabled until this brand has a live channel connection."
            />
          )}

          <Field
            label="Completed render"
            hint="The server fetches the file, so the URL must be reachable. Localhost and data URLs are refused unless media is hosted."
          >
            <Select
              value={completedJobs.some(job => job.videoUrl === videoUrl) ? videoUrl : ''}
              onChange={e => onVideoUrl(e.target.value)}
            >
              <option value="">Paste a URL below, or pick a render</option>
              {completedJobs.map(job => (
                <option key={job.id} value={job.videoUrl || ''}>
                  {job.prompt.slice(0, 72) || job.id}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Video URL" required>
            <Input
              value={videoUrl}
              onChange={e => onVideoUrl(e.target.value)}
              placeholder="https://cdn.example.com/video.mp4"
            />
          </Field>

          <Field label="Title" required hint={`${title.length}/100`}>
            <Input
              maxLength={100}
              value={title}
              onChange={e => onTitle(e.target.value)}
              placeholder="YouTube title"
            />
          </Field>

          <Field label="Description" hint={`${description.length}/5000`}>
            <Textarea
              rows={4}
              maxLength={5000}
              value={description}
              onChange={e => onDescription(e.target.value)}
              placeholder="YouTube description"
            />
          </Field>

          <Field label="Visibility">
            <Select
              value={privacyStatus}
              onChange={e => setPrivacyStatus(e.target.value as 'private' | 'unlisted' | 'public')}
            >
              {YOUTUBE_PRIVACY.map(level => (
                <option key={level.id} value={level.id}>{level.label}</option>
              ))}
            </Select>
          </Field>

          <Field label="Tags" hint="Optional. Up to 20 tags, separated by commas.">
            <Input
              value={tagsText}
              onChange={e => setTagsText(e.target.value)}
              placeholder="product, launch, demo"
            />
          </Field>

          <label className="flex items-center gap-2 text-xs font-semibold text-ink-2">
            <input type="checkbox" checked={madeForKids} onChange={e => setMadeForKids(e.target.checked)} />
            Made for kids
          </label>

          <Button
            variant="accent"
            icon={Youtube}
            loading={publishing}
            disabled={!connected || !videoUrl.trim() || !title.trim()}
            onClick={publish}
          >
            Upload as {privacyStatus}
          </Button>

          {publishResult && (
            <div className="rounded-xl border border-line bg-sunk p-4 text-xs">
              <p className="font-bold text-ink">Uploaded as {publishResult.privacyStatus}</p>
              <p className="mt-1 text-ink-3">{publishResult.note}</p>
              <a
                href={publishResult.permalink}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-block font-semibold text-accent-ink underline"
              >
                {publishResult.permalink}
              </a>
            </div>
          )}
        </Card>

        <Card className="space-y-4">
          <CardHeader icon={History} title="Recent YouTube uploads" />
          {publications.length === 0 ? (
            <EmptyState title="No YouTube uploads yet" description="Private, unlisted, and public uploads for this brand show up here." />
          ) : (
            <div className="space-y-3">
              {publications.map(row => (
                <div key={row.id} className="rounded-xl border border-line p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={row.status === 'FAILED' ? 'danger' : row.status === 'PUBLISHED' ? 'ok' : 'accent'}>
                      {row.status}
                    </Badge>
                    {row.privacy && <Badge tone="neutral">{row.privacy}</Badge>}
                    <span className="text-[10px] font-semibold text-ink-4">{when(row.createdAt)}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs text-ink-2">{row.title || row.caption || 'No title'}</p>
                  {row.permalink && (
                    <a href={row.permalink} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[11px] font-semibold text-accent-ink underline">
                      {row.permalink}
                    </a>
                  )}
                  {row.error && <p className="mt-1 text-[11px] text-danger">{row.error}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

