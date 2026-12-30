import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';

const STEPS = [
  'Install Node.js >=22 or newer.',
  'Copy .env.example to .env.',
  'Run npm install.',
  'Run npm run dev.',
  'Open http://localhost:3050.',
  'Sign in as the first admin. If ADMIN_PASSWORD is unset, the password is printed once in the server log and must be changed at first sign-in.',
  'After that, invite teammates from Profile. There is no public signup.'
] as const;

export function SelfHostQuickStart({
  className = 'btn btn-primary',
  label = 'Self-host'
}: {
  className?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && createPortal(
        <div
          className="modal-bg"
          style={{ zIndex: 70 }}
          onClick={() => setOpen(false)}
        >
          <div
            className="modal flex max-h-[calc(100vh-32px)] flex-col overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
              <div>
                <p className="lp-eyebrow mb-2">Self-hosted workspace</p>
                <h2 id={titleId} className="font-serif text-2xl font-medium tracking-tight text-ink">
                  Run WotSocial on your own server
                </h2>
              </div>
              <button
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-3 hover:bg-sunk hover:text-ink"
                aria-label="Close self-host quick-start"
                onClick={() => setOpen(false)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-auto px-5 py-5">
              <p className="text-sm leading-relaxed text-ink-2">
                WotSocial is invite-only. New visitors run their own copy, then sign in with the
                first administrator account. Teammates join only when that admin invites them.
              </p>
              <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink-2">
                {STEPS.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
            <div className="modal-f">
              <button type="button" className="btn" onClick={() => setOpen(false)}>
                Close
              </button>
              <Link to="/login" className="btn btn-primary" onClick={() => setOpen(false)}>
                Sign in
              </Link>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
