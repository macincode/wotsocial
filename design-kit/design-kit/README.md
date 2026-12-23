# Design kit: warm editorial theme

This is the AMP console design system, packaged for reuse in other products such as Reinforx AI.
It looks like a calm document: a cream canvas, one terracotta accent, serif headings and a system sans for the UI.
There is a matching warm dark mode.

Open `preview.html` in a browser to see every token and component in light and dark.

```
design-kit/
├── css/
│   ├── tokens.css      colours, fonts, radii, shadows (light + dark) and base element styles
│   ├── components.css  app shell, cards, buttons, forms, tables, badges, chat, tiles, modal, mobile rules
│   ├── marketing.css   landing page sections (.lp-*)
│   └── kit.css         imports all three
├── react/
│   ├── theme.ts        no-flash theme boot script, useTheme(), useCssVars() for charts
│   ├── ui.tsx          Page, Card, Stat, Modal, Segmented, Badge, Meter, formatters
│   └── AppShell.tsx    collapsible sidebar shell (desktop rail + mobile drawer)
├── tailwind/theme.css  Tailwind v4 @theme mapping onto the same tokens
├── tokens.json         the same tokens as data (Figma Tokens, native apps, docs)
└── preview.html        living style guide, no build needed
```

## Fonts

The kit uses **no web fonts**. All three stacks are system fonts, so nothing is downloaded and there is no layout shift.

| Role | Token | Stack | What people actually see |
|---|---|---|---|
| UI and body text | `--font` | `ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif` | SF Pro (macOS/iOS), Segoe UI (Windows), Roboto (Android) |
| Headings, numbers, assistant replies | `--serif` | `'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, 'Times New Roman', serif` | Iowan Old Style (macOS/iOS), Palatino Linotype (Windows), Georgia elsewhere |
| Code, IDs, tool names | `--mono` | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | SF Mono (macOS), Consolas (Windows) |

The serif is what gives the theme its character. Because it is a system font, it varies a little by platform.
If Reinforx needs the same serif on every device, self-host one and put it first in the stack.
Source Serif 4 is a close match (open licence). With Next.js:

```ts
// app/layout.tsx
import { Source_Serif_4 } from 'next/font/google';
const serif = Source_Serif_4({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-serif-web' });
// <html className={serif.variable}> … then in your CSS, after tokens.css:
// :root { --serif: var(--font-serif-web), 'Iowan Old Style', Palatino, Georgia, serif; }
```

### Type scale

| Use | Font | Size / weight | Class |
|---|---|---|---|
| Landing hero | serif | `clamp(2.1rem … 3.4rem)` / 500, tracking −0.02em | `.lp-h1` |
| Landing section | serif | `clamp(1.6rem … 2.2rem)` / 500 | `.lp-h2` |
| Page title | serif | 28px / 500 (24px on mobile), tracking −0.01em | `.page-title` |
| KPI value | serif | 28px / 500, tabular numbers | `.stat-v` |
| Feature or tile title | serif / sans | 17px / 600, 15px / 650 | `.pillar-t`, `.tile-t` |
| Card title | sans | 14.5px / 600 | `.card-t` |
| Body | sans | 14px / 400, line height 1.5 | base |
| Assistant chat reply | serif | 15.5px, line height 1.6 | `.msg.assistant .msg-bubble` |
| Labels, table headers, eyebrows | sans | 11–12.5px / 600, uppercase, tracking 0.05–0.08em | `.eyebrow`, `.t th`, `.nav-label` |
| Code | mono | 12.5px | `code`, `.mono` |

Rule of thumb: **serif for things you read, sans for things you operate.** Titles, values and long-form answers use serif. Controls, tables and labels use sans.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#faf9f5` | `#1f1e1d` | page canvas |
| `--surface` | `#ffffff` | `#262624` | cards, inputs, modals |
| `--surface-2` / `-3` | `#f4f2ec` / `#ece9e0` | `#2e2d2a` / `#383733` | subtle fills, segmented controls, meters |
| `--border` / `-strong` | `#e8e5da` / `#d4d0c3` | `#3a3936` / `#4b4a45` | dividers / control outlines |
| `--text` / `-2` / `-3` | `#1f1e1b` / `#5d5b54` / `#8a877e` | `#f2f0e8` / `#c4c1b6` / `#97948b` | primary / secondary / muted |
| `--accent` | `#c96442` | `#d97757` | primary buttons, active nav icon, focus ring |
| `--accent-ink` | `#a3502f` | `#eb9a7a` | accent-coloured text on soft fills |
| `--accent-soft` | `#f7e8e0` | `#3b2920` | icon chips, selected chips, hero glow |

