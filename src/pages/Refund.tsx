
import { Link } from 'react-router-dom';
import { auth } from '../auth';
import { ThemeToggle } from '../components/ThemeToggle';
import { useEffect, useState, type ReactNode } from 'react';
import Footer from '../components/Footer';
const LAST_UPDATED = '26 December 2026';
const CONTACT_EMAIL = 'wotsocial@gmail.com';

const sections = [
  { id: 'subscription-plans-and-billing', label: 'Subscription Plans and Billing' },
  { id: 'subscription-cancellation', label: 'Subscription Cancellation' },
  { id: 'cancellation-effective-date', label: 'Cancellation Effective Date' },
  { id: 'refund-eligibility', label: 'Refund Eligibility' },
  { id: 'non-refundable-charges', label: 'Non-Refundable Charges' },
  { id: 'how-to-request-a-refund', label: 'How to Request a Refund' },
  { id: 'refund-processing', label: 'Refund Processing' },
  { id: 'third-party-services', label: 'Third-Party Services' },
  { id: 'changes-to-the-policy', label: 'Changes to the Policy' },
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
    const content = 'How cancellation and refunds work for this self-hosted version of WotSocial, which does not collect payment methods or subscription charges.';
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
            {user && (
              <Link to="/dashboard" className="text-sm font-medium px-3 py-2">Dashboard</Link>
            )}
            <Link to={user ? '/dashboard' : '/login'} className="btn btn-primary">
              {user ? 'Open app' : 'Sign in'}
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
          This Cancellation and Refund Policy explains how cancellation, billing, and refund requests work for WotSocial. This version does not collect payment methods or subscription charges through the product. If paid plans are offered later, the terms shown before purchase will apply together with this page.
          </p>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
          <nav aria-label="Cancellation and refund sections" className="hidden min-w-0 lg:sticky lg:top-24 lg:block lg:self-start">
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
                This version of WotSocial does not collect payment methods, subscription charges, or transaction history, and it does not process billing inside the product. Self-hosting is free.
              </p>
              <p>
                If paid plans are introduced later, the price, billing period, features, and payment terms will be shown before purchase. Any future subscription would be billed in advance for the selected period and would renew until cancelled, unless the purchase terms say otherwise.
              </p>
            </Section>

            <Section id="subscription-cancellation" title="Subscription Cancellation">
              <p>
                There is no WotSocial subscription to cancel in this version. To stop using a self-hosted copy, stop the server or remove that deployment. Account access can also be removed by the workspace administrator.
              </p>
              <p>
                If paid plans are offered later, you will be able to cancel through account settings or by contacting <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Cancellation of a future paid plan would stop later renewals.</li>
                <li>Access to already-paid features would generally continue until the end of the current billing period.</li>
                <li>Cancellation would not automatically refund the current billing period.</li>
              </ul>
            </Section>

            <Section id="cancellation-effective-date" title="Cancellation Effective Date">
              <p>
                Stopping a self-hosted copy ends access when that copy is stopped. There is no paid billing period in this version.
              </p>
              <p>
                If paid plans are offered later, a cancellation becomes effective when WotSocial confirms it. Unless the purchase terms say otherwise, access to already-paid features would continue until the end of that billing period.
              </p>
            </Section>

            <Section id="refund-eligibility" title="Refund Eligibility">
              <p>
                This version has no WotSocial subscription charges to refund. If a paid plan is offered later, refund requests may be considered for:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Duplicate WotSocial subscription payments.</li>
                <li>Incorrect charges caused by a verified billing error.</li>
                <li>Eligible refund requests submitted within 7 days of the initial subscription payment.</li>
                <li>Other exceptional circumstances reviewed and approved by WotSocial.</li>
              </ul>
              <p>
                Refund eligibility would also follow applicable consumer protection laws and the terms displayed at the time of purchase.
              </p>
            </Section>

            <Section id="non-refundable-charges" title="Non-Refundable Charges">
              <p>
                WotSocial does not refund charges billed directly by other providers. That includes:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>AI provider charges, API usage fees, and other third-party service costs.</li>
                <li>Advertising spend, campaign budgets, and charges incurred through external advertising platforms.</li>
                <li>Subscription periods that have already been used, if a paid WotSocial plan is offered later, unless applicable law requires otherwise.</li>
                <li>Additional services or usage-based charges already consumed.</li>
              </ul>
            </Section>

            <Section id="how-to-request-a-refund" title="How to Request a Refund">
              <p>
                If a WotSocial charge is ever collected, request a refund by emailing <a className="text-accent-ink underline underline-offset-2" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from the email address associated with your WotSocial account.
              </p>
              <p>Include the following with the request:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Your registered email address.</li>
                <li>Subscription plan and billing period, if a paid plan applies.</li>
                <li>Payment date and transaction reference, if a payment was collected.</li>
                <li>Reason for the refund request.</li>
              </ul>
              <p>
                Our team will review the request and may contact you for additional information.
              </p>
            </Section>

            <Section id="refund-processing" title="Refund Processing">
              <p>
                This version does not collect WotSocial payments, so there is no in-product refund to process.
              </p>
              <p>
                If a future WotSocial refund is approved, it will generally be processed through the original payment method, where supported. Processing times may vary depending on the payment provider, bank, and payment method. We will communicate the decision to the registered email address.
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
              WotSocial may update this Cancellation and Refund Policy to reflect product, billing, or legal changes. If paid plans are added, this page will be updated before those charges are collected.
              </p>
              <p>
              Updated versions will be published on this page with a revised effective date. Material changes
              will be communicated where appropriate or required by applicable law. 
              </p>
            </Section>

            

            <Section id="contact-information" title="Contact Information">
              <p>
              For cancellation, refund, or billing questions, contact: <br /> Email:{' '}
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

      <Footer/>
    </div>
  );
}
