import type { ReactElement } from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import { nl } from '@/i18n/nl';

export interface ErrorPanelProps {
  readonly onRetry?: () => void;
}

export function RouteErrorBoundary({ onRetry }: ErrorPanelProps): ReactElement {
  const handleRetry = (): void => {
    if (onRetry) {
      onRetry();
    } else {
      window.location.reload();
    }
  };

  return (
    <div className="py-f6 mx-auto max-w-lg">
      <EmptyState
        title={nl.errors.title}
        description={nl.errors.text}
        actionLabel={nl.common.retry}
        onAction={handleRetry}
      />
    </div>
  );
}
