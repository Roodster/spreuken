import type { ReactElement } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { ThemePreference } from '@/domain/progress';
import { useTheme } from '@/features/theme/useTheme';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { nl } from '@/i18n/nl';
import { CardsSection } from './CardsSection';
import { ComponentsSection } from './ComponentsSection';
import { TokenSwatchesSection } from './TokenSwatchesSection';

const HELDER_DEV_MARKER = 'HELDER_DESIGN_SYSTEM_DEV_WORKSHOP';

const THEME_OPTIONS = [
  {
    value: 'system',
    label: nl.theme.system,
    icon: <Monitor size={18} strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    value: 'light',
    label: nl.theme.light,
    icon: <Sun size={18} strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    value: 'dark',
    label: nl.theme.dark,
    icon: <Moon size={18} strokeWidth={1.75} aria-hidden="true" />,
  },
] as const;

export default function DesignPage(): ReactElement {
  const { preference, resolved, setPreference } = useTheme();
  useDocumentTitle(nl.design.title);

  return (
    <div data-workshop={HELDER_DEV_MARKER} className="flex flex-col gap-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <PageHeader
          eyebrow={nl.design.eyebrow}
          title={nl.design.title}
          subtitle={nl.design.subtitle}
        />

        <div className="flex flex-col gap-1.5">
          <p className="t-eyebrow">
            {nl.theme.heading} · {resolved}
          </p>
          <SegmentedControl<ThemePreference>
            label={nl.theme.heading}
            options={THEME_OPTIONS}
            value={preference}
            onChange={setPreference}
          />
        </div>
      </div>

      <CardsSection />
      <ComponentsSection />
      <TokenSwatchesSection />
    </div>
  );
}
