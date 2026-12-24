import { Link } from 'react-router-dom';
import { useEffect, useSyncExternalStore } from 'react';
import {
  closeCookieSettings,
  getCookieConsent,
  getCookieConsentSnapshot,
  openCookieSettings,
  setCookieConsent,
  subscribeCookieConsent
} from '../lib/cookieConsent';

function useCookieConsentState() {
  const snapshot = useSyncExternalStore(
    subscribeCookieConsent,
    getCookieConsentSnapshot,
    () => 'unset:closed'
  );
  const [consent, banner] = snapshot.split(':');
  return {
    consent: consent === 'accepted' || consent === 'rejected' ? consent : null,
    bannerVisible: banner === 'open' || consent === 'unset',
    analyticsAccepted: consent === 'accepted'
  };
}

export function useAnalyticsConsent() {
  return useCookieConsentState().analyticsAccepted;
}

export function CookieSettingsButton({ className = '' }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => openCookieSettings()}
      className={className || 'hover:text-ink'}
    >
      Cookie settings
    </button>
  );
}

export function CookieConsent() {
  const { bannerVisible, consent } = useCookieConsentState();

  useEffect(() => {
    if (!bannerVisible) return;
    const previous = document.body.style.paddingBottom;
    document.body.style.paddingBottom = '9.5rem';
    return () => {
      document.body.style.paddingBottom = previous;
    };
  }, [bannerVisible]);

  useEffect(() => {
    if (!bannerVisible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && getCookieConsent()) {
        closeCookieSettings();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bannerVisible]);

  if (!bannerVisible) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-[60] p-3 sm:p-4"
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-copy"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-4 rounded-[var(--radius)] border border-line bg-surface p-4 shadow-card sm:flex-row sm:items-end sm:justify-between sm:p-5">
        <div className="min-w-0 space-y-2">
          <p id="cookie-consent-title" className="text-sm font-semibold text-ink">
            Cookies and analytics
          </p>
          <p id="cookie-consent-copy" className="text-sm leading-relaxed text-ink-2">
            WotSocial uses essential browser storage to keep you signed in and remember workspace
            settings. Optional analytics help us understand site usage. Read the{' '}
            <Link to="/cookies" className="text-accent-ink underline underline-offset-2">
              Cookie Policy
            </Link>
            .
          </p>
          {consent && (
            <p className="text-xs text-ink-3">
              Current choice: {consent === 'accepted' ? 'analytics accepted' : 'optional analytics rejected'}.
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <button
            type="button"
            className="btn"
            onClick={() => setCookieConsent('rejected')}
          >
            Reject optional analytics
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCookieConsent('accepted')}
          >
            Accept analytics
          </button>
        </div>
      </div>
    </div>
  );
}
