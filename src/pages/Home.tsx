import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, Sparkles, Calendar, Bot, Check, Menu, X, ChevronDown
} from 'lucide-react';
import { auth } from '../auth';
import { ThemeToggle } from '../components/ThemeToggle';
import Footer from '../components/Footer';
import { SelfHostQuickStart } from '../components/SelfHostQuickStart';
import { useEffect, useRef, useState, type Key, type ReactNode } from 'react';

const steps = [
  { n: '01', title: 'Read the brand', body: 'Add the brand profile and guidelines. Agents learn the voice, offer, and colors.' },
  { n: '02', title: 'Agents create', body: 'Research, writing, design, and video agents draft the week from that brief.' },
  { n: '03', title: 'Approve and schedule', body: 'Edit anything, then place the approved posts on the calendar.' }
];

const features = [
  { title: 'Agent Studio', body: 'Run research, writing, design, and video agents from one brief.', sample: 'agent' },
  { title: 'Content Studio', body: 'Turn a trend or topic into a ready-to-review post package.', sample: 'content' },
  { title: 'Poster Studio', body: 'Design a poster with the brand colors and a clear headline.', sample: 'poster' },
  { title: 'AI Video Studio', body: 'Turn a short scene plan into a clip you can schedule.', sample: 'video' },
  { title: 'Blog Studio', body: 'Write a long article and send it to WordPress as a draft.', sample: 'blog' },
  { title: 'Lead CRM', body: 'Keep incoming leads in one list and follow up from the same place.', sample: 'leads' },
  { title: 'Meta Ads', body: 'Draft ad copy and targeting for Facebook and Instagram campaigns.', sample: 'ads' },
  { title: 'Instagram Studio', body: 'Plan captions, carousels, and posts for Instagram.', sample: 'instagram' },
  { title: 'WhatsApp Business', body: 'Write customer messages that stay in the brand voice.', sample: 'whatsapp' },
  { title: 'Google Ads', body: 'Draft search headlines and export a Google Ads CSV.', sample: 'google-ads' },
  { title: 'YouTube', body: 'Prepare titles, descriptions, and video posts for YouTube.', sample: 'youtube' },
  { title: 'TikTok', body: 'Plan short videos and send them to TikTok for review.', sample: 'tiktok' },
  { title: 'Claude MCP Connector', body: 'Connect Claude to WotSocial tools through MCP.', sample: 'mcp' },
  { title: 'Governance', body: 'Review approvals and keep daily and monthly spend caps.', sample: 'governance' },
  { title: 'Analytics', body: 'Read campaign and content performance in one place.', sample: 'analytics' },
  { title: 'In-App Notifications', body: 'See approvals, publishes, and workspace alerts.', sample: 'notifications' },
  { title: 'Trends Vault', body: 'Save trends and reuse them in later briefs.', sample: 'trends' },
  { title: 'Media Vault', body: 'Keep generated images and video in one library.', sample: 'media' }
] as const;

const agents = [
  { name: 'Model', result: 'Choose the AI model that fits the task.' },
  { name: 'Instructions', result: 'Tell the agent its role, tone, and rules once. It will follow your brand voice.' },
  { name: 'Capabilities', result: 'Give the agent the tools it needs to complete the task.' },
  { name: 'Output', result: 'Get the output you need to schedule or publish.' }
];

const landingLinks = [
  { href: '#features', label: 'Features' },
  { href: '#workflow', label: 'Workflow' },
  { href: '#connectors', label: 'Connectors' },
  { href: '#faq', label: 'FAQ' }
];

