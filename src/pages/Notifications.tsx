import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, formatDistanceToNow } from 'date-fns';
import {
  Bell,
  Search,
  X,
  CheckCheck,
  Check,
  RefreshCw,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  RotateCcw
} from 'lucide-react';
import {
  PageHeader,
  Card,
  Input,
  Select,
  Badge,
  Banner,
  EmptyState,
  Spinner
} from '../components/ui';
import { cn } from '../lib/utils';
import { Brand, getBrands } from '../dbAdapter';
import {
  AppNotification,
  NotificationApiError,
  NotificationCategoryFilter,
  NotificationSeverity,
  NotificationStatusFilter,
  notificationsApi
} from '../services/notificationsApi';

const PAGE_SIZE = 30;

const SEVERITY_CONFIG: Record<
  NotificationSeverity,
  { label: string; tone: 'ok' | 'accent' | 'warn' | 'danger'; icon: typeof Info; wrap: string }
> = {
  success: { label: 'Success', tone: 'ok', icon: CheckCircle2, wrap: 'bg-ok-soft text-ok' },
  info: { label: 'Info', tone: 'accent', icon: Info, wrap: 'bg-accent-soft text-accent-ink' },
  warning: { label: 'Warning', tone: 'warn', icon: AlertTriangle, wrap: 'bg-warn-soft text-warn' },
  error: { label: 'Error', tone: 'danger', icon: AlertCircle, wrap: 'bg-danger-soft text-danger' }
};

const CATEGORY_LABELS: Record<NotificationCategoryFilter, string> = {
  all: 'All modules',
  publishing: 'Publishing',
  governance: 'Approvals & Spend',
  leads: 'Leads & Messaging',
  video: 'AI Video',
  security: 'Security & Auth'
};

const formatDateLabel = (iso: string) => {
  try {
    const d = new Date(iso);
    return {
      relative: formatDistanceToNow(d, { addSuffix: true }),
      exact: format(d, 'MMM d, yyyy · h:mm a')
    };
  } catch {
    return { relative: '', exact: iso };
  }
};

const categoryFromType = (type: string): string => {
  if (type.startsWith('approval.') || type.startsWith('spend.')) return 'Approvals & Spend';
  if (type.startsWith('lead.') || type === 'whatsapp.reply' || type === 'whatsapp.failed') return 'Leads & Messaging';
  if (type === 'video.completed' || type === 'video.failed') return 'AI Video';
  if (type.startsWith('auth.')) return 'Security';
  return 'Publishing';
};

