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
      className="relief-md border-vein bg-marble-raised fixed inset-x-0 bottom-0 z-(--z-nav) border-t pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
    >
      <ul className="px-f2 mx-auto flex h-(--nav-h) max-w-lg items-center justify-around">
        {NAV_DESTINATIONS.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.to} className="flex flex-1 justify-center">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  clsx(
                    'gap-f1 rounded-stone px-f2 py-f1 ease-stone flex min-h-14 min-w-16 flex-col items-center justify-center transition-colors duration-(--dur-press)',
                    isActive ? 'text-lapis' : 'text-ink-muted hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={clsx(
                        'ease-stone inline-flex h-8 w-10 items-center justify-center transition-shadow duration-(--dur-press)',
                        isActive && 'recess rounded-arch bg-marble-sunken',
                      )}
                    >
                      <Icon size={24} strokeWidth={1.5} aria-hidden="true" />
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
