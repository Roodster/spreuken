import type { ReactElement } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { nl } from '@/i18n/nl';

export default function TodayPage(): ReactElement {
  useDocumentTitle(nl.nav.today);

  return <PageHeader eyebrow={nl.pages.today.eyebrow} title={nl.pages.today.title} />;
}