export function Notifications() {
  const navigate = useNavigate();

  const [brands, setBrands] = useState<Brand[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState<NotificationStatusFilter>('all');
  const [severity, setSeverity] = useState<'all' | NotificationSeverity>('all');
  const [category, setCategory] = useState<NotificationCategoryFilter>('all');
  const [days, setDays] = useState<number>(90);
  const [brandId, setBrandId] = useState<string>('');

  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCountdown, setRetryCountdown] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    getBrands()
      .then(list => setBrands(list))
      .catch(() => setBrands([]));
  }, []);

  const brandNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of brands) map.set(b.id, b.name);
    return map;
  }, [brands]);

  const loadNotifications = useCallback(async (opts: { append?: boolean; offset?: number; bypassCache?: boolean } = {}) => {
    const append = Boolean(opts.append);
    if (append) setLoadingMore(true);
    else setLoading(true);

    try {
      const res = await notificationsApi.list({
        brandId: brandId || undefined,
        status,
        severity,
        category,
        search: debouncedSearch || undefined,
        days,
        limit: PAGE_SIZE,
        offset: opts.offset || 0,
        bypassCache: opts.bypassCache
      });

      setItems(prev => (append ? [...prev, ...res.notifications] : res.notifications));
      setUnreadCount(res.unreadCount);
      setTotal(res.total);
      setHasMore(res.hasMore);
      setError(null);
      setRetryCountdown(0);
    } catch (err: any) {
      if (err instanceof NotificationApiError && err.status === 429) {
        setRetryCountdown(Math.max(err.retryAfterSeconds || 15, 5));
        setError(null);
      } else {
        setError(err?.message || 'Could not load notifications.');
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [brandId, status, severity, category, debouncedSearch, days]);

  useEffect(() => {
    if (retryCountdown <= 0) return;
    const timer = window.setTimeout(() => {
      if (retryCountdown <= 1) {
        setRetryCountdown(0);
        void loadNotifications({ append: false, offset: 0, bypassCache: true });
      } else {
        setRetryCountdown(prev => Math.max(0, prev - 1));
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [retryCountdown, loadNotifications]);

  useEffect(() => {
    void loadNotifications({ append: false, offset: 0 });
  }, [loadNotifications]);

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
    status !== 'all' ||
    severity !== 'all' ||
    category !== 'all' ||
    days !== 90 ||
    brandId
  );

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatus('all');
    setSeverity('all');
    setCategory('all');
    setDays(90);
    setBrandId('');
  };

  const handleMarkRead = async (item: AppNotification) => {
    if (item.read) return;
    setItems(prev =>
      status === 'unread'
        ? prev.filter(n => n.id !== item.id)
        : prev.map(n => (n.id === item.id ? { ...n, read: true, readAt: new Date().toISOString() } : n))
    );
    setUnreadCount(prev => Math.max(0, prev - 1));

    try {
      await notificationsApi.markRead(item.id);
    } catch (err: any) {
      setError(err?.message || 'Could not mark notification as read.');
      void loadNotifications({ append: false, offset: 0 });
    }
  };

  const handleOpen = async (item: AppNotification) => {
    if (!item.read) {
      void handleMarkRead(item);
    }
    if (item.link) {
      navigate(item.link);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      await notificationsApi.markAllRead(brandId || undefined);
      await loadNotifications({ append: false, offset: 0 });
    } catch (err: any) {
      setError(err?.message || 'Could not mark notifications as read.');
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <PageHeader
        eyebrow="Activity Inbox"
        title="Notifications"
        description="90-day notification history across scheduled posts, approvals, spend alerts, leads, and AI video renders."
        actions={
          <>
            <button
              type="button"
              onClick={() => void loadNotifications({ append: false, offset: 0, bypassCache: true })}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink-2 hover:bg-sunk hover:text-ink transition-colors disabled:opacity-50"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0 || markingAll}
              className={cn(
                'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors',
                unreadCount > 0 && !markingAll
                  ? 'bg-accent text-accent-contrast hover:bg-accent-hover shadow-xs'
                  : 'bg-sunk text-ink-4 border border-line cursor-not-allowed'
              )}
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read{unreadCount > 0 ? ` (${unreadCount})` : ''}
            </button>
          </>
        }
      />

      {retryCountdown > 0 && (
        <Banner
          kind="warning"
          message={`Too many requests right now — automatically retrying in ${retryCountdown} second${retryCountdown === 1 ? '' : 's'}.`}
          action={
            <button
              type="button"
              onClick={() => void loadNotifications({ append: false, offset: 0, bypassCache: true })}
              className="mt-1 inline-flex items-center gap-1 rounded-lg bg-surface border border-warn-line px-2.5 py-1 text-[11px] font-bold text-warn hover:bg-canvas transition-colors"
            >
              Retry now
            </button>
          }
        />
      )}

      {error && (
        <Banner
          kind="error"
          message={error}
          onDismiss={() => setError(null)}
        />
      )}

      <Card className="space-y-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-4" />
            <Input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, message, or event type..."
              aria-label="Search notifications"
              className="pl-9 pr-8"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => { setSearchInput(''); setDebouncedSearch(''); }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-4 hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filter by read status"
              value={status}
              onChange={(e) => setStatus(e.target.value as NotificationStatusFilter)}
            >
              <option value="all">All status</option>
              <option value="unread">Unread only</option>
              <option value="read">Read only</option>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filter by severity"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as 'all' | NotificationSeverity)}
            >
              <option value="all">All severities</option>
              <option value="success">Success</option>
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="error">Error</option>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filter by module"
              value={category}
              onChange={(e) => setCategory(e.target.value as NotificationCategoryFilter)}
            >
              {(Object.keys(CATEGORY_LABELS) as NotificationCategoryFilter[]).map(key => (
                <option key={key} value={key}>{CATEGORY_LABELS[key]}</option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filter by date range"
              value={String(days)}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value="90">Last 90 days</option>
              <option value="30">Last 30 days</option>
              <option value="7">Last 7 days</option>
              <option value="1">Last 24 hours</option>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-line">
          <div className="flex flex-wrap items-center gap-3">
            {brands.length > 0 && (
              <div className="w-52">
                <Select
                  aria-label="Filter by brand"
                  value={brandId}
                  onChange={(e) => setBrandId(e.target.value)}
                  className="py-1.5 text-xs"
                >
                  <option value="">All brands</option>
                  {brands.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </Select>
              </div>
            )}
            <span className="text-xs font-medium text-ink-3 tabular">
              Showing {items.length} of {total} notification{total === 1 ? '' : 's'} (last {days} day{days === 1 ? '' : 's'})
            </span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-accent-ink hover:bg-accent-soft transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset filters
            </button>
          )}
        </div>
      </Card>

      <Card padded={false} className="overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-2.5 py-16 text-xs font-semibold text-ink-3">
            <Spinner className="text-accent" />
            Loading 90-day notification history...
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={
              retryCountdown > 0
                ? 'Paused briefly due to high request volume'
                : hasActiveFilters
                  ? 'No matching notifications'
                  : 'No notifications in the last 90 days'
            }
            description={
              retryCountdown > 0
                ? `Your notifications will load automatically in ${retryCountdown} second${retryCountdown === 1 ? '' : 's'}.`
                : hasActiveFilters
                  ? 'Try clearing your search text or widening the date, severity, or module filters.'
                  : 'Notifications for published posts, approvals, spend alerts, leads, and video renders will appear here.'
            }
            action={
              retryCountdown === 0 && hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-accent-contrast hover:bg-accent-hover transition-colors"
                >
                  Reset filters
                </button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="divide-y divide-line">
              {items.map(item => {
                const sev = SEVERITY_CONFIG[item.severity] || SEVERITY_CONFIG.info;
                const Icon = sev.icon;
                const time = formatDateLabel(item.createdAt);
                const brandName = item.brandId ? brandNameById.get(item.brandId) : null;

                return (
                  <div
                    key={item.id}
                    className={cn(
                      'px-5 py-4 flex flex-col sm:flex-row sm:items-start gap-4 transition-colors',
                      !item.read ? 'bg-accent-soft/20' : 'hover:bg-sunk/40'
                    )}
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5', sev.wrap)}>
                        <Icon className="w-4 h-4" />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn('text-sm text-ink', !item.read ? 'font-bold' : 'font-semibold')}>
                            {item.title}
                          </span>
                          {!item.read && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-bold text-accent-ink">
                              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                              Unread
                            </span>
                          )}
                          <Badge tone={sev.tone}>{sev.label}</Badge>
                          <Badge tone="neutral">{categoryFromType(item.type)}</Badge>
                          {brandName && <Badge tone="neutral">{brandName}</Badge>}
                        </div>

                        <p className="text-xs text-ink-2 leading-relaxed break-words">
                          {item.message}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-4">
                          <span title={time.exact}>{time.relative}</span>
                          <span>·</span>
                          <span>{time.exact}</span>
                          <span>·</span>
                          <span className="font-mono text-[10px] text-ink-4">{item.type}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 sm:pt-0.5">
                      {!item.read && (
                        <button
                          type="button"
                          onClick={() => void handleMarkRead(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-ink-2 hover:bg-sunk hover:text-ink transition-colors"
                        >
                          <Check className="h-3 w-3" />
                          Mark read
                        </button>
                      )}
                      {item.link && (
                        <button
                          type="button"
                          onClick={() => void handleOpen(item)}
                          className="inline-flex items-center gap-1 rounded-lg bg-sunk px-2.5 py-1.5 text-[11px] font-bold text-ink hover:bg-accent hover:text-accent-contrast transition-colors"
                        >
                          Open
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {hasMore && (
              <div className="px-5 py-4 border-t border-line bg-canvas flex justify-center">
                <button
                  type="button"
                  onClick={() => void loadNotifications({ append: true, offset: items.length })}
                  disabled={loadingMore}
                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-xs font-bold text-ink hover:bg-sunk transition-colors disabled:opacity-50"
                >
                  {loadingMore && <Spinner className="h-3.5 w-3.5 text-accent" />}
                  Load older notifications
                </button>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
