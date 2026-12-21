/**
 * Hostname for display. Brand and WordPress URLs are often stored without a
 * scheme, and `new URL('example.com')` throws — which used to crash Brands
 * and Blog Studio into the error boundary.
 */
export function hostnameOf(value: string | null | undefined): string {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const candidates = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(raw) ? [raw] : [raw, `https://${raw}`];
  for (const candidate of candidates) {
    try {
      const host = new URL(candidate).hostname;
      if (host) return host;
    } catch {
      // Try the next candidate, then fall back to the original text.
    }
  }
  return raw;
}
