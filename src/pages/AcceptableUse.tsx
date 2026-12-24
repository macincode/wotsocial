import { Link } from 'react-router-dom';
import { auth } from '../auth';
import { ThemeToggle } from '../components/ThemeToggle';
import { CookieSettingsButton } from '../components/CookieConsent';
import { useEffect, useState, type ReactNode } from 'react';

const LAST_UPDATED = '23 December 2026';
const CONTACT_EMAIL = 'wotsocial@gmail.com';

const sections = [
  { id: 'purpose-and-scope', label: 'Purpose and Scope' },
  { id: 'general-acceptable-use', label: 'General Acceptable Use' },
  { id: 'whatsapp-messaging', label: 'WhatsApp Messaging & Broadcasts' },
  { id: 'instagram-direct-message-automation', label: 'Instagram Direct Message Automation' },
  { id: 'automated-posting-scheduling', label: 'Automated Posting and Scheduling' },
  { id: 'prohibited-ai-usage-content', label: 'Prohibited AI Usage and Content' },
  { id: 'spa-fraud-deceptive-activity', label: 'Spam, Fraud, and Deceptive Activities' },
  { id: 'privacy-data-protection', label: 'Privacy and Data Protection' },
  { id: 'intellectual-property', label: 'Intellectual Property and Content Rights' },
  { id: 'security', label: 'Security and Unauthorized Access' },
  { id: 'reporting-violations', label: 'Reporting Violations' },
  { id: 'enforcement-suspension', label: 'Enforcement and Suspension' },
  { id: 'third-party-policies', label: 'Third-Party Platform Policies' },
  { id: 'policy-updates', label: 'Policy Updates' },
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

export function AcceptableUse() {
  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    return auth.onAuthStateChanged(setUser);
  }, []);

  useEffect(() => {
    document.title = 'Acceptable Use Policy · WotSocial';
    const meta = document.querySelector('meta[name="description"]');
    const content = 'WotSocial Acceptable Use Policy covering acceptable use, connected social and ad accounts, BYOK API keys, third-party platform rules, liability limits, and termination.';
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
          <h1 className="lp-h1 max-w-none">Acceptable Use Policy</h1>
          <p className="mt-3 text-sm text-ink-3">Last updated: {LAST_UPDATED}</p>
          <p className="mt-5 text-base leading-relaxed text-ink-2">
          This Acceptable Use Policy explains the activities permitted and prohibited when using WotSocial. 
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
            <Section id="purpose-and-scope" title="1. Purpose and Scope">
              <p>
              WotSocial provides tools for social media management,
               content creation, scheduling, publishing, messaging, lead management,
                advertising workflows, and AI-assisted content generation.
              </p>
              <p>
              By accessing or using WotSocial, you agree to follow this policy, our Terms of Service, applicable laws,
               and the terms and policies of connected third-party platforms. 
              </p>
              <p>
              You are responsible for ensuring that your activities through WotSocial are lawful,
               authorized, and respectful of other users. 
              </p>
            </Section>

            <Section id="general-acceptable-use" title="2. General Acceptable Use">
              <p>
              You may use WotSocial for legitimate business, marketing, communication, and content management purposes.
              </p>
              <p>
                You agree to: 
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Use connected social media accounts only with proper authorization.</li>
                <li>Publish content that complies with applicable laws and platform policies.</li>
                <li>Obtain necessary permissions before contacting individuals or using their personal information.</li>
                <li>Respect user preferences, communication permissions, and opt-out requests.</li>
                <li>Maintain accurate account and business information.</li>
                <li>Use automation responsibly and within applicable platform restrictions.</li>
                <li>Ensure that content generated or published through WotSocial is reviewed for accuracy and appropriateness.</li>
              </ul>
            </Section>

            <Section id="whatsapp-messaging" title="3. WhatsApp Messaging & Broadcasts">
              <p>
              When using WotSocial's WhatsApp integrations, you must comply with the applicable
               WhatsApp Business Messaging Policy and related requirements.
              </p>

              <h3 className="pt-2 text-base font-semibold text-ink">You must not:</h3>
              <ul className="list-disc pl-5 space-y-2">
                <li>Send unsolicited promotional messages or bulk broadcasts to people who have not provided the required permission.</li>
                <li>Use purchased, scraped, rented, or unlawfully obtained contact lists.</li>
                <li>Send repeated, irrelevant, misleading, or excessive messages.</li>
                <li>Continue messaging individuals who have opted out, blocked your business, or requested that communications stop.</li> 
                <li>Misrepresent your business identity or the purpose of your messages.</li>
                <li>Use multiple phone numbers or accounts to bypass messaging restrictions, quality controls, or enforcement measures.</li>
                <li>Send prohibited products, services, or content through WhatsApp.</li>
              </ul>
               <p>
               You are responsible for obtaining and maintaining appropriate permission for the categories 
               of messages you send, including promotional communications.
               </p>
               <p>
               Where required by the WhatsApp Business Platform, you must use approved message templates 
               for business-initiated conversations and follow the applicable customer service messaging window.
               </p>
               <p>
               Automated responses must follow platform requirements and provide an appropriate way
                for customers to reach human support when necessary.
               </p>
            </Section>

            <Section id="instagram-direct-message-automation" title="4. Instagram Direct Message Automation">
              <p>
              When using Instagram messaging and automation features, you must comply with Meta's
               applicable platform terms, developer policies, and messaging requirements.
              </p>
              <h3 className="pt-2 text-base font-semibold text-ink">You must not:</h3>
              <ul className="list-disc pl-5 space-y-2">
               <li>Send unsolicited bulk direct messages.</li> 
               <li>Automatically message users who have not initiated an eligible interaction or otherwise meet the applicable messaging requirements.</li>
               <li>Use bots or unauthorized tools to send repetitive promotional messages.</li>
               <li>Automate interactions to artificially increase engagement, followers, likes, or comments.</li>
               <li>Scrape user profiles, contact information, or other data without authorization.</li>
               <li>Circumvent messaging restrictions, rate limits, or API permissions.</li>
               <li>Continue automated communications after a user has requested that they stop.</li>
              </ul>
              <p>
              Automated conversations must be transparent where required by applicable law.
              Users must be able to access appropriate support or escalation channels when necessary.
              </p>
              <p>
              Only authorized integrations and supported API functionality may be used for Instagram automation. 
              </p>
            </Section>

            <Section id="automated-posting-scheduling" title="5. Automated Posting and Scheduling">
              <p>
                WotSocial allows users to organize,schedule and publish content through supported social media integrations.
              </p>
              <h3 className="pt-2 text-base font-semibold text-ink">You must:</h3>
              <ul className="list-disc pl-5 space-y-2">
               <li>Connect accounts that you own or are authorized to manage.</li> 
               <li>Follow the publishing requirements and technical restrictions of each connected platform.</li>
               <li>Review scheduled content before publication.</li>
               <li>Respect platform-specific publishing limits and content requirements.</li>
               <li>Obtain necessary rights and permissions for images, videos, music, logos, and other materials.</li>
               <li>Clearly disclose sponsored, promotional, or otherwise regulated content where required.</li>
              </ul>

              <h3 className="pt-2 text-base font-semibold text-ink">You must not:</h3>
              <ul className="list-disc pl-5 space-y-2">
               <li>Publish repetitive or excessive content intended to spam users or manipulate engagement.</li> 
               <li>Use automated posting to distribute scams, deceptive links, malware, or misleading promotions.</li>
               <li>Circumvent platform publishing restrictions or API rate limits.</li>
               <li>Publish content through accounts without proper authorization.</li>
               <li>Use automation to impersonate individuals, businesses, or organizations.</li>
               <li>Manipulate engagement metrics through fake likes, followers, comments, or interactions.</li>
              </ul>
              <p>You are responsible for reviewing published content and monitoring scheduled campaigns.</p>
            </Section>

            <Section id="prohibited-ai-usage-content" title="6. Prohibited AI Usage and Content">
              <p>
              WotSocial provides AI-assisted tools to help users create and manage content.
              AI-generated content must be used responsibly and in compliance with applicable laws and third-party provider policies.
              </p>
              <h3 className="pt-2 text-base font-semibold text-ink">You must not use WotSocial or its AI integrations to create, generate, distribute, or facilitate:</h3>
              <ul className="list-disc pl-5 space-y-2">
                <li>Fraud, scams, phishing, impersonation, or deceptive commercial activities.</li>
                <li>Harassment, threats, bullying, targeted abuse, or intimidation.</li>
                <li>Hate speech or content promoting violence or discrimination against protected groups.</li>
                <li>Sexual exploitation, child sexual abuse material, or non-consensual intimate imagery.</li>
                <li>Misleading synthetic media, deceptive deepfakes, or fabricated endorsements intended to deceive people.</li>
                <li>False information presented as verified facts to cause harm or manipulate others.</li>
                <li>Malicious code, malware, phishing campaigns, or instructions intended to compromise systems.</li> 
                <li>Content that violates intellectual property, privacy, publicity, or other legal rights.</li>
                <li>Content intended to manipulate elections, public processes, or individuals through deceptive practices.</li>
                <li>Any other content or activity prohibited by applicable law or the policies of the relevant AI provider.</li>
              </ul>
              <p>
              You are responsible for reviewing AI-generated content before publishing or distributing it.
               AI-generated information may be inaccurate, incomplete, misleading, or unsuitable for its intended audience.
              </p>
              <p>
              Where applicable, you must disclose AI-generated or
               manipulated content and obtain required permissions.
              </p> 
            </Section>

            <Section id="spa-fraud-deceptive-activity" title="7.  Spam, Fraud, and Deceptive Activities">
             <h3 className="pt-2 text-base font-semibold text-ink">You must not use WotSocial to:</h3>
              <ul className="list-disc pl-5 space-y-2">
                <li>Distribute unsolicited messages, advertisements, or repetitive promotional content.</li>
                <li>Create fake accounts, identities, testimonials, reviews, or endorsements.</li>
                <li>Misrepresent products, services, prices, offers, or business affiliations.</li>
                <li>Distribute fraudulent links or misleading landing pages.</li>
                <li>Manipulate advertising engagement, social metrics, or audience interactions.</li>
                <li>Collect leads or personal information through deceptive or unauthorized methods.</li> 
                <li>Conduct phishing, financial fraud, identity theft, or other deceptive activities.</li>
              </ul> 
            </Section>

            <Section id="privacy-data-protection" title="8. Privacy and Data Protection">
              <p>
              You must respect the privacy and data protection rights of individuals 
              whose information you manage through WotSocial.
              </p>
              <h3 className="pt-2 text-base font-semibold text-ink">You agree to:</h3>
              <ul className="list-disc pl-5 space-y-2">
                <li>Collect and use personal information only when you have an appropriate legal basis and authorization.</li> 
                <li>Provide required privacy notices and obtain necessary permissions.</li> 
                <li>Use customer, lead, and messaging information only for legitimate and disclosed purposes.</li>
                <li>Protect personal information against unauthorized access, disclosure, or misuse.</li>
                <li>Honor applicable access, correction, deletion, and opt-out requests.</li>
                <li>Avoid uploading sensitive or confidential information unless the relevant feature and applicable requirements permit it.</li>
              </ul>
              <p>
              You are responsible for ensuring that your collection, processing, storage, and
               use of personal information comply with applicable privacy laws.
              </p>
            </Section>

            <Section id="intellectual-property" title="9. Intellectual Property and Content Rights">
              <p>
              You must not upload, generate, publish, or distribute content that infringes another person's copyright, trademark,
              or other intellectual property rights.
              </p>
              <p>
              You must obtain appropriate licenses, permissions, or
               other legal authorization before using third-party materials. 
              </p>
              <p>
              You must not use WotSocial to impersonate brands, misuse trademarks, distribute pirated materials, or 
              falsely claim ownership of another person's work. 
              </p>
            </Section>

            <Section id="security" title="10. Security and Unauthorized Access">
              <h3 className="pt-2 text-base font-semibold text-ink">You must not:</h3>
              <ul className="list-disc pl-5 space-y-2">
                <li>Attempt to access accounts, workspaces, systems, or data without authorization.</li>
                <li>Interfere with the security, availability, or operation of WotSocial.</li>
                <li>Upload malicious software or harmful code.</li>
                <li>Bypass authentication, access controls, or technical restrictions</li>
                <li>Reverse engineer or exploit the platform except where expressly permitted by law.</li>
                <li>Use another person's credentials, access tokens, or connected accounts without permission.</li>
              </ul>
              <p> You are responsible for maintaining the security of your account and connected integrations.</p>
            </Section>

            <Section id="reporting-violations" title="11. Reporting Violations">
              <p>
              If you become aware of activity that violates this policy,
               you may report it to our support team.
              </p>
              <p>
              Please include relevant details about the activity and any supporting information that can help us investigate the report.
              </p>
              <p>Contact our support team at{' '}
                <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
              </p>
            </Section>

            <Section id="enforcement-suspension" title="12. Enforcement and Suspension">
              <p>
              WotSocial may investigate suspected violations of this policy and take appropriate action, including:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Issuing warnings or requesting corrective action.</li>
                <li>Restricting specific features or integrations.</li>
                <li>Temporarily suspending account access.</li>
                <li>Disabling scheduled publishing or messaging functionality.</li>
                <li>Disconnecting affected third-party integrations.</li>
                <li>Suspending or terminating accounts for serious or repeated violations.</li>
              </ul>
              <p>We may also cooperate with relevant authorities or respond to valid legal requests where required.</p>
            </Section>

            <Section id="third-party-policies" title="13. Third-Party Platform Policies">
              <p>
              Your use of connected services remains subject to the applicable terms, 
              policies, technical requirements, and enforcement decisions of those providers.
              </p>
              <p>
              This includes services such as Meta, Instagram, Facebook, WhatsApp, 
              Google, YouTube, TikTok, LinkedIn, X, and other supported integrations. 
              </p>
              <p>
              WotSocial does not guarantee that third-party platforms will 
              approve, support, or continue to provide access to any integration or feature. 
              </p>
              <p>
              You are responsible for reviewing and complying with the policies of each connected service. 
              </p>
            </Section>

            <Section id="policy-updates" title="14. Policy Updates">
              <p>
              We may update this Acceptable Use Policy to reflect changes in our services, integrations,
               security requirements, or applicable laws.
              </p>
              <p>
              Updated versions will be published on this page with a revised Last Updated date. Continued use of WotSocial is subject
               to the updated policy, to the extent permitted by applicable law. 
              </p>
            </Section>

            <Section id="contact" title="15. Contact Information">
              <p>
              For questions about this Acceptable Use Policy or to report potential violations, contact:
              </p>
              <p>
              Email: <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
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
