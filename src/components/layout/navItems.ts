import { Hammer, Landmark, SlidersHorizontal, Sun, type LucideIcon } from 'lucide-react';
import { nl } from '@/i18n/nl';

export interface NavDestination {
  readonly to: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly end?: boolean;
}

export const NAV_DESTINATIONS: readonly NavDestination[] = [
  { to: '/', label: nl.nav.today, icon: Sun, end: true },
  { to: '/alle', label: nl.nav.all, icon: Landmark },
  { to: '/oefenen', label: nl.nav.practice, icon: Hammer },
  { to: '/instellingen', label: nl.nav.settings, icon: SlidersHorizontal },
];
