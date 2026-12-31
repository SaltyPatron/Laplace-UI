import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Menu, Palette, Search, X } from 'lucide-react';
import clsx from 'clsx';
import { useTrailStore, type TrailEntry } from '@laplace/sdk';
import type { LaplaceThemeV1 } from '@laplace/tokens';
import { Button } from '../primitives/Button.js';
import { ThemeStudio } from '../theme/ThemeStudio.js';
import { AccountMenu } from './AccountMenu.js';
import styles from './AppChrome.module.css';

export interface ProductAppEntry {
  id: string;
  label: string;
  description: string;
  href: string;
}

export interface RailNavItem {
  id: string;
  label: string;
  href: string;
  icon: ReactNode;
  active?: boolean;
}

export const LAPLACE_PRODUCTS: readonly ProductAppEntry[] = [
  { id: 'laplace', label: 'Laplace', description: 'Character Sheets, Ask, 3D Glome, Compare & Workspace', href: '/' },
  { id: 'chess', label: 'Laplace Chess', description: 'FIDE Leaders, Career Audits, Play, Openings & Lab', href: '/chess' },
  { id: 'writer', label: 'Scriptwriter', description: 'Investigative Desk, Timeline, Production & Evidence', href: '/writer' },
  { id: 'arena', label: 'Arena & Events', description: 'Graphle, Highway Race, Craft & Tournaments', href: '/arena' },
  { id: 'developers', label: 'Developers', description: 'API Explorer, 302 Ops, Architecture & Storage Proofs', href: '/developers' },
  { id: 'admin', label: 'Admin Portal', description: 'Ingest Control, Journal, Repair, Access & Ops', href: '/admin' },
];

function LaplaceEmblem() {
  return (
    <span className={styles.brandMark} aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="12" cy="12" r="3.4" stroke="currentColor" strokeWidth="1.6" />
        <path d="M12 2v6.6M21 7l-6 3.5M21 17l-6-3.5M12 22v-6.6M3 17l6-3.5M3 7l6 3.5" stroke="currentColor" strokeWidth="1.15" opacity="0.65" />
      </svg>
    </span>
  );
}

export interface AppChromeProps {
  currentAppId: string;
  navItems: readonly RailNavItem[];
  products?: readonly ProductAppEntry[];
  accountSlot?: ReactNode;
  onOpenCommandBar?: () => void;
  onNavigate?: (href: string) => void;
  onTrailSelect?: (entry: TrailEntry, index: number) => void;
  onSaveThemeToSubstrate?: (theme: LaplaceThemeV1) => Promise<{ contentId: string }>;
  children: ReactNode;
}

/**
 * Clean 2-zone application shell shared across all 5 Laplace products.
 * Enforces ≤ 5 top-level nav items per product, clean AppSwitcher, TrailBar,
 * and integrated Theme Studio drawer with zero nested sidebars.
 */
