import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { nl } from '@/i18n/nl';
import { App } from './App';

describe('App', () => {
  it('mounts the ThemeProvider, AppShell navigation, and Today route heading', async () => {
    render(<App />);

    expect(
      await screen.findByRole('heading', { level: 1, name: nl.pages.today.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: nl.nav.label })).toBeInTheDocument();
  });
});
