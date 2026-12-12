import axe from 'axe-core';
import { expect } from 'vitest';

/**
 * Runs axe-core accessibility checks against a rendered DOM container and asserts zero violations.
 * Color contrast is disabled here because jsdom does not compute styles; tokens.contrast.test.ts verifies all contrast pairs.
 */
export async function expectNoAxeViolations(container: HTMLElement): Promise<void> {
  const results = await axe.run(container, {
    rules: {
      'color-contrast': { enabled: false },
    },
  });

  const formatted = results.violations.map(
    (violation) =>
      `${violation.id} (${violation.impact ?? 'unknown'}): ${violation.help} [${violation.nodes
        .map((node) => node.target.join(' '))
        .join(', ')}]`,
  );

  expect(formatted, formatted.join('\n')).toEqual([]);
}
