import { Link } from 'react-router-dom';
import { auth } from '../auth';
import { ThemeToggle } from '../components/ThemeToggle';
import { CookieSettingsButton } from '../components/CookieConsent';
import { useEffect, useState, type ReactNode } from 'react';

const LAST_UPDATED = '23 December 2026';
const CONTACT_EMAIL = 'wotsocial@gmail.com';

const sections = [
  { id: 'who-we-are', label: 'Who we are' },
  { id: 'data-we-collect', label: 'Data we collect and how we use it' },
  { id: 'cookies-analytics', label: 'Cookies and Analytics' },
  { id: 'third-parties', label: 'Third Parties Integration and Data Sharing' },
  { id: 'platform-data', label: 'Platform user data' },
  { id: 'token-encryption', label: 'Token Encryption' },
  { id: 'retention', label: 'Data Retention' },
  { id: 'data-deletion', label: 'Data Deletion' },
  { id: 'your-rights', label: 'Your Rights' },
  { id: 'contact', label: 'Contact Information' },
  { id: 'changes', label: 'Policy Changes' }
] as const;

const dataCollectionRows = [
  {
    category: 'Account information',
    collected: 'Name, email address, role, and password hash. We do not store your plain-text password.',
    usage: 'Create and manage your account, authenticate sign-ins, maintain sessions, and apply workspace permissions.'
  },
  {
    category: 'Social media platform data',
    collected: 'Account IDs, page or profile names, and connection status for platforms such as Instagram, Facebook, WhatsApp, YouTube, TikTok, LinkedIn, X/Twitter, Meta Ads, Google Ads, WordPress, Shopify, and other services you connect.',
    usage: 'Connect your selected platforms and support the publishing, scheduling, and management actions you request.'
  },
  {
    category: 'Brand information',
    collected: 'Brand name, website, social media URLs, guidelines, tone of voice, colors, logos, and strategy notes.',
    usage: 'Organize brand workspaces and create content that follows your brand identity and preferences.'
  },
  {
    category: 'Workspace content',
    collected: 'Posts, videos, stories, reels, advertisements, blog articles, posters, video tasks, campaigns, and approval records.',
    usage: 'Generate, edit, organize, schedule, publish, and review content and campaigns. We also use relevant records to support approvals, spend limits, and notifications.'
  },
  {
    category: 'Lead and customer data',
    collected: 'Names, email addresses, phone numbers, message content, and form responses received through connected Meta lead forms, Instagram DMs, and WhatsApp conversations. This may include personal information about people who do not have a WotSocial account.',
    usage: 'Display leads in the workspace CRM so the relevant business team can manage enquiries and follow up. The business connecting the platform determines how it uses this customer information.'
  },
  {
    category: 'Security and device information',
    collected: 'IP addresses, browser or device information, session records, login attempts, and audit log events.',
    usage: 'Maintain account security, detect suspicious activity, prevent misuse, and support security reviews.'
  },
  {
    category: 'Connection data',
    collected: 'Connected platform account IDs and access tokens, along with AI provider API keys where you choose to provide them.',
    usage: 'Establish authorized connections and perform actions you request, such as publishing content or using AI features.'
  },
  {
    category: 'Billing information',
    collected: 'WotSocial does not currently collect or store payment methods, subscription charges, or transaction history.',
    usage: 'Billing and payment processing are not currently provided through WotSocial.'
  }
] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-3">
      <h2 className="font-serif text-2xl font-medium tracking-tight text-ink">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

