export const COOKIE_CONSENT_KEY = 'wotsocial.cookieConsent';

export type CookieConsentValue = 'accepted' | 'rejected';

type Listener = () => void;

const listeners = new Set<Listener>();
let settingsOpen = false;
let snapshot = readSnapshot();

function readStoredConsent(): CookieConsentValue | null {
  try {
    const value = localStorage.getItem(COOKIE_CONSENT_KEY);
    return value === 'accepted' || value === 'rejected' ? value : null;
  } catch {
    return null;
  }
}

function readSnapshot(): string {
  return `${readStoredConsent() ?? 'unset'}:${settingsOpen ? 'open' : 'closed'}`;
}

function emit() {
  snapshot = readSnapshot();
  listeners.forEach((listener) => listener());
}

export function getCookieConsent(): CookieConsentValue | null {
  return readStoredConsent();
}

export function hasAnalyticsConsent(): boolean {
  return readStoredConsent() === 'accepted';
}

export function isCookieBannerVisible(): boolean {
  return settingsOpen || readStoredConsent() === null;
}

export function getCookieConsentSnapshot(): string {
  return snapshot;
}

export function subscribeCookieConsent(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setCookieConsent(value: CookieConsentValue): void {
  try {
    localStorage.setItem(COOKIE_CONSENT_KEY, value);
  } catch {
    // Ignore storage failures; the banner can still close for this session.
  }
  settingsOpen = false;
  emit();
}

export function openCookieSettings(): void {
  settingsOpen = true;
  emit();
}

export function closeCookieSettings(): void {
  if (!settingsOpen) return;
  settingsOpen = false;
  emit();
}
