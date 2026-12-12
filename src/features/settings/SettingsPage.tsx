import type { ReactElement } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { nl } from '@/i18n/nl';

export default function SettingsPage(): ReactElement {
  useDocumentTitle(nl.nav.settings);

  return <PageHeader eyebrow={nl.pages.settings.eyebrow} title={nl.pages.settings.title} />;
}
