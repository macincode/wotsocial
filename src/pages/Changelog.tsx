import { Link } from 'react-router-dom';
import { auth } from '../auth';
import { ThemeToggle } from '../components/ThemeToggle';
import Footer from '../components/Footer';
import { useEffect, useState } from 'react';

const releases = [
  {
    date: '26 December 2026',
    title: 'Public site, legal pages, and landing FAQ',
    items: [
      'Added Privacy, Terms, Refund, Cookies, Data Deletion, Acceptable Use, Contact, Docs, and Changelog pages.',
      'Added cookie consent and a custom 404 page.',
      'Expanded the landing page with studios, connectors, AI engines, FAQ, security notes, and a self-host summary.',
      'Aligned landing CTAs with invite-only self-hosted sign-in.'
    ]
  }
] as const;

export function Changelog() {
  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    return auth.onAuthStateChanged(setUser);
  }, []);

  useEffect(() => {
    document.title = 'Changelog · WotSocial';
    const meta = document.querySelector('meta[name="description"]');
    const content = 'Recent WotSocial product and public-site changes.';
    if (meta) {
      meta.setAttribute('content', content);
    } else {
      const created = document.createElement('meta');
      created.name = 'description';
      created.content = content;
      document.head.appendChild(created);
    }
  }, []);

  return (
    <div className="lp">
      <header className="lp-header">
        <div className="lp-header-inner">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 bg-accent rounded-lg flex items-center justify-center">
              <span className="text-accent-contrast font-serif font-bold text-lg">W</span>
            </div>
            <span className="font-serif text-lg tracking-tight">WotSocial</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to={user ? '/dashboard' : '/login'} className="btn btn-primary">
              {user ? 'Open app' : 'Sign in'}
            </Link>
          </div>
        </div>
      </header>

      <main className="lp-container px-5 py-12 md:py-16">
        <div className="max-w-3xl">
          <p className="lp-eyebrow">Resources</p>
          <h1 className="lp-h1 max-w-none">Changelog</h1>
          <p className="mt-5 text-base leading-relaxed text-ink-2">
            Recent public-site and product updates for this WotSocial workspace.
          </p>
        </div>

        <div className="mt-10 max-w-3xl space-y-6">
          {releases.map((release) => (
            <article key={release.date} className="rounded-[var(--radius)] border border-line bg-surface p-6 md:p-8 shadow-card">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-3">{release.date}</p>
              <h2 className="mt-2 font-serif text-2xl font-medium tracking-tight text-ink">{release.title}</h2>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-2">
                {release.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
