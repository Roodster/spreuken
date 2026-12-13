/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  readonly VITE_BACKEND?: 'local' | 'firebase';
  readonly VITE_AUTH_MODE?: 'auto' | 'mock' | 'disabled';
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  readonly VITE_FIREBASE_USE_EMULATOR?: 'true' | 'false';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
