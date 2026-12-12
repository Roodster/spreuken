import { useState, type ReactElement } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { ThemeProvider } from '@/features/theme/ThemeProvider';
import { createAppRoutes } from './router';

export function App(): ReactElement {
  const [router] = useState(() => createBrowserRouter(createAppRoutes()));

  return (
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  );
}
