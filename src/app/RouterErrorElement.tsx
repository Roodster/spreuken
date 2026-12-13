import { useEffect, type ReactElement } from 'react';
import { useRouteError } from 'react-router';
import { logger } from '@/lib/logger';
import { RouteErrorBoundary } from './RouteErrorBoundary';

/**
 * React Router `errorElement` wrapper that logs unexpected route errors before rendering
 * the shared RouteErrorBoundary fallback UI.
 */
export function RouterErrorElement(): ReactElement {
  const routeError = useRouteError();

  useEffect(() => {
    if (routeError !== undefined) {
      logger.error('Unhandled route error', routeError);
    }
  }, [routeError]);

  return <RouteErrorBoundary />;
}
