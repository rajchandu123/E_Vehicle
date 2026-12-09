import { Check, ChevronDown, Monitor, Palette, Sun } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { ThemeMode, useAppStore } from '../store/useAppStore';

export interface EvThemeOption {
  id: ThemeMode;
  name: string;
  shortName: string;
  tagline: string;
  surfaceHex: string;
  surfaceCardHex: string;
  primaryHex: string;
  secondaryHex: string;
  isLight?: boolean;
}

export const EV_THEME_OPTIONS: EvThemeOption[] = [
  {
    id: 'obsidian',
    name: 'Obsidian Emerald',
    shortName: 'Emerald',
    tagline: 'Signature EV night cockpit',
    surfaceHex: '#07090C',
    surfaceCardHex: '#151B22',
    primaryHex: '#22E59B',
    secondaryHex: '#6C9BFF',
  },
  {
    id: 'cobalt',
    name: 'Hyperdrive Cobalt',
    shortName: 'Cobalt',
    tagline: 'Midnight aero telemetry',
    surfaceHex: '#050811',
    surfaceCardHex: '#111A2E',
    primaryHex: '#38BDF8',
    secondaryHex: '#A78BFA',
  },
  {
    id: 'amber',
    name: 'Track Amber',
    shortName: 'Track',
    tagline: 'Performance carbon & volt gold',
    surfaceHex: '#090807',
    surfaceCardHex: '#1A1714',
    primaryHex: '#F59E0B',
    secondaryHex: '#34D399',
  },
  {
    id: 'titanium',
    name: 'Showroom Daylight',
    shortName: 'Daylight',
    tagline: 'Crisp high-contrast titanium',
    surfaceHex: '#F4F6F9',
    surfaceCardHex: '#FFFFFF',
    primaryHex: '#087F5B',
    secondaryHex: '#2F54EB',
    isLight: true,
  },
  {
    id: 'system',
    name: 'System Sync',
    shortName: 'Auto',
    tagline: 'Follows device day & night',
    surfaceHex: '#0F1318',
    surfaceCardHex: '#EBF0F5',
    primaryHex: '#22E59B',
    secondaryHex: '#2F54EB',
  },
];

interface ThemeSwitcherProps {
  variant?: 'compact' | 'grid';
  align?: 'left' | 'right';
}

export function ThemeSwitcher({
  variant = 'compact',
  align = 'right',
}: ThemeSwitcherProps) {
  const { theme, setTheme } = useAppStore();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const current =
    EV_THEME_OPTIONS.find((t) => t.id === theme) ?? EV_THEME_OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handleSelect = (
    option: EvThemeOption,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX || rect.left + rect.width / 2;
    const y = e.clientY || rect.top + rect.height / 2;
    setTheme(option.id, { x, y });
    setOpen(false);
  };

  if (variant === 'grid') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {EV_THEME_OPTIONS.map((option) => {
          const active = theme === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={(e) => handleSelect(option, e)}
              className={`p-3 rounded-[14px] border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                active
                  ? 'bg-[var(--cs-primary-container)] border-[var(--cs-primary)]'
                  : 'bg-[var(--cs-surface-2)] border-[var(--cs-outline)] hover:border-[var(--cs-outline-strong)]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-[10px] border border-white/15 shrink-0 relative overflow-hidden flex items-end justify-end p-1"
                  style={{
                    background: `linear-gradient(135deg, ${option.surfaceHex} 52%, ${option.surfaceCardHex} 52%)`,
                  }}
                >
                  <span
                    className="w-3 h-3 rounded-full ring-2 ring-black/25"
                    style={{ backgroundColor: option.primaryHex }}
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--cs-text)] truncate">
                    {option.name}
                  </p>
                  <p className="text-[11px] text-[var(--cs-muted)] truncate">
                    {option.tagline}
                  </p>
                </div>
              </div>
              {active && (
                <Check className="w-4 h-4 text-[var(--cs-primary)] shrink-0" />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Change cockpit theme (current: ${current.name})`}
        className="min-h-[38px] px-2.5 sm:px-3 rounded-[10px] border border-[var(--cs-outline)] bg-[var(--cs-surface-2)] hover:border-[var(--cs-outline-strong)] inline-flex items-center gap-2 text-xs font-medium text-[var(--cs-text)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <span
          className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/20"
          style={{
            background: `linear-gradient(135deg, ${current.primaryHex} 55%, ${current.secondaryHex} 55%)`,
          }}
          aria-hidden="true"
        />
        <span className="hidden sm:inline">{current.shortName}</span>
        <Palette className="w-3.5 h-3.5 sm:hidden text-[var(--cs-muted)]" />
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--cs-muted)] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="EV Cockpit Theme Selector"
          className={`absolute ${
            align === 'left' ? 'left-0' : 'right-0'
          } top-[calc(100%+8px)] w-72 p-2 rounded-[16px] bg-[var(--cs-surface-1)] border border-[var(--cs-outline-strong)] shadow-2xl z-50 space-y-1`}
        >
          <div className="px-2.5 py-1.5 flex items-center justify-between text-[11px] text-[var(--cs-muted)]">
            <span className="font-semibold text-[var(--cs-text)]">
              EV Cockpit Themes
            </span>
            <span>Live preview</span>
          </div>

          {EV_THEME_OPTIONS.map((option) => {
            const active = theme === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={(e) => handleSelect(option, e)}
                className={`w-full p-2.5 rounded-[12px] text-left transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                  active
                    ? 'bg-[var(--cs-primary-container)] text-[var(--cs-text)]'
                    : 'hover:bg-[var(--cs-surface-2)] text-[var(--cs-text)]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-[9px] border border-[var(--cs-outline-strong)] shrink-0 relative flex items-center justify-center"
                    style={{ backgroundColor: option.surfaceHex }}
                  >
                    {option.id === 'system' ? (
                      <Monitor className="w-3.5 h-3.5 text-[var(--cs-primary)]" />
                    ) : option.isLight ? (
                      <Sun
                        className="w-3.5 h-3.5"
                        style={{ color: option.primaryHex }}
                      />
                    ) : (
                      <span
                        className="w-3.5 h-3.5 rounded-full"
                        style={{
                          background: `linear-gradient(135deg, ${option.primaryHex} 50%, ${option.secondaryHex} 50%)`,
                        }}
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">
                      {option.name}
                    </p>
                    <p className="text-[11px] text-[var(--cs-muted)] truncate">
                      {option.tagline}
                    </p>
                  </div>
                </div>
                {active && (
                  <Check className="w-4 h-4 text-[var(--cs-primary)] shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
