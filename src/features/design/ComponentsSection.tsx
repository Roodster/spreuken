import { useState, type ReactElement } from 'react';
import { ChevronRight, Heart } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Keystone } from '@/components/ui/Keystone';
import { Ornament } from '@/components/ui/Ornament';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { Surface } from '@/components/ui/Surface';
import { TextField } from '@/components/ui/TextField';
import { Toast } from '@/components/ui/Toast';
import { ToggleChip } from '@/components/ui/ToggleChip';
import { Wordmark } from '@/components/ui/Wordmark';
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
    <section className="gap-f4 flex flex-col">
      <h2 className="t-heading text-ink">{nl.design.sections.components}</h2>

      <Surface variant="raised" className="gap-f5 p-f5 flex flex-col">
        <div className="gap-f3 flex flex-wrap items-center">
          <Button variant="primary">Primair</Button>
          <Button
            variant="primary"
            size="lg"
            iconEnd={<ChevronRight size={20} strokeWidth={1.5} aria-hidden="true" />}
          >
            Groot
          </Button>
          <Button variant="secondary">Secundair</Button>
          <Button variant="ghost">Tekstknop</Button>
          <Button variant="primary" loading>
            Laden
          </Button>
          <Button variant="secondary" disabled>
            Uitgeschakeld
          </Button>
          <IconButton label="Favoriet" variant="secondary">
            <Heart size={20} strokeWidth={1.5} aria-hidden="true" className="text-sanguine" />
          </IconButton>
          <IconButton label="Favoriet ghost" variant="ghost">
            <Heart size={20} strokeWidth={1.5} aria-hidden="true" />
          </IconButton>
        </div>

        <div className="gap-f3 flex flex-wrap items-center">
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

        <div className="gap-f4 grid grid-cols-1 md:grid-cols-2">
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

        <div className="gap-f3 flex flex-wrap items-center">
          <Keystone type="proverb" />
          <Keystone type="saying" />
          <Keystone type="idiom" />
          <Wordmark size="sm" />
          <Wordmark size="md" />
        </div>

        <Ornament />

        <div className="gap-f4 grid grid-cols-1 md:grid-cols-2">
          <ProgressBar value={7} max={12} label="Gekende spreuken" valueText="7 / 12" />
          <div className="gap-f2 flex flex-col">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>

        <div className="gap-f3 flex flex-col">
          <StatusMessage tone="info" message="Informatieve melding op verhoogd marmer." />
          <StatusMessage tone="success" message="Spreuk gemarkeerd als gekend." />
          <StatusMessage tone="error" message="Verbinding mislukt. Probeer het opnieuw." />
        </div>

        <div className="gap-f3 flex flex-wrap">
          <Button variant="secondary" onClick={() => setDialogOpen(true)}>
            {nl.design.openDialog}
          </Button>
          <Button variant="secondary" onClick={() => setToastOpen(true)}>
            {nl.design.showToast}
          </Button>
        </div>

        <Surface variant="paper" className="p-f4">
          <p className="t-inscription text-sanguine">Surface · paper</p>
          <p className="t-reading mt-f2 text-paper-ink">
            IJzergalinkt op warm tekenpapier voor betekenis en voorbeeld.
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
        <p className="t-ui text-ink-muted">
          Deze dialoog gebruikt het native &lt;dialog&gt;-element met focustrap en
          Escape-ondersteuning.
        </p>
        <div className="mt-f4 gap-f2 flex justify-end">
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
        message="Opgeslagen in de werkplaats."
        onDismiss={() => setToastOpen(false)}
      />
    </section>
  );
}