const faqs = [
  {
    question: 'What is WotSocial?',
    answer: 'WotSocial is a self-hosted, AI social workspace. Teams use it to plan, create, approve, and schedule brand content. There is no public signup. The first administrator is created on first boot, and extra people join only when that admin invites them.'
  },
  {
    question: 'How do BYOK API keys work?',
    answer: 'WotSocial uses bring-your-own-key credentials. You enter Gemini and Claude keys yourself, and those keys are stored in the browser on the device where you entered them. Seedance and HeyGen keys are set per brand in AI Video Studio and stored encrypted on the server. You pay the AI or video provider directly for usage on your key.'
  },
  {
    question: 'Which platforms can WotSocial connect?',
    answer: 'WotSocial can connect Facebook, Instagram, WhatsApp, Meta Ads, Google Ads, YouTube, TikTok, LinkedIn, X/Twitter, WordPress, and Shopify. Posts, ads, messages, articles, and products go out only after you approve them.'
  },
  {
    question: 'How does WotSocial protect connected account tokens?',
    answer: 'Platform access tokens stored on the server are encrypted at rest with AES-256-GCM. Production deployments require ENCRYPTION_KEY. WotSocial shows masked token previews instead of exposing the full secret in the app.'
  },
  {
    question: 'Can I self-host WotSocial with SQLite or Postgres?',
    answer: 'Yes. WotSocial is self-hosted. SQLite is used by default. If DATABASE_URL is set, WotSocial uses Postgres instead. You run your own copy, then sign in with the first administrator account.'
  },
  {
    question: 'How do approvals and spend caps work?',
    answer: 'Approvals and spend caps are set per brand in Governance. You can require approval before content is published. Daily and monthly caps can cover paid delivery, including ad spend and video generation.'
  },
  {
    question: 'How do cancellation and refunds work?',
    answer: ' WotSocial  collect payment methods or subscription charges through the product. Third-party AI, video, and ad spend is billed by those providers. Cancellation and refund rules are described in the Cancellation and Refund Policy Page .'
  }
] as const;

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((item) => ({
    '@type': 'Question',
    name: item.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: item.answer
    }
  }))
};

const connectors = [
  { name: 'Meta Ads', logo: '/landing/logos/meta.svg' },
  { name: 'WhatsApp', logo: '/landing/logos/whatsapp.svg' },
  { name: 'Instagram', logo: '/landing/logos/instagram.svg' },
  { name: 'LinkedIn', logo: '/landing/logos/linkedin.svg' },
  { name: 'Twitter', logo: '/landing/logos/twitter.svg' },
  { name: 'Facebook', logo: '/landing/logos/facebook.svg' },
  { name: 'WordPress', logo: '/landing/logos/wordpress.svg' },
  { name: 'Shopify', logo: '/landing/logos/shopify.svg' },
  { name: 'Google Ads', logo: '/landing/logos/google-ads.svg' },
  { name: 'YouTube', logo: '/landing/logos/youtube.svg' },
  { name: 'TikTok', logo: '/landing/logos/tiktok.svg' }
];

const workspaceTools = [
  { name: 'Claude MCP Connector', logo: '/landing/logos/mcp.svg' },
  { name: 'Governance', logo: '/landing/logos/governance.svg' },
  { name: 'Analytics', logo: '/landing/logos/analytics.svg' },
  { name: 'Notifications', logo: '/landing/logos/notifications.svg' },
  { name: 'Trends Vault', logo: '/landing/logos/trends-vault.svg' },
  { name: 'Media Vault', logo: '/landing/logos/media-vault.svg' }
];

const engines = [
  { name: 'Gemini', logo: '/landing/logos/gemini.svg' },
  { name: 'Claude', logo: '/landing/logos/claude.svg' },
  { name: 'Seedance', logo: '/landing/logos/seedance.svg' },
  { name: 'HeyGen', logo: '/landing/logos/heygen.svg' }
];


const trustPoints = [
  { title: 'Encrypted token vault', body: 'Connected platform tokens are stored on the server and encrypted at rest with AES-256-GCM. Production deployments require ENCRYPTION_KEY.' },
  { title: 'Bring your own keys', body: 'Gemini and Claude keys used for the content creation. Seedance and HeyGen keys are stored encrypted per brand.' },
  { title: 'Approval gates', body: 'Governance can require approval before content is published. Server-side checks keep unapproved posts from going out.' },
  { title: 'Spend caps', body: 'Daily and monthly caps can cover paid delivery, including ad spend and video generation.' },
  { title: 'Audit logging', body: 'Sign-in, connection, approval, and publish actions are written to the workspace audit log.' },
  { title: 'Rate limiting and self-hosting', body: 'Login and API routes are rate limited. You can run WotSocial yourself with SQLite by default, or Postgres when DATABASE_URL is set.' }
];

