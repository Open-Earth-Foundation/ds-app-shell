'use client';

import { Button, InfoIcon, Tooltip } from '@open-earth-foundation/gds-react';
import { useId } from 'react';

/**
 * A small "i" button with a GDS Tooltip, for help that is nice to have, never
 * needed to act. The same text is the button's description, so screen reader
 * users hear it without hovering.
 */
export function Help({ label, children }: { label: string; children: string }) {
  const id = useId();
  return (
    <>
      <Tooltip content={children}>
        <Button variant="tertiary" size="sm" iconOnly aria-label={label} aria-describedby={id}>
          <InfoIcon />
        </Button>
      </Tooltip>
      <span id={id} className="visually-hidden">
        {children}
      </span>
    </>
  );
}
