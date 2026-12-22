import { Link } from 'react-router-dom';
import { auth } from '../auth';
import { useEffect, useState, type ReactNode } from 'react';

const LAST_UPDATED = '22 December 2026';
const CONTACT_EMAIL = 'wotsocial@gmail.com';

const sections = [
  { id: 'who-we-are', label: 'Who we are' },
  { id: 'data-we-collect', label: 'Data we collect and use' },
  { id: 'browser-storage', label: 'Browser storage' },
  { id: 'cookies-analytics', label: 'Cookies and analytics' },
  { id: 'third-parties', label: 'Third parties' },
  { id: 'token-encryption', label: 'Token encryption' },
  { id: 'retention', label: 'Retention' },
  { id: 'your-rights', label: 'Your rights' },
  { id: 'contact', label: 'Contact' },
  { id: 'changes', label: 'Changes' }
] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-3">
      <h2 className="text-xl font-semibold tracking-tight text-ink">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

export function Privacy() {
  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    return auth.onAuthStateChanged(setUser);
  }, []);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 bg-ink rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">W</span>
            </div>
            <span className="font-bold text-lg tracking-tight">WotSocial</span>
          </Link>
          <div className="flex items-center gap-2">
            {user ? (
              <Link to="/dashboard" className="text-sm font-medium px-3 py-2">Dashboard</Link>
            ) : (
              <Link to="/login" className="text-sm font-medium px-3 py-2 text-ink-2 hover:text-ink">Sign in</Link>
            )}
            <Link
              to={user ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-ink text-white text-sm font-medium rounded-lg hover:bg-ink-2"
            >
              {user ? 'Open app' : 'Get started'}
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 py-12 md:py-16">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent-ink">Legal</p>
          <h1 className="mt-3 text-4xl md:text-5xl font-semibold tracking-tight">Privacy Policy</h1>
          <p className="mt-3 text-sm text-ink-3">Last updated: {LAST_UPDATED}</p>
          <p className="mt-5 text-base leading-relaxed text-ink-2">
            This policy explains what WotSocial stores, where it is kept, which services receive it,
            and how you can ask for access, correction, or deletion. It describes the product as it
            works today.
          </p>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
          <nav aria-label="Privacy policy sections" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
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

          <article className="min-w-0 space-y-10 rounded-3xl border border-line bg-surface p-6 md:p-10 shadow-sm">
            <Section id="who-we-are" title="Who we are">
              <p>
                WotSocial is a social media studio for brand workspaces. Teams use it to draft posts,
                plan a calendar, connect publishing channels, review approvals, and manage leads with multiple features.
              </p>
              <p>
                The application is build for Social Media Management and Marketing with AI. 
                It is a platform for creating, scheduling, and managing social media content across multiple platforms.
              </p>
              <p>We collect data from you to provide you with the best possible service.
               Kindly read the following sections to know more about the data we collect and how we use it.
               
               </p>
            </Section>

            <Section id="data-we-collect" title="Data we collect and use">
              <p>
                The table below pairs each type of data with the reason WotSocial uses it.
                We do not sell personal data.
              </p>
              <div className="overflow-x-auto rounded-2xl border border-line">
                <table className="min-w-[640px] w-full text-left text-sm">
                  <thead className="bg-sunk text-ink">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Category</th>
                      <th className="px-4 py-3 font-semibold">What we collect</th>
                      <th className="px-4 py-3 font-semibold">How we use it</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    <tr className="align-top">
                      <td className="px-4 py-3 font-semibold text-ink">Account information</td>
                      <td className="px-4 py-3">Email, name, role, and a password hash. The plain password is not stored.</td>
                      <td className="px-4 py-3">Sign you in, keep your session active, and apply workspace roles.</td>
                    </tr>
                    <tr className="align-top">
                      <td className="px-4 py-3 font-semibold text-ink">Social media platforms</td>
                      <td className="px-4 py-3">Instagram, Facebook, Twitter, LinkedIn, YouTube, TikTok, Meta Ads, Claude MCP Connector, Shopify, WordPress, and other platforms you connect.</td>
                      <td className="px-4 py-3">Publish, schedule, and manage content on the channels you choose.</td>
                    </tr>
                    <tr className="align-top">
                      <td className="px-4 py-3 font-semibold text-ink">Brand information</td>
                      <td className="px-4 py-3">Brand name, website, social URLs, guidelines, tone of voice, colors, logo, and strategy notes.</td>
                      <td className="px-4 py-3">Keep each brand workspace separate and generate content in that brand voice.</td>
                    </tr>
                    <tr className="align-top">
                      <td className="px-4 py-3 font-semibold text-ink">Financial information</td>
                      <td className="px-4 py-3">WotSocial  collect billing information, payment methods, subscription details, or transaction history.</td>
                      <td className="px-4 py-3">Manage billing and subscription details for the workspace.</td>
                    </tr>
                    <tr className="align-top">
                      <td className="px-4 py-3 font-semibold text-ink">WorkSpace Content</td>
                      <td className="px-4 py-3">Posts, videos, stories, reels, ads, blog articles, posters, video jobs, campaigns, leads, WhatsApp messages, and approval records.</td>
                      <td className="px-4 py-3">Generate, edit, schedule, publish, and review the work you request. Approvals, spend caps, and notifications use the same records.</td>
                    </tr>
                    <tr className="align-top">
                      <td className="px-4 py-3 font-semibold text-ink">Security and Device information</td>
                      <td className="px-4 py-3">Session records with IP address and user agent, login attempts, and audit log events.</td>
                      <td className="px-4 py-3">Protect the service against failed logins and abuse, and keep an audit history.</td>
                    </tr>
                    <tr className="align-top">
                      <td className="px-4 py-3 font-semibold text-ink">Connection data</td>
                      <td className="px-4 py-3">Platform account IDs, access tokens, and API keys for channels you connect, such as Instagram, Facebook, WhatsApp, WordPress, or Shopify.</td>
                      <td className="px-4 py-3">Connect those services and send the actions you request, such as publishing or messaging.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Section>

            <Section id="cookies-analytics" title="Cookies and analytics">
              <p>
                WotSocial uses <code className="text-ink">@vercel/analytics</code> to collect basic
                usage metrics such as page views. This helps the operator see whether the public
                site and app are being used.
              </p>
              <p>
                Sign-in uses a bearer token in browser storage, not an httpOnly cookie. A separate
                cookie consent banner is not part of this page.
              </p>
            </Section> 

            <Section id="browser-storage" title="Browser storage">
              <p>
                Some values stay in the browser so the app can remember your session and keys on
                that device:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <code className="text-ink">wotsocial_token</code> and{' '}
                  <code className="text-ink">wotsocial_user</code> keep you signed in.
                </li>
                <li>
                  <code className="text-ink">activeBrandId</code> remembers the brand selected in the
                  workspace.
                </li>
                <li>
                  Gemini and Claude API keys are stored in <code className="text-ink">localStorage</code> on
                  the device where you entered them.
                </li>
                <li>
                  On this version of the app, Twitter, LinkedIn, Facebook, and Instagram tokens
                  entered on the Integrations page are also stored in browser{' '}
                  <code className="text-ink">localStorage</code>.
                </li>
                <li>
                  Media Library files are kept in browser IndexedDB, with a localStorage fallback.
                  Saved trends are kept in <code className="text-ink">localStorage</code>.
                </li>
              </ul>
              <p>
                Clearing site data in the browser removes these local values. It does not delete
                records already stored on the server.
              </p>
            </Section>

            

            <Section id="third-parties" title="Third Parties and Data Sharing">
              <p>
                Data is sent to a third party only when you connect that service or ask WotSocial to
                use it:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Meta, Instagram, Facebook, and WhatsApp for publishing, ads, messages, and lead webhooks.</li>
                <li>Google, including YouTube and Google Ads, when those connections are used.</li>
                <li>TikTok, LinkedIn, and X/Twitter when you publish or connect those channels.</li>
                <li>WordPress and Shopify when you send articles or connect a store.</li>
                <li>Gemini, Claude, and other AI providers when you generate text, images, or video with your keys.</li>
                <li>Vercel Analytics when the app is served with that analytics script enabled.</li>
              </ul>
              <p>
                Each provider processes data under its own terms. Disconnect a channel in the app
                when you no longer want WotSocial to send data there.
              </p>
            </Section>

            <Section id="token-encryption" title="Token Encryption">
              <p>
                Platform tokens stored on the server are encrypted at rest with AES-256-GCM. In
                production the operator should set <code className="text-ink">ENCRYPTION_KEY</code>.
                Local development can use a generated key file when that variable is empty.
              </p>
              <p>
                The server returns a masked preview of a stored token, not the raw secret. AI keys,
                and on this version several social tokens entered in Integrations, remain in the
                browser and are not covered by that server vault.
              </p>
            </Section>

            <Section id="retention" title="Data Retention">
              <ul className="list-disc pl-5 space-y-2">
                <li>Account, brand, and workspace records stay until the operator or account owner deletes them.</li>
                <li>In-app notifications are pruned after 90 days.</li>
                <li>Sessions expire, and signing out revokes the current session token.</li>
                <li>Audit and login-attempt records are kept for security review on that deployment.</li>
              </ul>
            </Section>

            <Section id="your-rights" title="Your rights">
              <p>
                Depending on where you live, you may ask to access, correct, export, or delete
                personal data, or to object to certain processing. You can also ask how a connected
                platform is using data sent from WotSocial.
              </p>
              <p>To make a request:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Update your name from the Profile page when you are signed in.</li>
                <li>Disconnect a platform from Integrations or the relevant studio.</li>
                <li>
                  Email <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> for
                  access, export, or deletion of account and workspace data.
                </li>
              </ul>
              <p>
                The deployment operator may need to confirm the request before deleting records that
                other workspace members still use.
              </p>
            </Section>

            <Section id="contact" title="Contact Information">
              <p>
                Privacy questions and data requests:{' '}
                <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
                .
              </p>
              <p>
                This address is a placeholder until the operator publishes the real contact email
                for that deployment.
              </p>
            </Section>

            <Section id="changes" title="PolicyChanges">
              <p>
                We may update this policy when the product changes how data is stored or shared.
                The date at the top of this page is the latest revision. Continued use of WotSocial
                after an update means the revised policy applies.
              </p>
            </Section>
          </article>
        </div>
      </main>

      <footer className="bg-black text-white rounded-t-3xl">
        <div className="max-w-6xl mx-auto px-5 py-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center">
              <span className="text-black font-bold text-lg">W</span>
            </div>
            <span className="font-bold text-lg tracking-tight text-white">WotSocial</span>
          </Link>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/70">
            <Link to="/" className="hover:text-white">Home</Link>
            <Link to="/privacy" className="hover:text-white">Privacy</Link>
            <Link to="/login" className="hover:text-white">Sign in</Link>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-6xl mx-auto px-5 py-5 text-xs text-white/40">
            © {new Date().getFullYear()} WotSocial
          </div>
        </div>
      </footer>
    </div>
  );
}
