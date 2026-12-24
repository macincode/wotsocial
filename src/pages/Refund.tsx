
import { Link } from 'react-router-dom';
import { auth } from '../auth';
import { ThemeToggle } from '../components/ThemeToggle';
import { CookieSettingsButton } from '../components/CookieConsent';
import { useEffect, useState, type ReactNode } from 'react';

const LAST_UPDATED = '24 December 2026';
const CONTACT_EMAIL = 'wotsocial@gmail.com';

const sections = [
  { id: 'subscription-plans-and-billing', label: 'Subscription Plans and Billing ' },
  { id: 'subscription-cancellation', label: 'Subscription Cancellation' },
  { id: 'cancellation-effective-date', label: 'Cancellation Effective Date' },
  { id: 'refund-eligibility', label: 'Refund Eligibility' },
  { id: 'non-refundable-charges ', label: 'Non-Refundable Charges' },
  { id: 'how-to-request-a-refund', label: 'How to Request a Refund' },
  { id: 'refund-processing', label: 'Refund Processing' },
  { id: 'third-party-services', label: 'Third-Party Services ' },
  { id: 'changes-to-the-policy', label: 'Changes to the Policy'},
  { id: 'contact-information', label: 'Contact Information' }
] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-3">
      <h2 className="font-serif text-2xl font-medium tracking-tight text-ink">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

export function Refund() {
  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    return auth.onAuthStateChanged(setUser);
  }, []);

  useEffect(() => {
    document.title = 'Refund Policy · WotSocial';
    const meta = document.querySelector('meta[name="description"]');
    const content = 'How to request a refund for your subscription or billing-related issues on WotSocial.';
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
          <h1 className="lp-h1 max-w-none">Refund Policy</h1>
          <p className="mt-3 text-sm text-ink-3">Last updated: {LAST_UPDATED}</p>
          <p className="mt-5 text-base leading-relaxed text-ink-2">
          This Cancellation and Refund Policy explains how subscription cancellations, billing cycles, refund requests, and payment-related issues are handled on WotSocial. 
          By purchasing or subscribing to a WotSocial plan, you agree to the terms outlined in this policy.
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
            <Section id="subscription-plans-and-billing" title="Subscription Plans and Billing">
              <p>
              WotSocial may offer subscription plans with monthly or annual billing options. The applicable subscription price,
               billing frequency, features, and payment terms will be displayed before purchase.

              </p>
              <p>
              Subscriptions are billed in advance for the selected billing period. Unless otherwise stated,
              subscriptions automatically renew at the end of each billing cycle until cancelled.

              </p>
            </Section>

            <Section id="subscription-cancellation" title="Subscription Cancellation">
              <p>
              Users can cancel their subscriptions through their account settings or 
              by contacting our support team at <a className="text-accent-ink underline underline-offset-2"href="mailto:wotsocial@gmail.com">wotsocial@gmail.com</a>.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Cancellation stops future subscription renewals.</li>
                <li>Users generally retain access to their paid features until the end of the current billing period.</li>
                <li>Cancellation does not automatically trigger a refund for the current billing period.</li>
                <li>Any cancellation submitted after a renewal payment may be treated as effective for the next billing cycle.</li>
              </ul>
            
            </Section>

            <Section id="cancellation-effective-date" title="Cancellation Effective Date">
              <p>
                A cancellation becomes effective when it is successfully confirmed by WotSocial. 
              </p>
              <p>
                Unless otherwise specified, cancelling a subscription does not immediately terminate access to paid features. 
                Access  generally continues until the end of the already-paid billing period.  
              </p>
              <p>
                Any exception will be communicated during the cancellation process. 
              </p>
            </Section>

            <Section id="refund-eligibility" title="Refund Eligibility">
              <p>
                Refund requests may be considered under the following circumstances :
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                 Subscription periods that have already been used.
                </li>
                <li>
                AI provider charges, API usage fees, and other third-party service costs.
                </li>
                <li>
                Advertising spend, campaign budgets, and charges incurred through external advertising platforms.
                </li>
                <li>
                Charges made directly by third-party providers.
                </li>
                <li>
                    Additional services or usage based charges already consumed
                </li>    
              </ul>
              <p>
              WotSocial is not responsible for refunding payments processed directly by external providers. 
              </p>
            </Section>
            
            <Section id="non-refundable-charges" title="Non-Refundable Charges">
              <p>
              Refund requests may be considered under the following circumstances:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Duplicate subscription payments.</li>
                <li>Incorrect charges caused by a verified billing error.</li>
                <li>Eligible refund requests submitted with [7 days] of the initial subscription payment. </li>
                <li>Other exceptional circumstances reviewed and approved by WotSocial.</li>
              </ul>
              <p>
                Refund eligibility is subject to applicable consumer protection laws and
                the specific terms displayed at the time of purchase.
              </p>
            </Section> 

            <Section id="how-to-request-a-refund" title=" How to Request a Refund">
              <p>
              To request a refund, contact our support team at <a  className="text-accent-ink underline underline-offset-2" href="mailto:wotsocial@gmail.com">wotsocial@gmail.com</a> using the email address associated with your WotSocial account.
              </p> 
              <p>Include the following along with request:</p> 
              <ul className="list-disc pl-5 space-y-2">
                <li>Your registered email address.</li>
                <li>Subscription plan and billing period.</li>
                <li>Payment date and transaction reference.</li>
                <li>Reason for the refund request.</li>
              </ul>
              <p>
              Our team will review the request and may contact you for additional information.
              </p>
            </Section>

            <Section id="refund-processing" title="Refund Processing">
              <p>
              Approved refunds will generally be processed through the original payment method, where supported.
              </p>
              <p>
              Refund processing times may vary depending on the payment provider, bank, and payment method.
               We will communicate the refund decision and any relevant processing information to the registered email address.
              </p>
              <p>
                We will respect your valuable time, and effort, will provide a response as soon as possible.
              </p>
            </Section>

            <Section id="third-party-services" title="Third-Party Services">
              <p>
              WotSocial integrates with external platforms and service providers, including AI providers, 
              social media platforms, and advertising services.
              </p>
              <p>
              Payments, API usage fees, advertising expenses, and subscriptions charged directly 
              by these providers are governed by their respective billing and refund policies.
              </p>
              <p>
              Users are responsible for reviewing the applicable third-party 
              terms before purchasing or using those services.  
              </p>
            </Section>

            <Section id="changes-to-the-policy" title="Changes to the Policy ">
              <p>
              WotSocial may update this Cancellation and Refund Policy to reflect changes in subscription plans, billing practices, or legal requirements.
              </p>
              <p>
              Updated versions will be published on this page with a revised effective date. Material changes
              will be communicated where appropriate or required by applicable law. 
              </p>
            </Section>

            

            <Section id="contact-information" title="Contact Information">
              <p>
              For subscription cancellations, refund requests, or billing-related questions, contact: <br /> Email:{' '}
                <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
                
              </p>
              <p>
              Please use the email address registered with your
               WotSocial account when submitting a request. 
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
