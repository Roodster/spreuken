import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import { NavLink } from 'react-router';
import { nl } from '@/i18n/nl';
import { NAV_DESTINATIONS } from './navItems';

export function TabBar(): ReactElement {
  return (
    <nav
      aria-label={nl.nav.label}
      data-testid="tab-bar"
      className="border-border bg-surface fixed inset-x-0 bottom-0 z-(--z-nav) border-t pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
    >
      <ul className="mx-auto flex h-(--nav-h) max-w-lg items-center justify-around px-2">
        {NAV_DESTINATIONS.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.to} className="flex flex-1 justify-center">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  clsx(
                    'ease-standard flex min-h-14 min-w-16 flex-col items-center justify-center gap-1 rounded-md px-2 py-1 transition-colors duration-(--dur-fast)',
                    isActive ? 'text-accent' : 'text-text-muted hover:text-text',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={clsx(
                        'rounded-pill ease-standard inline-flex h-7 w-12 items-center justify-center transition-colors duration-(--dur-fast)',
                        isActive && 'bg-accent-soft',
                      )}
                    >
                      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span className="t-ui-sm">{item.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
