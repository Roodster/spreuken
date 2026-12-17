import { useState, type ReactElement } from 'react';
import { ChevronRight, Heart } from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Divider } from '@/components/ui/Divider';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { RegionBadge } from '@/components/ui/RegionBadge';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { StreakBadge } from '@/components/ui/StreakBadge';
import { Surface } from '@/components/ui/Surface';
import { TextField } from '@/components/ui/TextField';
import { Toast } from '@/components/ui/Toast';
import { ToggleChip } from '@/components/ui/ToggleChip';
import { TypeBadge } from '@/components/ui/TypeBadge';
import { Wordmark } from '@/components/ui/Wordmark';
import { DailyNavigator } from '@/features/today/DailyNavigator';
import { nl } from '@/i18n/nl';

const COUNT_OPTIONS = [
  { value: '5', label: '5' },
  { value: '10', label: '10' },
  { value: '20', label: '20' },
  { value: 'all', label: 'Alle' },
] as const;

export function ComponentsSection(): ReactElement {
  const [chipSelected, setChipSelected] = useState(true);
  const [countValue, setCountValue] = useState<'5' | '10' | '20' | 'all'>('10');
  const [searchValue, setSearchValue] = useState('kat');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);

  return (
    <section className="flex flex-col gap-4">
      <h2 className="t-heading text-text">{nl.design.sections.components}</h2>

      <Surface variant="elevated" className="rounded-card flex flex-col gap-6 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Primair</Button>
          <Button
            variant="primary"
            size="lg"
            iconEnd={<ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />}
          >
            Groot
          </Button>
          <Button variant="secondary">Secundair</Button>
          <Button variant="ghost">Tekstknop</Button>
          <Button variant="danger">Gevaar</Button>
          <Button variant="primary" loading>
            Laden
          </Button>
          <Button variant="secondary" disabled>
            Uitgeschakeld
          </Button>
          <IconButton label="Favoriet" variant="secondary">
            <Heart
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
              className="fill-warm text-warm"
            />
          </IconButton>
          <IconButton label="Favoriet ghost" variant="ghost">
            <Heart size={18} strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ToggleChip pressed={chipSelected} onPressedChange={setChipSelected}>
            {nl.phraseType.proverb.plural}
          </ToggleChip>
          <ToggleChip
            pressed={!chipSelected}
            onPressedChange={() => setChipSelected(!chipSelected)}
          >
            {nl.phraseType.idiom.plural}
          </ToggleChip>
          <SegmentedControl
            label="Aantal spreuken"
            options={COUNT_OPTIONS}
            value={countValue}
            onChange={setCountValue}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField
            type="search"
            label="Zoeken in bibliotheek"
            hint="Zoek op spreuk of betekenis"
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
            onClear={() => setSearchValue('')}
          />
          <TextField
            label="Veld met foutmelding"
            value="Ongeldige invoer"
            onChange={() => undefined}
            error="Dit veld voldoet niet aan de vereisten."
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <TypeBadge type="proverb" />
          <TypeBadge type="saying" />
          <TypeBadge type="idiom" />
          <RegionBadge region="nl" />
          <RegionBadge region="be" />
          <StreakBadge days={7} />
          <BrandMark size="sm" />
          <BrandMark size="md" />
          <BrandMark size="lg" />
          <Wordmark size="sm" />
          <Wordmark size="md" />
        </div>

        <Divider />

        <div className="flex flex-col gap-3">
          <p className="t-eyebrow">{nl.today.historyNav}</p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <DailyNavigator
              label={`${nl.today.historyNav} (${nl.today.title})`}
              isToday
              canGoNext={false}
              centerLabel="Vandaag · 13 dec"
              onPrevious={() => undefined}
              onNext={() => undefined}
              onReturnToToday={() => undefined}
            />
            <DailyNavigator
              label={`${nl.today.historyNav} (${nl.today.yesterday})`}
              isToday={false}
              canGoNext
              centerLabel={nl.today.yesterday}
              onPrevious={() => undefined}
              onNext={() => undefined}
              onReturnToToday={() => undefined}
            />
          </div>
        </div>

        <Divider />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <ProgressBar value={7} max={12} label="Gekende spreuken" valueText="7 / 12" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <StatusMessage tone="info" message="Informatieve melding op een helder oppervlak." />
          <StatusMessage tone="success" message="Spreuk gemarkeerd als gekend." />
          <StatusMessage tone="error" message="Verbinding mislukt. Probeer het opnieuw." />
        </div>

        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setDialogOpen(true)}>
            {nl.design.openDialog}
          </Button>
          <Button variant="secondary" onClick={() => setToastOpen(true)}>
            {nl.design.showToast}
          </Button>
        </div>

        <Surface variant="subtle" className="p-4">
          <p className="t-eyebrow">Surface · subtle</p>
          <p className="t-reading text-text mt-2">
            Subtiel tonaal vlak met haarlijnrand voor rustige hiërarchie.
          </p>
        </Surface>

        <EmptyState
          title="Nog geen favorieten"
          description="Tik op het hartje bij een spreuk om deze hier terug te vinden."
          actionLabel="Bekijk alle spreuken"
          onAction={() => setToastOpen(true)}
        />
      </Surface>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} title="Voorbeelddialoog">
        <p className="t-ui text-text-muted">
          Deze dialoog gebruikt het native &lt;dialog&gt;-element met focustrap en
          Escape-ondersteuning.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDialogOpen(false)}>
            {nl.common.cancel}
          </Button>
          <Button variant="primary" onClick={() => setDialogOpen(false)}>
            {nl.common.confirm}
          </Button>
        </div>
      </Dialog>

      <Toast
        open={toastOpen}
        tone="success"
        message="Opgeslagen in het ontwerpsysteem."
        onDismiss={() => setToastOpen(false)}
      />
    </section>
  );
}
