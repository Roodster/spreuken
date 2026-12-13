import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import { NavLink } from 'react-router';
import { Wordmark } from '@/components/ui/Wordmark';
import { nl } from '@/i18n/nl';
import { NAV_DESTINATIONS } from './navItems';

export function SideRail(): ReactElement {
  return (
    <aside
      data-testid="side-rail"
      className="border-border bg-surface fixed inset-y-0 left-0 z-(--z-nav) flex w-(--rail-w) flex-col justify-between border-r pt-[calc(1.5rem+env(safe-area-inset-top))] pr-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pl-[calc(1rem+env(safe-area-inset-left))]"
    >
      <div className="flex flex-col gap-8">
        <div className="px-3">
          <Wordmark size="md" />
        </div>

        <nav aria-label={nl.nav.label}>
          <ul className="flex flex-col gap-1">
            {NAV_DESTINATIONS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      clsx(
                        't-ui ease-standard flex min-h-11 items-center gap-3 rounded-md px-3 py-2 transition-colors duration-(--dur-fast)',
                        isActive
                          ? 'bg-accent-soft text-accent font-medium'
                          : 'text-text-muted hover:bg-surface-sub hover:text-text',
                      )
                    }
                  >
                    <Icon size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div className="border-border border-t px-3 pt-4">
        <p className="t-ui-sm text-text-muted">{nl.app.tagline}</p>
      </div>
    </aside>
  );
}
