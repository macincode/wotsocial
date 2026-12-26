import { Link } from 'react-router-dom';
import { auth } from '../auth';
import { ThemeToggle } from '../components/ThemeToggle';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import Footer from '../components/Footer';
import { Headset, Bug, Shield } from 'lucide-react';

const LAST_UPDATED = '26 December 2026';
const CONTACT_EMAIL = 'wotsocial@gmail.com';
const ISSUES_URL = 'https://github.com/LeninPrakash41/wotsocial/issues';

const helpChannels = [
  {
    icon: Headset,
    title: 'Email Support',
    body: 'Have a general question or need help using WotSocial? Reach out to our support team.',
    action: CONTACT_EMAIL,
    href: `mailto:${CONTACT_EMAIL}`
  },
  {
    icon: Bug,
    title: 'Report an Issue',
    body: 'Found a bug or experiencing a technical problem? Open a GitHub issue so it can be tracked, or email support if you prefer.',
    action: 'Open the issue tracker',
    href: ISSUES_URL
  },
  {
    icon: Shield,
    title: 'Security Concerns',
    body: 'Found a potential security vulnerability? Please report it privately so it can be reviewed responsibly.',
    action: 'Report a security issue',
    href: `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Security report')}`
  }
] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-4">
      <h2 className="font-serif text-2xl font-medium tracking-tight text-ink">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

export function Contact() {
  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    return auth.onAuthStateChanged(setUser);
  }, []);

  useEffect(() => {
    document.title = 'Contact · WotSocial';
    const meta = document.querySelector('meta[name="description"]');
    const content = 'How WotSocial can be contacted and support provided.';
    if (meta) {
      meta.setAttribute('content', content);
    } else {
      const created = document.createElement('meta');
      created.name = 'description';
      created.content = content;
      document.head.appendChild(created);
    }
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    const subject = String(data.get('subject') || '').trim();
    const category = String(data.get('category') || '').trim();
    const message = String(data.get('message') || '').trim();
    const body = `Name: ${name}\nEmail: ${email}\nCategory: ${category}\n\n${message}`;
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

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
          <p className="lp-eyebrow">Support</p>
          <h1 className="lp-h1 max-w-none">Contact</h1>
          <p className="mt-3 text-sm text-ink-3">Last updated: {LAST_UPDATED}</p>
          <p className="mt-5 text-base leading-relaxed text-ink-2">
            Reach the WotSocial team for product questions, bug reports, and security concerns.
          </p>
        </div>

        <article className="mt-10 min-w-0 space-y-10 rounded-[var(--radius)] border border-line bg-surface p-6 md:p-10 shadow-card">
          <Section id="get-in-touch" title="Get in touch">
            <p>
              Have a question, need assistance, or want to learn more about WotSocial?
              Choose the best way to reach us, or send a message with the form below.
            </p>
          </Section>

          <Section id="how-we-help" title="How we help">
            <div className="grid gap-4 md:grid-cols-3">
              {helpChannels.map((channel) => {
                const Icon = channel.icon;
                return (
                  <div
                    key={channel.title}
                    className="flex h-full min-w-0 flex-col gap-3 rounded-[var(--radius)] border border-line bg-sunk p-4"
                  >
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-accent">
                        <Icon className="h-4 w-4" />
                      </span>
                      <h3 className="text-base font-medium text-ink">{channel.title}</h3>
                    </div>
                    <p className="flex-1">{channel.body}</p>
                    <a
                      className="text-sm font-medium text-accent-ink underline underline-offset-2 hover:text-accent-hover"
                      href={channel.href}
                      {...(channel.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                    >
                      {channel.action}
                    </a>
                  </div>
                );
              })}
            </div>
          </Section>

          <Section id="response-time" title="Response time">
            <ul className="list-disc space-y-2 pl-5">
              <li>We strive to respond to all inquiries within 24 hours during business hours.</li>
              <li>During weekends and holidays, response times may be extended.</li>
              <li>We provide a clear response to your queries and issues as soon as possible.</li>
            </ul>
          </Section>

          <Section id="contact-form" title="Contact form">
            <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
              <div className="field">
                <label htmlFor="name">Name</label>
                <input className="input" type="text" id="name" name="name" required />
              </div>

              <div className="field">
                <label htmlFor="email">Email</label>
                <input className="input" type="email" id="email" name="email" required />
              </div>

              <div className="field">
                <label htmlFor="subject">Subject</label>
                <input className="input" type="text" id="subject" name="subject" required />
              </div>

              <div className="field">
                <label htmlFor="category">Category</label>
                <select className="select" id="category" name="category" required defaultValue="support">
                  <option value="support">Support</option>
                  <option value="issue">Issue</option>
                  <option value="security">Security</option>
                </select>
              </div>

              <div className="field md:col-span-2">
                <label htmlFor="message">Message</label>
                <textarea className="textarea prose" id="message" name="message" rows={5} required />
              </div>

              <div className="md:col-span-2">
                <button type="submit" className="btn btn-primary">
                  Submit
                </button>
              </div>
            </form>
          </Section>
        </article>
      </main>

      <Footer />
    </div>
  );
}
