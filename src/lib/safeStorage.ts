/**
 * Safely reads a value from localStorage, returning null if unavailable or blocked.
 */
export function getStorageItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Safely writes a value to localStorage, returning false if unavailable or quota-exceeded.
 */
export function setStorageItem(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely removes a value from localStorage, returning false if unavailable.
 */
export function removeStorageItem(key: string): boolean {
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely reads a value from sessionStorage, returning null if unavailable or blocked.
 */
export function getSessionStorageItem(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Safely writes a value to sessionStorage, returning false if unavailable or quota-exceeded.
 */
export function setSessionStorageItem(key: string, value: string): boolean {
  try {
    window.sessionStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely removes a value from sessionStorage, returning false if unavailable.
 */
export function removeSessionStorageItem(key: string): boolean {
  try {
    window.sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
