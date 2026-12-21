/**
 * Governance: the approval queue, the brand's spending policy, and what has
 * actually been spent.
 *
 * The rules behind this page already existed and were already enforced on the
 * server. What was missing was any way to see or set them, so in practice
 * every brand ran on the defaults — approval off, no caps — and nobody could
 * tell that content was going straight out, or that a campaign was about to
 * run past a budget.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getBrands, getBrandById, getPosts, Brand, Post } from '../dbAdapter';
import {
  PageHeader, TabNav, Card, CardHeader, Button, Banner, Badge, StatCard,
  EmptyState, SectionLabel, Field, Input, Select, LoadingPage, Textarea
} from '../components/ui';
import {
  governanceApi, Approval, BrandPolicy, SpendStatus, SpendDay,
  PolicyPatch, money, capLabel, percentOfCap
} from '../services/governanceApi';
import { describeError } from '../services/integrationsApi';
import {
  ShieldCheck, CheckCircle2, XCircle, Clock, AlertTriangle, DollarSign,
  Send, Inbox, SlidersHorizontal, Receipt, Calendar, Layers, RefreshCw,
  TrendingUp, Lock, Unlock
} from 'lucide-react';

type Tab = 'queue' | 'policy' | 'spend';

const DECISION_TONE = {
  pending: 'warn',
  approved: 'ok',
  rejected: 'danger'
} as const;

const DECISION_ICON = {
  pending: Clock,
  approved: CheckCircle2,
  rejected: XCircle
} as const;

/** Reads as a sentence whichever role is set, including "anyone". */
const approverLabel = (role: string) =>
  role === 'any'
    ? 'Anyone with brand access may approve'
    : `An ${role} must approve before publishing`.replace(/^An (?=[^aeiou])/, 'A ');

const when = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });
};

