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
import { describeError } from '../services/integrationsApi';
import { FourStageVideoPipeline } from '../components/FourStageVideoPipeline';
import {
  Film, Sparkles, Clapperboard, Calendar, History, Plug, Loader2,
  CheckCircle2, AlertTriangle, Trash2, Clock, Download, KeyRound, Layers
} from 'lucide-react';

type Tab = 'pipeline' | 'create' | 'renders' | 'engines';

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

  const [videoStyle, setVideoStyle] = useState('cinematic');
  const [engineModel, setEngineModel] = useState<'veo' | 'seedance' | 'openart'>('seedance');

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

  // Renders outlive this component; aborting only stops us watching.
  const watchAbort = useRef<AbortController | null>(null);
  useEffect(() => () => watchAbort.current?.abort(), []);

  const provider = useMemo(
    () => providers.find(p => p.id === providerId) || null,
    [providers, providerId]
  );


    if (engineModel === 'veo') {
      alert('Choose SeeDance AI Hyper-Real Video. Clips are generated with your Seedance key.');
      return;
    }

    if (engineModel === 'seedance' && !localStorage.getItem('seedance_api_key')) {
      alert('Add your Seedance API key in Integrations, then choose SeeDance AI Hyper-Real Video.');
      navigate('/integrations');
      return;
    }
    if (engineModel === 'openart' && !localStorage.getItem('openart_api_key')) {
      alert('Please configure your OpenArt API key in the Integrations page first.');
      navigate('/integrations');
      return;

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

      const fullStylePrompt = `Style: ${videoStyle}. ${brand ? `Brand Tone: ${brand.brandTone || 'Professional'}. ` : ''}${finalPrompt}`;

      if (engineModel === 'seedance') {
        const url = await generateSeedanceVideo({ prompt: fullStylePrompt, aspectRatio, resolution });
        setGeneratedVideoUrl(url);
      } else if (engineModel === 'openart') {
        const url = await generateOpenArtVideo({ prompt: fullStylePrompt, aspectRatio });
        setGeneratedVideoUrl(url);
      } else {
        throw new Error('Choose SeeDance AI Hyper-Real Video. Clips are generated with your Seedance key.');
      }

      alert("AI Video generated successfully!");
    } catch (err: any) {
      console.error("Video generation failed:", err);
      alert(`Video generation error: ${err?.message || String(err)}`);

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

      {!anyConnected && tab !== 'pipeline' && (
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
              scheduling={scheduling}
            />
          </div>
        </div>
      )}

      {tab === 'renders' && (
        <RenderHistory
          jobs={jobs}
          onSchedule={sendToSchedule}
          scheduling={scheduling}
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
  job, onSchedule, scheduling
}: {
  job: VideoJob | null;
  onSchedule: (job: VideoJob) => void;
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
  jobs, onSchedule, scheduling
}: {
  jobs: VideoJob[];
  onSchedule: (job: VideoJob) => void;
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
            <Button size="sm" icon={Calendar} loading={scheduling} onClick={() => onSchedule(job)}>
              Schedule
            </Button>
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
