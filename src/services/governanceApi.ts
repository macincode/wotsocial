/**
 * Client for the approval queue and spending policy.
 *
 * Both existed only as endpoints: a brand could be made to require approval,
 * and could be given spend caps, but nothing in the interface let anyone see
 * or change either. A control nobody can reach is not a control.
 */
import { IntegrationError } from './integrationsApi';
import { authFetch } from '../apiClient';

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  let res: Response;
  try {
    res = await authFetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) }
    });
  } catch (err: any) {
    throw new IntegrationError({
      message: `Could not reach the WotSocial server (${err?.message || 'network error'}).`,
      status: 0
    });
  }

  const text = await res.text();
  let body: any = {};
  if (text) {
    try { body = JSON.parse(text); }
    catch {
      throw new IntegrationError({
        message: `Unexpected server response (HTTP ${res.status}).`,
        status: res.status
      });
    }
  }

  if (!res.ok) {
    throw new IntegrationError({
      message: body?.error || `Request failed with HTTP ${res.status}`,
      status: res.status,
      details: body?.details
    });
  }
  return body as T;
};

/* ------------------------------------------------------------------ */
/* Types — mirror src/server/governance.ts                             */
/* ------------------------------------------------------------------ */

export interface BrandPolicy {
  brandId: string;
  requireApproval: boolean;
  approverRole: string;
  dailySpendCap: number | null;
  monthlySpendCap: number | null;
  maxCampaignDailyBudget: number | null;
  /** Fraction of a cap at which to warn, e.g. 0.8 for 80%. */
  spendAlertThreshold: number;
  /** Whether reaching a cap blocks activation or only warns. */
  blockOnCap: boolean;
  updatedAt?: string;
}

export interface SpendStatus {
  today: number;
  month: number;
  currency: string;
  dailyCap: number | null;
  monthlyCap: number | null;
  dailyRemaining: number | null;
  monthlyRemaining: number | null;
  state: 'ok' | 'approaching' | 'exceeded';
  messages: string[];
}

export type ApprovalDecision = 'pending' | 'approved' | 'rejected';

export interface ApprovalPost {
  content: string;
  mediaUrl: string | null;
  mediaType: string | null;
  platforms: string[];
  scheduledTime: string | null;
  status: string;
}

export interface Approval {
  id: string;
  postId: string;
  decision: ApprovalDecision;
  comment: string | null;
  requestedBy: string;
  reviewerEmail: string | null;
  requestedAt: string;
  decidedAt: string | null;
  post: ApprovalPost | null;
}

export interface SpendDay {
  date: string;
  campaignId: string;
  amount: number;
  currency: string;
}

/** What a single post needs before it may be published. */
export interface PostGate {
  requiresApproval: boolean;
  pending: Approval | null;
  latest: Approval | null;
  publishable: boolean;
}

/* ------------------------------------------------------------------ */
/* Calls                                                               */
/* ------------------------------------------------------------------ */

/** Only the fields a form actually edits, so an untouched field stays untouched. */
export type PolicyPatch = Partial<Omit<BrandPolicy, 'brandId' | 'updatedAt'>>;

export const governanceApi = {
  getPolicy: (brandId: string) =>
    request<{ policy: BrandPolicy; spend: SpendStatus }>(
      `/api/governance/policy?brandId=${encodeURIComponent(brandId)}`
    ),

  savePolicy: (brandId: string, patch: PolicyPatch) =>
    request<{ success: true; policy: BrandPolicy }>('/api/governance/policy', {
      method: 'PUT',
      body: JSON.stringify({ brandId, ...patch })
    }),

  listApprovals: (brandId: string) =>
    request<{ approvals: Approval[]; pending: number }>(
      `/api/governance/approvals?brandId=${encodeURIComponent(brandId)}`
    ),

  /** Sends a post for review. */
  submit: (brandId: string, postId: string) =>
    request<{ success: true; approval: Approval; message: string }>('/api/governance/approvals', {
      method: 'POST',
      body: JSON.stringify({ brandId, postId })
    }),

  /** A rejection must carry a reason; the server rejects one without. */
  decide: (postId: string, approve: boolean, comment?: string) =>
    request<{ success: true; approval: Approval; postStatus: string; message: string }>(
      `/api/governance/approvals/${encodeURIComponent(postId)}/decide`,
      { method: 'POST', body: JSON.stringify({ approve, comment }) }
    ),

  gateFor: (postId: string) =>
    request<PostGate>(`/api/governance/approvals/${encodeURIComponent(postId)}`),

  spend: (brandId: string) =>
    request<{ status: SpendStatus; byDay: SpendDay[] }>(
      `/api/governance/spend?brandId=${encodeURIComponent(brandId)}`
    )
};

/* ------------------------------------------------------------------ */
/* Formatting helpers shared by the governance views                   */
/* ------------------------------------------------------------------ */

export const money = (amount: number, currency = 'USD') => {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency', currency, maximumFractionDigits: 2
    }).format(amount);
  } catch {
    // An unrecognised currency code must not blank out the figure.
    return `${amount.toFixed(2)} ${currency}`;
  }
};

/** A cap that is not set reads as unlimited rather than as zero. */
export const capLabel = (cap: number | null, currency = 'USD') =>
  cap === null ? 'No cap' : money(cap, currency);

export const percentOfCap = (spent: number, cap: number | null): number | null =>
  cap === null || cap <= 0 ? null : Math.min(100, Math.round((spent / cap) * 100));