export function Governance() {
  const navigate = useNavigate();
  const [brand, setBrand] = useState<Brand | null>(null);
  const [loading, setLoading] = useState(true);
  const [noBrands, setNoBrands] = useState(false);
  const [tab, setTab] = useState<Tab>('queue');

  const [policy, setPolicy] = useState<BrandPolicy | null>(null);
  const [spend, setSpend] = useState<SpendStatus | null>(null);
  const [byDay, setByDay] = useState<SpendDay[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Only one of the two is ever true of the last action, so showing a success
  // banner above a fresh failure would be reporting a result that no longer
  // holds. Each setter clears the other.
  const reportError = useCallback((message: string) => {
    setNotice(null);
    setError(message);
  }, []);
  const reportSuccess = useCallback((message: string) => {
    setError(null);
    setNotice(message);
  }, []);

  /* ---------------------------------------------------------------- */
  /* Loading                                                           */
  /* ---------------------------------------------------------------- */

  const loadBrand = useCallback(async (brandId?: string) => {
    const list = await getBrands();
    if (!list.length) {
      setNoBrands(true);
      setLoading(false);
      return null;
    }
    const activeId = brandId || localStorage.getItem('activeBrandId') || list[0].id;
    const found = (await getBrandById(activeId)) || list[0];
    localStorage.setItem('activeBrandId', found.id);
    setBrand(found);
    return found;
  }, []);

  const loadGovernance = useCallback(async (brandId: string) => {
    setError(null);
    try {
      const [policyRes, spendRes, approvalRes, postList] = await Promise.all([
        governanceApi.getPolicy(brandId),
        governanceApi.spend(brandId),
        governanceApi.listApprovals(brandId),
        getPosts(brandId)
      ]);
      setPolicy(policyRes.policy);
      setSpend(spendRes.status);
      setByDay(spendRes.byDay);
      setApprovals(approvalRes.approvals);
      setPosts(postList);
    } catch (err) {
      reportError(describeError(err));
    }
  }, [reportError]);

  useEffect(() => {
    (async () => {
      const found = await loadBrand();
      if (found) await loadGovernance(found.id);
      setLoading(false);
    })();
  }, [loadBrand, loadGovernance]);

  // The brand picker lives in the sidebar, so a change there has to reach here.
  useEffect(() => {
    const onBrandChange = async () => {
      setLoading(true);
      const found = await loadBrand(localStorage.getItem('activeBrandId') || undefined);
      if (found) await loadGovernance(found.id);
      setLoading(false);
    };
    window.addEventListener('activeBrandChanged', onBrandChange);
    return () => window.removeEventListener('activeBrandChanged', onBrandChange);
  }, [loadBrand, loadGovernance]);

  const refresh = async () => {
    if (!brand) return;
    setBusy(true);
    await loadGovernance(brand.id);
    setBusy(false);
  };

  /* ---------------------------------------------------------------- */
  /* Derived                                                           */
  /* ---------------------------------------------------------------- */

  const pending = useMemo(
    () => approvals.filter(a => a.decision === 'pending'),
    [approvals]
  );
  const decided = useMemo(
    () => approvals.filter(a => a.decision !== 'pending'),
    [approvals]
  );

  // Anything not yet out and not already in the queue can still be submitted.
  const queuedIds = useMemo(() => new Set(approvals.map(a => a.postId)), [approvals]);
  const submittable = useMemo(
    () => posts.filter(p =>
      !queuedIds.has(p.id) && !['published', 'publishing'].includes(p.status)
    ),
    [posts, queuedIds]
  );

  if (loading) return <LoadingPage label="Loading governance…" />;

  if (noBrands) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-6">
        <PageHeader
          eyebrow="Governance"
          title="Approvals and spending"
          description="Who signs off on content before it goes out, and how much a brand may spend."
        />
        <Card padded={false}>
          <EmptyState
            icon={ShieldCheck}
            title="No brands yet"
            description="Approval rules and spend caps are set per brand. Create one first and its policy will appear here."
            action={<Button variant="accent" onClick={() => navigate('/brand-setup')}>Create a brand</Button>}
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        eyebrow="Governance"
        title="Approvals and spending"
        description="Content review and budget limits for this brand. Both are enforced server-side, so a post or a campaign that breaches them is refused rather than merely flagged."
        // The layout already carries the brand picker; a second one here just
        // gave the page two controls that did the same thing.
        actions={<Button icon={RefreshCw} onClick={refresh} loading={busy}>Refresh</Button>}
      />

      {error && <Banner kind="error" message={error} onDismiss={() => setError(null)} />}
      {notice && <Banner kind="success" message={notice} onDismiss={() => setNotice(null)} />}

      {/* The one thing a reviewer needs to know on arrival. */}
      <PolicySummary policy={policy} spend={spend} pending={pending.length} />

      <TabNav
        active={tab}
        onChange={(id) => setTab(id as Tab)}
        tabs={[
          { id: 'queue', label: 'Approval queue', icon: Inbox, count: pending.length },
          { id: 'policy', label: 'Policy', icon: SlidersHorizontal },
          { id: 'spend', label: 'Spend', icon: Receipt }
        ]}
      />

      {tab === 'queue' && (
        <ApprovalQueue
          brand={brand}
          policy={policy}
          pending={pending}
          decided={decided}
          submittable={submittable}
          onDone={async (message) => {
            reportSuccess(message);
            if (brand) await loadGovernance(brand.id);
          }}
          onError={reportError}
        />
      )}

      {tab === 'policy' && (
        <PolicyEditor
          brand={brand}
          policy={policy}
          currency={spend?.currency || 'USD'}
          onSaved={async (next, message) => {
            setPolicy(next);
            reportSuccess(message);
            if (brand) await loadGovernance(brand.id);
          }}
          onError={reportError}
        />
      )}

      {tab === 'spend' && <SpendView spend={spend} byDay={byDay} policy={policy} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Summary strip                                                       */
/* ------------------------------------------------------------------ */

function PolicySummary({
  policy, spend, pending
}: { policy: BrandPolicy | null; spend: SpendStatus | null; pending: number }) {
  if (!policy || !spend) return null;
  const currency = spend.currency;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Review"
          icon={policy.requireApproval ? Lock : Unlock}
          tone={policy.requireApproval ? 'accent' : 'neutral'}
          value={policy.requireApproval ? 'Required' : 'Off'}
          hint={
            policy.requireApproval
              ? approverLabel(policy.approverRole)
              : 'Posts publish without a second pair of eyes'
          }
        />
        <StatCard
          label="Awaiting decision"
          icon={Inbox}
          tone={pending > 0 ? 'blush' : 'neutral'}
          value={pending}
          hint={pending === 1 ? '1 post in the queue' : `${pending} posts in the queue`}
        />
        <StatCard
          label="Spent today"
          icon={DollarSign}
          tone={spend.state === 'exceeded' ? 'blush' : spend.state === 'approaching' ? 'accent' : 'neutral'}
          value={money(spend.today, currency)}
          hint={`of ${capLabel(spend.dailyCap, currency)}`}
        />
        <StatCard
          label="Spent this month"
          icon={TrendingUp}
          value={money(spend.month, currency)}
          hint={`of ${capLabel(spend.monthlyCap, currency)}`}
        />
      </div>

      {/* The server's own words, so the warning here matches the refusal there. */}
      {spend.messages.map((message, i) => (
        <Banner
          key={i}
          kind={spend.state === 'exceeded' ? 'error' : 'warning'}
          message={message}
          detail={
            spend.state === 'exceeded'
              ? policy.blockOnCap
                ? 'Activating or raising delivery is blocked until the cap is raised or the period rolls over.'
                : 'This policy only warns, so delivery continues. Turn on cap blocking to stop it.'
              : undefined
          }
        />
      ))}

      {!policy.requireApproval && (
        <Banner
          kind="info"
          message="This brand publishes without review."
          detail="Anyone with access can send content straight to the audience. Turn on approval under Policy to require a second pair of eyes."
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Queue                                                               */
/* ------------------------------------------------------------------ */

function ApprovalQueue({
  brand, policy, pending, decided, submittable, onDone, onError
}: {
  brand: Brand | null;
  policy: BrandPolicy | null;
  pending: Approval[];
  decided: Approval[];
  submittable: Post[];
  onDone: (message: string) => Promise<void> | void;
  onError: (message: string) => void;
}) {
  const [working, setWorking] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [showHistory, setShowHistory] = useState(false);

  const decide = async (postId: string, approve: boolean, comment?: string) => {
    setWorking(postId);
    try {
      const res = await governanceApi.decide(postId, approve, comment);
      setRejecting(null);
      setReason('');
      await onDone(res.message);
    } catch (err) {
      onError(describeError(err));
    } finally {
      setWorking(null);
    }
  };

  const submit = async (postId: string) => {
    if (!brand) return;
    setWorking(postId);
    try {
      const res = await governanceApi.submit(brand.id, postId);
      await onDone(res.message);
    } catch (err) {
      onError(describeError(err));
    } finally {
      setWorking(null);
    }
  };

  return (
    <div className="space-y-6">
      <Card padded={false}>
        <div className="p-6 pb-0">
          <CardHeader
            icon={Inbox}
            title="Waiting on a decision"
            description="Each one is a post that cannot be published until it is approved. A rejection needs a reason, so the author knows what to change."
          />
        </div>

        {pending.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="Nothing waiting"
            description={
              policy?.requireApproval
                ? 'Every post for this brand has been decided.'
                : 'This brand does not require approval, so nothing collects here. Posts can still be sent for review individually.'
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {pending.map(approval => (
              <li key={approval.id} className="space-y-4 p-6">
                <ApprovalBody approval={approval} />

                {rejecting === approval.postId ? (
                  <div className="space-y-3 rounded-xl border border-line bg-sunk p-4">
                    <Field
                      label="Why are you rejecting it?"
                      hint="The author sees this, so be specific about what needs to change."
                      required
                    >
                      <Textarea
                        rows={3}
                        value={reason}
                        autoFocus
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="The claim in the second line needs a source before this can go out."
                      />
                    </Field>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="danger"
                        icon={XCircle}
                        disabled={!reason.trim()}
                        loading={working === approval.postId}
                        onClick={() => decide(approval.postId, false, reason)}
                      >
                        Reject
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => { setRejecting(null); setReason(''); }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="accent"
                      icon={CheckCircle2}
                      loading={working === approval.postId}
                      onClick={() => decide(approval.postId, true)}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="danger"
                      icon={XCircle}
                      onClick={() => { setRejecting(approval.postId); setReason(''); }}
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Submitting is how a post enters the queue, so it belongs next to it. */}
      <Card padded={false}>
        <div className="p-6 pb-0">
          <CardHeader
            icon={Send}
            title="Send something for review"
            description="Drafts and scheduled posts that have not been through review yet."
            actions={<Badge tone="neutral">{submittable.length} eligible</Badge>}
          />
        </div>

        {submittable.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="Nothing left to submit"
            description="Every post for this brand is either already in the queue or already published."
          />
        ) : (
          <ul className="divide-y divide-line">
            {submittable.slice(0, 25).map(post => (
              <li key={post.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="line-clamp-2 break-words text-xs leading-relaxed text-ink-2">
                    {post.content || <span className="italic text-ink-4">No copy yet</span>}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="neutral">{post.status}</Badge>
                    {(post.platforms || []).map(p => (
                      <Badge key={p} tone="accent">{p}</Badge>
                    ))}
                  </div>
                </div>
                <Button
                  icon={Send}
                  size="sm"
                  loading={working === post.id}
                  onClick={() => submit(post.id)}
                  className="shrink-0"
                >
                  Send for review
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {decided.length > 0 && (
        <Card padded={false}>
          <div className="p-6 pb-0">
            <CardHeader
              icon={Clock}
              title="Already decided"
              description="The record of who approved or rejected what, and why."
              actions={
                <Button size="sm" variant="ghost" onClick={() => setShowHistory(v => !v)}>
                  {showHistory ? 'Hide' : `Show ${decided.length}`}
                </Button>
              }
            />
          </div>

          {showHistory && (
            <ul className="divide-y divide-line">
              {decided.map(approval => (
                <li key={approval.id} className="p-6">
                  <ApprovalBody approval={approval} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}

/** The shared rendering of one approval, used in the queue and the history. */
function ApprovalBody({ approval }: { approval: Approval }) {
  const Icon = DECISION_ICON[approval.decision];
  const post = approval.post;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={DECISION_TONE[approval.decision]}>
          <Icon className="mr-1 h-3 w-3" />
          {approval.decision}
        </Badge>
        {post?.platforms?.map(p => <Badge key={p} tone="accent">{p}</Badge>)}
        {post?.scheduledTime && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-4">
            <Calendar className="h-3 w-3" />
            {when(post.scheduledTime)}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-4 sm:flex-row">
        {post?.mediaUrl && (
          <div className="shrink-0">
            {post.mediaType === 'video' ? (
              <video
                src={post.mediaUrl}
                controls
                className="h-28 w-28 rounded-xl border border-line object-cover"
              />
            ) : (
              <img
                src={post.mediaUrl}
                alt=""
                className="h-28 w-28 rounded-xl border border-line object-cover"
              />
            )}
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-ink-2">
            {post?.content || <span className="italic text-ink-4">This post no longer exists.</span>}
          </p>
        </div>
      </div>

      <dl className="grid gap-x-6 gap-y-1.5 text-[11px] sm:grid-cols-2">
        <div className="flex gap-2">
          <dt className="font-bold text-ink-4">Requested</dt>
          <dd className="text-ink-3">{when(approval.requestedAt)}</dd>
        </div>
        {approval.decidedAt && (
          <div className="flex gap-2">
            <dt className="font-bold text-ink-4">Decided</dt>
            <dd className="text-ink-3">{when(approval.decidedAt)}</dd>
          </div>
        )}
        {approval.reviewerEmail && (
          <div className="flex gap-2">
            <dt className="font-bold text-ink-4">Reviewer</dt>
            <dd className="break-all text-ink-3">{approval.reviewerEmail}</dd>
          </div>
        )}
      </dl>

      {approval.comment && (
        <div className="rounded-xl border border-line bg-sunk px-4 py-3">
          <SectionLabel className="mb-1">Reviewer note</SectionLabel>
          <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-ink-2">
            {approval.comment}
          </p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Policy editor                                                       */
/* ------------------------------------------------------------------ */

/** Empty means "no cap"; the server reads null the same way. */
const toCap = (value: string): number | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
};

function PolicyEditor({
  brand, policy, currency, onSaved, onError
}: {
  brand: Brand | null;
  policy: BrandPolicy | null;
  currency: string;
  onSaved: (policy: BrandPolicy, message: string) => Promise<void> | void;
  onError: (message: string) => void;
}) {
  const [requireApproval, setRequireApproval] = useState(false);
  const [approverRole, setApproverRole] = useState('admin');
  const [dailyCap, setDailyCap] = useState('');
  const [monthlyCap, setMonthlyCap] = useState('');
  const [perCampaign, setPerCampaign] = useState('');
  const [threshold, setThreshold] = useState('80');
  const [blockOnCap, setBlockOnCap] = useState(true);
  const [saving, setSaving] = useState(false);

  // Reset the form whenever the brand's stored policy changes under it.
  useEffect(() => {
    if (!policy) return;
    setRequireApproval(policy.requireApproval);
    setApproverRole(policy.approverRole);
    setDailyCap(policy.dailySpendCap === null ? '' : String(policy.dailySpendCap));
    setMonthlyCap(policy.monthlySpendCap === null ? '' : String(policy.monthlySpendCap));
    setPerCampaign(policy.maxCampaignDailyBudget === null ? '' : String(policy.maxCampaignDailyBudget));
    setThreshold(String(Math.round(policy.spendAlertThreshold * 100)));
    setBlockOnCap(policy.blockOnCap);
  }, [policy]);

  const dirty = useMemo(() => {
    if (!policy) return false;
    return (
      requireApproval !== policy.requireApproval ||
      approverRole !== policy.approverRole ||
      toCap(dailyCap) !== policy.dailySpendCap ||
      toCap(monthlyCap) !== policy.monthlySpendCap ||
      toCap(perCampaign) !== policy.maxCampaignDailyBudget ||
      Number(threshold) !== Math.round(policy.spendAlertThreshold * 100) ||
      blockOnCap !== policy.blockOnCap
    );
  }, [policy, requireApproval, approverRole, dailyCap, monthlyCap, perCampaign, threshold, blockOnCap]);

  const save = async () => {
    if (!brand) return;
    setSaving(true);
    try {
      const patch: PolicyPatch = {
        requireApproval,
        approverRole,
        dailySpendCap: toCap(dailyCap),
        monthlySpendCap: toCap(monthlyCap),
        maxCampaignDailyBudget: toCap(perCampaign),
        spendAlertThreshold: Number(threshold) / 100,
        blockOnCap
      };
      const res = await governanceApi.savePolicy(brand.id, patch);
      await onSaved(res.policy, 'Policy saved. It applies to the next post and the next campaign change.');
    } catch (err) {
      onError(describeError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="space-y-5">
        <CardHeader
          icon={ShieldCheck}
          title="Content review"
          description="With review on, a post must be approved before it can be published — including by the scheduler, which will leave an unapproved post where it is rather than sending it."
        />

        <Toggle
          checked={requireApproval}
          onChange={setRequireApproval}
          label="Require approval before publishing"
          hint="Applies to every channel: scheduled posts, Instagram, WhatsApp broadcasts and ad creative."
        />

        <Field
          label="Who may approve"
          hint="A reviewer cannot approve their own submission, whatever their role."
          className="max-w-xs"
        >
          <Select value={approverRole} onChange={(e) => setApproverRole(e.target.value)}>
            <option value="admin">Admin</option>
            <option value="reviewer">Reviewer</option>
            <option value="editor">Editor</option>
            <option value="any">Anyone with brand access</option>
          </Select>
        </Field>
      </Card>

      <Card className="space-y-5">
        <CardHeader
          icon={DollarSign}
          title="Spending limits"
          description={`Caps are in ${currency} and cover paid delivery across Meta and Google Ads. Leave a field empty for no cap.`}
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Daily cap" hint="Total spend allowed across all campaigns in a day.">
            <Input
              type="number" min="0" step="1" inputMode="decimal"
              value={dailyCap}
              onChange={(e) => setDailyCap(e.target.value)}
              placeholder="No cap"
            />
          </Field>
          <Field label="Monthly cap" hint="Cannot be lower than the daily cap.">
            <Input
              type="number" min="0" step="1" inputMode="decimal"
              value={monthlyCap}
              onChange={(e) => setMonthlyCap(e.target.value)}
              placeholder="No cap"
            />
          </Field>
          <Field
            label="Maximum daily budget per campaign"
            hint="A campaign asking for more than this is refused outright, before it reaches the ad platform."
          >
            <Input
              type="number" min="0" step="1" inputMode="decimal"
              value={perCampaign}
              onChange={(e) => setPerCampaign(e.target.value)}
              placeholder="No limit"
            />
          </Field>
          <Field label="Warn at" hint="How full a cap has to be before this page and the API start warning.">
            <Select value={threshold} onChange={(e) => setThreshold(e.target.value)}>
              <option value="50">50% of cap</option>
              <option value="60">60% of cap</option>
              <option value="70">70% of cap</option>
              <option value="80">80% of cap</option>
              <option value="90">90% of cap</option>
              <option value="95">95% of cap</option>
            </Select>
          </Field>
        </div>

        <Toggle
          checked={blockOnCap}
          onChange={setBlockOnCap}
          label="Block new delivery once a cap is reached"
          hint={
            blockOnCap
              ? 'Activating a campaign or raising a budget is refused past the cap.'
              : 'Past the cap this only warns. Delivery continues and spend keeps accruing.'
          }
        />

        {!blockOnCap && (
          <Banner
            kind="warning"
            message="With blocking off, a cap is only a notification."
            detail="Spend can run past it until someone notices. Leave blocking on unless a campaign genuinely has to keep running."
          />
        )}
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="accent" onClick={save} loading={saving} disabled={!dirty}>
          Save policy
        </Button>
        {dirty && <span className="text-[11px] font-semibold text-warn">Unsaved changes</span>}
        {policy?.updatedAt && !dirty && (
          <span className="text-[11px] font-semibold text-ink-4">
            Last changed {when(policy.updatedAt)}
          </span>
        )}
      </div>
    </div>
  );
}

/** A labelled switch. Checkboxes are hard to read at this density. */
function Toggle({
  checked, onChange, label, hint
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3.5">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={
          'relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors ' +
          (checked ? 'bg-accent' : 'bg-line-strong')
        }
      >
        <span
          className={
            'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-all ' +
            (checked ? 'left-[18px]' : 'left-0.5')
          }
        />
      </button>
      <span className="min-w-0 space-y-1">
        <span className="block text-xs font-bold text-ink">{label}</span>
        {hint && <span className="block text-[11px] leading-relaxed text-ink-3">{hint}</span>}
      </span>
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Spend                                                               */
/* ------------------------------------------------------------------ */

function SpendView({
  spend, byDay, policy
}: { spend: SpendStatus | null; byDay: SpendDay[]; policy: BrandPolicy | null }) {
  // Several campaigns can report on the same day, so the chart sums them.
  // This runs before the early return below: a hook must not sit behind a
  // conditional, or React loses track of the order between renders.
  const days = useMemo(() => {
    const totals = new Map<string, number>();
    for (const row of byDay) {
      totals.set(row.date, (totals.get(row.date) || 0) + row.amount);
    }
    return [...totals.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-30)
      .map(([date, amount]) => ({ date, amount }));
  }, [byDay]);

  if (!spend) return null;
  const currency = spend.currency;
  const peak = Math.max(...days.map(d => d.amount), spend.dailyCap || 0, 1);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <CapMeter
          label="Today"
          spent={spend.today}
          cap={spend.dailyCap}
          remaining={spend.dailyRemaining}
          currency={currency}
          threshold={policy?.spendAlertThreshold ?? 0.8}
        />
        <CapMeter
          label="This month"
          spent={spend.month}
          cap={spend.monthlyCap}
          remaining={spend.monthlyRemaining}
          currency={currency}
          threshold={policy?.spendAlertThreshold ?? 0.8}
        />
      </div>

      <Card padded={false}>
        <div className="p-6 pb-4">
          <CardHeader
            icon={Receipt}
            title="Daily spend"
            description="Recorded from the ad platforms' own insights, so recent days move as attribution settles."
          />
        </div>

        {days.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No spend recorded"
            description="Figures appear here once a campaign has run and its insights have been pulled in."
          />
        ) : (
          <div className="space-y-2 px-6 pb-6">
            {days.map(day => {
              const share = Math.max(2, Math.round((day.amount / peak) * 100));
              const overCap = spend.dailyCap !== null && day.amount >= spend.dailyCap;
              return (
                <div key={day.date} className="flex items-center gap-3">
                  <span className="w-20 shrink-0 text-[11px] font-semibold tabular text-ink-4">
                    {day.date.slice(5)}
                  </span>
                  <div className="h-5 min-w-0 flex-1 overflow-hidden rounded-md bg-sunk">
                    <div
                      className={'h-full rounded-md ' + (overCap ? 'bg-danger' : 'bg-accent')}
                      style={{ width: `${share}%` }}
                    />
                  </div>
                  <span className="w-24 shrink-0 text-right text-[11px] font-bold tabular text-ink-2">
                    {money(day.amount, currency)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

function CapMeter({
  label, spent, cap, remaining, currency, threshold
}: {
  label: string;
  spent: number;
  cap: number | null;
  remaining: number | null;
  currency: string;
  threshold: number;
}) {
  const pct = percentOfCap(spent, cap);
  const tone =
    pct === null ? 'bg-accent'
      : pct >= 100 ? 'bg-danger'
        : pct >= threshold * 100 ? 'bg-warn'
          : 'bg-accent';

  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <SectionLabel>{label}</SectionLabel>
        {pct !== null && (
          <Badge tone={pct >= 100 ? 'danger' : pct >= threshold * 100 ? 'warn' : 'neutral'}>
            {pct}% of cap
          </Badge>
        )}
      </div>

      <div className="text-[26px] font-extrabold leading-none tabular text-ink">
        {money(spent, currency)}
      </div>

      {cap === null ? (
        <p className="text-[11px] font-semibold text-ink-4">
          No cap set — spend is unbounded for this period.
        </p>
      ) : (
        <>
          <div className="h-2 overflow-hidden rounded-full bg-sunk">
            <div className={'h-full rounded-full ' + tone} style={{ width: `${Math.min(100, pct ?? 0)}%` }} />
          </div>
          <p className="text-[11px] font-semibold text-ink-4">
            {money(remaining ?? 0, currency)} left of {money(cap, currency)}
          </p>
        </>
      )}
    </Card>
  );
}
