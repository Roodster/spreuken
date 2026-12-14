import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ENV_LOCAL_PATH = path.resolve(import.meta.dirname, '../.env.local');
const HOSTNAME_REGEX = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
const FIREBASE_WEB_APP_ID_REGEX = /^1:[^:\s]+:web:[^:\s]+$/;
const PLACEHOLDER_REGEX = /^(?:your[-_]|<.*>|changeme|placeholder|example)/i;

const REQUIRED_FIREBASE_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

interface CheckItem {
  readonly label: string;
  readonly passed: boolean;
  readonly detail: string;
}

function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseDotEnv(content: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('#')) {
      continue;
    }
    const separatorIndex = line.indexOf('=');
    if (separatorIndex <= 0) {
      continue;
    }
    const key = line.slice(0, separatorIndex).trim();
    const rawValue = line.slice(separatorIndex + 1);
    result[key] = stripQuotes(rawValue);
  }
  return result;
}

function maskValue(value: string): string {
  if (value.length <= 6) {
    return '***';
  }
  return `${value.slice(0, 4)}…${value.slice(-2)}`;
}

function isPlaceholder(value: string): boolean {
  return PLACEHOLDER_REGEX.test(value.trim());
}

function runChecks(envMap: Record<string, string>): readonly CheckItem[] {
  const items: CheckItem[] = [];

  const backend = envMap.VITE_BACKEND ?? '';
  items.push({
    label: 'VITE_BACKEND',
    passed: backend === 'firebase',
    detail:
      backend === 'firebase'
        ? 'firebase'
        : `expected "firebase", found ${backend ? `"${backend}"` : '(unset)'}`,
  });

  const authMode = envMap.VITE_AUTH_MODE ?? 'auto';
  items.push({
    label: 'VITE_AUTH_MODE',
    passed: authMode !== 'mock',
    detail: authMode !== 'mock' ? authMode : '"mock" is not allowed with VITE_BACKEND=firebase',
  });

  for (const key of REQUIRED_FIREBASE_KEYS) {
    const value = envMap[key] ?? '';
    const nonEmpty = value.length > 0;
    const notPlaceholder = nonEmpty && !isPlaceholder(value);

    if (!nonEmpty) {
      items.push({ label: key, passed: false, detail: 'missing or empty' });
      continue;
    }
    if (!notPlaceholder) {
      items.push({
        label: key,
        passed: false,
        detail: `looks like a placeholder (${maskValue(value)})`,
      });
      continue;
    }

    if (key === 'VITE_FIREBASE_AUTH_DOMAIN' && !HOSTNAME_REGEX.test(value)) {
      items.push({
        label: key,
        passed: false,
        detail: `invalid hostname shape (${maskValue(value)})`,
      });
      continue;
    }

    if (key === 'VITE_FIREBASE_APP_ID' && !FIREBASE_WEB_APP_ID_REGEX.test(value)) {
      items.push({
        label: key,
        passed: false,
        detail: `expected Firebase web app ID shape 1:...:web:... (${maskValue(value)})`,
      });
      continue;
    }

    items.push({
      label: key,
      passed: true,
      detail: maskValue(value),
    });
  }

  return items;
}

function main(): void {
  if (!existsSync(ENV_LOCAL_PATH)) {
    console.error('[FAIL] .env.local not found in repository root.');
    console.error('       Create .env.local from .env.example with your Firebase Spark config.');
    process.exit(1);
  }

  const content = readFileSync(ENV_LOCAL_PATH, 'utf8');
  const envMap = parseDotEnv(content);
  const checks = runChecks(envMap);

  let allPassed = true;
  for (const check of checks) {
    const prefix = check.passed ? '[PASS]' : '[FAIL]';
    console.log(`${prefix} ${check.label}: ${check.detail}`);
    if (!check.passed) {
      allPassed = false;
    }
  }

  if (!allPassed) {
    console.error(
      '\nFirebase configuration check failed. See docs/firebase-setup.md for setup steps.',
    );
    process.exit(1);
  }

  console.log('\nFirebase configuration looks valid (values masked).');
}

main();
