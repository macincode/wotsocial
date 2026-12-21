import { useEffect, useState } from 'react';

export const ACTIVE_BRAND_EVENT = 'activeBrandChanged';

export const readActiveBrandId = (): string => {
  try {
    return localStorage.getItem('activeBrandId') || '';
  } catch {
    return '';
  }
};

/** Navbar and in-page brand pickers both write this id and fire the same event. */
export function useActiveBrandId(): string {
  const [brandId, setBrandId] = useState(readActiveBrandId);

  useEffect(() => {
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string }>).detail;
      setBrandId(detail?.id || readActiveBrandId());
    };
    window.addEventListener(ACTIVE_BRAND_EVENT, onChange);
    return () => window.removeEventListener(ACTIVE_BRAND_EVENT, onChange);
  }, []);

  return brandId;
}
