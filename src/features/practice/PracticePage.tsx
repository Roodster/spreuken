import type { ReactElement } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { nl } from '@/i18n/nl';

export default function PracticePage(): ReactElement {
  useDocumentTitle(nl.nav.practice);

  return <PageHeader eyebrow={nl.pages.practice.eyebrow} title={nl.pages.practice.title} />;
}
