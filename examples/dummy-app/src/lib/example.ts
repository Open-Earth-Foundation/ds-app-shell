// EXAMPLE DATA. Riverton is a simulated city: these figures come from the
// Prototype Lab (gcom-ds-prototype-lab data/points.json, source "Michael v3").
// Nothing here is real.

export const EXAMPLE_CITY = "Riverton";

/** The sectors the example inventory has, in the Lab's order. Amounts are t CO2e. */
export const SECTORS = [
  { code: "sta", label: "Stationary energy" },
  { code: "tra", label: "Transportation" },
  { code: "was", label: "Waste" },
] as const;

export type SectorCode = (typeof SECTORS)[number]["code"];

/** The Lab's figures by year (INV.<year>.sector.<code>). */
export const EXAMPLE_FIGURES: Record<number, Record<SectorCode, number>> = {
  2026: { sta: 811_700, tra: 466_300, was: 199_300 },
  2025: { sta: 836_100, tra: 471_000, was: 207_300 },
};

/** The year "Start with the example inventory" creates. */
export const EXAMPLE_YEAR = 2026;
