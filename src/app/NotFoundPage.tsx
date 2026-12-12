import type { ReactElement } from 'react';
import { useNavigate } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { nl } from '@/i18n/nl';

export default function NotFoundPage(): ReactElement {
  const navigate = useNavigate();
  useDocumentTitle(nl.pages.notFound.title);

  return (
    <div className="gap-f5 flex flex-col">
      <PageHeader eyebrow={nl.pages.notFound.eyebrow} title={nl.pages.notFound.title} />
      <EmptyState
        title={nl.pages.notFound.title}
        description={nl.pages.notFound.description}
        actionLabel={nl.pages.notFound.backToToday}
        onAction={() => {
          void navigate('/');
        }}
      />
    </div>
  );
}