Status colours (`--good`, `--warning`, `--serious`, `--critical`, each with `-ink` and `-soft`) are reserved for state.
Always pair them with an icon or a label, never colour alone.
`--series-1…8` is the categorical chart palette; use it in that order.

**Rebranding for Reinforx:** change only the five `--accent*` tokens in both the light and dark blocks of `tokens.css`.
Keep `--accent-ink` dark enough for 4.5:1 contrast on `--accent-soft`.

## Shape and depth

- Radius: `--radius` 12px for cards, `--radius-sm` 8px for boxes; controls use 9px, chips and badges are pills.
- Shadows are nearly flat (`--shadow`); the only large shadow, `--shadow-lg`, is for modals and popovers.
- Spacing: 16px grid gap, 18px card padding, 36px page gutters (16px on mobile).

## Layout structure

```
.app (grid: 244px sidebar | content; 64px when .is-collapsed; drawer under 760px)
├── header.mobile-bar          (mobile only: menu, brand mark, page title, theme)
├── aside.sidebar
│   ├── .brand                 brand mark + name + collapse toggle
│   ├── nav.nav-scroll         .nav-group → .nav-label + .nav-item (+ .nav-badge)
│   └── .sidebar-foot          avatar, user, theme toggle, sign out
└── main.main
    ├── .topbar                .eyebrow, h1.page-title, .page-sub | .toolbar actions
    └── .content               cards and grids (.grid .g2/.g3/.g4/.g-2-1)
```

Navigation is grouped by lifecycle: Overview, then Build, Govern, Fine-tune, Consume, Observe, Admin.
Reinforx can keep the grouping idea with its own section names.

## Using it in Reinforx

### Next.js (App Router)

1. Copy `design-kit/` into the project, for example to `src/design-kit/`.
2. In `app/layout.tsx`:

   ```tsx
   import '@/design-kit/css/kit.css';
   import { THEME_BOOT } from '@/design-kit/react/theme';

   export default function RootLayout({ children }: { children: React.ReactNode }) {
     return (
       <html lang="en" suppressHydrationWarning>
         <head><script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} /></head>
         <body>{children}</body>
       </html>
     );
   }
   ```

3. Wrap signed-in pages in the shell:

   ```tsx
   'use client';
   import Link from 'next/link';
   import { usePathname } from 'next/navigation';
   import { LayoutDashboard, Wand2 } from 'lucide-react';
   import { AppShell } from '@/design-kit/react/AppShell';

   const NAV = [
     { items: [{ href: '/dashboard', label: 'Overview', icon: LayoutDashboard }] },
     { section: 'Build', items: [{ href: '/studio', label: 'Studio', icon: Wand2 }] },
   ];

   export function Shell({ children }: { children: React.ReactNode }) {
     return (
       <AppShell brandMark="RX" brandName="Reinforx AI" nav={NAV} pathname={usePathname()} LinkComponent={Link}>
         {children}
       </AppShell>
     );
   }
   ```

4. Build pages with `Page`, `Card`, `Stat` and the CSS classes shown in `preview.html`.

Dependencies: `react` 18+ and `lucide-react` (icons). The CSS has no dependencies.
`THEME_STORAGE_KEY` in `react/theme.ts` is set to `reinforx.theme`; change it if needed.

### Plain HTML or another framework

Link `css/kit.css`, put the inline boot script from `preview.html` in `<head>`, and use the class names.
To switch theme, set `document.documentElement.dataset.theme = 'dark' | 'light'`.

### Tailwind v4

Import `tokens.css`, then `tailwind/theme.css`. You get utilities such as `bg-surface`, `text-ink-2`, `border-line`,
`bg-accent`, `text-accent-ink` and `font-serif`. They follow dark mode automatically, and `dark:` keys off `data-theme`.

## Accessibility built in

- A visible focus ring (`--accent`, 2px, offset) on every interactive element.
- Status shown with an icon or text as well as colour.
- `prefers-reduced-motion` disables transitions and the typing animation.
- The mobile drawer locks scroll, closes on Escape, and the sidebar toggles with Ctrl/⌘+B.
