import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { auth } from '../auth';
import { LogOut, LayoutDashboard, Settings, PenTool, Calendar, BarChart3, Menu, X, ChevronLeft, ChevronRight, Briefcase, User, Plug, Bot, Layers, Bookmark, Film, Folder, Megaphone, Instagram, MessageSquare, Cpu, UserCheck, Image, FileText, ShieldCheck, Bell, ScrollText, Search, History } from 'lucide-react';
import { cn } from '../lib/utils';
import { useState, useEffect, useRef } from 'react';
import { BrandSelector } from './BrandSelector';
import { NotificationBell } from './NotificationBell';
import { ThemeToggle } from './ThemeToggle';

export function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  const handleLogout = async () => {
    auth.logout();
    navigate('/');
  };

  const navGroups = [
    {
      category: 'CORE STUDIO',
      items: [
        { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
        { name: 'Agent Studio', path: '/agents', icon: Bot },
        { name: 'Brands Hub', path: '/brands', icon: Briefcase },
        { name: 'Brand Strategy', path: '/brand-strategy', icon: Layers },
        { name: 'Content Studio', path: '/generate', icon: PenTool },
        { name: 'AI Video Studio', path: '/video-studio', icon: Film },
        { name: 'Poster Studio', path: '/poster-studio', icon: Image },
        { name: 'Blog Studio', path: '/blog-studio', icon: FileText },
      ]
    },
    {
      category: 'GROWTH & MARKETING',
      items: [
        { name: 'Meta Ads Manager', path: '/meta-ads', icon: Megaphone },
        { name: 'Google Ads Studio', path: '/google-ads', icon: Search },
        { name: 'Lead Management CRM', path: '/leads', icon: UserCheck },
        { name: 'Instagram Studio', path: '/instagram-marketing', icon: Instagram },
        { name: 'WhatsApp Business', path: '/whatsapp-marketing', icon: MessageSquare },
      ]
    },
    {
      category: 'CONNECTORS & AI',
      items: [
        { name: 'Claude MCP Connector', path: '/mcp-connector', icon: Cpu },
        { name: 'Integrations & APIs', path: '/integrations', icon: Plug },
      ]
    },
    {
      category: 'ASSETS & SCHEDULER',
      items: [
        { name: 'Media Vault', path: '/media-library', icon: Folder },
        { name: 'Trends Vault', path: '/trends-vault', icon: Bookmark },
        { name: 'Content Schedule', path: '/schedule', icon: Calendar },
        { name: 'Publishing History', path: '/publishing', icon: History },
        { name: 'Analytics', path: '/analytics', icon: BarChart3 },
      ]
    },
    {
      category: 'SETTINGS',
      items: [
        { name: 'Notifications', path: '/notifications', icon: Bell },
        { name: 'Approvals & Budgets', path: '/governance', icon: ShieldCheck },
        { name: 'Profile & Security', path: '/profile', icon: User },
        { name: 'Audit log', path: '/audit', icon: ScrollText },
      ]
    }
  ];

  useEffect(() => {
    setIsMobileMenuOpen(false);
    mainRef.current?.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-canvas flex flex-col md:h-screen md:flex-row md:overflow-hidden">
      <div className="md:hidden bg-[var(--sidebar)] border-b border-[var(--sidebar-border)] px-4 py-3 flex items-center justify-between sticky top-0 z-50">
        <Link to="/dashboard" className="flex items-center gap-2">
          <div className="brand-mark">W</div>
          <span className="brand-name">WotSocial</span>
        </Link>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <button 
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 text-ink-3 hover:text-ink transition-colors"
            aria-label="Toggle Menu"
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-ink/50 z-40 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      <aside className={cn(
        "fixed inset-y-0 left-0 bg-[var(--sidebar)] text-[var(--sidebar-text)] border-r border-[var(--sidebar-border)] flex flex-col z-50 transition-all duration-300 ease-in-out",
        isMobileMenuOpen ? "translate-x-0 w-64" : "-translate-x-full w-64",
        "md:relative md:translate-x-0",
        isDesktopCollapsed ? "md:w-16" : "md:w-[244px]"
      )}>
        <div className={cn(
          "px-3 py-4 border-b border-[var(--sidebar-border)] flex items-center justify-between",
          isDesktopCollapsed ? "md:px-2" : "md:px-3"
        )}>
          <Link to="/dashboard" className={cn(
            "flex items-center gap-2.5 transition-all duration-300",
            isDesktopCollapsed && "md:justify-center md:w-full"
          )}>
            <div className="brand-mark">W</div>
            <span className={cn(
              "brand-name transition-opacity duration-300",
              isDesktopCollapsed ? "md:hidden" : "md:block",
              "block"
            )}>
              WotSocial
            </span>
          </Link>
          
          <button 
            onClick={() => setIsDesktopCollapsed(!isDesktopCollapsed)}
            className="hidden md:flex p-1.5 rounded-lg hover:bg-[var(--sidebar-hover)] text-[var(--sidebar-muted)] hover:text-ink transition-colors"
            title={isDesktopCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          >
            {isDesktopCollapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          </button>
        </div>
        
        <nav className="flex-1 p-2.5 space-y-3 overflow-y-auto">
          {navGroups.map((group, groupIdx) => (
            <div key={groupIdx} className="space-y-0.5">
              {!isDesktopCollapsed && (
                <div className="nav-label">
                  {group.category}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
                
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    title={isDesktopCollapsed ? item.name : undefined}
                    className={cn(
                      "nav-item",
                      isActive && "active",
                      isDesktopCollapsed && "md:justify-center md:px-0"
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className={cn(
                      "nav-text transition-opacity duration-300 truncate",
                      isDesktopCollapsed ? "md:hidden" : "md:inline",
                      "inline"
                    )}>
                      {item.name}
                    </span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-[var(--sidebar-border)]">
          <button
            onClick={handleLogout}
            title={isDesktopCollapsed ? "Sign Out" : undefined}
            className={cn(
              "nav-item w-full",
              isDesktopCollapsed && "md:justify-center md:px-0"
            )}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className={cn(
              "nav-text transition-opacity duration-300",
              isDesktopCollapsed ? "md:hidden" : "md:block",
              "block"
            )}>
              Sign Out
            </span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 bg-surface border-b border-line px-4 md:px-8 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="eyebrow hidden sm:inline mb-0">Active Brand Workspace</span>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <NotificationBell />
            <BrandSelector />
          </div>
        </header>

        <main ref={mainRef} className="flex-1 overflow-auto p-4 md:p-8">
          <div className="max-w-6xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
