import { Link } from 'react-router-dom';
import { auth } from '../auth';
import { ThemeToggle } from '../components/ThemeToggle';
import { CookieSettingsButton } from '../components/CookieConsent';
import { useEffect, useState, type ReactNode } from 'react';

const LAST_UPDATED = '23 December 2026';
const CONTACT_EMAIL = 'wotsocial@gmail.com';

const sections = [
  { id: 'overview', label: 'Overview' },
  { id: 'data-we-store', label: 'Data we store' },
  { id: 'disconnect', label: 'Disconnect an account' },
  { id: 'request-deletion', label: 'Request full deletion' },
  { id: 'what-we-delete', label: 'What we delete' },
  { id: 'timeline', label: 'Timeline and confirmation' },
  { id: 'not-deleted', label: 'What deletion does not remove' },
  { id: 'meta-removal', label: 'Removing WotSocial on Meta' },
  { id: 'callback', label: 'Deletion callback' },
  { id: 'contact', label: 'Contact' }
] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-3">
      <h2 className="font-serif text-2xl font-medium tracking-tight text-ink">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

export function DataDeletion() {
  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    return auth.onAuthStateChanged(setUser);
  }, []);

  useEffect(() => {
    document.title = 'Data Deletion Instructions · WotSocial';
    const meta = document.querySelector('meta[name="description"]');
    const content = 'How to disconnect Facebook, Instagram, WhatsApp, and other connected accounts, and how to request deletion of data stored by WotSocial.';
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
            {user ? (
              <Link to="/dashboard" className="text-sm font-medium px-3 py-2">Dashboard</Link>
            ) : (
              <Link to="/login" className="text-sm font-medium px-3 py-2 text-ink-2 hover:text-ink">Sign in</Link>
            )}
            <Link to={user ? '/dashboard' : '/login'} className="btn btn-primary">
              {user ? 'Open app' : 'Get started'}
            </Link>
          </div>
        </div>
      </header>

      <main className="lp-container px-5 py-12 md:py-16">
        <div className="max-w-3xl">
          <p className="lp-eyebrow">Legal</p>
          <h1 className="lp-h1 max-w-none">Data Deletion Instructions</h1>
          <p className="mt-3 text-sm text-ink-3">Last updated: {LAST_UPDATED}</p>
          <p className="mt-5 text-base leading-relaxed text-ink-2">
            This page explains how to disconnect a connected account and how to ask WotSocial to
            delete data stored for your workspace. It covers Facebook, Instagram, WhatsApp, and
            the other services you can connect.
          </p>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
          <nav aria-label="Data deletion sections" className="hidden min-w-0 lg:sticky lg:top-24 lg:block lg:self-start">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-4">On this page</p>
            <ul className="mt-3 flex max-w-full gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
              {sections.map((section) => (
                <li key={section.id} className="shrink-0">
                  <a
                    href={`#${section.id}`}
                    className="block rounded-lg px-3 py-1.5 text-sm text-ink-2 hover:bg-sunk hover:text-ink"
                  >
                    {section.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <article className="min-w-0 space-y-10 rounded-[var(--radius)] border border-line bg-surface p-6 md:p-10 shadow-card">
            <Section id="overview" title="Overview">
              <p>
                Meta requires apps that access Facebook, Instagram, or WhatsApp user data to give
                people a clear way to disconnect those accounts and request deletion of stored data.
                You can use the steps on this page whether or not you still have access to WotSocial.
              </p>
              <p>
                Disconnecting a channel stops future access. Full deletion of records stored by
                WotSocial is a separate request, described below.
              </p>
            </Section>

            <Section id="data-we-store" title="Data we store from connected accounts">
              <p>
                When you connect a platform, WotSocial may store the account or page identifiers,
                display names, connection status, encrypted access tokens, and the workspace records
                needed to publish, message, advertise, or manage leads. For Meta products this can
                include Facebook Page IDs, Instagram account IDs, WhatsApp numbers, lead form
                submissions, Instagram DMs, and WhatsApp conversation records that you bring into
                the workspace.
              </p>
              <p>
                The{' '}
                <Link to="/privacy" className="text-accent-ink underline underline-offset-2">
                  Privacy Policy
                </Link>
                {' '}lists the full categories of personal information we collect and how we use them.
              </p>
            </Section>

            <Section id="disconnect" title="Disconnect an account">
              <p>To disconnect a channel from a brand workspace:</p>
              <ol className="list-decimal pl-5 space-y-2">
                <li>Sign in to WotSocial and open the brand that owns the connection.</li>
                <li>
                  Open the studio for that channel: Instagram Studio, WhatsApp Business, Meta Ads,
                  or Integrations, including WordPress and Shopify connections on Integrations.
                </li>
                <li>
                  Use <strong className="text-ink">Disconnect</strong> for that channel. WotSocial
                  then deletes the stored connection and encrypted token for that brand.
                </li>
                <li>
                  You can also revoke WotSocial from the platform itself. For Facebook, Instagram,
                  or WhatsApp, use Business integrations or Apps and websites in the Meta account
                  settings. For Google or YouTube, remove access from your Google account
                  permissions. For TikTok, revoke access in TikTok.
                </li>
              </ol>
              <p>
                If a channel has no Disconnect control in the current workspace, email{' '}
                <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}?subject=Disconnect%20connected%20account`}>
                  {CONTACT_EMAIL}
                </a>
                {' '}and we will remove the stored connection.
              </p>
              <p>
                Disconnecting stops future publishing, messaging, ads, and lead sync from that
                connection. It does not delete posts, messages, or ads that already exist on the
                platform, and it does not by itself delete every workspace record already stored
                by WotSocial.
              </p>
            </Section>

            <Section id="request-deletion" title="Request full deletion of WotSocial data">
              <p>
                To delete data stored by WotSocial, including Facebook, Instagram, or WhatsApp
                data associated with your workspace:
              </p>
              <ol className="list-decimal pl-5 space-y-2">
                <li>
                  Email{' '}
                  <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}?subject=Data%20deletion%20request`}>
                    {CONTACT_EMAIL}
                  </a>
                  {' '}with the subject “Data deletion request”.
                </li>
                <li>
                  Include the WotSocial account email, the brand name, and the connected Facebook
                  Page, Instagram account, WhatsApp number, Google, YouTube, TikTok, or other
                  account if you know it.
                </li>
                <li>
                  Say whether you want one connection removed, one brand workspace deleted, or the
                  whole WotSocial account deleted.
                </li>
                <li>
                  If you no longer have access to the WotSocial account, include any Facebook,
                  Instagram, or WhatsApp identifiers that help us find the stored records.
                </li>
                <li>We may ask you to confirm the request from the account email before deleting records.</li>
              </ol>
            </Section>

            <Section id="what-we-delete" title="What we delete">
              <p>After we confirm the request, we delete the matching records that WotSocial stores, including:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Account and workspace profile records for the requested account or brand.</li>
                <li>Stored platform connections and encrypted access tokens.</li>
                <li>Workspace content, campaign records, and approval records for that workspace.</li>
                <li>Lead and customer records received through connected Meta lead forms, Instagram DMs, and WhatsApp conversations.</li>
                <li>In-app notifications for that workspace. Notifications also expire automatically after 90 days.</li>
              </ul>
              <p>
                We may keep a limited security or audit record when the law requires it, or when
                we need it to complete the deletion request itself.
              </p>
            </Section>

            <Section id="timeline" title="Timeline and confirmation">
              <p>
                We aim to complete a confirmed deletion request within 30 days. When the deletion
                is finished, we reply to the email address used for the request.
              </p>
              <p>
                If we cannot delete some records, we will say so in that reply and explain why,
                for example because the law requires a limited record to be kept.
              </p>
            </Section>

            <Section id="not-deleted" title="What deletion does not remove">
              <ul className="list-disc pl-5 space-y-2">
                <li>Content already published to Facebook, Instagram, WhatsApp, YouTube, TikTok, WordPress, or Shopify.</li>
                <li>Copies held by Meta, Google, TikTok, or another provider under that provider’s own retention rules.</li>
                <li>Browser data on your device, such as AI API keys, until you clear site data.</li>
              </ul>
              <p>
                To delete data held by a platform, use that platform’s own account tools after you
                disconnect WotSocial.
              </p>
            </Section>

            <Section id="meta-removal" title="Removing WotSocial from Facebook, Instagram, or WhatsApp">
              <p>
                You can remove WotSocial from your Meta account in Apps and websites or Business
                integrations. That revoke stops Meta from sharing new data with the app.
              </p>
              <p>
                Removing the app on Meta does not automatically delete records already stored in
                WotSocial. After you remove the app, send a deletion request using the steps on
                this page if you want those stored records deleted.
              </p>
            </Section>

            <Section id="callback" title="Deletion callback">
              <p>
                Meta lets an app provide either a public data deletion instructions URL or an
                automated data deletion callback. WotSocial currently uses this instructions page
                as the public deletion URL.
              </p>
              <p>
                We do not currently offer an automated Meta data deletion callback. Deletion
                requests are handled through the email process on this page. If we add a callback
                later, we will update this page and the Meta app settings.
              </p>
            </Section>

            <Section id="contact" title="Contact">
              <p>
                For deletion requests or questions about these instructions, email{' '}
                <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
                . The{' '}
                <Link to="/privacy" className="text-accent-ink underline underline-offset-2">
                  Privacy Policy
                </Link>
                {' '}explains retention, GDPR and CCPA/CPRA rights, and how to contact us about
                other privacy requests.
              </p>
            </Section>
          </article>
        </div>
      </main>

      <footer className="lp-footer">
        <div className="lp-footer-inner">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-accent rounded-lg flex items-center justify-center">
              <span className="text-accent-contrast font-serif font-bold text-lg">W</span>
            </div>
            <span className="font-serif text-lg tracking-tight text-ink">WotSocial</span>
          </Link>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-2">
            <Link to="/" className="hover:text-ink">Home</Link>
            <Link to="/privacy" className="hover:text-ink">Privacy</Link>
            <Link to="/terms" className="hover:text-ink">Terms</Link>
            <Link to="/cookies" className="hover:text-ink">Cookies</Link>
          
            <Link to="/data-deletion" className="hover:text-ink">Data deletion</Link>
            <Link to="/login" className="hover:text-ink">Sign in</Link>
          </div>
        </div>
        <div className="border-t border-line mt-6">
          <div className="lp-container py-5 text-xs text-ink-3">
            © {new Date().getFullYear()} WotSocial
          </div>
        </div>
      </footer>
    </div>
  );
}
