import { useEffect } from 'react';
import { nl } from '@/i18n/nl';

/**
 * Sets the browser document title to "<pageTitle> · Spreuken".
 */
export function useDocumentTitle(pageTitle: string): void {
  useEffect(() => {
    document.title = `${pageTitle} · ${nl.app.name}`;
  }, [pageTitle]);
}
