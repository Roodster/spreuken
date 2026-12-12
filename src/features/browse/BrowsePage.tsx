import type { ReactElement } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { nl } from '@/i18n/nl';

export default function BrowsePage(): ReactElement {
  useDocumentTitle(nl.nav.all);

  return <PageHeader eyebrow={nl.pages.all.eyebrow} title={nl.pages.all.title} />;
}