export function Privacy() {
  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    return auth.onAuthStateChanged(setUser);
  }, []);

  useEffect(() => {
    document.title = 'Privacy Policy · WotSocial';
    const meta = document.querySelector('meta[name="description"]');
    const content = 'How WotSocial collects, uses, stores, and deletes account, brand, lead, and connected-platform data.';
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
            <Link
              to={user ? '/dashboard' : '/login'}
              className="btn btn-primary"
            >
              {user ? 'Open app' : 'Get started'}
            </Link>
          </div>
        </div>
      </header>

      <main className="lp-container px-5 py-12 md:py-16">
        <div className="max-w-3xl">
          <p className="lp-eyebrow">Legal</p>
          <h1 className="lp-h1 max-w-none">Privacy Policy</h1>
          <p className="mt-3 text-sm text-ink-3">Last updated: {LAST_UPDATED}</p>
          <p className="mt-5 text-base leading-relaxed text-ink-2">
            This policy explains what WotSocial stores, where it is kept, which services receive it,
            and how you can ask for access, correction, or deletion. It describes the product as it
            works today.
          </p>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
          <nav aria-label="Privacy policy sections" className="hidden min-w-0 lg:sticky lg:top-24 lg:block lg:self-start">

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
            <Section id="who-we-are" title="Who we are">
            WotSocial is an AI-powered social media management platform that helps businesses and teams create, organize, schedule, and manage social media content across connected platforms. It provides tools for content planning, publishing, approval workflows, and lead management.

            For privacy-related questions, requests, or concerns, contact us at wotsocial@gmail.com.

            WotSocial is not intended for children under the age of 16, and we do not knowingly collect personal information from children under 16.
            </Section>

            <Section id="data-we-collect" title="Data We Collect and How We Use It">
              <p>
                The table below explains the categories of personal information WotSocial collects,
                why we use it, and how it supports the services we provide.
              </p>
              <p>
                We do not sell personal information or share it for cross-context behavioral advertising.
              </p>
              <div className="space-y-3 md:hidden">
                {dataCollectionRows.map((row) => (
                  <article key={row.category} className="rounded-[var(--radius)] border border-line bg-sunk p-4">
                    <h3 className="text-sm font-semibold text-ink">{row.category}</h3>
                    <dl className="mt-3 space-y-3">
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-4">What we collect</dt>
                        <dd className="mt-1">{row.collected}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-4">How we use it</dt>
                        <dd className="mt-1">{row.usage}</dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </div>
              <div className="hidden overflow-x-auto rounded-[var(--radius)] border border-line md:block">
                <table className="min-w-[640px] w-full text-left text-sm">
                  <thead className="bg-sunk text-ink">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Category</th>
                      <th className="px-4 py-3 font-semibold">What we collect</th>
                      <th className="px-4 py-3 font-semibold">How we use it</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {dataCollectionRows.map((row) => (
                      <tr key={row.category} className="align-top">
                        <td className="px-4 py-3 font-semibold text-ink">{row.category}</td>
                        <td className="px-4 py-3">{row.collected}</td>
                        <td className="px-4 py-3">{row.usage}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3 className="pt-2 text-base font-semibold text-ink">Legal Bases for Processing</h3>
              <p>
                Where applicable under data protection laws, WotSocial processes personal information
                on the following legal bases:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li><strong className="text-ink">Contractual necessity:</strong> To create and manage accounts, maintain workspaces, and provide the features and services you request.</li>
                <li><strong className="text-ink">Legitimate interests:</strong> To protect the platform, prevent misuse, maintain security, and improve service reliability.</li>
                <li><strong className="text-ink">Consent:</strong> Where required by law, we obtain your consent before processing personal information for the relevant purpose. You can withdraw consent where applicable.</li>
                <li><strong className="text-ink">Legal obligations:</strong> To retain, use, or disclose information when required by applicable laws or lawful requests.</li>
              </ul>
              <p>
                When you connect a third-party platform, you authorize WotSocial to access the
                information and permissions you select. You can manage or revoke that access through
                WotSocial or the relevant platform.
              </p>
              <h3 className="pt-2 text-base font-semibold text-ink">Data Sources and CCPA/CPRA Categories</h3>
              <p>We may collect personal information from:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li><strong className="text-ink">You:</strong> When you create an account, provide brand information, upload content, or use WotSocial.</li>
                <li><strong className="text-ink">Connected platforms and service providers:</strong> When you authorize integrations and use their features through WotSocial.</li>
                <li><strong className="text-ink">Your customers or leads:</strong> When they submit forms or communicate with your connected social media accounts.</li>
              </ul>
              <p>Depending on how you use the service, the categories of personal information may include:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li><strong className="text-ink">Identifiers:</strong> Names, email addresses, phone numbers, account IDs, and IP addresses.</li>
                <li><strong className="text-ink">Commercial information:</strong> Brand, campaign, advertising, and workspace-related records.</li>
                <li><strong className="text-ink">Internet or electronic network activity:</strong> Session information, browser details, and interactions with the platform.</li>
                <li><strong className="text-ink">Professional or employment-related information:</strong> Workspace roles and account-related professional details.</li>
              </ul>
              <p>
                We use these categories for the purposes described in this Privacy Policy and do not
                sell personal information or share it for cross-context behavioral advertising.
              </p>
            </Section>

            <Section id="cookies-analytics" title="Cookies and analytics">
              <p>
              WotSocial does not use cookies to maintain your sign-in session. Authentication is handled using a session token stored in your browser's local storage, as explained in the Browser Storage section of this Privacy Policy.
              Our current implementation does not use CSRF cookies. API requests use bearer-token authentication instead of cookie-based authentication.
              </p>
              <h3 className="pt-2 text-base font-semibold text-ink">Cookieless website analytics</h3>
             
                <p>
                We use Vercel Web Analytics, provided by Vercel Inc., to understand website usage, monitor performance, and improve the reliability of our services.</p>

                <p>Vercel Web Analytics is designed to operate without cookies or persistent tracking identifiers. It does not track visitors across different days or third-party websites.
                </p>

                <p>The analytics service may collect aggregated usage information, including:</p>
                <ul className="list-disc pl-5 space-y-2">
               <li>Visited page paths.</li>

                <li>Referral sources and UTM campaign parameters.</li>

               <li >Browser and device types.</li>

              <li>Approximate geographic location.</li>

              <li>Anonymous, temporary identifiers used for daily analytics measurement that reset after 24 hours.</li>
              </ul>

              <p>This analytics data is used to understand website traffic and usage patterns. It is not used by WotSocial to access or manage your connected social media accounts, AI prompts, or scheduled content.</p>

              <p>For more information, see the <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noreferrer">Vercel Privacy Notice</a>.</p>
             
              <p>
              You can use your browser settings or privacy tools to restrict analytics collection and clear locally stored website data. Clearing browser data may sign you out or remove locally stored preferences, but it does not automatically delete information stored on WotSocial's servers.
              If we introduce optional cookies or other tracking technologies in the future, we will update this Privacy Policy and obtain consent where required by applicable law.
              </p>
            </Section>

           
            <Section id="third-parties" title="Third-party integrations and Data sharing">
              <p>
              WotSocial integrates with third-party platforms and services to provide social media management, content publishing, messaging, advertising, e-commerce, and AI-powered features.
              </p>

              <h3 className="pt-2 text-base font-semibold text-ink">Social media and digital platforms</h3>
              <p>When you connect your accounts or use related features, relevant information may be shared with:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Meta: Facebook and Instagram for account management, publishing, advertising, and insights.</li>
                <li>WhatsApp: for business messaging, customer communication, and lead management.</li>
                <li>Google and YouTube: for account connectivity, video publishing, analytics, and Google Ads integrations.</li>
                <li>TikTok, LinkedIn, and X (Twitter): for social account management, content publishing, and supported platform features.</li>
              </ul>

              <h3 className="pt-2 text-base font-semibold text-ink">Website and e-commerce services</h3>
              <ul className="list-disc pl-5 space-y-2">
                <li>WordPress: for creating and publishing website articles and content.</li>
                <li>Shopify: for connecting online stores and accessing supported e-commerce features.</li>
              </ul>

              <h3 className="pt-2 text-base font-semibold text-ink">AI and video providers</h3>
              <p>
              When you use AI or video features, relevant prompts, instructions, brand information, and uploaded content may be shared with the selected provider, including Google Gemini, Anthropic Claude, OpenAI, Seedance hosted by fal, HeyGen, and Figma.
              You may use your own API keys where supported. Each provider processes that data under its own terms.
              </p>

              <h3 className="pt-2 text-base font-semibold text-ink">Analytics and infrastructure</h3>
              <p>
              We use Vercel Web Analytics to understand website usage and improve service reliability. 
              For details, see the <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noreferrer">Vercel Privacy Notice</a>.
              </p>

              <h3 className="pt-2 text-base font-semibold text-ink">International transfers</h3>
              <p>
              Third-party providers may process your information in countries outside your country of residence. 
              Where required by applicable data protection laws, we use appropriate safeguards and legal transfer mechanisms to protect personal information.
              </p>

              <h3 className="pt-2 text-base font-semibold text-ink">Data sharing and your control</h3>
              <p>
              We share information with third-party providers only as necessary to deliver requested features, process your instructions, and operate WotSocial.
              We do not sell personal information or share it for cross-context behavioral advertising.

              </p>
              <p>
              You can disconnect integrations through WotSocial or revoke access through the relevant provider's account settings.
              Disconnecting an integration stops future access through that connection but does not automatically delete information previously shared with the provider.

              </p>
            </Section>

            <Section id="platform-data" title="Google, YouTube, and TikTok user data">
              <h3 className="pt-2 text-base font-semibold text-ink">Google and YouTube</h3>
              <p>
              When you connect Google Ads or YouTube, WotSocial accesses the account information and permissions necessary to provide the features you request, such as account identifiers, campaign or channel details, and video publishing.
              We use Google user data only to provide and maintain the requested features. We do not sell Google user data or use it for unrelated advertising purposes.
              </p>
              <p>
                YouTube features also follow the{' '}
                <a className="text-accent-ink underline underline-offset-2" href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">
                  YouTube Terms of Service
                </a>
                . Google’s handling of account data is described in the{' '}
                <a className="text-accent-ink underline underline-offset-2" href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
                  Google Privacy Policy
                </a>
                . You can disconnect the Google or YouTube connection in WotSocial, or revoke access
                from your Google account permissions.
              </p>
              <h3 className="pt-2 text-base font-semibold text-ink">TikTok</h3>
              <p>
              When you connect TikTok, WotSocial accesses the account information and permissions necessary to identify your connected creator account and support video publishing.
              Publishing actions are initiated by you. Videos are created as drafts unless the connected application is approved for direct publishing.
              We use TikTok data only to provide the requested connection and publishing features.
              </p>
              <p>
                You can disconnect TikTok in WotSocial, which deletes the stored connection, or
                revoke access in TikTok. TikTok’s own handling of account data is described in the{' '}
                <a className="text-accent-ink underline underline-offset-2" href="https://www.tiktok.com/legal/privacy-policy" target="_blank" rel="noreferrer">
                  TikTok Privacy Policy
                </a>
                .
              </p>
            </Section>

            <Section id="token-encryption" title="Token encryption">
              <p>
                WotSocial uses security measures to protect authentication tokens and sensitive credentials used for third-party integrations.
              </p>
              <h3 className="pt-2 text-base font-semibold text-ink">Encryption at rest</h3>
              <p>
                Platform tokens stored on the server are encrypted using AES-256-GCM, an
                authenticated encryption standard. In production, encryption uses a configured
                ENCRYPTION_KEY.
              </p>
              <h3 className="pt-2 text-base font-semibold text-ink">Token protection</h3>
              <p>
                For server-stored tokens, WotSocial displays masked previews instead of exposing
                the complete secret through the application interface.
              </p>
              <h3 className="pt-2 text-base font-semibold text-ink">Browser-stored credentials</h3>
              <p>
              All the API keys are stored in your browser and are  protected by the server-side encryption vault. Social platform tokens saved through the Integrations page are transferred to our server and encrypted after a successful save.
              </p>
              <h3 className="pt-2 text-base font-semibold text-ink">Your responsibility</h3>
              <p>
                Keep your API keys and authentication credentials confidential. Avoid sharing them
                with unauthorized individuals and revoke or replace compromised credentials through
                the relevant provider.
              </p>
            </Section>

            <Section id="retention" title="Data retention">
              <p>
              WotSocial retains personal information only for as long as necessary to provide its services, maintain account functionality, meet security requirements, and comply with applicable legal obligations.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li><strong className="text-ink">Account and workspace data:</strong> Retained until deleted by the account owner or an authorized operator.</li>
                <li><strong className="text-ink">Lead and customer records:</strong> Retained within the workspace until deleted by the brand team or workspace owner.</li>
                <li><strong className="text-ink">Notifications:</strong> Automatically deleted after 90 days.</li>
                <li><strong className="text-ink">Sessions:</strong> Expire after 14 days by default. Signing out revokes the current session..</li>
                <li><strong className="text-ink">Audit logs:</strong> Retained for security purposes until deleted by the deployment operator.</li>
                <li><strong className="text-ink">Locally stored data:</strong> Browser media, saved trends, and AI API keys remain on your device until removed or browser site data is cleared.</li>
              </ul>
              <h3 className="pt-2 text-base font-semibold text-ink">Data deletion</h3>
              <p>
                When an account or associated data is deleted, the relevant information is removed
                according to our deletion procedures, subject to legal, security, and operational
                requirements. Step-by-step instructions are on the{' '}
                <Link to="/data-deletion" className="text-accent-ink underline underline-offset-2">
                  data deletion page
                </Link>
                .
              </p>
            </Section>

            <Section id="data-deletion" title="How to request deletion">
              <p>
                To ask for deletion of Facebook, Instagram, or WhatsApp data stored by WotSocial, use the{' '}
                <Link to="/data-deletion" className="text-accent-ink underline underline-offset-2">
                  data deletion instructions
                </Link>
                {' '}or email{' '}
                <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
                . Disconnecting a channel stops future transfers. It does not by itself delete
                copies already stored by Meta or another provider.
              </p>
            </Section>

            <Section id="your-rights" title="Your rights">
              <p>
                Depending on your location and applicable privacy laws, including GDPR and
                CCPA/CPRA, you may have the following rights regarding your personal information:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li><strong className="text-ink">Right to know and access:</strong> request information about the personal data we collect, use, store, disclose, or share, and obtain a copy.</li>
                <li><strong className="text-ink">Right to correction:</strong> request correction of inaccurate or incomplete personal information.</li>
                <li><strong className="text-ink">Right to deletion:</strong> request deletion of your personal information, subject to applicable legal exceptions.</li>
                <li><strong className="text-ink">Right to data portability:</strong> request your personal data in a structured, commonly used, machine-readable format.</li>
                <li><strong className="text-ink">Right to restrict processing:</strong> request limitations on how your personal information is processed, where applicable.</li>
                <li><strong className="text-ink">Right to object and opt out:</strong> object to certain processing activities and opt out of the sale or sharing of personal information where applicable. WotSocial does not sell personal information.</li>
                <li><strong className="text-ink">Right to limit sensitive data:</strong> request limitations on the use and disclosure of sensitive personal information where applicable.</li>
                <li><strong className="text-ink">Right to withdraw consent:</strong> withdraw consent at any time where processing is based on consent.</li>
                <li><strong className="text-ink">Rights regarding automated decisions:</strong> request applicable protections relating to certain automated decisions and profiling.</li>
                <li><strong className="text-ink">Right to non-discrimination:</strong> exercise your privacy rights without unlawful discrimination.</li>
                <li><strong className="text-ink">Right to authorized representation:</strong> appoint an authorized agent to submit privacy requests where permitted.</li>
                <li><strong className="text-ink">Right to lodge a complaint:</strong> contact the relevant data protection authority or supervisory regulator.</li>
              </ul>
              <h3 className="pt-2 text-base font-semibold text-ink">How to exercise your rights</h3>
              <p>
                You can update your profile and manage connected accounts through WotSocial. For
                requests involving access, correction, data export, or deletion, contact us at{' '}
                <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
                .
              </p>
              <p>
                We may verify your identity before processing requests and will respond within
                applicable legal timeframes. Certain requests may be subject to legal exceptions
                and limitations. If you are a customer of a brand that uses WotSocial, ask that
                brand first; we will help the workspace owner fulfill the request.
              </p>
            </Section>

            <Section id="contact" title="Contact information">
              <p>
              For questions, concerns, or requests regarding this Privacy Policy or the processing of your personal information, contact us at:{' '}
                <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
                .
              </p>
            </Section>

            <Section id="changes" title="Policy changes">
              <p>
              We may update this Privacy Policy from time to time to reflect changes to our services, data practices, or applicable legal requirements. 
              Any updates will be published on this page, along with the revised effective date.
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
