import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, Sparkles, Calendar, Bot, Check, Menu, X
} from 'lucide-react';
import { auth } from '../auth';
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
  { title: 'WhatsApp Business', body: 'Write customer messages that stay in the brand voice.', sample: 'whatsapp' }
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
  { href: '#connectors', label: 'Connectors' } 
];

const connectors = [
  { name: 'Meta Ads', logo: '/landing/logos/meta.svg' },
  { name: 'WhatsApp', logo: '/landing/logos/whatsapp.svg' },
  { name: 'Instagram', logo: '/landing/logos/instagram.svg' },
  { name: 'LinkedIn', logo: '/landing/logos/linkedin.svg' },
  { name: 'Twitter', logo: '/landing/logos/twitter.svg' },
  { name: 'Facebook', logo: '/landing/logos/facebook.svg' },
  { name: 'WordPress', logo: '/landing/logos/wordpress.svg' },
  { name: 'Shopify', logo: '/landing/logos/shopify.svg' }
];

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
      preload="auto"
      className="h-full w-full object-cover"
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
        <div className="rounded-xl bg-accent px-3 py-2 text-xs font-medium text-white">Plan the week</div>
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
          <div className="text-[10px] uppercase tracking-wider text-white/60">Poster</div>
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
  return (
    <div className="h-full bg-sunk p-4 flex flex-col justify-center gap-2">
      <div className="self-start max-w-[80%] rounded-2xl rounded-bl-md bg-surface border border-line px-3 py-2 text-xs">Your order is ready for pickup.</div>
      <div className="self-end max-w-[80%] rounded-2xl rounded-br-md bg-ok text-white px-3 py-2 text-xs">Thanks, I will collect it today.</div>
    </div>
  );
}

function ConnectorCard({ name, logo }: { name: string; logo: string; key?: Key }) {
  return (
    <div data-connector className="w-[210px] shrink-0 rounded-2xl border border-line bg-surface px-4 py-3.5 flex items-center gap-3.5 shadow-sm">
      <img src={logo} alt="" width={36} height={36} className="w-9 h-9 shrink-0 object-contain" />
      <div className="min-w-0 text-sm font-semibold truncate">{name}</div>
    </div>
  );
}

