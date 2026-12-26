import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemePref } from '../design-kit/react/theme';

const NEXT: Record<ThemePref, ThemePref> = { light: 'dark', dark: 'system', system: 'light' };
const ICON = { light: Sun, dark: Moon, system: Monitor };
const LABEL = { light: 'Light theme', dark: 'Dark theme', system: 'System theme' };

export function ThemeToggle({ className = '' }: { className?: string }) {
  const theme = useTheme();
  const Icon = ICON[theme.pref];

  return (
    <button
      type="button"
      onClick={() => theme.set(NEXT[theme.pref])}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-2 hover:bg-sunk hover:text-ink ${className}`}
      aria-label={`${LABEL[theme.pref]}. Switch theme`}
      title={LABEL[theme.pref]}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
