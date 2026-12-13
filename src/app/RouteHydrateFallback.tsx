import type { ReactElement } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { Skeleton } from '@/components/ui/Skeleton';
import { nl } from '@/i18n/nl';

export function RouteHydrateFallback(): ReactElement {
  return (
    <AppShell>
      <div role="status" aria-label={nl.common.loading} className="flex flex-col gap-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-64" />
        <Skeleton className="rounded-card h-64 w-full max-w-(--card-max)" />
      </div>
    </AppShell>
  );
}