export function Home() {
  const navigate = useNavigate();
  const [user, setUser] = useState(auth.currentUser);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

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

  if (isInitialLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <div className="w-8 h-8 border-4 border-ink border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 bg-ink rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">W</span>
            </div>
            <span className="font-bold text-lg tracking-tight">WotSocial</span>
          </a>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-ink-2">
            {landingLinks.map((link) => (
              <a key={link.href} href={link.href} className="hover:text-ink">{link.label}</a>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            {user ? (
              <Link to="/dashboard" className="text-sm font-medium px-3 py-2">Dashboard</Link>
            ) : (
              <Link to="/login" className="text-sm font-medium px-3 py-2 text-ink-2 hover:text-ink">Sign in</Link>
            )}
            <Link
              to="/login"
              className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 bg-ink text-white text-sm font-medium rounded-lg hover:bg-ink-2"
            >
              Get started
            </Link>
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
              <Link
                to="/login"
                className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-ink px-3.5 py-2.5 text-sm font-medium text-white hover:bg-ink-2"
                onClick={() => setMenuOpen(false)}
              >
                Get started
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main id="top">
        <section className="max-w-6xl mx-auto px-5 pt-16 pb-20 md:pt-24 md:pb-28">
          <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-12 lg:gap-16 items-center">
            <div className="space-y-7">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-accent-ink">
                <span className="w-1.5 h-1.5 rounded-full bg-accent motion-safe:animate-pulse" />
                AI social studio
              </p>
              <h1 className="text-5xl md:text-6xl font-semibold tracking-tighter leading-[0.95]">
                Your brand’s<br />
                <span className="text-ink-3">AI social team.</span>
              </h1>
              <p className="rise-copy text-lg text-ink-3 max-w-md leading-relaxed">
                <strong className="rise-word font-semibold text-ink" style={{ animationDelay: '240ms' }}>AI agents</strong> learn your <strong className="rise-word font-semibold text-ink" style={{ animationDelay: '320ms' }}>brand voice</strong>, <strong className="rise-word font-semibold text-ink" style={{ animationDelay: '400ms' }}>create content</strong>, <strong className="rise-word font-semibold text-ink" style={{ animationDelay: '480ms' }}>connect your apps</strong> and <strong className="rise-word font-semibold text-ink" style={{ animationDelay: '560ms' }}>plan your calendar</strong>, with your <strong className="rise-word font-semibold text-ink" style={{ animationDelay: '640ms' }}>approval</strong>.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-ink text-white font-medium rounded-xl hover:bg-ink-2"
                >
                  Get started <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#features"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-surface border border-line-strong text-ink font-medium rounded-xl hover:bg-sunk"
                >
                  See features
                </a>
              </div>
            </div>

            <div className="relative min-h-[420px]" aria-hidden="true">
              <div className="absolute inset-x-8 top-8 bottom-0 rounded-3xl bg-sunk border border-line" />
              <div className="absolute left-0 right-10 top-0 rounded-3xl bg-surface border border-line shadow-lift p-5 space-y-4">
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
                  <p className="mt-2 text-sm leading-relaxed">
                    The week’s plan is ready. Three posts, one poster, one short film. You still press publish.
                  </p>
                  <div className="mt-3 h-10 rounded-xl bg-gradient-to-r from-accent via-[#8B6CFF] to-blush text-white text-center flex items-center justify-center font-semibold">Publish Now</div>
                </div>
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Calendar className="w-4 h-4 text-ink-3" /> 
                  Scheduled · Tuesday 9:00
                </div>
              </div>
            </div>
          </div>
        </section>

        

        <section id="features" className="max-w-6xl mx-auto px-5 py-20 scroll-mt-20">
          <Reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-4">Features</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">Every studio, in one place.</h2>
          </Reveal>
          <div className="mt-10 grid md:grid-cols-3 gap-5">
            {features.map((feature, index) => (
              <Reveal key={feature.title} delay={index * 60} className="h-full">
                <article className="h-full overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
                  <div className="h-40 bg-sunk border-b border-line overflow-hidden">
                    <FeatureSample sample={feature.sample} />
                  </div>
                  <div className="p-5">
                    <h3 className="text-lg font-semibold">{feature.title}</h3>
                    <p className="mt-2 text-sm text-ink-3 leading-relaxed">{feature.body}</p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="workflow" className="border-y border-line  bg-black scroll-mt-20">
          <div className="max-w-6xl mx-auto px-5 py-20">
            <h2 className="text-3xl font-semibold tracking-tight text-white">Workflow</h2>
            <div className="mt-10 grid md:grid-cols-3 gap-10">
              {steps.map((step, index) => (
                <Reveal key={step.n} delay={index * 80}>
                  <div className="text-xs font-semibold text-accent-ink text-white">{step.n}</div>
                  <h3 className="mt-2 text-xl font-semibold text-white">{step.title}</h3>
                  <p className="mt-2 text-sm text-ink-3 leading-relaxed text-white">{step.body}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="connectors" className="pb-24 scroll-mt-20 mt-16" aria-label="Connectors">
          <div className="max-w-6xl mx-auto px-5 mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-4">Connectors</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">Apps you can connect.</h2>
            <p className="mt-2 text-sm text-ink-3 max-w-xl">
              Posts, ads, messages, articles, and products can go out to those apps after you approve them.
            </p>
          </div>
          {reduceMotion ? (
            <div className="max-w-6xl mx-auto px-5 flex flex-wrap gap-4">
              {connectors.map((connector) => (
                <ConnectorCard key={connector.name} {...connector} />
              ))}
            </div>
          ) : (
            <div className="relative overflow-hidden">
              <div className="pointer-events-none absolute inset-y-0 left-0 w-12 sm:w-20 bg-gradient-to-r from-canvas to-transparent z-10" />
              <div className="pointer-events-none absolute inset-y-0 right-0 w-12 sm:w-20 bg-gradient-to-l from-canvas to-transparent z-10" />
              <div className="connector-marquee flex w-max">
                {[0, 1].map((copy) => (
                  <div key={copy} className="flex gap-4 pr-4" aria-hidden={copy === 1}>
                    {connectors.map((connector) => (
                      <ConnectorCard key={`${connector.name}-${copy}`} {...connector} />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div id="agents" className="max-w-6xl mx-auto px-5 mt-16 scroll-mt-20">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-ink-4">
              <Sparkles className="w-3.5 h-3.5" /> Agents
            </div>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">A small team, already briefed.</h2>
            <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {agents.map((agent, index) => (
                <Reveal key={agent.name} delay={index * 70} className="h-full">
                  <article className="h-full rounded-3xl border border-line bg-surface p-5">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Check className="w-4 h-4 text-ok" /> {agent.name}
                    </div>
                    <p className="mt-3 text-sm text-ink-3 leading-relaxed">{agent.result}</p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

      </main>

      

      <footer className="bg-black text-white rounded-t-3xl">
        <div className="max-w-6xl mx-auto px-5 py-14 grid gap-10 md:grid-cols-[1.1fr_0.7fr_1.4fr]">
          <div className="space-y-3">
            <a href="#top" className="flex items-center gap-2">
              <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center">
                <span className="text-black font-bold text-lg">W</span>
              </div>
              <span className="font-bold text-lg tracking-tight text-white">WotSocial</span>
            </a>
            <p className="text-sm text-white/60 leading-relaxed max-w-xs">
              Automate your social media marketing with AI.
            </p>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-white/40">Product</div>
            <div className="mt-4 flex flex-col gap-2 text-sm">
              <a href="#features" className="text-white/70 hover:text-white">Features</a>
              <a href="#workflow" className="text-white/70 hover:text-white">Workflow</a>
              <a href="#connectors" className="text-white/70 hover:text-white">Connectors</a>
              <Link to="/login" className="text-white/70 hover:text-white">Get started</Link>
              <Link to="/privacy" className="text-white/70 hover:text-white">Privacy Policy</Link>
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-white/40">Connectors</div>
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-white/70">
              {connectors.map((connector) => (
                <li key={connector.name}>{connector.name}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-6xl mx-auto px-5 py-5 text-xs text-white/40">
            © 2026 WotSocial
          </div>
        </div>
      </footer>
    </div>
  );
}
