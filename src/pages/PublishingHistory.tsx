import { useCallback, useEffect, useMemo, useState } from 'react';
import { format, formatDistanceToNow } from 'date-fns';
import {
  AlertCircle, CheckCircle2, Clock, ExternalLink, History, RefreshCw
} from 'lucide-react';
import { getBrandById, getBrands, Brand } from '../dbAdapter';
import { BrandSelector } from '../components/BrandSelector';
import {
  PageHeader, Card, Banner, Badge, EmptyState, Select, Spinner, Button, Field
} from '../components/ui';
import { useActiveBrandId } from '../hooks/useActiveBrandId';
import {
  describeError, publishingHistory, PublishingHistoryItem, PublishingHistorySummary
} from '../services/integrationsApi';

const EMPTY_SUMMARY: PublishingHistorySummary = {
  total: 0, published: 0, failed: 0, inProgress: 0
};

const SOURCE_LABELS: Record<PublishingHistoryItem['source'], string> = {
  instagram: 'Instagram Studio',
  video: 'Video Studio',
  schedule: 'Schedule'
};

const statusTone = (status: string): 'ok' | 'danger' | 'warn' | 'accent' | 'neutral' => {
  if (status === 'PUBLISHED' || status === 'PUBLISH_COMPLETE' || status === 'SENT_TO_INBOX') return 'ok';
  if (status === 'FAILED') return 'danger';
  if (status === 'PUBLISHING' || status === 'CREATING_CONTAINER') return 'warn';
  return 'accent';
};

const when = (iso: string) => {
  try {
    const date = new Date(iso);
    return {
      relative: formatDistanceToNow(date, { addSuffix: true }),
      exact: format(date, 'MMM d, yyyy · h:mm a')
    };
  } catch {
    return { relative: iso, exact: iso };
  }
};

export function PublishingHistory() {
  const navbarBrandId = useActiveBrandId();
  const [brand, setBrand] = useState<Brand | null>(null);
  const [items, setItems] = useState<PublishingHistoryItem[]>([]);
  const [summary, setSummary] = useState<PublishingHistorySummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [platform, setPlatform] = useState('all');
  const [status, setStatus] = useState('all');
  const [source, setSource] = useState('all');

  const loadBrand = useCallback(async (brandIdToLoad?: string) => {
    const activeId = brandIdToLoad || navbarBrandId || localStorage.getItem('activeBrandId') || '';
    let current: Brand | null = null;
    if (activeId) current = await getBrandById(activeId);
    if (!current) {
      const all = await getBrands();
      current = all[0] || null;
    }
    setBrand(current);
    return current;
  }, [navbarBrandId]);

  const loadHistory = useCallback(async (brandId: string, silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setBanner(null);
    try {
      const res = await publishingHistory(brandId);
      setItems(res.items || []);
      setSummary(res.summary || EMPTY_SUMMARY);
    } catch (err) {
      setItems([]);
      setSummary(EMPTY_SUMMARY);
      setBanner(describeError(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const current = await loadBrand(navbarBrandId || undefined);
        if (cancelled) return;
        if (!current) {
          setItems([]);
          setSummary(EMPTY_SUMMARY);
          setLoading(false);
          return;
        }
        await loadHistory(current.id);
      } catch (err) {
        if (!cancelled) {
          setBanner(describeError(err));
          setLoading(false);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [navbarBrandId, loadBrand, loadHistory]);

  const platforms = useMemo(() => {
    const set = new Set(items.map(item => item.platform).filter(Boolean));
    return Array.from(set).sort();
  }, [items]);

  const statuses = useMemo(() => {
    const set = new Set(items.map(item => item.status).filter(Boolean));
    return Array.from(set).sort();
  }, [items]);

  const visible = useMemo(() => items.filter(item => {
    if (platform !== 'all' && item.platform !== platform) return false;
    if (status !== 'all' && item.status !== status) return false;
    if (source !== 'all' && item.source !== source) return false;
    return true;
  }), [items, platform, status, source]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Assets & Scheduler"
        title="Publishing History"
        description="One feed of Instagram, TikTok, YouTube, and scheduled publish outcomes, including remote IDs, permalinks, and errors."
        actions={
          <>
            {brand && (
              <BrandSelector
                activeBrandId={brand.id}
                onBrandChange={(selected) => {
                  setBrand(selected);
                  localStorage.setItem('activeBrandId', selected.id);
                  loadHistory(selected.id);
                }}
              />
            )}
            <Button
              icon={RefreshCw}
              loading={refreshing}
              disabled={!brand}
              onClick={() => brand && loadHistory(brand.id, true)}
            >
              Refresh
            </Button>
          </>
        }
      />

      {banner && <Banner kind="error" message={banner} onDismiss={() => setBanner(null)} />}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Total', value: summary.total, icon: History, wrap: 'bg-sunk text-ink' },
          { label: 'Published', value: summary.published, icon: CheckCircle2, wrap: 'bg-ok-soft text-ok' },
          { label: 'Failed', value: summary.failed, icon: AlertCircle, wrap: 'bg-danger-soft text-danger' },
          { label: 'In progress', value: summary.inProgress, icon: Clock, wrap: 'bg-warn-soft text-warn' }
        ].map(card => (
          <Card key={card.label} className="flex items-center gap-3 p-4">
            <div className={`grid h-10 w-10 place-items-center rounded-xl ${card.wrap}`}>
              <card.icon className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-ink-4">{card.label}</p>
              <p className="text-xl font-bold text-ink">{card.value}</p>
            </div>
          </Card>
        ))}
      </div>

      <Card className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Platform">
            <Select value={platform} onChange={e => setPlatform(e.target.value)}>
              <option value="all">All platforms</option>
              {platforms.map(name => <option key={name} value={name}>{name}</option>)}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={status} onChange={e => setStatus(e.target.value)}>
              <option value="all">All statuses</option>
              {statuses.map(name => <option key={name} value={name}>{name}</option>)}
            </Select>
          </Field>
          <Field label="Source">
            <Select value={source} onChange={e => setSource(e.target.value)}>
              <option value="all">All sources</option>
              <option value="instagram">Instagram Studio</option>
              <option value="video">Video Studio</option>
              <option value="schedule">Schedule</option>
            </Select>
          </Field>
        </div>

        {loading ? (
          <div className="flex items-center gap-3 px-2 py-12 text-sm font-semibold text-ink-3">
            <Spinner className="text-accent" />
            Loading publishing history…
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={History}
            title="No publishing records yet"
            description="Instagram posts, video publishes, and scheduled outcomes for this brand will show up here."
          />
        ) : (
          <div className="space-y-3">
            {visible.map(item => {
              const stamp = when(item.publishedAt || item.createdAt);
              return (
                <div key={`${item.source}:${item.id}`} className="rounded-xl border border-line p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={statusTone(item.status)}>{item.status}</Badge>
                    <Badge tone="neutral">{item.platform}</Badge>
                    <Badge tone="accent">{SOURCE_LABELS[item.source]}</Badge>
                    <span className="text-[10px] font-semibold text-ink-4" title={stamp.exact}>{stamp.relative}</span>
                  </div>
                  {(item.title || item.caption) && (
                    <p className="mt-2 line-clamp-2 text-xs text-ink-2">{item.title || item.caption}</p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-3">
                    {item.remoteId && (
                      <span>Remote ID <span className="font-mono text-ink-2">{item.remoteId}</span></span>
                    )}
                    {item.permalink && (
                      <a
                        href={item.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-accent underline underline-offset-2"
                      >
                        Permalink <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  {item.error && <p className="mt-2 text-[11px] font-semibold text-danger">{item.error}</p>}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
