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
      className="border-vein bg-marble-raised pr-f4 fixed inset-y-0 left-0 z-(--z-nav) flex w-(--rail-w) flex-col justify-between border-r pt-[calc(var(--spacing-f5)+env(safe-area-inset-top))] pb-[calc(var(--spacing-f4)+env(safe-area-inset-bottom))] pl-[calc(var(--spacing-f4)+env(safe-area-inset-left))]"
    >
      <div className="gap-f5 flex flex-col">
        <div className="px-f2">
          <Wordmark size="md" />
        </div>

        <nav aria-label={nl.nav.label}>
          <ul className="gap-f2 flex flex-col">
            {NAV_DESTINATIONS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      clsx(
                        't-ui gap-f3 rounded-stone px-f3 py-f2 ease-stone flex min-h-12 items-center font-medium transition-colors duration-(--dur-press)',
                        isActive
                          ? 'bg-marble-sunken text-lapis font-semibold'
                          : 'text-ink-muted hover:bg-marble hover:text-ink',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={clsx(
                            'inline-flex size-9 shrink-0 items-center justify-center',
                            isActive && 'recess rounded-arch bg-marble-raised',
                          )}
                        >
                          <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
                        </span>
                        <span>{item.label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div className="border-vein px-f2 pt-f3 border-t">
        <p className="t-ui-sm text-ink-muted">{nl.app.tagline}</p>
      </div>
    </aside>
  );
}
