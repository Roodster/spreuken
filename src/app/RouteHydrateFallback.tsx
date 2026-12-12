import type { ReactElement } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { Skeleton } from '@/components/ui/Skeleton';
import { nl } from '@/i18n/nl';

export function RouteHydrateFallback(): ReactElement {
  return (
    <AppShell>
      <div role="status" aria-label={nl.common.loading} className="gap-f4 flex flex-col">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-64 w-full max-w-md" />
      </div>
    </AppShell>
  );
}
