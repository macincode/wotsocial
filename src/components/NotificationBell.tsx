import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  RefreshCw,
  ArrowRight,
  Clock
} from 'lucide-react';
import { cn } from '../lib/utils';
import {
  AppNotification,
  NotificationApiError,
  NotificationSeverity,
  notificationsApi
} from '../services/notificationsApi';

const POLL_INTERVAL_MS = 60_000;
const AUTO_FETCH_COOLDOWN_MS = 10_000;

const severityMeta: Record<
  NotificationSeverity,
  { icon: typeof Info; wrap: string }
> = {
  success: { icon: CheckCircle2, wrap: 'bg-ok-soft text-ok' },
  warning: { icon: AlertTriangle, wrap: 'bg-warn-soft text-warn' },
  error: { icon: AlertCircle, wrap: 'bg-danger-soft text-danger' },
  info: { icon: Info, wrap: 'bg-accent-soft text-accent-ink' }
};

const formatRelative = (iso: string) => {
  try {
    return formatDistanceToNow(new Date(iso), { addSuffix: true });
  } catch {
    return '';
  }
};

export function NotificationBell() {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const lastFetchedAtRef = useRef(0);

  const [isOpen, setIsOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCountdown, setRetryCountdown] = useState(0);

  const fetchNotifications = useCallback(async (opts: { silent?: boolean; force?: boolean } = {}) => {
    const now = Date.now();
    if (!opts.force && now - lastFetchedAtRef.current < AUTO_FETCH_COOLDOWN_MS) return;

    lastFetchedAtRef.current = now;
    if (!opts.silent) setRefreshing(true);
    try {
      const data = await notificationsApi.list({
        unreadOnly,
        limit: 20,
        days: 90,
        bypassCache: Boolean(opts.force)
      });
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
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
      setRefreshing(false);
    }
  }, [unreadOnly]);

  useEffect(() => {
    if (retryCountdown <= 0) return;
    const timer = window.setTimeout(() => {
      if (retryCountdown <= 1) {
        setRetryCountdown(0);
        void fetchNotifications({ silent: true, force: true });
      } else {
        setRetryCountdown(prev => Math.max(0, prev - 1));
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [retryCountdown, fetchNotifications]);

  useEffect(() => {
    void fetchNotifications({ silent: true, force: true });

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchNotifications({ silent: true });
      }
    }, POLL_INTERVAL_MS);

    const onFocus = () => void fetchNotifications({ silent: true });
    const onBrandChange = () => void fetchNotifications({ silent: true });
    const onUpdated = () => void fetchNotifications({ silent: true, force: true });

    window.addEventListener('focus', onFocus);
    window.addEventListener('activeBrandChanged', onBrandChange);
    window.addEventListener('notificationsUpdated', onUpdated);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('activeBrandChanged', onBrandChange);
      window.removeEventListener('notificationsUpdated', onUpdated);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    if (!isOpen) return;
    void fetchNotifications({ silent: true });

    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, fetchNotifications]);

  const handleNotificationClick = async (item: AppNotification) => {
    if (!item.read) {
      setNotifications(prev =>
        unreadOnly
          ? prev.filter(n => n.id !== item.id)
          : prev.map(n => (n.id === item.id ? { ...n, read: true, readAt: new Date().toISOString() } : n))
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
      notificationsApi.markRead(item.id).catch(() => {
        void fetchNotifications({ silent: true, force: true });
      });
    }

    if (item.link) {
      setIsOpen(false);
      navigate(item.link);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    const prevList = notifications;
    const prevCount = unreadCount;

    setUnreadCount(0);
    setNotifications(prev =>
      unreadOnly
        ? []
        : prev.map(n => (n.read ? n : { ...n, read: true, readAt: new Date().toISOString() }))
    );

    try {
      await notificationsApi.markAllRead();
    } catch {
      setNotifications(prevList);
      setUnreadCount(prevCount);
    }
  };

  const handleViewAll = () => {
    setIsOpen(false);
    navigate('/notifications');
  };

  const badgeText = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={isOpen}
        aria-haspopup="true"
        className={cn(
          'relative inline-flex items-center justify-center w-10 h-10 rounded-xl border transition-all',
          isOpen
            ? 'bg-sunk border-line-strong text-ink shadow-xs'
            : 'bg-surface border-line hover:border-line-strong text-ink-2 hover:text-ink shadow-2xs'
        )}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-badge"
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-accent-contrast text-[10px] font-bold leading-[18px] text-center shadow-xs tabular"
          >
            {badgeText}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 mt-2 w-[calc(100vw-2rem)] sm:w-96 rounded-2xl bg-surface border border-line shadow-lg z-50 overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2 bg-surface">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-ink">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-accent-soft text-accent-ink text-[11px] font-semibold tabular">
                  {unreadCount} unread
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void fetchNotifications({ force: true })}
                title="Refresh notifications"
                className="p-1.5 rounded-lg text-ink-3 hover:text-ink hover:bg-sunk transition-colors"
              >
                <RefreshCw className={cn('w-3.5 h-3.5', refreshing && 'animate-spin')} />
              </button>
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={unreadCount === 0}
                className={cn(
                  'inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors',
                  unreadCount > 0
                    ? 'text-accent-ink hover:bg-accent-soft'
                    : 'text-ink-4 cursor-not-allowed'
                )}
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            </div>
          </div>

          <div className="px-4 py-2 border-b border-line bg-canvas flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setUnreadOnly(false)}
              className={cn(
                'px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors',
                !unreadOnly ? 'bg-accent text-accent-contrast' : 'text-ink-3 hover:bg-sunk hover:text-ink'
              )}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setUnreadOnly(true)}
              className={cn(
                'px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors',
                unreadOnly ? 'bg-accent text-accent-contrast' : 'text-ink-3 hover:bg-sunk hover:text-ink'
              )}
            >
              Unread
            </button>
          </div>

          {retryCountdown > 0 && (
            <div className="px-4 py-2 border-b border-warn-line bg-warn-soft text-warn text-[11px] font-semibold flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span className="tabular">
                Refreshing paused briefly — auto-resuming in {retryCountdown}s.
              </span>
            </div>
          )}

          <div className="max-h-80 overflow-y-auto divide-y divide-line">
            {loading ? (
              <div className="p-4 space-y-3">
                {[0, 1, 2].map(idx => (
                  <div key={idx} className="flex items-start gap-3 animate-pulse">
                    <div className="w-8 h-8 rounded-lg bg-sunk shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-sunk rounded w-2/3" />
                      <div className="h-3 bg-sunk rounded w-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error && notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-danger">{error}</div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center">
                <div className="w-10 h-10 mx-auto mb-2.5 rounded-full bg-sunk flex items-center justify-center text-ink-4">
                  <Bell className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-ink">
                  {retryCountdown > 0
                    ? 'Waiting for rate limit window'
                    : unreadOnly
                      ? 'No unread notifications'
                      : "You're all caught up"}
                </p>
                <p className="text-xs text-ink-3 mt-1">
                  {retryCountdown > 0
                    ? `Notifications will load automatically in ${retryCountdown}s.`
                    : 'Updates on scheduled posts, approvals, leads, spend alerts, and video renders appear here.'}
                </p>
              </div>
            ) : (
              notifications.map(item => {
                const meta = severityMeta[item.severity] || severityMeta.info;
                const Icon = meta.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleNotificationClick(item)}
                    className={cn(
                      'w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-sunk/70',
                      !item.read && 'bg-accent-soft/25'
                    )}
                  >
                    <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5', meta.wrap)}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className={cn('text-xs leading-snug text-ink', !item.read ? 'font-bold' : 'font-semibold')}>
                          {item.title}
                        </p>
                        {!item.read && (
                          <span className="w-2 h-2 rounded-full bg-accent shrink-0 mt-1" aria-label="Unread" />
                        )}
                      </div>
                      <p className="text-xs text-ink-3 mt-0.5 line-clamp-2 leading-relaxed">
                        {item.message}
                      </p>
                      <p className="text-[11px] text-ink-4 mt-1">
                        {formatRelative(item.createdAt)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-line bg-canvas">
            <button
              type="button"
              onClick={handleViewAll}
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-surface border border-line hover:border-line-strong text-xs font-bold text-ink hover:bg-sunk transition-colors"
            >
              View all notifications
              <ArrowRight className="w-3.5 h-3.5 text-accent" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
