'use client';

import { Badge, Button, Dialog, KeyFigure, MissingValue, TextField } from '@open-earth-foundation/gds-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { makeReady, saveInventory } from '@/app/actions';
import { signedTonnes, tonnes } from '@/lib/format';
import { Help } from './help';

interface Sector {
  code: string;
  label: string;
  emissions: number;
}

/** Whole tonnes, 0 or more, as the server accepts them ("190 000" and "190,000" too). Null if not. */
function figure(text: string): number | null {
  const plain = text.replace(/[\s,]/g, '');
  return /^\d{1,12}$/.test(plain) ? Number(plain) : null;
}

/**
 * A draft inventory's figures. The total adds up as you type and a badge says
 * when there are unsaved changes (local state only: nothing is saved until
 * Save draft). Mark Ready to Report asks first, in a GDS Dialog, because it
 * locks the inventory and sends it to the data warehouse.
 */
export function InventoryForm({
  id,
  city,
  year,
  sectors,
  labFigures,
  details,
}: {
  id: string;
  city: string;
  year: number;
  sectors: Sector[];
  /** The Prototype Lab's figure for each sector that year, when it has one. */
  labFigures?: Record<string, number>;
  /** Buttons that open each sector's details. */
  details: ReactNode;
}) {
  const formId = `inventory-${year}-form`;
  const form = useRef<HTMLFormElement>(null);
  const saved = Object.fromEntries(sectors.map((sector) => [sector.code, sector.emissions]));
  const [figures, setFigures] = useState<Record<string, number | null>>(saved);

  // Read the fields again: after typing, after a reset, and when the saved figures change.
  const recompute = () => {
    if (!form.current) return;
    const data = new FormData(form.current);
    setFigures(Object.fromEntries(sectors.map((sector) => [sector.code, figure(String(data.get(sector.code) ?? ''))])));
  };
  const savedKey = JSON.stringify(saved);
  useEffect(recompute, [savedKey]);

  const valid = Object.values(figures).every((value) => value !== null);
  const total = valid ? Object.values(figures).reduce<number>((sum, value) => sum + (value ?? 0), 0) : null;
  const savedTotal = sectors.reduce((sum, sector) => sum + sector.emissions, 0);
  const unsaved = sectors.some((sector) => figures[sector.code] !== sector.emissions);
  const difference = total === null ? 0 : total - savedTotal;

  return (
    <form
      ref={form}
      id={formId}
      className="form"
      onInput={recompute}
      // React resets a form after its action; the fields change after the event.
      onReset={() => setTimeout(recompute)}
    >
      <input type="hidden" name="id" value={id} />

      <KeyFigure
        label="Total emissions"
        value={total === null ? <MissingValue reason="pending">check the figures</MissingValue> : tonnes(total)}
        unit={total === null ? undefined : 't CO₂e'}
        delta={difference !== 0 ? `${signedTonnes(difference)} t CO₂e on the saved draft` : undefined}
        deltaTone={difference < 0 ? 'good' : difference > 0 ? 'bad' : 'neutral'}
        provenance="Adds up as you type. Nothing is saved until you choose Save draft."
      />

      <div className="figures">
        {sectors.map((sector) => (
          <TextField
            key={sector.code}
            label={sector.label}
            name={sector.code}
            defaultValue={String(sector.emissions)}
            inputMode="numeric"
            pattern="[0-9 ,]*"
            required
            suffix="t CO₂e"
            description={
              labFigures?.[sector.code] !== undefined
                ? `Prototype Lab example: ${tonnes(labFigures[sector.code])}`
                : undefined
            }
          />
        ))}
      </div>

      <div className="sector-links">
        <span className="sector-links__label" id={`${formId}-details`}>
          Sector details
        </span>
        <div className="actions" role="group" aria-labelledby={`${formId}-details`}>
          {details}
        </div>
      </div>

      <Actions
        formId={formId}
        city={city}
        year={year}
        sectors={sectors}
        figures={figures}
        total={total}
        unsaved={unsaved}
        form={form}
      />
    </form>
  );
}

/** Inside the form, so useFormStatus sees its actions (the Dialog's button too: a portal keeps React's tree). */
function Actions({
  formId,
  city,
  year,
  sectors,
  figures,
  total,
  unsaved,
  form,
}: {
  formId: string;
  city: string;
  year: number;
  sectors: Sector[];
  figures: Record<string, number | null>;
  total: number | null;
  unsaved: boolean;
  form: React.RefObject<HTMLFormElement | null>;
}) {
  const { pending } = useFormStatus();
  const [confirming, setConfirming] = useState(false);
  const wasPending = useRef(false);

  // When the action ends and the inventory is still a draft (a refusal), close the Dialog.
  useEffect(() => {
    if (wasPending.current && !pending) setConfirming(false);
    wasPending.current = pending;
  }, [pending]);

  return (
    <>
      <p className="muted">
        Ready to Report locks the inventory and sends it to the Digital Service data warehouse, where Report reads it.
      </p>
      <div className="actions actions--form">
        {unsaved ? (
          <Badge kind="warning" dot>
            Unsaved changes
          </Badge>
        ) : null}
        <Button type="submit" variant="secondary" formAction={saveInventory} disabled={pending}>
          Save draft
        </Button>
        <Dialog.Root open={confirming} onOpenChange={setConfirming}>
          <Button
            type="button"
            disabled={pending}
            onClick={() => {
              // The browser's own checks first: a figure it can't read never gets as far as the question.
              if (form.current?.reportValidity()) setConfirming(true);
            }}
          >
            Mark Ready to Report
          </Button>
          <Dialog.Popup
            title={`Mark ${city} ${year} inventory Ready to Report?`}
            description="It is locked after this: no one can change its figures. The Digital Service data warehouse gets its year, city, total and each sector."
            footer={
              <>
                <Dialog.Close render={<Button variant="secondary" />}>Cancel</Dialog.Close>
                <Button type="submit" form={formId} formAction={makeReady} disabled={pending}>
                  Mark Ready to Report
                </Button>
              </>
            }
          >
            <dl className="summary">
              {sectors.map((sector) => (
                <div key={sector.code}>
                  <dt>{sector.label}</dt>
                  <dd>{figures[sector.code] === null ? '–' : `${tonnes(figures[sector.code]!)} t CO₂e`}</dd>
                </div>
              ))}
              <div className="summary__total">
                <dt>Total</dt>
                <dd>{total === null ? '–' : `${tonnes(total)} t CO₂e`}</dd>
              </div>
            </dl>
          </Dialog.Popup>
        </Dialog.Root>
        <Help label="About Ready to Report">
          Ready to Report locks the inventory. At that moment the app writes down the values its contract with the data
          warehouse lists, and the warehouse reads them through the app’s API.
        </Help>
      </div>
    </>
  );
}
