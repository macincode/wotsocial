
import { Link } from 'react-router-dom';
import { auth } from '../auth';
import { ThemeToggle } from '../components/ThemeToggle';
import { CookieSettingsButton } from '../components/CookieConsent';
import { useEffect, useState, type ReactNode } from 'react';

const LAST_UPDATED = '23 December 2026';
const CONTACT_EMAIL = 'wotsocial@gmail.com';

const sections = [
  { id: 'cookies', label: 'Cookies and Similar Technologies' },
  { id: 'technologies-used', label: 'Technologies Used' },
  { id: 'cookies-analytics-consent', label: 'Cookies and Analytics Consent' },
  { id: 'third-party-technologies', label: 'Third-Party Technologies' },
  { id: 'manage-preferences', label: 'Manage Your Preferences' },
  { id: 'data-retention', label: 'Data Retention' },
  { id: 'updates-policy', label: 'Updates to the Policy' },
  { id: 'contact', label: 'Contact Information' }
] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-3">
      <h2 className="font-serif text-2xl font-medium tracking-tight text-ink">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

export function Cookies() {
  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    return auth.onAuthStateChanged(setUser);
  }, []);

  useEffect(() => {
    document.title = 'Cookies Policy · WotSocial';
    const meta = document.querySelector('meta[name="description"]');
    const content = 'How WotSocial uses cookies to enhance your experience and comply with legal requirements.';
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
          <h1 className="lp-h1 max-w-none">Cookies Policy</h1>
          <p className="mt-3 text-sm text-ink-3">Last updated: {LAST_UPDATED}</p>
          <p className="mt-5 text-base leading-relaxed text-ink-2">
          This Cookie Policy explains how WotSocial uses cookies and similar technologies when visitors access our website and platform. 
          It describes the technologies we use, their purposes, and how you can manage your preferences.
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
            <Section id="cookies" title="Cookies and Similar Technologies">
              <p>
              Cookies are small text files stored on your device by websites.
               They help websites maintain functionality, remember preferences, and understand how visitors interact with their services.
              </p>
              <p>
              WotSocial may also use similar technologies, including local storage, session storage, and IndexedDB, to store information directly in your browser.
              These technologies are different from cookies but may serve similar purposes.
              </p>
            </Section>

            <Section id="technologies-used" title="Technologies Used">
              <p>
              WotSocial uses the following browser technologies:
              </p>
              <p>
              <strong> Essential browser storage:</strong>
              </p>
              <p>
              We use browser storage to support authentication, account access, and core platform functionality. This includes:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                localStorage for authentication tokens, account information, active brand selection, and interface preferences.
                </li>
                <li>
                Browser storage for supported AI provider API keys entered by users.
                </li>
                <li>
                 IndexedDB for Media Library files, with local storage fallback where applicable.   
                </li>
                <li>
                Local storage for saved trends and other user preferences.   
                </li>
              </ul>
              <p>
              These technologies help the platform operate and maintain your preferences. 
              Clearing them may sign you out, reset settings, or remove locally stored content.
              </p>
              <p><strong> Analytics</strong></p>
              <p>
              We use Vercel Web Analytics (@vercel/analytics) to understand website traffic, improve performance,
               and monitor general usage.
              </p>
              <p>
              Depending on its configuration, analytics may process information such as:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                Pages visited and navigation activity.
                </li>
                <li>
                Referring websites and campaign parameters.    
                </li>
                <li>
                Broswer and device Information.
                </li>
                <li>
                    Approximate geographic Information.
                </li>  
                <li>
                    Temporary, privacy-oriented analytics identifiers.
                </li>  
              </ul>
              <p>
              Vercel Web Analytics is designed to operate without cookies or persistent tracking identifiers.
               Temporary analytics identifiers, where used, are designed to reset after 24 hours.
              </p>
              <p>For futher information, see the <a className="text-accent-ink underline underline-offset-2" href="https://vercel.com/legal/privacy-notice">Vercel's Privacy Policy</a>.</p>
            </Section>
            
            <Section id="cookies-analytics-consent" title="Cookies and Analytics Consent ">
              <p>
              WotSocial does not currently use cookies to authenticate users or maintain signed-in sessions.
              </p>
              <p>
              Where required by applicable laws, including EU and UK data protection and electronic privacy requirements, 
              non-essential analytics or tracking technologies will only be activated after obtaining valid user consent.  
              </p>
              <p>
              Visitors may accept or reject non-essential analytics through the cookie consent banner.
               Essential technologies required for core platform functionality may operate without consent where legally permitted.
              </p>
              <p>
              Rejecting optional analytics will not prevent access to the core WotSocial platform.
              </p>
            </Section> 

            <Section id="third-party-technologies" title="Third-Party Technologies ">
              <p>
              WotSocial integrates with external services to provide analytics, AI features,
               social media integrations, and other platform functionality.
              </p> 
              <p>These providers may use their own cookies or similar technologies
                 when you visit their websites or interact directly with their services.
              </p> 
              <p>
              Their data collection and tracking practices are governed by their respective privacy and cookie policies.
               WotSocial does not control technologies operated independently by third-party providers.
              </p>
            </Section>

            <Section id="manage-preferences" title="Manage Your Preferences">
              <p>
                Yo can manage cookies and browser storage through your browser settings.
              </p>
              <p>Depending on your browser, you can: </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>View and delete stored cookies.</li>
                <li>Block or restrict cookies.</li>
                <li>Clear local storage and other website data.</li>
                <li>Manage permissions for individual websites.</li>
              </ul>
              <p>
              You can also change your non-essential analytics consent through the cookie preferences available on WotSocial, where supported.
              </p>
              
              <p>
              Disabling or clearing browser storage may affect authentication, saved preferences, and certain platform features.
              </p>
            </Section>

            <Section id="data-retention" title="Data Retention">
              <p>
              Information stored through browser storage remains on your device until it is removed,
               expires, or is cleared by you or your browser.
              </p>
              <p>
              Analytics information is retained according to the applicable analytics
              provider's retention practices and configuration.
              </p> 
            </Section>

            <Section id="updates-policy" title="Updates to the Policy ">
              <p>
              We may update this Cookie Policy to reflect changes in our technologies, platform functionality, or applicable legal requirements.
              </p>
              <p>
              Updates will be published on this page with a revised Last Updated date.
              </p>
            </Section>

            

            <Section id="contact" title="Contact Information">
              <p>
              For questions about this Cookie Policy or our use of cookies and similar technologies,contact: <br /> Email:{' '}
                <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
                
              </p>
              <p>
              For additional information about how we process personal information, please review our <Link to="/privacy" className="text-accent-ink underline underline-offset-2">Privacy Policy</Link>.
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
