// The contracts this warehouse can read into staging. A snapshot under any
// other contract stays in raw, untouched, until someone adds its mapping here.

export interface InventoryRow {
  city: string;
  year: number;
  total: number;
  stationaryEnergy: number | null;
  transportation: number | null;
  waste: number | null;
}

const number = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/** contract dummy-to-warehouse → staging.inventory. Null when a required value is missing. */
export function inventoryRow(values: Record<string, unknown>): InventoryRow | null {
  const city = typeof values["INV-CITY"] === "string" ? values["INV-CITY"] : null;
  const year = number(values["INV-YEAR"]);
  const total = number(values["INV-TOTAL"]);
  if (!city || year === null || !Number.isInteger(year) || total === null) return null;
  return {
    city,
    year,
    total,
    stationaryEnergy: number(values["INV-STA"]),
    transportation: number(values["INV-TRA"]),
    waste: number(values["INV-WAS"]),
  };
}

export const STAGED_CONTRACTS = new Set(["dummy-to-warehouse"]);
