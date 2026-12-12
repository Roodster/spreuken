import type { ReactElement } from 'react';

export function App(): ReactElement {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-6 py-12 text-center text-slate-900">
      <h1 className="text-4xl font-bold tracking-tight">Spreuken</h1>
      <p className="mt-3 max-w-md text-base text-slate-600">
        Leer Nederlandse spreekwoorden, gezegden en uitdrukkingen.
      </p>
    </main>
  );
}