export function AppChrome({
  currentAppId,
  navItems,
  products = LAPLACE_PRODUCTS,
  accountSlot,
  onOpenCommandBar,
  onNavigate,
  onTrailSelect,
  onSaveThemeToSubstrate,
  children,
}: AppChromeProps) {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const trail = useTrailStore((s) => s.entries);
  const truncateTo = useTrailStore((s) => s.truncateTo);
  const currentApp = products.find((p) => p.id === currentAppId) ?? products[0]!;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenCommandBar?.();
      } else if (e.key === 'Escape') {
        if (themeOpen) setThemeOpen(false);
        else if (switcherOpen) setSwitcherOpen(false);
        else if (railOpen) setRailOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onOpenCommandBar, themeOpen, switcherOpen, railOpen]);

  return (
    <div className={styles.shell}>
      <nav className={clsx(styles.rail, railOpen && styles.railOpen)} aria-label={`${currentApp.label} navigation`}>
        <div className={styles.brandRow}>
          <a
            href={currentApp.href}
            className={styles.brandIdentity}
            onClick={(e) => {
              if (onNavigate) {
                e.preventDefault();
                onNavigate(currentApp.href);
              }
            }}
          >
            <LaplaceEmblem />
            <span className={styles.brandText}>
              <span className={styles.brandName}>{currentApp.label}</span>
              <span className={styles.brandSub}>Substrate Suite</span>
            </span>
          </a>
          {railOpen && (
            <Button variant="ghost" size="sm" aria-label="Close menu" icon={<X size={15} />} onClick={() => setRailOpen(false)} />
          )}
        </div>

        <div className={styles.switcherWrap}>
          <button
            type="button"
            className={styles.switcherBtn}
            aria-expanded={switcherOpen}
            onClick={() => setSwitcherOpen((v) => !v)}
          >
            <span>Switch product</span>
            <ChevronDown size={14} />
          </button>
          {switcherOpen && (
            <div className={styles.switcherMenu} role="menu" aria-label="Laplace products">
              {products.map((prod) => (
                <a
                  key={prod.id}
                  href={prod.href}
                  role="menuitem"
                  className={clsx(styles.switcherLink, prod.id === currentAppId && styles.switcherCurrent)}
                  onClick={(e) => {
                    if (onNavigate) {
                      e.preventDefault();
                      onNavigate(prod.href);
                    }
                    setSwitcherOpen(false);
                  }}
                >
                  <strong>{prod.label}</strong>
                  <span className={styles.switcherDesc}>{prod.description}</span>
                </a>
              ))}
            </div>
          )}
        </div>

        <div className={styles.navSectionLabel}>Navigation</div>
        <ul className={styles.navList}>
          {navItems.map((item) => (
            <li key={item.id}>
              <a
                href={item.href}
                className={clsx(styles.navLink, item.active && styles.navActive)}
                aria-current={item.active ? 'page' : undefined}
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    onNavigate(item.href);
                  }
                  setRailOpen(false);
                }}
              >
                <span className={styles.navIcon}>{item.icon}</span>
                <span>{item.label}</span>
              </a>
            </li>
          ))}
        </ul>

        <div className={styles.railFoot}>
          <button type="button" className={styles.themeTrigger} onClick={() => setThemeOpen(true)}>
            <span className={styles.themeSwatch} aria-hidden="true" />
            <span>Theme Studio</span>
            <Palette size={14} className={styles.themeIcon} />
          </button>
        </div>
      </nav>

      <div className={styles.column}>
        <header className={styles.topbar}>
          <span className={styles.mobileMenuBtn}>
            <Button variant="ghost" size="sm" aria-label="Open navigation" icon={<Menu size={16} />} onClick={() => setRailOpen((v) => !v)} />
          </span>
          <button
            type="button"
            className={styles.searchTrigger}
            onClick={() => onOpenCommandBar?.()}
            aria-label="Search entities and actions (Ctrl+K)"
          >
            <Search size={14} aria-hidden="true" />
            <span>Jump to any entity, sheet, or command…</span>
            <kbd>Ctrl K</kbd>
          </button>
          <div className={styles.topRight}>
            <Button variant="ghost" size="sm" aria-label="Open Theme Studio" title="Theme Studio" icon={<Palette size={15} />} onClick={() => setThemeOpen(true)} />
            {accountSlot ?? <AccountMenu />}
          </div>
        </header>

        {trail.length > 0 && (
          <nav className={styles.trail} aria-label="Investigation trail">
            {trail.map((entry, idx) => (
              <span key={entry.key} className={styles.trailItem}>
                {idx > 0 && <ChevronRight size={12} aria-hidden="true" />}
                <button
                  type="button"
                  className={styles.trailBtn}
                  aria-current={idx === trail.length - 1 ? 'page' : undefined}
                  onClick={() => {
                    truncateTo(idx);
                    if (onTrailSelect) onTrailSelect(entry, idx);
                    else onNavigate?.(entry.href);
                  }}
                >
                  {entry.label}
                </button>
              </span>
            ))}
          </nav>
        )}

        <main id="main-content" className={styles.main}>
          {children}
        </main>
      </div>

      {themeOpen && (
        <aside className={styles.themeDrawer} aria-label="Theme Studio">
          <div className={styles.drawerHead}>
            <strong>Theme Studio</strong>
            <Button variant="ghost" size="sm" aria-label="Close Theme Studio" icon={<X size={16} />} onClick={() => setThemeOpen(false)} />
          </div>
          <div className={styles.drawerBody}>
            <ThemeStudio onSaveToSubstrate={onSaveThemeToSubstrate} />
          </div>
        </aside>
      )}
    </div>
  );
}
