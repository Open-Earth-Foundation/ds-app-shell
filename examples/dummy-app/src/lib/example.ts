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

// Everything below is also the Prototype Lab's, word for word where it is text.
// It is context the app shows next to a person's own inventories; it never
// changes when they change a figure.

/** What each sector covers (Lab, modules/inventory/v9). */
export const SECTOR_DESCRIPTIONS: Record<SectorCode, string> = {
  sta: "Emissions from burning fuel in buildings and facilities, and from the grid electricity they use.",
  tra: "Emissions from moving people and goods by road, rail, water, air and off-road.",
  was: "Emissions from disposing of and treating solid waste and wastewater.",
};

export type Scope = 1 | 2 | 3;

/** Scope names as the Lab's Report writes them. */
export const SCOPE_LABELS: Record<Scope, string> = {
  1: "Scope 1 (direct)",
  2: "Scope 2 (grid-supplied)",
  3: "Scope 3 (outside the boundary)",
};

/**
 * The Lab's 2026 figures by sub-sector and scope (data/points.json,
 * INV.2026.<sector>.<sub-sector>.scope<n>). Each sector adds up to EXAMPLE_FIGURES[2026].
 */
export const EXAMPLE_BREAKDOWN_2026: Record<SectorCode, { label: string; scopes: Partial<Record<Scope, number>> }[]> = {
  sta: [
    { label: "Residential buildings", scopes: { 1: 214_000, 2: 141_500 } },
    { label: "Commercial & institutional buildings", scopes: { 1: 118_600, 2: 113_300 } },
    { label: "Industrial buildings & facilities", scopes: { 1: 121_700, 2: 46_600 } },
    { label: "Agriculture", scopes: { 1: 9_800, 2: 2_800 } },
    { label: "Fugitive emissions", scopes: { 1: 43_400 } },
  ],
  tra: [
    { label: "On-road", scopes: { 1: 391_200, 2: 3_800 } },
    { label: "Railways", scopes: { 1: 6_100, 2: 9_900 } },
    { label: "Waterborne navigation", scopes: { 1: 13_100 } },
    { label: "Aviation", scopes: { 1: 39_700 } },
    { label: "Off-road", scopes: { 1: 2_500 } },
  ],
  was: [
    { label: "Solid waste disposal", scopes: { 1: 88_200, 3: 41_300 } },
    { label: "Biological treatment", scopes: { 1: 12_600, 3: 3_200 } },
    { label: "Incineration & open burning", scopes: { 1: 8_100 } },
    { label: "Wastewater", scopes: { 1: 42_100, 3: 3_800 } },
  ],
};

/** Riverton's total by year in the Lab (INV.<year>.total). The Lab simulates 2024 and 2025. */
export const EXAMPLE_TREND: { year: number; total: number }[] = [
  { year: 2024, total: 1_542_900 },
  { year: 2025, total: 1_514_400 },
  { year: 2026, total: 1_477_300 },
];

/** Riverton's example climate plan (Lab, modules/monitor/v2 and modules/report/v1). */
export const EXAMPLE_PLAN = {
  name: "Riverton Climate Action Plan 2024–2035",
  baseYear: 2019,
  baseYearEmissions: 1_690_000,
  /** The page Report cites for the base year. */
  baseYearPage: 12,
  target2030: 1_183_000,
  target2035: 760_500,
} as const;

/** CITY.population in the Lab. */
export const EXAMPLE_POPULATION = { year: 2026, people: 342_000, source: "Meridia Statistics, 2026 estimate" } as const;

/** The documents the Lab's 2026 activity data names, by sector. The Lab names none for transportation or waste. */
export const EXAMPLE_SOURCES: Record<SectorCode, string[]> = {
  sta: [
    "Riverton Gas, residential sales 2026 (preliminary)",
    "Riverton Gas, commercial sales 2026",
    "Riverton Gas, industrial sales 2026",
    "Riverton Power, metered sales 2026",
    "Meridia Energy Agency, fuel statistics 2026",
    "Riverton Gas, leakage report 2026",
  ],
  tra: [],
  was: [],
};

/** The emission factors behind the Lab's stationary energy figures. */
export const EXAMPLE_FACTORS =
  "IPCC 2006 defaults for natural gas, heating oil, LPG and diesel oil; the Riverton grid factor 2026; the GWP of methane from IPCC AR5.";

/** Values that aren't there, and why, as the Lab records them (inventory/v9, report/v1). */
export const EXAMPLE_MISSING: {
  sector: string;
  what: string;
  reason: "not-occurring" | "not-estimated";
  why: string;
  source?: string;
}[] = [
  {
    sector: "Stationary energy",
    what: "Coal, residential buildings",
    reason: "not-occurring",
    why: "None burned in homes",
    source: "Riverton city energy plan 2024",
  },
  {
    sector: "Stationary energy",
    what: "Coal, commercial & institutional buildings",
    reason: "not-occurring",
    why: "No coal boilers in commercial buildings",
    source: "Riverton city energy plan 2024",
  },
  {
    sector: "Stationary energy",
    what: "Oil and gas extraction, fugitive emissions",
    reason: "not-estimated",
    why: "No oil & gas extraction data",
  },
  {
    sector: "Industrial processes and product use (IPPU)",
    what: "The whole sector, optional at GPC BASIC",
    reason: "not-estimated",
    why: "No significant industrial process emissions estimated.",
  },
  {
    sector: "Agriculture, forestry and other land use (AFOLU)",
    what: "The whole sector, optional at GPC BASIC",
    reason: "not-estimated",
    why: "To be assessed in the next inventory.",
  },
];

/** About the 2026 inventory, as the Lab holds it (data/context.json). */
export const EXAMPLE_INVENTORY_DETAILS: [string, string][] = [
  ["Accounting year", "1 Jan – 31 Dec 2026"],
  ["Boundary", "Same as the city boundary"],
  ["Methodology", "GPC · BASIC level"],
  ["GWP values", "IPCC AR5 (100-year)"],
  ["Gases", "CO₂, CH₄, N₂O"],
  ["Population in the inventory year", "342,000"],
  ["Level of confidence", "Medium"],
];