const demoTabs = [
  {
    id: 'plan',
    label: 'Plan',
    title: 'Brand brief ready',
    body: 'Voice: clear, specific, a little wry. The week needs three posts, one poster, and one short film.',
    meta: 'Brand Strategy · Trends Vault'
  },
  {
    id: 'create',
    label: 'Create',
    title: 'Drafts in review',
    body: 'Research, writing, design, and video agents drafted the week from that brief. You can edit every piece.',
    meta: 'Agent Studio · Content Studio'
  },
  {
    id: 'approve',
    label: 'Approve',
    title: 'Waiting for approval',
    body: 'Two posts are in Governance. Spend is still inside the daily cap. Nothing publishes until you approve it.',
    meta: 'Governance · Notifications'
  },
  {
    id: 'schedule',
    label: 'Schedule',
    title: 'Tuesday 9:00',
    body: 'Approved posts sit on the calendar. Connected apps receive them only after that approval.',
    meta: 'Content Schedule · Connectors'
  }
] as const;

function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number; key?: Key }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setShown(true);
      observer.disconnect();
    }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`${className} ${shown ? 'rise-card' : 'rise-card-wait'}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

function VideoStill() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pause = () => video.pause();
    const resume = () => {
      if (reduced) return;
      void video.play().catch(() => undefined);
    };
    if (!reduced) resume();
    video.addEventListener('mouseenter', pause);
    video.addEventListener('mouseleave', resume);
    return () => {
      video.removeEventListener('mouseenter', pause);
      video.removeEventListener('mouseleave', resume);
    };
  }, []);

  return (
    <video
      ref={videoRef}
      src="/landing/sample.mp4"
      muted
      loop
      playsInline
      autoPlay
      preload="metadata"
      className="aspect-video h-full w-full object-cover"
      poster="/landing/sample.webp"
    />
  );
}

function FeatureSample({ sample }: { sample: (typeof features)[number]['sample'] }) {
  if (sample === 'content') {
    return (
      <div className="h-full bg-sunk p-4 flex flex-col justify-center gap-2">
        <div className="flex gap-2">
          <div className="rounded-full bg-surface border border-line px-2.5 py-1 text-[10px] font-semibold">AI trends</div>
          <div className="rounded-full bg-surface border border-line px-2.5 py-1 text-[10px] font-semibold">Industry news</div>
        </div>
        <div className="rounded-xl bg-surface border border-line px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-accent-ink">Trend</div>
          <div className="mt-0.5 text-xs font-medium">Launch week, ready to review</div>
        </div>
        <div className="rounded-xl bg-accent px-3 py-2 text-xs font-medium text-accent-contrast">Plan the week</div>
      </div>
    );
  }
  if (sample === 'blog') {
    return (
      <div className="h-full bg-sunk p-4 flex flex-col justify-center gap-2">
        <div className="rounded-xl bg-surface border border-line px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-4">Draft</div>
          <div className="mt-0.5 text-xs font-medium">Why the launch needs a clear story</div>
        </div>
        <div className="rounded-xl bg-surface border border-line px-3 py-2 text-xs text-ink-3">Three sections, ready for WordPress.</div>
        <div className="rounded-xl bg-ink px-3 py-2 text-xs font-medium text-white">Send as draft</div>
      </div>
    );
  }
  if (sample === 'video') return <VideoStill />;

  if (sample === 'agent') {
    return (
      <div className="h-full bg-sunk p-4 flex flex-col justify-center gap-2">
        <div className="rounded-xl bg-surface border border-line px-3 py-2 text-xs font-medium">Research · five topics</div>
        <div className="rounded-xl bg-surface border border-line px-3 py-2 text-xs font-medium">Writing · launch caption</div>
        <div className="rounded-xl bg-accent-soft px-3 py-2 text-xs font-medium text-accent-ink">Waiting for your approval</div>
      </div>
    );
  }
  if (sample === 'poster') {
    return (
      <div className="h-full bg-gradient-to-br from-accent-soft via-surface to-blush-soft p-4 flex items-end">
        <div className="w-full rounded-2xl bg-ink text-white p-4">
          <div className="text-[10px] uppercase tracking-wider text-white/60 dark:text-canvas/70">Poster</div>
          <div className="mt-1 text-lg font-semibold tracking-tight">Launch week</div>
        </div>
      </div>
    );
  }
  if (sample === 'leads') {
    return (
      <div className="h-full bg-sunk p-4 space-y-2">
        {['Asha · New', 'Rahul · Follow up', 'Meera · Qualified'].map((row) => (
          <div key={row} className="rounded-xl bg-surface border border-line px-3 py-2 text-xs font-medium">{row}</div>
        ))}
      </div>
    );
  }
  if (sample === 'ads') {
    return (
      <div className="h-full bg-sunk p-4 flex flex-col justify-center">
        <div className="rounded-2xl bg-surface border border-line p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-4">Meta ad</div>
          <p className="mt-1 text-sm font-medium">A cleaner commute, planned for you.</p>
          <div className="mt-2 h-8 rounded-lg bg-accent" />
        </div>
      </div>
    );
  }
  if (sample === 'instagram') {
    return (
      <div className="h-full bg-sunk p-4 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-accent-soft" />
        <div className="rounded-xl bg-blush-soft" />
        <div className="rounded-xl bg-accent/30" />
        <div className="rounded-xl bg-ink/80 col-span-2" />
        <div className="rounded-xl bg-ok-soft" />
      </div>
    );
  }
  if (sample === 'google-ads') {
    return (
      <div className="h-full bg-sunk p-4 flex flex-col justify-center gap-2">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-4">Search ad</div>
        <div className="rounded-xl bg-surface border border-line px-3 py-2 text-xs font-medium">Launch week, planned for you</div>
        <div className="rounded-xl bg-surface border border-line px-3 py-2 text-xs text-ink-3">Export Google Ads CSV</div>
      </div>
    );
  }
  if (sample === 'youtube' || sample === 'tiktok') {
    return (
      <div className="h-full bg-sunk p-4 flex items-center justify-center">
        <div className="w-24 rounded-2xl bg-ink text-white p-3">
          <div className="text-[10px] uppercase tracking-wider text-white/60">{sample === 'youtube' ? 'YouTube' : 'TikTok'}</div>
          <div className="mt-6 text-xs font-medium">Short ready to review</div>
        </div>
      </div>
    );
  }
  if (sample === 'mcp') {
    return (
      <div className="h-full bg-sunk p-4 flex flex-col justify-center gap-2">
        <div className="rounded-xl bg-surface border border-line px-3 py-2 text-xs font-medium">Claude · connected</div>
        <div className="rounded-xl bg-accent-soft px-3 py-2 text-xs font-medium text-accent-ink">Tools available over MCP</div>
      </div>
    );
  }
  if (sample === 'governance') {
    return (
      <div className="h-full bg-sunk p-4 flex flex-col justify-center gap-2">
        <div className="rounded-xl bg-surface border border-line px-3 py-2 text-xs font-medium">2 posts waiting for approval</div>
        <div className="rounded-xl bg-surface border border-line px-3 py-2 text-xs text-ink-3">Daily spend cap · 62% used</div>
      </div>
    );
  }
  if (sample === 'analytics') {
    return (
      <div className="h-full bg-sunk p-4 flex items-end gap-2">
        <div className="h-10 flex-1 rounded-t-lg bg-accent/40" />
        <div className="h-16 flex-1 rounded-t-lg bg-accent/70" />
        <div className="h-24 flex-1 rounded-t-lg bg-accent" />
        <div className="h-14 flex-1 rounded-t-lg bg-accent/55" />
      </div>
    );
  }
  if (sample === 'notifications') {
    return (
      <div className="h-full bg-sunk p-4 space-y-2">
        {['Post approved', 'Video render finished', 'Spend cap warning'].map((row) => (
          <div key={row} className="rounded-xl bg-surface border border-line px-3 py-2 text-xs font-medium">{row}</div>
        ))}
      </div>
    );
  }
  if (sample === 'trends') {
    return (
      <div className="h-full bg-sunk p-4 flex flex-col justify-center gap-2">
        <div className="flex gap-2">
          <div className="rounded-full bg-surface border border-line px-2.5 py-1 text-[10px] font-semibold">Saved</div>
          <div className="rounded-full bg-surface border border-line px-2.5 py-1 text-[10px] font-semibold">This week</div>
        </div>
        <div className="rounded-xl bg-surface border border-line px-3 py-2 text-xs font-medium">Quiet luxury, still rising</div>
      </div>
    );
  }
  if (sample === 'media') {
    return (
      <div className="h-full bg-sunk p-4 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-accent-soft" />
        <div className="rounded-xl bg-ink/80" />
        <div className="rounded-xl bg-blush-soft" />
        <div className="rounded-xl bg-ok-soft col-span-2" />
        <div className="rounded-xl bg-accent/30" />
      </div>
    );
  }
  return (
    <div className="h-full bg-sunk p-4 flex flex-col justify-center gap-2">
      <div className="self-start max-w-[80%] rounded-2xl rounded-bl-md bg-surface border border-line px-3 py-2 text-xs">Your order is ready for pickup.</div>
      <div className="self-end max-w-[80%] rounded-2xl rounded-br-md bg-ok text-white px-3 py-2 text-xs">Thanks, I will collect it today.</div>
    </div>
  );
}

function ConnectorCard({ name, logo }: { name: string; logo: string; key?: Key }) {
  return (
    <div data-connector className="w-[230px] shrink-0 rounded-2xl border border-line bg-surface px-4 py-3.5 flex items-center gap-3.5 shadow-sm">
      <img src={logo} alt="" width={36} height={36} className="w-9 h-9 shrink-0 object-contain" />
      <div className="min-w-0 text-sm font-semibold leading-snug">{name}</div>
    </div>
  );
}

function LogoStrip({
  items,
  reduceMotion
}: {
  items: { name: string; logo: string }[];
  reduceMotion: boolean;
}) {
  if (reduceMotion) {
    return (
      <div className="lp-container px-5 flex flex-wrap gap-4">
        {items.map((item) => (
          <ConnectorCard key={item.name} {...item} />
        ))}
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-y-0 left-0 w-12 sm:w-20 bg-gradient-to-r from-canvas to-transparent z-10" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-12 sm:w-20 bg-gradient-to-l from-canvas to-transparent z-10" />
      <div className="connector-marquee flex w-max">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex gap-4 pr-4" aria-hidden={copy === 1}>
            {items.map((item) => (
              <ConnectorCard key={`${item.name}-${copy}`} {...item} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Home() {
  const navigate = useNavigate();
  const [user, setUser] = useState(auth.currentUser);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [demoTab, setDemoTab] = useState<(typeof demoTabs)[number]['id']>('plan');
  const activeDemo = demoTabs.find((tab) => tab.id === demoTab) ?? demoTabs[0];

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      setUser(currentUser);
      setIsInitialLoading(false);
      if (currentUser) navigate('/dashboard');
    });
    return () => unsubscribe();
  }, [navigate]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduceMotion(media.matches);
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    document.getElementById('wotsocial-faq-jsonld')?.remove();
    const script = document.createElement('script');
    script.id = 'wotsocial-faq-jsonld';
    script.type = 'application/ld+json';
    script.text = JSON.stringify(faqJsonLd);
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, []);

  if (isInitialLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <div className="w-8 h-8 border-4 border-ink border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="lp">
      <header className="lp-header">
        <div className="lp-header-inner">
          <a href="#top" className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 bg-accent rounded-lg flex items-center justify-center">
              <span className="text-accent-contrast font-serif font-bold text-lg">W</span>
            </div>
            <span className="font-serif text-lg tracking-tight">WotSocial</span>
          </a>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-ink-2">
            {landingLinks.map((link) => (
              <a key={link.href} href={link.href} className="hover:text-ink">{link.label}</a>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            {user ? (
              <Link to="/dashboard" className="text-sm font-medium px-3 py-2">Dashboard</Link>
            ) : (
              <Link to="/login" className="text-sm font-medium px-3 py-2 text-ink-2 hover:text-ink">Sign in</Link>
            )}
            {user ? (
              <Link to="/dashboard" className="btn btn-primary hidden md:inline-flex">
                Open app
              </Link>
            ) : (
              <SelfHostQuickStart className="btn btn-primary hidden md:inline-flex" />
            )}
            <button
              type="button"
              className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-sunk"
              aria-expanded={menuOpen}
              aria-controls="landing-menu"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav id="landing-menu" className="md:hidden border-t border-line bg-surface px-5 py-3">
            <div className="flex flex-col">
              {landingLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="rounded-lg px-2 py-3 text-sm font-medium text-ink-2 hover:bg-sunk hover:text-ink"
                  onClick={() => setMenuOpen(false)}
                >
                  {link.label}
                </a>
              ))}
              {user ? (
                <Link
                  to="/dashboard"
                  className="btn btn-primary mt-2"
                  onClick={() => setMenuOpen(false)}
                >
                  Open app
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="rounded-lg px-2 py-3 text-sm font-medium text-ink-2 hover:bg-sunk hover:text-ink"
                    onClick={() => setMenuOpen(false)}
                  >
                    Sign in
                  </Link>
                  <SelfHostQuickStart className="btn btn-primary mt-2" />
                </>
              )}
            </div>
          </nav>
        )}
      </header>

      <main id="top">
        <section className="lp-hero">
          <div className="lp-container lp-hero-grid">
            <div>
              <p className="lp-eyebrow">
                <span className="w-1.5 h-1.5 rounded-full bg-accent motion-safe:animate-pulse" />
                AI social studio
              </p>
              <h1 className="lp-h1">
                Your brand’s<br />
                <span className="text-ink-3">AI social team.</span>
              </h1>
              <p className="lp-lead rise-copy">
                <strong className="rise-word font-semibold text-ink" style={{ animationDelay: '240ms' }}>AI agents</strong> learn your <strong className="rise-word font-semibold text-ink" style={{ animationDelay: '320ms' }}>brand voice</strong>, <strong className="rise-word font-semibold text-ink" style={{ animationDelay: '400ms' }}>create content</strong>, <strong className="rise-word font-semibold text-ink" style={{ animationDelay: '480ms' }}>connect your apps</strong> and <strong className="rise-word font-semibold text-ink" style={{ animationDelay: '560ms' }}>plan your calendar</strong>, with your <strong className="rise-word font-semibold text-ink" style={{ animationDelay: '640ms' }}>approval</strong>.
              </p>
              <div className="lp-cta-row">
                <Link
                  to="/login"
                  className="btn btn-primary lp-btn-lg"
                >
                  Sign in <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#features"
                  className="btn lp-btn-lg"
                >
                  See features
                </a>
                <SelfHostQuickStart className="btn lp-btn-lg" />
              </div>
            </div>

            <div className="relative min-h-[420px]" aria-hidden="true">
              <div className="absolute inset-x-8 top-8 bottom-0 rounded-3xl bg-sunk border border-line" />
              <div className="lp-demo absolute left-0 right-10 top-0 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-accent-ink">
                    <Bot className="w-4 h-4" /> Agent run
                  </div>
                  <span className="text-[11px] font-medium text-ok bg-ok-soft px-2 py-1 rounded-full">Live</span>
                </div>
                <div className="rounded-2xl bg-sunk border border-line p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-4">Brand research</div>
                  <p className="mt-1 text-sm font-medium">Voice: clear, specific, a little wry.</p>
                  <p className="text-xs text-ink-3 mt-1">Offer: an AI team that still waits for approval.</p>
                </div>
                <div className="rounded-2xl border border-line p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-4">Post draft</div>
                  <p className="mt-2 font-serif text-[15.5px] leading-relaxed">
                    The week’s plan is ready. Three posts, one poster, one short film. You still press publish.
                  </p>
                  <div className="mt-3 h-10 rounded-xl bg-accent text-accent-contrast text-center flex items-center justify-center font-semibold">Publish Now</div>
                </div>
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Calendar className="w-4 h-4 text-ink-3" /> 
                  Scheduled · Tuesday 9:00
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="lp-section scroll-mt-20">
          <div className="lp-container">
          <Reveal>
            <p className="lp-eyebrow">Features</p>
            <h2 className="lp-h2">Every studio, in one place.</h2>
          </Reveal>
          <div className="mt-10 grid md:grid-cols-3 gap-5">
            {features.map((feature, index) => (
              <Reveal key={feature.title} delay={index * 60} className="h-full">
                <article className="lp-card h-full overflow-hidden p-0">
                  <div className="h-40 bg-sunk border-b border-line overflow-hidden">
                    <FeatureSample sample={feature.sample} />
                  </div>
                  <div className="p-5">
                    <h3 className="font-serif text-lg">{feature.title}</h3>
                    <p className="mt-2 text-sm text-ink-2 leading-relaxed">{feature.body}</p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
          </div>
        </section>

        <section id="workflow" className="lp-section lp-section-alt scroll-mt-20">
          <div className="lp-container">
            <h2 className="lp-h2">Workflow</h2>
            <div className="mt-10 grid md:grid-cols-3 gap-10">
              {steps.map((step, index) => (
                <Reveal key={step.n} delay={index * 80}>
                  <div className="text-xs font-semibold text-accent-ink">{step.n}</div>
                  <h3 className="mt-2 font-serif text-xl">{step.title}</h3>
                  <p className="mt-2 text-sm text-ink-2 leading-relaxed">{step.body}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="connectors" className="lp-section scroll-mt-20" aria-label="Connectors">
          <div className="lp-container mb-8">
            <p className="lp-eyebrow">Connectors</p>
            <h2 className="lp-h2">Apps you can connect.</h2>
            <p className="lp-sub">
              Posts, ads, messages, articles, and products can go out to those apps after you approve them.
            </p>
          </div>
          <LogoStrip items={connectors} reduceMotion={reduceMotion} />

          <div className="lp-container mt-14 mb-8">
            <p className="lp-eyebrow">Workspace</p>
            <h2 className="lp-h2">Studios and controls.</h2>
            <p className="lp-sub">
              Approvals, analytics, saved trends, media, alerts, and the Claude MCP Connector stay in the same workspace.
            </p>
          </div>
          <div className="lp-container px-5 flex flex-wrap gap-4">
            {workspaceTools.map((item) => (
              <ConnectorCard key={item.name} {...item} />
            ))}
          </div>

          <div className="lp-container mt-14 mb-8">
            <p className="lp-eyebrow">AI engines</p>
            <h2 className="lp-h2">Models you can bring.</h2>
            <p className="lp-sub">
              Gemini and Claude write and plan. Seedance and HeyGen render video when those keys are connected.
            </p>
          </div>
          <div className="lp-container px-5 flex flex-wrap gap-4">
            {engines.map((item) => (
              <ConnectorCard key={item.name} {...item} />
            ))}
          </div>

          <div id="agents" className="lp-container mt-16 scroll-mt-20">
            <div className="flex items-center gap-2 lp-eyebrow">
              <Sparkles className="w-3.5 h-3.5" /> Agents
            </div>
            <h2 className="lp-h2">A small team, already briefed.</h2>
            <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {agents.map((agent, index) => (
                <Reveal key={agent.name} delay={index * 70} className="h-full">
                  <article className="lp-card h-full">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Check className="w-4 h-4 text-ok" /> {agent.name}
                    </div>
                    <p className="mt-3 text-sm text-ink-2 leading-relaxed">{agent.result}</p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="demo" className="lp-section lp-section-alt scroll-mt-20" aria-labelledby="demo-heading">
          <div className="lp-container">
            <p className="lp-eyebrow">Product demo</p>
            <h2 id="demo-heading" className="lp-h2">Preview the week without signing in.</h2>
            <p className="lp-sub">
              Switch tabs to see how a brief moves from planning to approval and the calendar.
            </p>
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Product demo">
              {demoTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={demoTab === tab.id}
                  className={`rounded-lg px-3 py-2 text-sm font-medium ${demoTab === tab.id ? 'bg-accent text-accent-contrast' : 'bg-surface border border-line text-ink-2 hover:text-ink'}`}
                  onClick={() => setDemoTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <article className="lp-card mt-5 max-w-2xl" role="tabpanel">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-3">{activeDemo.meta}</p>
              <h3 className="font-serif text-2xl text-ink">{activeDemo.title}</h3>
              <p className="text-sm leading-relaxed text-ink-2">{activeDemo.body}</p>
            </article>
          </div>
        </section>

        <section id="trust" className="lp-section scroll-mt-20" aria-labelledby="trust-heading">
          <div className="lp-container">
            <p className="lp-eyebrow">Security</p>
            <h2 id="trust-heading" className="lp-h2">Keys, approvals, and spend stay under your control.</h2>
            <p className="lp-sub">
              WotSocial keeps connected tokens encrypted, waits for approval before publish, and can run on your own server.
            </p>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {trustPoints.map((point) => (
                <article key={point.title} className="lp-card h-full">
                  <h3>{point.title}</h3>
                  <p>{point.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="self-host" className="lp-section lp-section-alt scroll-mt-20" aria-labelledby="self-host-heading">
          <div className="lp-container">
            <p className="lp-eyebrow">Self-host</p>
            <h2 id="self-host-heading" className="lp-h2">Run your own copy. No WotSocial subscription in this version.</h2>
            <p className="lp-sub">
              Self-hosting is free. This version does not collect payment methods or subscription charges. Gemini, Claude, Seedance, HeyGen, and ad platforms bill you directly for usage on your keys and accounts.
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <article className="lp-card h-full">
                <h3>Self-hosted workspace</h3>
                <p>Install WotSocial on your server, sign in as the first administrator, and invite teammates. There is no public signup. SQLite is the default database. Postgres is used when DATABASE_URL is set.</p>
                <div className="pt-2">
                  <SelfHostQuickStart className="btn btn-primary" />
                </div>
              </article>
              <article className="lp-card h-full">
                <h3>Hosted plans</h3>
                <p>WotSocial does not currently offer a managed hosted plan or in-product checkout. If paid plans are added later, cancellation and refund rules will follow the <Link to="/refund" className="text-accent-ink underline underline-offset-2">Cancellation and Refund Policy</Link>.</p>
              </article>
            </div>
          </div>
        </section>

        <section id="faq" className="lp-section scroll-mt-20" aria-labelledby="faq-heading">
          <div className="lp-container">
            <p className="lp-eyebrow">FAQ</p>
            <h2 id="faq-heading" className="lp-h2">Frequently Asked Questions and Answers.</h2>
            <p className="lp-sub">
              Direct answers about the product, keys, platforms, security, self-hosting, approvals, and refunds.
            </p>
            <div className="space-y-3">
              {faqs.map((item, index) => (
                <details
                  key={item.question}
                  className="lp-card group"
                  {...(index === 0 ? { open: true } : {})}
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-ink [&::-webkit-details-marker]:hidden">
                    <span>{item.question}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-ink-3 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-ink-2">{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

      </main>

      <Footer />
    </div>
  );
}
