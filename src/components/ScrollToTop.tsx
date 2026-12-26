import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

function scrollToHashOrTop(hash: string) {
  if (hash) {
    const id = decodeURIComponent(hash.slice(1));
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView();
      return;
    }
  }

  window.scrollTo(0, 0);
}

export function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useLayoutEffect(() => {
    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }
  }, []);

  useLayoutEffect(() => {
    scrollToHashOrTop(hash);

    const frame = window.requestAnimationFrame(() => {
      scrollToHashOrTop(hash);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  return null;
}
