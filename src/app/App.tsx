import { useState, type ReactElement } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { env } from '@/config/env';
import { Providers } from './Providers';
import { createAppRoutes } from './router';
import { createServices, type Services } from './services';

export interface AppProps {
  readonly services?: Services;
}

export function App({ services }: AppProps): ReactElement {
  const [resolvedServices] = useState<Services>(() => services ?? createServices(env));
  const [router] = useState(() => createBrowserRouter(createAppRoutes()));

  return (
    <Providers services={resolvedServices}>
      <RouterProvider router={router} />
    </Providers>
  );
}
