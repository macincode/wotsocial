import { Link } from 'react-router-dom';
import { auth } from '../auth';
import { ThemeToggle } from '../components/ThemeToggle';
import Footer from '../components/Footer';
import { useEffect, useState } from 'react';

export function Docs() {
  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    return auth.onAuthStateChanged(setUser);
  }, []);

  useEffect(() => {
    document.title = 'Docs · WotSocial';
    const meta = document.querySelector('meta[name="description"]');
    const content = 'How to self-host WotSocial, add AI keys, and connect studios.';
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
          <h1 className="lp-h1 max-w-none">Docs</h1>
          <p className="mt-5 text-base leading-relaxed text-ink-2">
            WotSocial is a self-hosted, invite-only workspace. Run your own copy, sign in as the first administrator, then invite teammates.
          </p>
        </div>

        <article className="mt-10 max-w-3xl space-y-8 rounded-[var(--radius)] border border-line bg-surface p-6 md:p-8 shadow-card">
          <section className="space-y-3">
            <h2 className="font-serif text-2xl font-medium tracking-tight text-ink">Self-host</h2>
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink-2">
              <li>Install Node.js 18 or newer.</li>
              <li>Copy <code>.env.example</code> to <code>.env</code>.</li>
              <li>Run <code>npm install</code>, then <code>npm run dev</code>.</li>
              <li>Open <code>http://localhost:3050</code> and sign in as the first admin.</li>
            </ol>
            <p className="text-sm leading-relaxed text-ink-2">
              SQLite is used by default. Set <code>DATABASE_URL</code> to use Postgres. Production deployments require <code>ENCRYPTION_KEY</code>.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-2xl font-medium tracking-tight text-ink">Keys and connectors</h2>
            <p className="text-sm leading-relaxed text-ink-2">
              Enter Gemini and Claude keys in the browser. Set Seedance and HeyGen keys per brand in AI Video Studio. Connect Facebook, Instagram, WhatsApp, Meta Ads, Google Ads, YouTube, TikTok, LinkedIn, X/Twitter, WordPress, and Shopify from the workspace after you sign in.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-2xl font-medium tracking-tight text-ink">Studios</h2>
            <p className="text-sm leading-relaxed text-ink-2">
              Use Agent Studio, Content Studio, Poster Studio, AI Video Studio, Blog Studio, Instagram Studio, WhatsApp Business, Meta Ads, Lead CRM, Governance, Analytics, Trends Vault, and Media Vault after you sign in.
            </p>
          </section>

          <p className="text-sm leading-relaxed text-ink-2">
            Need help? Visit <Link to="/contact" className="text-accent-ink underline underline-offset-2">Contact</Link> or read the <Link to="/changelog" className="text-accent-ink underline underline-offset-2">Changelog</Link>.
          </p>
        </article>
      </main>

      <Footer />
    </div>
  );
}
