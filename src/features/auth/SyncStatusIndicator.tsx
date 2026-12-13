import type { ReactElement } from 'react';
import { AlertCircle, Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { SyncStatus } from '@/data/ports';
import { nl } from '@/i18n/nl';

export interface SyncStatusIndicatorProps {
  readonly syncStatus: SyncStatus;
  readonly onRetry: () => void;
}

export function SyncStatusIndicator({
  syncStatus,
  onRetry,
}: SyncStatusIndicatorProps): ReactElement | null {
  switch (syncStatus) {
    case 'local':
      return null;

    case 'synced':
      return (
        <div
          role="status"
          aria-live="polite"
          className="t-ui-sm text-text-muted flex items-center gap-2"
        >
          <Cloud
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className="text-success shrink-0"
          />
          <span>{nl.sync.synced}</span>
        </div>
      );

    case 'syncing':
      return (
        <div
          role="status"
          aria-live="polite"
          className="t-ui-sm text-text-muted flex items-center gap-2"
        >
          <RefreshCw
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className="text-accent shrink-0 motion-safe:animate-spin"
          />
          <span>{nl.sync.syncing}</span>
        </div>
      );

    case 'offline':
      return (
        <div
          role="status"
          aria-live="polite"
          className="t-ui-sm text-text-muted flex items-center gap-2"
        >
          <CloudOff
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className="text-text-muted shrink-0"
          />
          <span>{nl.sync.offline}</span>
        </div>
      );

    case 'error':
      return (
        <div
          role="alert"
          className="border-border bg-surface-sub flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <AlertCircle
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
              className="text-danger shrink-0"
            />
            <p className="t-ui-sm text-text">{nl.sync.error}</p>
          </div>
          <Button variant="secondary" onClick={onRetry}>
            {nl.sync.retry}
          </Button>
        </div>
      );
  }
}
