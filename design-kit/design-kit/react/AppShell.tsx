'use client';
/**
 * Collapsible sidebar app shell: grouped nav, icon rail on desktop (Ctrl/⌘+B),
 * off-canvas drawer on mobile, light/dark/system toggle, user footer.
 * Framework-neutral: pass `pathname` and a `LinkComponent` (e.g. next/link).
 */
import { LogOut, Menu, Monitor, Moon, PanelLeftClose, PanelLeftOpen, Sun, X, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { initials } from './ui';
import { useTheme, type ThemePref } from './theme';

export interface NavItem { href: string; label: string; icon: LucideIcon; badge?: number }
export interface NavSection { section?: string; items: NavItem[] }

type LinkLike = ComponentType<{ href: string; className?: string; title?: string; 'aria-current'?: 'page'; children: ReactNode }>;
const PlainLink: LinkLike = ({ children, ...p }) => <a {...p}>{children}</a>;

const THEME_NEXT: Record<ThemePref, ThemePref> = { light: 'dark', dark: 'system', system: 'light' };
const THEME_ICON = { light: Sun, dark: Moon, system: Monitor };
const THEME_LABEL = { light: 'Light theme', dark: 'Dark theme', system: 'System theme' };
const COLLAPSE_KEY = 'kit.sidebar.collapsed';

export function AppShell({
  brandMark, brandName, brandSub, nav, pathname, user, onSignOut, LinkComponent = PlainLink, children,
}: {
  brandMark: string; brandName: string; brandSub?: string;
  nav: NavSection[]; pathname: string;
  user?: { name: string; email?: string; role?: string };
  onSignOut?: () => void;
  LinkComponent?: LinkLike;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const theme = useTheme();
  const ThemeIcon = THEME_ICON[theme.pref];

  useEffect(() => { try { setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1'); } catch { /* */ } }, []);
  const toggleCollapsed = useCallback(() => setCollapsed((c) => {
    try { localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1'); } catch { /* */ }
    return !c;
  }), []);
  useEffect(() => { setDrawerOpen(false); }, [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b' && !e.altKey && !e.shiftKey) {
        if ((e.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable="true"]')) return;
        e.preventDefault();
        if (window.matchMedia('(max-width: 760px)').matches) setDrawerOpen((o) => !o); else toggleCollapsed();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleCollapsed]);
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawerOpen]);

  const isActive = (href: string) => pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));
  const current = nav.flatMap((s) => s.items).find((i) => isActive(i.href))?.label ?? brandName;
  const themeBtn = (
    <button type="button" className="icon-btn" onClick={() => theme.set(THEME_NEXT[theme.pref])}
      aria-label={`${THEME_LABEL[theme.pref]} (switch to ${THEME_LABEL[THEME_NEXT[theme.pref]].toLowerCase()})`}>
      <ThemeIcon aria-hidden="true" />
    </button>
  );

  return (
    <div className={`app ${collapsed ? 'is-collapsed' : ''} ${drawerOpen ? 'drawer-open' : ''}`}>
      <header className="mobile-bar">
        <button type="button" className="icon-btn" onClick={() => setDrawerOpen(true)} aria-label="Open navigation" aria-expanded={drawerOpen} aria-controls="app-sidebar">
          <Menu aria-hidden="true" />
        </button>
        <div className="brand-mark" aria-hidden="true">{brandMark}</div>
        <span className="mobile-title">{current}</span>
        {themeBtn}
      </header>
      <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)} aria-hidden="true" />

      <aside className="sidebar" id="app-sidebar" aria-label="Main navigation">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">{brandMark}</div>
          <div className="brand-text">
            <div className="brand-name">{brandName}</div>
            {brandSub && <div className="brand-sub">{brandSub}</div>}
          </div>
          <button type="button" className="icon-btn sidebar-toggle" onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} aria-controls="app-sidebar">
            {collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
          </button>
          <button type="button" className="icon-btn drawer-close" onClick={() => setDrawerOpen(false)} aria-label="Close navigation">
            <X aria-hidden="true" />
          </button>
        </div>

        <nav className="nav-scroll" aria-label="Primary">
          {nav.map((s, idx) => (
            <div key={s.section ?? idx} className="nav-group">
              {s.section && <div className="nav-label">{s.section}</div>}
              {s.items.map((i) => {
                const active = isActive(i.href);
                return (
                  <LinkComponent key={i.href} href={i.href} className={`nav-item ${active ? 'active' : ''}`}
                    aria-current={active ? 'page' : undefined} title={collapsed ? i.label : undefined}>
                    <i.icon aria-hidden="true" />
                    <span className="nav-text">{i.label}</span>
                    {!!i.badge && <span className="nav-badge">{i.badge}</span>}
                  </LinkComponent>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          {user && <div className="avatar" aria-hidden="true">{initials(user.name)}</div>}
          <div className="foot-text">
            {user && <div className="who">{user.name}</div>}
            {user?.email && <div className="foot-sub">{user.email}</div>}
            {user?.role && <div className="foot-sub">{user.role}</div>}
          </div>
          {themeBtn}
          {onSignOut && (
            <button type="button" className="icon-btn" onClick={onSignOut} aria-label="Sign out"><LogOut aria-hidden="true" /></button>
          )}
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
