import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import { InMemoryProgressRepository } from '@/data/memory/InMemoryProgressRepository';
import { nl } from '@/i18n/nl';
import { App } from './App';

describe('App', () => {
  it('mounts Providers, AppShell navigation, and Today route heading', async () => {
    render(
      <App
        services={{
          clock: () => new Date(2026, 5, 15, 10, 0, 0),
          createProgressRepository: () => new InMemoryProgressRepository(),
          createAuthService: () => new InMemoryAuthService(),
          createRemoteProgressRepository: () => null,
        }}
      />,
    );

    expect(await screen.findByRole('button', { name: nl.card.flipLabel })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: nl.today.title })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: nl.nav.label })).toBeInTheDocument();
  });
});
