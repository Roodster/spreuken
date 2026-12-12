/**
 * Minimal logging wrapper — the single permitted place for console.warn / console.error.
 */
export const logger = {
  warn(message: string, detail?: unknown): void {
    if (detail !== undefined) {
      console.warn(`[spreuken] ${message}`, detail);
    } else {
      console.warn(`[spreuken] ${message}`);
    }
  },
  error(message: string, detail?: unknown): void {
    if (detail !== undefined) {
      console.error(`[spreuken] ${message}`, detail);
    } else {
      console.error(`[spreuken] ${message}`);
    }
  },
} as const;
