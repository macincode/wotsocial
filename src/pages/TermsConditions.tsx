import { Link } from 'react-router-dom';
import { auth } from '../auth';
import { ThemeToggle } from '../components/ThemeToggle';
import { CookieSettingsButton } from '../components/CookieConsent';
import { useEffect, useState, type ReactNode } from 'react';

const LAST_UPDATED = '23 December 2026';
const CONTACT_EMAIL = 'wotsocial@gmail.com';

const sections = [
  { id: 'agreement', label: 'Agreement' },
  { id: 'the-service', label: 'Description of Service' },
  { id: 'eligibility', label: 'Eligibility and Accounts' },
  { id: 'acceptable-use', label: 'Acceptable Use Policy' },
  { id: 'your-content', label: 'AI Specific Terms' },
  { id: 'connected-accounts', label: 'Connected social and ad accounts' },
  { id: 'byok', label: 'BYOK API keys' },
  { id: 'third-party', label: 'Third-party Platform Compliance' },
  { id: 'intellectual-property', label: 'Intellectual Property' },
  { id: 'privacy', label: 'Privacy and Data deletion' },
  { id: 'fees', label: 'Fees and Billing' },
  { id: 'disclaimers', label: 'Disclaimers' },
  { id: 'liability', label: 'Limitation of Liability' },
  { id: 'indemnity', label: 'Indemnity' },
  { id: 'termination', label: 'Suspension and Termination' },
  { id: 'governing-law', label: 'Governing Law and Disputes' },
  { id: 'changes', label: 'Updates ' },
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

export function TermsConditions() {
  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    return auth.onAuthStateChanged(setUser);
  }, []);

  useEffect(() => {
    document.title = 'Terms of Service · WotSocial';
    const meta = document.querySelector('meta[name="description"]');
    const content = 'WotSocial Terms of Service covering acceptable use, connected social and ad accounts, BYOK API keys, third-party platform rules, liability limits, and termination.';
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
          <h1 className="lp-h1 max-w-none">Terms of Service</h1>
          <p className="mt-3 text-sm text-ink-3">Last updated: {LAST_UPDATED}</p>
          <p className="mt-5 text-base leading-relaxed text-ink-2">
            These Terms of Service govern access to and use of WotSocial. They explain what you may
            do with the product, what you remain responsible for when you connect social or ad
            accounts or bring your own API keys, and the limits that apply if something goes wrong.
          </p>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
          <nav aria-label="Terms of Service sections" className="hidden min-w-0 lg:sticky lg:top-24 lg:block lg:self-start">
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
            <Section id="agreement" title="1. Agreement to these terms">
              <p>
                By accessing or using WotSocial, you agree to these Terms of Service and to the{' '}
                <Link to="/privacy" className="text-accent-ink underline underline-offset-2">
                  Privacy Policy
                </Link>
                . If you use WotSocial for a business or team, you confirm that you have authority
                to bind that organization, and “you” includes that organization.
              </p>
              <p>
                If you do not agree, do not sign in or use the service. These terms apply to the
                public site, the workspace, connected integrations, and any AI or publishing
                features you choose to run.
              </p>
            </Section>

            <Section id="the-service" title="2. Description of Service">
              <p>
                WotSocial is an AI-assisted social media management workspace. It helps businesses
                and teams plan, generate, review, schedule, and publish content, manage brand
                workspaces, connect third-party platforms, and follow up on leads from connected
                channels.
              </p>
              <p>
                Features may include content, poster, blog, video, ads, Instagram, WhatsApp, lead,
                analytics, approval, and integration tools. We may add, change, or remove features
                as the product develops. WotSocial contains provide legal, financial, or
                advertising-compliance advice. You remain responsible for reviewing output and for
                deciding what to publish or send.
              </p>
            </Section>

            <Section id="eligibility" title="3. Eligibility and Accounts">
              <p>
                WotSocial is not intended for children under 16, and you may not use the service if
                you are under 16. You must provide accurate account information and keep it up to
                date.
              </p>
              <h3 className="pt-2 text-base font-semibold text-ink">Account security</h3>
              <p>
                You are responsible for activity under your account, including keeping your
                password and session confidential. Notify us promptly at{' '}
                <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
                {' '}if you believe your account has been compromised.
              </p>
              <h3 className="pt-2 text-base font-semibold text-ink">Workspace roles</h3>
              <p>
                A workspace may include owners, operators, and other roles. The account owner is
                responsible for who is invited, which brands they can access, and the actions those
                users take, including connecting platforms, approving content, and using stored
                credentials.
              </p>
            </Section>

            <Section id="acceptable-use" title="4. Acceptable use">
              <p>You may use WotSocial only for lawful business purposes. You must not:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Use the service for illegal, deceptive, fraudulent, harassing, hateful, or infringing activity.</li>
                <li>Publish or send spam, unsolicited WhatsApp messages, Instagram DMs, or other bulk outreach that violates platform rules or applicable law.</li>
                <li>Impersonate another person or brand, or misrepresent your affiliation with a platform, product, or organization.</li>
                <li>Upload malware, probe or bypass security, scrape the service, or attempt credential stuffing or unauthorized access.</li>
                <li>Interfere with other users, overload the service, or reverse engineer the product except where the law allows it.</li>
                <li>Use AI features to generate content that exploits minors, promotes violence, or otherwise violates these terms or a connected platform’s rules.</li>
                <li>Use WotSocial in a way that causes a connected social, ads, messaging, or AI provider to suspend or restrict an account.</li>
              </ul>
              <p>
                We may investigate suspected misuse and suspend or end access as described in the
                termination section.
              </p>
            </Section>

            <Section id="your-content" title="5. Your content and AI-generated output">
              <p>
                You retain ownership of brand materials, prompts, uploads, drafts, and other
                content you submit. You grant WotSocial a limited license to host, process,
                transmit, and display that content solely to operate the service and carry out the
                actions you request.
              </p>
              <p>
                AI-generated drafts, captions, images, videos, ads, and replies may be incomplete,
                inaccurate, or unsuitable for your brand or jurisdiction. You must review output
                before you approve, schedule, publish, or send it. You are responsible for the
                content that leaves WotSocial under your account, including claims, disclosures,
                and intellectual-property clearance.
              </p>
            </Section>

            <Section id="connected-accounts" title="6. Connected social and ad accounts">
              <p>
                You may connect social, messaging, ads, website, or store accounts only if you own
                them or are authorized to manage them. By connecting an account, you instruct
                WotSocial to access the permissions you approve and to perform the publishing,
                scheduling, messaging, advertising, or reporting actions you request.
              </p>
              <h3 className="pt-2 text-base font-semibold text-ink">Your responsibilities</h3>
              <ul className="list-disc pl-5 space-y-2">
                <li>Confirm that each connected Facebook, Instagram, WhatsApp, YouTube, TikTok, LinkedIn, X/Twitter, Meta Ads, Google Ads, WordPress, Shopify, or other account is one you are allowed to operate.</li>
                <li>Remain responsible for posts, ads, budgets, targeting, customer messages, lead follow-up, and any spend incurred on a connected ad account.</li>
                <li>Keep platform credentials, page roles, and ad-account permissions current, and remove access when a team member should no longer manage that brand.</li>
                <li>Comply with advertising, consumer, privacy, and messaging laws that apply to your campaigns and customer conversations.</li>
              </ul>
              <p>
                WotSocial acts on your instructions. Disconnecting a channel stops future access
                through that connection. It does not delete or reverse posts, messages, ads, or
                other content already published on the third-party platform.
              </p>
            </Section>

            <Section id="byok" title="7. BYOK API keys">
              <p>
                Some AI and video features use bring-your-own-key (BYOK) credentials, including
                Google Gemini and Anthropic Claude API keys. Where a feature asks for your key,
                you choose whether to provide it.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Keys you enter remain your responsibility. Gemini and Claude keys used in this version are stored in the browser on the device where you entered them.</li>
                <li>You pay the AI or video provider directly for usage on your key, including quota, overage, and any provider charges.</li>
                <li>You must keep keys confidential, avoid sharing them, and rotate or revoke a key if it is exposed.</li>
                <li>You must comply with the provider’s terms, acceptable-use rules, and rate limits.</li>
              </ul>
              <p>
                WotSocial is not responsible for provider outages, model changes, quota exhaustion,
                rejected requests, or charges billed by the provider on your key. Clearing site
                data in the browser removes locally stored keys from that device.
              </p>
            </Section>

            <Section id="third-party" title="8. Third-party platform compliance">
              <p>
                WotSocial depends on third-party platforms and providers. Your use of those
                services through WotSocial is also governed by their terms, developer policies,
                and privacy notices. If a platform rule conflicts with a WotSocial feature, the
                platform rule controls for activity on that platform.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Meta, including Facebook, Instagram, WhatsApp, and Meta Ads, for account management, publishing, messaging, advertising, and insights.</li>
                <li>Google and YouTube, including Google Ads, for account connectivity, video publishing, analytics, and advertising features.</li>
                <li>TikTok, LinkedIn, and X (Twitter) for supported account and publishing features.</li>
                <li>WordPress and Shopify for website and store publishing features.</li>
                <li>AI and video providers such as Google Gemini, Anthropic Claude, OpenAI, Seedance hosted by fal, HeyGen, and Figma when those connections are used.</li>
              </ul>
              <p>
                YouTube features are also subject to the{' '}
                <a
                  className="text-accent-ink underline underline-offset-2"
                  href="https://www.youtube.com/t/terms"
                  target="_blank"
                  rel="noreferrer"
                >
                  YouTube Terms of Service
                </a>
                . TikTok posting is user-initiated. TikTok posts are created as drafts unless the
                connected app is approved for direct publishing. We may suspend a connection if a
                provider requires it or if continued use would put the WotSocial app or your
                account at risk.
              </p>
            </Section>

            <Section id="intellectual-property" title="9. Intellectual property">
              <p>
                WotSocial, including its software, design, logos, and documentation, is owned by
                the operator or its licensors. These terms do not transfer that ownership to you.
                You may not copy, resell, or create a competing service from the product except as
                allowed by law or a separate written agreement.
              </p>
              <p>
                You represent that you have the rights needed for content, trademarks, and media
                you upload or publish through WotSocial. If you believe content in the service
                infringes your rights, contact us at{' '}
                <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
                .
              </p>
            </Section>

            <Section id="privacy" title="10. Privacy and data deletion">
              <p>
                Our{' '}
                <Link to="/privacy" className="text-accent-ink underline underline-offset-2">
                  Privacy Policy
                </Link>
                {' '}explains what WotSocial collects, how connected-platform and lead data is
                used, and how long records are kept. Instructions for disconnecting accounts and
                requesting deletion are on the{' '}
                <Link to="/data-deletion" className="text-accent-ink underline underline-offset-2">
                  data deletion page
                </Link>
                .
              </p>
            </Section>

            <Section id="fees" title="11. Fees and billing">
              <p>
                This version of WotSocial does not collect payment methods, subscription charges,
                or transaction history, and it does not process billing inside the product. If paid
                plans are introduced later, we will update these terms and present the applicable
                fees before charging you.
              </p>
              <p>
                Third-party costs remain your responsibility. That includes ad spend on connected
                ad accounts and usage billed by AI, video, hosting, or social platforms under your
                own accounts or API keys.
              </p>
            </Section>

            <Section id="disclaimers" title="12. Disclaimers">
              <p>
                WotSocial is provided on an “as is” and “as available” basis. To the fullest
                extent permitted by law, we disclaim warranties of merchantability, fitness for a
                particular purpose, and non-infringement. We do not warrant that the service will
                be uninterrupted, error-free, or that AI output will be accurate, original, or
                suitable for publication.
              </p>
              <p>
                Third-party platforms and providers can change APIs, permissions, review status,
                or availability without notice. We are not responsible for those changes or for
                content that a platform rejects, delays, or removes.
              </p>
            </Section>

            <Section id="liability" title="13. Limitation of liability">
              <p>
                To the fullest extent permitted by law, WotSocial and its operator will not be
                liable for indirect, incidental, special, consequential, exemplary, or punitive
                damages, or for lost profits, lost revenue, lost data, lost goodwill, ad spend,
                platform suspension, or business interruption, even if advised of the possibility.
              </p>
              <p>
                To the fullest extent permitted by law, our total liability arising out of or
                relating to the service or these terms will not exceed the greater of the amount
                you paid WotSocial for the service in the three months before the claim, or fifty
                US dollars (USD 50). Because this version does not currently charge fees, that
                minimum cap applies unless a mandatory law requires otherwise.
              </p>
              <p>
                Nothing in these terms excludes liability that cannot be limited under applicable
                law, including liability for fraud or for death or personal injury caused by
                negligence where such a limit is prohibited.
              </p>
            </Section>

            <Section id="indemnity" title="14. Indemnity">
              <p>
                You will defend and indemnify WotSocial and its operator against claims, losses,
                and reasonable costs arising from your content, your connected accounts, your API
                keys, your ads or customer messages, your breach of these terms, or your violation
                of law or a third-party platform’s rules.
              </p>
            </Section>

            <Section id="termination" title="15. Suspension and termination">
              <p>
                You may stop using WotSocial at any time, disconnect integrations, and request
                deletion of stored workspace data as described on the data deletion page.
              </p>
              <p>
                We may suspend or terminate access if you breach these terms, create legal or
                security risk, fail to keep account information accurate, or if a connected
                platform requires us to restrict the integration. We may also discontinue the
                service or a feature.
              </p>
              <p>
                After termination, your right to use the service ends. Provisions that by their
                nature should survive will survive, including ownership, disclaimers, limitation
                of liability, indemnity, and governing law.
              </p>
            </Section>

            <Section id="governing-law" title="16. Governing law and disputes">
              <p>
                These terms are governed by the laws of the operator’s principal place of
                business, without regard to conflict-of-law rules. The courts located in that
                place have exclusive jurisdiction over disputes arising out of these terms or the
                service, except where mandatory consumer-protection law gives you the right to
                bring a claim in your home courts.
              </p>
              <p>
                Before filing a formal claim, please contact us at{' '}
                <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
                {' '}so we can try to resolve the issue informally.
              </p>
            </Section>

            <Section id="changes" title="17. Changes to these terms">
              <p>
                We may update these Terms of Service to reflect product, legal, or operational
                changes. The revised version will be posted on this page with a new “Last updated”
                date. Continued use of WotSocial after an update means you accept the revised
                terms. If you do not agree, stop using the service.
              </p>
            </Section>

            <Section id="contact" title="18. Contact">
              <p>
                WotSocial is the operator of this deployment. For questions about these Terms of
                Service, contact{' '}
                <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
                .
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
