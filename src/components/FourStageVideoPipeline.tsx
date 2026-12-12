/**
 * FourStageVideoPipeline
 *
 * 1. Claude — Video Storyboard based on a Skill
 * 2. Figma — Connected app/web screens & components
 * 3. ChatGPT — Video prompting synthesis
 * 4. Claude — Video generation & Skill iteration loop
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { addPost, Brand } from '../dbAdapter';
import {
  videoPipelineApi, PipelineProviderInfo, PipelineProviderId, VideoSkill,
  VideoPipeline, FigmaScreen, PipelineStage
} from '../services/videoPipelineApi';
import { describeError } from '../services/integrationsApi';
import { ClaudeVideoRenderer } from './ClaudeVideoRenderer';
import {
  Card, CardHeader, Button, Banner, Badge, Field, Input, Textarea, Select, SectionLabel
} from './ui';
import {
  Sparkles, Layers, MessageSquareCode, Clapperboard, CheckCircle2,
  Loader2, Plus, KeyRound, RefreshCw, Calendar, Wand2, Trash2, ArrowRight
} from 'lucide-react';

interface Props {
  brand: Brand;
}

const STAGES: Array<{ id: PipelineStage; num: number; label: string; sub: string; icon: React.ComponentType<any> }> = [
  { id: 'storyboard', num: 1, label: 'Claude Storyboard', sub: 'Skill-guided scenes', icon: Sparkles },
  { id: 'figma', num: 2, label: 'Figma Screens', sub: 'App & web components', icon: Layers },
  { id: 'prompts', num: 3, label: 'ChatGPT Prompts', sub: 'Motion & visual cues', icon: MessageSquareCode },
  { id: 'render', num: 4, label: 'Claude Video & Skill', sub: 'Render & iterate', icon: Clapperboard }
];

export const FourStageVideoPipeline: React.FC<Props> = ({ brand }) => {
  const navigate = useNavigate();

  const [providers, setProviders] = useState<PipelineProviderInfo[]>([]);
  const [skills, setSkills] = useState<VideoSkill[]>([]);
  const [pipelines, setPipelines] = useState<VideoPipeline[]>([]);
  const [activePipelineId, setActivePipelineId] = useState<string | null>(null);
  const [activeStage, setActiveStage] = useState<PipelineStage>('storyboard');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Connection drawer
  const [showConnections, setShowConnections] = useState(false);
  const [keyInputs, setKeyInputs] = useState<Record<string, string>>({});

  // New pipeline / Stage 1 inputs
  const [brief, setBrief] = useState('');
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [selectedSkillId, setSelectedSkillId] = useState<string>('');

  // New skill modal/inline
  const [showNewSkill, setShowNewSkill] = useState(false);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillInstructions, setNewSkillInstructions] = useState('');
  const [newSkillPacing, setNewSkillPacing] = useState('');

  // Stage 2 Figma
  const [figmaInput, setFigmaInput] = useState('');
  const [inspectedScreens, setInspectedScreens] = useState<FigmaScreen[]>([]);
  const [selectedScreens, setSelectedScreens] = useState<FigmaScreen[]>([]);

  // Stage 4 Iteration
  const [iterationFeedback, setIterationFeedback] = useState('');
  const [applyToSkill, setApplyToSkill] = useState(true);
  const [scheduling, setScheduling] = useState(false);

  const report = (kind: 'error' | 'notice', msg: string) => {
    setError(kind === 'error' ? msg : null);
    setNotice(kind === 'notice' ? msg : null);
  };

  const activePipeline = useMemo(
    () => pipelines.find(p => p.id === activePipelineId) || null,
    [pipelines, activePipelineId]
  );

  const activeSkill = useMemo(
    () => skills.find(s => s.id === (activePipeline?.skillId || selectedSkillId)) || null,
    [skills, activePipeline, selectedSkillId]
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, sRes, pRes] = await Promise.all([
        videoPipelineApi.connections(brand.id),
        videoPipelineApi.skills(brand.id),
        videoPipelineApi.pipelines(brand.id)
      ]);
      setProviders(cRes.providers);
      setSkills(sRes.skills);
      setPipelines(pRes.pipelines);
      if (sRes.skills.length && !selectedSkillId) {
        setSelectedSkillId(sRes.skills[0].id);
      }
      if (pRes.pipelines.length && !activePipelineId) {
        const first = pRes.pipelines[0];
        setActivePipelineId(first.id);
        setActiveStage(first.currentStage);
        setBrief(first.brief);
        setAspectRatio(first.aspectRatio);
        if (first.skillId) setSelectedSkillId(first.skillId);
        setSelectedScreens(first.figmaScreens || []);
      }
    } catch (err) {
      report('error', describeError(err));
    } finally {
      setLoading(false);
    }
  }, [brand.id]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const upsertPipelineInList = (updated: VideoPipeline) => {
    setPipelines(prev => {
      const exists = prev.some(p => p.id === updated.id);
      return exists ? prev.map(p => (p.id === updated.id ? updated : p)) : [updated, ...prev];
    });
    setActivePipelineId(updated.id);
  };

  const selectPipeline = (p: VideoPipeline) => {
    setActivePipelineId(p.id);
    setActiveStage(p.currentStage);
    setBrief(p.brief);
    setAspectRatio(p.aspectRatio);
    if (p.skillId) setSelectedSkillId(p.skillId);
    setSelectedScreens(p.figmaScreens || []);
  };

  const startNewPipeline = () => {
    setActivePipelineId(null);
    setActiveStage('storyboard');
    setBrief('');
    setSelectedScreens([]);
    setInspectedScreens([]);
    setNotice(null);
    setError(null);
  };

  const connectProvider = async (providerId: PipelineProviderId, overrideKey?: string) => {
    const key = (overrideKey ?? keyInputs[providerId] ?? '').trim();
    if (!key) { report('error', `Enter an API key for ${providerId}.`); return; }
    setBusy(`connect-${providerId}`);
    try {
      await videoPipelineApi.connect(brand.id, providerId, key);
      setKeyInputs(prev => ({ ...prev, [providerId]: '' }));
      const cRes = await videoPipelineApi.connections(brand.id);
      setProviders(cRes.providers);
      report('notice', `Connected ${providerId}.`);
    } catch (err) {
      report('error', describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const disconnectProvider = async (providerId: PipelineProviderId) => {
    setBusy(`disconnect-${providerId}`);
    try {
      await videoPipelineApi.disconnect(brand.id, providerId);
      const cRes = await videoPipelineApi.connections(brand.id);
      setProviders(cRes.providers);
      report('notice', `Disconnected ${providerId}.`);
    } catch (err) {
      report('error', describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const createSkill = async () => {
    if (!newSkillName.trim() || !newSkillInstructions.trim()) {
      report('error', 'Skill name and instructions are required.');
      return;
    }
    setBusy('skill');
    try {
      const res = await videoPipelineApi.createSkill({
        brandId: brand.id,
        name: newSkillName.trim(),
        instructions: newSkillInstructions.trim(),
        pacingGuide: newSkillPacing.trim()
      });
      setSkills(prev => [...prev, res.skill]);
      setSelectedSkillId(res.skill.id);
      setNewSkillName('');
      setNewSkillInstructions('');
      setNewSkillPacing('');
      setShowNewSkill(false);
      report('notice', `Created skill "${res.skill.name}".`);
    } catch (err) {
      report('error', describeError(err));
    } finally {
      setBusy(null);
    }
  };

  // Stage 1: Claude Storyboard
  const runStage1 = async () => {
    if (!brief.trim()) { report('error', 'Describe your video brief first.'); return; }
    setBusy('stage1');
    try {
      let targetId = activePipelineId;
      if (!targetId) {
        const created = await videoPipelineApi.createPipeline({
          brandId: brand.id,
          brief: brief.trim(),
          aspectRatio,
          skillId: selectedSkillId || null
        });
        targetId = created.pipeline.id;
        upsertPipelineInList(created.pipeline);
      }
      const res = await videoPipelineApi.generateStoryboard(targetId, {
        brandId: brand.id,
        brief: brief.trim(),
        skillId: selectedSkillId || null
      });
      upsertPipelineInList(res.pipeline);
      setActiveStage('figma');
      report('notice', 'Stage 1 complete: Claude generated your storyboard.');
    } catch (err) {
      report('error', describeError(err));
    } finally {
      setBusy(null);
    }
  };

  // Stage 2: Figma Inspect & Save
  const inspectFigma = async () => {
    if (!figmaInput.trim()) { report('error', 'Paste a Figma file URL or file key.'); return; }
    setBusy('figma-inspect');
    try {
      const res = await videoPipelineApi.inspectFigma(brand.id, figmaInput.trim());
      setInspectedScreens(res.screens);
      report('notice', `Loaded ${res.screens.length} screens/components from "${res.fileName}".`);
    } catch (err) {
      report('error', describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const toggleScreen = (screen: FigmaScreen) => {
    setSelectedScreens(prev => {
      const exists = prev.some(s => s.nodeId === screen.nodeId);
      if (exists) return prev.filter(s => s.nodeId !== screen.nodeId);
      const firstScene = activePipeline?.storyboard?.scenes?.[prev.length]?.id || null;
      return [...prev, { ...screen, sceneId: firstScene }];
    });
  };

  const assignScreenToScene = (nodeId: string, sceneId: string) => {
    setSelectedScreens(prev => prev.map(s => (s.nodeId === nodeId ? { ...s, sceneId: sceneId || null } : s)));
  };

  const runStage2Save = async () => {
    if (!activePipeline) return;
    setBusy('stage2');
    try {
      const res = await videoPipelineApi.saveFigmaScreens(activePipeline.id, {
        brandId: brand.id,
        fileKey: figmaInput.trim() || activePipeline.figmaFileKey,
        screens: selectedScreens
      });
      upsertPipelineInList(res.pipeline);
      setActiveStage('prompts');
      report('notice', `Stage 2 complete: ${selectedScreens.length} Figma screen(s) attached.`);
    } catch (err) {
      report('error', describeError(err));
    } finally {
      setBusy(null);
    }
  };

  // Stage 3: ChatGPT Prompts
  const runStage3 = async () => {
    if (!activePipeline) return;
    setBusy('stage3');
    try {
      const res = await videoPipelineApi.generatePrompts(activePipeline.id, brand.id);
      upsertPipelineInList(res.pipeline);
      setActiveStage('render');
      report('notice', 'Stage 3 complete: ChatGPT generated video prompts.');
    } catch (err) {
      report('error', describeError(err));
    } finally {
      setBusy(null);
    }
  };

  // Stage 4: Claude Video Generation & Skill Iteration
  const runStage4Generate = async () => {
    if (!activePipeline) return;
    setBusy('stage4-gen');
    try {
      const res = await videoPipelineApi.generateVideo(activePipeline.id, brand.id);
      upsertPipelineInList(res.pipeline);
      report('notice', 'Stage 4 complete: Claude compiled your animated video composition. Preview or render to WebM below.');
    } catch (err) {
      report('error', describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const handleVideoRendered = async (result: { videoUrl: string; mediaAssetId: string }) => {
    if (!activePipeline) return;
    try {
      const res = await videoPipelineApi.attachRender(activePipeline.id, {
        brandId: brand.id,
        videoUrl: result.videoUrl,
        mediaAssetId: result.mediaAssetId
      });
      upsertPipelineInList(res.pipeline);
      report('notice', 'Rendered WebM video saved to your Media Library.');
    } catch (err) {
      report('error', describeError(err));
    }
  };

  const runStage4Iterate = async () => {
    if (!activePipeline) return;
    if (!iterationFeedback.trim()) { report('error', 'Enter iteration feedback for Claude.'); return; }
    setBusy('stage4-iter');
    try {
      const res = await videoPipelineApi.iterate(activePipeline.id, {
        brandId: brand.id,
        feedback: iterationFeedback.trim(),
        applyToSkill
      });
      upsertPipelineInList(res.pipeline);
      if (res.updatedSkill) {
        setSkills(prev => prev.map(s => (s.id === res.updatedSkill!.id ? res.updatedSkill! : s)));
      }
      setIterationFeedback('');
      report(
        'notice',
        res.updatedSkill
          ? `Video refined & Skill "${res.updatedSkill.name}" updated to v${res.updatedSkill.version}.`
          : 'Video composition refined by Claude.'
      );
    } catch (err) {
      report('error', describeError(err));
    } finally {
      setBusy(null);
    }
  };

  const sendToSchedule = async () => {
    if (!activePipeline?.videoUrl) return;
    setScheduling(true);
    try {
      const at = new Date();
      at.setDate(at.getDate() + 1);
      at.setHours(10, 0, 0, 0);
      await addPost({
        brandId: brand.id,
        content: (activePipeline.storyboard?.hookSummary || activePipeline.brief).slice(0, 280),
        mediaUrl: activePipeline.videoUrl,
        mediaType: 'video',
        platforms: ['instagram'],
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

  const deletePipeline = async (id: string) => {
    try {
      await videoPipelineApi.deletePipeline(brand.id, id);
      const remaining = pipelines.filter(p => p.id !== id);
      setPipelines(remaining);
      if (activePipelineId === id) {
        if (remaining.length) selectPipeline(remaining[0]);
        else startNewPipeline();
      }
    } catch (err) {
      report('error', describeError(err));
    }
  };

  const savedLocalClaude = typeof window !== 'undefined' ? (localStorage.getItem('claude_api_key') || '').trim() : '';

  if (loading) {
    return <div className="py-12 text-center text-sm text-zinc-500">Loading 4-stage pipeline…</div>;
  }

  return (
    <div className="space-y-6">
      {error && <Banner kind="error" message={error} onDismiss={() => setError(null)} />}
      {notice && <Banner kind="success" message={notice} onDismiss={() => setNotice(null)} />}

      {/* Provider Connection Strip */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Pipeline Engines:</span>
            {providers.map(p => (
              <Badge key={p.id} tone={p.connected ? 'ok' : 'neutral'}>
                {p.label}: {p.connected ? 'Connected' : 'Not connected'}
              </Badge>
            ))}
          </div>
          <Button size="sm" variant="secondary" onClick={() => setShowConnections(s => !s)}>
            <KeyRound className="mr-1.5 h-3.5 w-3.5" />
            {showConnections ? 'Hide Keys' : 'Configure Keys'}
          </Button>
        </div>

        {showConnections && (
          <div className="mt-4 grid gap-4 border-t border-zinc-200 pt-4 md:grid-cols-3">
            {providers.map(p => (
              <div key={p.id} className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50/60 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-zinc-900">{p.label}</span>
                  {p.connected && <Badge tone="ok">Connected</Badge>}
                </div>
                <p className="text-xs text-zinc-500">{p.stageLabel}</p>
                {p.connected ? (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-zinc-600">{p.connection?.name || p.connection?.tokenPreview}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => disconnectProvider(p.id)}
                      disabled={busy === `disconnect-${p.id}`}
                    >
                      Disconnect
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Input
                      type="password"
                      value={keyInputs[p.id] || ''}
                      onChange={e => setKeyInputs(prev => ({ ...prev, [p.id]: e.target.value }))}
                      placeholder={p.credentialHint}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="accent"
                        onClick={() => connectProvider(p.id)}
                        disabled={busy === `connect-${p.id}`}
                      >
                        {busy === `connect-${p.id}` ? 'Verifying…' : 'Connect'}
                      </Button>
                      {p.id === 'claude' && savedLocalClaude && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => connectProvider('claude', savedLocalClaude)}
                          disabled={busy === 'connect-claude'}
                        >
                          Use Integrations Key
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Pipeline Bar + 4-Stage Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {pipelines.slice(0, 5).map(p => (
            <div key={p.id} className="flex items-center gap-1">
              <button
                onClick={() => selectPipeline(p)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  activePipelineId === p.id
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300'
                }`}
              >
                {p.title}
              </button>
              <button
                onClick={() => deletePipeline(p.id)}
                title="Delete pipeline"
                className="rounded p-1 text-zinc-400 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
        <Button size="sm" variant="secondary" onClick={startNewPipeline}>
          <Plus className="mr-1.5 h-3.5 w-3.5" /> New 4-Stage Video
        </Button>
      </div>

      {/* Stepper */}
      <div className="grid gap-3 md:grid-cols-4">
        {STAGES.map(st => {
          const Icon = st.icon;
          const isCurrent = activeStage === st.id;
          const isDone =
            (st.id === 'storyboard' && Boolean(activePipeline?.storyboard)) ||
            (st.id === 'figma' && Boolean(activePipeline && ['prompts', 'render'].includes(activePipeline.currentStage))) ||
            (st.id === 'prompts' && Boolean(activePipeline?.chatgptPrompts)) ||
            (st.id === 'render' && Boolean(activePipeline?.claudeComposition));

          return (
            <button
              key={st.id}
              onClick={() => setActiveStage(st.id)}
              className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                isCurrent
                  ? 'border-indigo-500 bg-indigo-50/50 ring-1 ring-indigo-500'
                  : 'border-zinc-200 bg-white hover:border-zinc-300'
              }`}
            >
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                isDone ? 'bg-emerald-100 text-emerald-700' : isCurrent ? 'bg-indigo-600 text-white' : 'bg-zinc-100 text-zinc-600'
              }`}>
                {isDone ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </div>
              <div>
                <div className="text-xs font-semibold text-zinc-900">
                  {st.num}. {st.label}
                </div>
                <div className="text-[11px] text-zinc-500">{st.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* STAGE 1: CLAUDE STORYBOARD & SKILL */}
      {activeStage === 'storyboard' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <Card className="space-y-4">
              <CardHeader
                icon={Sparkles}
                title="Stage 1: Claude Storyboard (Skill-Guided)"
                description="Claude structures your video into scenes using the selected Skill and brand voice."
              />

              <Field label="Video Skill">
                <div className="flex gap-2">
                  <Select
                    value={selectedSkillId}
                    onChange={e => setSelectedSkillId(e.target.value)}
                  >
                    {skills.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} (v{s.version}) — {s.category}
                      </option>
                    ))}
                  </Select>
                  <Button size="sm" variant="secondary" onClick={() => setShowNewSkill(v => !v)}>
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Field>

              {activeSkill && (
                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-700 space-y-1">
                  <div className="flex items-center justify-between font-semibold text-zinc-900">
                    <span>{activeSkill.name}</span>
                    <Badge tone="accent">v{activeSkill.version}</Badge>
                  </div>
                  <p>{activeSkill.instructions}</p>
                  {activeSkill.pacingGuide && <p className="text-zinc-500">Pacing: {activeSkill.pacingGuide}</p>}
                  {activeSkill.iterationNotes.length > 0 && (
                    <div className="pt-1 text-[11px] text-indigo-700">
                      Latest learned rule: {activeSkill.iterationNotes[activeSkill.iterationNotes.length - 1]}
                    </div>
                  )}
                </div>
              )}

              {showNewSkill && (
                <div className="space-y-2 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
                  <SectionLabel>New Video Skill</SectionLabel>
                  <Input
                    value={newSkillName}
                    onChange={e => setNewSkillName(e.target.value)}
                    placeholder="Skill name (e.g. SaaS Feature Teaser)"
                  />
                  <Textarea
                    rows={2}
                    value={newSkillInstructions}
                    onChange={e => setNewSkillInstructions(e.target.value)}
                    placeholder="Instructions for Claude's storyboard & video style…"
                  />
                  <Input
                    value={newSkillPacing}
                    onChange={e => setNewSkillPacing(e.target.value)}
                    placeholder="Pacing guide (e.g. 4 scenes, 3s each)"
                  />
                  <div className="flex gap-2">
                    <Button size="sm" variant="accent" onClick={createSkill} disabled={busy === 'skill'}>
                      Save Skill
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setShowNewSkill(false)}>Cancel</Button>
                  </div>
                </div>
              )}

              <Field label="Aspect Ratio">
                <Select value={aspectRatio} onChange={e => setAspectRatio(e.target.value)}>
                  <option value="9:16">9:16 (Reels / TikTok / Shorts)</option>
                  <option value="16:9">16:9 (YouTube / Web)</option>
                  <option value="1:1">1:1 (Square Feed)</option>
                </Select>
              </Field>

              <Field label="Video Brief" required>
                <Textarea
                  rows={4}
                  value={brief}
                  onChange={e => setBrief(e.target.value)}
                  placeholder="Launch our new AI analytics dashboard: show the live metrics screen, highlight 1-click reports, and drive signups."
                />
              </Field>

              <Button variant="accent" onClick={runStage1} disabled={busy === 'stage1'}>
                {busy === 'stage1'
                  ? <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Generating Storyboard…</>
                  : <><Sparkles className="mr-1.5 h-4 w-4" /> Generate Storyboard with Claude</>}
              </Button>
            </Card>
          </div>

          <div className="lg:col-span-6">
            <Card className="space-y-3">
              <CardHeader title="Storyboard Output" description="Review Claude's scene breakdown before attaching Figma screens." />
              {activePipeline?.storyboard ? (
                <div className="space-y-3">
                  <div className="rounded-lg bg-zinc-50 p-3 text-xs">
                    <div className="font-semibold text-zinc-900">{activePipeline.storyboard.title}</div>
                    <div className="text-zinc-600">{activePipeline.storyboard.hookSummary}</div>
                  </div>
                  {activePipeline.storyboard.scenes.map(sc => (
                    <div key={sc.id} className="rounded-lg border border-zinc-200 p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between font-semibold text-zinc-900">
                        <span>Scene {sc.order}: {sc.title}</span>
                        <Badge>{sc.durationSeconds}s · {sc.cameraMotion}</Badge>
                      </div>
                      <p className="text-zinc-600">{sc.visualDescription}</p>
                      <p className="text-indigo-700">Figma hint: {sc.figmaScreenHint}</p>
                      <p className="text-zinc-800 font-medium">Overlay: “{sc.textOverlay}”</p>
                    </div>
                  ))}
                  <Button size="sm" variant="primary" onClick={() => setActiveStage('figma')}>
                    Continue to Stage 2: Figma <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <p className="py-8 text-center text-xs text-zinc-500">
                  Run Stage 1 to generate your skill-guided storyboard.
                </p>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* STAGE 2: FIGMA COMPONENTS & SCREENS */}
      {activeStage === 'figma' && (
        <Card className="space-y-5">
          <CardHeader
            icon={Layers}
            title="Stage 2: Figma Screens & Components"
            description="Connect a Figma file to pull app/web screens and map them to your storyboard scenes."
          />

          <div className="flex flex-wrap gap-2">
            <div className="flex-1 min-w-[260px]">
              <Input
                value={figmaInput}
                onChange={e => setFigmaInput(e.target.value)}
                placeholder="https://www.figma.com/design/FILE_KEY/App-Screens or FILE_KEY"
              />
            </div>
            <Button variant="secondary" onClick={inspectFigma} disabled={busy === 'figma-inspect'}>
              {busy === 'figma-inspect' ? 'Fetching…' : 'Fetch Figma Screens'}
            </Button>
          </div>

          {inspectedScreens.length > 0 && (
            <div className="space-y-2">
              <SectionLabel>Available Figma Frames &amp; Components (click to select)</SectionLabel>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {inspectedScreens.map(sc => {
                  const isSel = selectedScreens.some(x => x.nodeId === sc.nodeId);
                  return (
                    <button
                      key={sc.nodeId}
                      onClick={() => toggleScreen(sc)}
                      className={`overflow-hidden rounded-lg border text-left transition ${
                        isSel ? 'border-indigo-600 ring-2 ring-indigo-500/30' : 'border-zinc-200 hover:border-zinc-300'
                      }`}
                    >
                      {sc.imageUrl ? (
                        <img src={sc.imageUrl} alt={sc.name} className="h-32 w-full bg-zinc-100 object-contain" />
                      ) : (
                        <div className="flex h-32 items-center justify-center bg-zinc-100 text-xs text-zinc-400">No preview</div>
                      )}
                      <div className="p-2 text-xs">
                        <div className="truncate font-semibold text-zinc-900">{sc.name}</div>
                        <div className="truncate text-[11px] text-zinc-500">{sc.pageName} · {sc.type}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {selectedScreens.length > 0 && activePipeline?.storyboard?.scenes && (
            <div className="space-y-2">
              <SectionLabel>Map Selected Screens to Storyboard Scenes</SectionLabel>
              <div className="space-y-2">
                {selectedScreens.map(sc => (
                  <div key={sc.nodeId} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 p-2.5 text-xs">
                    <span className="font-medium text-zinc-900">{sc.name}</span>
                    <Select
                      value={sc.sceneId || ''}
                      onChange={e => assignScreenToScene(sc.nodeId, e.target.value)}
                    >
                      <option value="">Auto-assign</option>
                      {activePipeline.storyboard!.scenes.map(scene => (
                        <option key={scene.id} value={scene.id}>
                          Scene {scene.order}: {scene.title}
                        </option>
                      ))}
                    </Select>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <Button variant="ghost" onClick={() => setActiveStage('storyboard')}>Back</Button>
            <Button variant="accent" onClick={runStage2Save} disabled={!activePipeline || busy === 'stage2'}>
              {busy === 'stage2' ? 'Saving…' : 'Save Screens & Continue to ChatGPT'}
            </Button>
          </div>
        </Card>
      )}

      {/* STAGE 3: CHATGPT VIDEO PROMPTING */}
      {activeStage === 'prompts' && (
        <Card className="space-y-5">
          <CardHeader
            icon={MessageSquareCode}
            title="Stage 3: ChatGPT Video Prompting"
            description="ChatGPT synthesizes the Claude storyboard and Figma screens into production motion prompts."
          />

          <div className="flex gap-2">
            <Button variant="accent" onClick={runStage3} disabled={!activePipeline || busy === 'stage3'}>
              {busy === 'stage3'
                ? <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Synthesizing Prompts…</>
                : <><MessageSquareCode className="mr-1.5 h-4 w-4" /> Generate Prompts with ChatGPT</>}
            </Button>
          </div>

          {activePipeline?.chatgptPrompts && (
            <div className="space-y-4">
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs space-y-1">
                <div className="font-semibold text-zinc-900">Master Creative Prompt</div>
                <p className="text-zinc-700">{activePipeline.chatgptPrompts.masterPrompt}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {activePipeline.chatgptPrompts.colorPalette?.map((hex, i) => (
                    <span key={i} className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-2 py-0.5 text-[11px]">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: hex }} />
                      {hex}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {activePipeline.chatgptPrompts.scenePrompts?.map(sp => (
                  <div key={sp.sceneId} className="rounded-lg border border-zinc-200 p-3 text-xs space-y-1">
                    <div className="font-semibold text-zinc-900">{sp.sceneId}</div>
                    <p className="text-zinc-700">{sp.prompt}</p>
                    <p className="text-indigo-700">Motion: {sp.motionCue} · Timing: {sp.overlayTiming}</p>
                  </div>
                ))}
              </div>

              <Button variant="primary" onClick={() => setActiveStage('render')}>
                Continue to Stage 4: Claude Video <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* STAGE 4: CLAUDE VIDEO GENERATION & SKILL ITERATION */}
      {activeStage === 'render' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <Card className="space-y-4">
              <CardHeader
                icon={Clapperboard}
                title="Stage 4: Claude Video Generation"
                description="Claude compiles the storyboard, Figma screens, and ChatGPT prompts into an animated video."
              />

              <div className="flex flex-wrap gap-2">
                <Button variant="accent" onClick={runStage4Generate} disabled={!activePipeline || busy === 'stage4-gen'}>
                  {busy === 'stage4-gen'
                    ? <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Compiling Video…</>
                    : <><Wand2 className="mr-1.5 h-4 w-4" /> Generate Video with Claude</>}
                </Button>

                {activePipeline?.videoUrl && (
                  <Button variant="primary" onClick={sendToSchedule} disabled={scheduling}>
                    <Calendar className="mr-1.5 h-4 w-4" />
                    {scheduling ? 'Scheduling…' : 'Send to Schedule'}
                  </Button>
                )}
              </div>

              {activePipeline?.claudeComposition ? (
                <ClaudeVideoRenderer
                  brandId={brand.id}
                  title={activePipeline.title}
                  composition={activePipeline.claudeComposition}
                  onRendered={handleVideoRendered}
                  onError={msg => report('error', msg)}
                />
              ) : (
                <p className="py-10 text-center text-xs text-zinc-500">
                  Click “Generate Video with Claude” to compile and preview your video.
                </p>
              )}
            </Card>
          </div>

          <div className="space-y-5 lg:col-span-5">
            <Card className="space-y-4">
              <CardHeader
                icon={RefreshCw}
                title="Iterate &amp; Update Skill"
                description="Give feedback on the video. Claude will refine the video and evolve the Skill for future runs."
              />

              <Field label="Iteration Feedback">
                <Textarea
                  rows={3}
                  value={iterationFeedback}
                  onChange={e => setIterationFeedback(e.target.value)}
                  placeholder="Make the opening hook 1 second faster, use bolder contrast, and hold longer on the Figma dashboard screen."
                />
              </Field>

              <label className="flex items-center gap-2 text-xs text-zinc-700">
                <input
                  type="checkbox"
                  checked={applyToSkill}
                  onChange={e => setApplyToSkill(e.target.checked)}
                  className="rounded border-zinc-300"
                />
                <span>Also update Skill {activeSkill ? `"${activeSkill.name}"` : ''} with this feedback</span>
              </label>

              <Button
                variant="primary"
                onClick={runStage4Iterate}
                disabled={!activePipeline?.claudeComposition || busy === 'stage4-iter'}
              >
                {busy === 'stage4-iter'
                  ? <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Updating Video &amp; Skill…</>
                  : 'Iterate Video & Update Skill'}
              </Button>

              {activePipeline?.iterations && activePipeline.iterations.length > 0 && (
                <div className="space-y-2 border-t border-zinc-200 pt-3">
                  <SectionLabel>Iteration History</SectionLabel>
                  {activePipeline.iterations.map(it => (
                    <div key={it.id} className="rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 text-xs space-y-1">
                      <div className="font-medium text-zinc-900">“{it.feedback}”</div>
                      <div className="text-zinc-600">{it.reasoning}</div>
                      {it.appliedToSkill && <Badge tone="ok">Skill Updated</Badge>}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};
