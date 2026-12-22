import {
  Button,
  Citation,
  DrawerClose,
  DrawerPopup,
  DrawerRoot,
  DrawerTrigger,
  EvidenceBox,
  KeyFigure,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRoot,
  TableRow,
} from "@/components/gds";
import type { Inventory } from "@/lib/db";
import {
  EXAMPLE_BREAKDOWN_2026,
  EXAMPLE_FACTORS,
  EXAMPLE_FIGURES,
  EXAMPLE_SOURCES,
  SCOPE_LABELS,
  type Scope,
  SECTOR_DESCRIPTIONS,
  type SectorCode,
} from "@/lib/example";
import { share, tonnes } from "@/lib/format";

/**
 * One sector of an inventory in a GDS Drawer: its figure, the Prototype Lab's
 * breakdown by sub-sector and scope (2026 only), and the sources the Lab names.
 * `trigger`: the sector's name as a button (next to the form) or "Details" (in a table row).
 */
export function SectorDetails({
  inventory,
  code,
  trigger,
}: {
  inventory: Inventory;
  code: string;
  trigger: "name" | "details";
}) {
  const sector = inventory.sectors.find((s) => s.code === code);
  if (!sector) return null;
  const key = code as SectorCode;
  const breakdown = inventory.year === 2026 ? EXAMPLE_BREAKDOWN_2026[key] : undefined;
  const labFigure = EXAMPLE_FIGURES[inventory.year]?.[key];
  const sources = inventory.year === 2026 ? (EXAMPLE_SOURCES[key] ?? []) : [];
  const scopes = breakdown
    ? ([1, 2, 3] as Scope[])
        .map((scope) => ({ scope, value: breakdown.reduce((sum, row) => sum + (row.scopes[scope] ?? 0), 0) }))
        .filter((row) => row.value > 0)
    : [];

  return (
    <DrawerRoot>
      <DrawerTrigger render={<Button variant={trigger === "name" ? "secondary" : "tertiary"} size="sm" />}>
        {trigger === "name" ? (
          sector.label
        ) : (
          <>
            Details<span className="visually-hidden">{` of ${sector.label}`}</span>
          </>
        )}
      </DrawerTrigger>
      <DrawerPopup
        title={sector.label}
        description={SECTOR_DESCRIPTIONS[key]}
        footer={<DrawerClose render={<Button variant="secondary" />}>Close</DrawerClose>}
      >
        <div className="stack-lg">
          <KeyFigure
            label={`${inventory.city} ${inventory.year}`}
            value={tonnes(sector.emissions)}
            unit="t CO₂e"
            delta={`${share(sector.emissions, inventory.total)} of the total`}
            provenance={inventory.status === "ready" ? "Ready to Report" : "A draft, as last saved"}
          />

          {breakdown ? (
            <section className="stack" aria-labelledby={`breakdown-${key}`}>
              <h3 className="drawer-heading" id={`breakdown-${key}`}>
                By sub-sector, Prototype Lab example
              </h3>
              <TableRoot>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell scope="col">Sub-sector</TableHeaderCell>
                    <TableHeaderCell scope="col" numeric>
                      t CO₂e
                    </TableHeaderCell>
                    <TableHeaderCell scope="col" numeric>
                      Share
                    </TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {breakdown.map((row) => {
                    const value = Object.values(row.scopes).reduce((sum, part) => sum + (part ?? 0), 0);
                    return (
                      <TableRow key={row.label}>
                        <TableCell>{row.label}</TableCell>
                        <TableCell numeric>{tonnes(value)}</TableCell>
                        <TableCell numeric>{share(value, labFigure ?? 0)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </TableRoot>
              <dl className="summary">
                {scopes.map(({ scope, value }) => (
                  <div key={scope}>
                    <dt>{SCOPE_LABELS[scope]}</dt>
                    <dd>{tonnes(value)} t CO₂e</dd>
                  </div>
                ))}
              </dl>
              <p className="card-note">
                The Lab’s breakdown of its own 2026 figure, {tonnes(labFigure ?? 0)} t CO₂e.
                {labFigure !== sector.emissions
                  ? " This inventory’s figure is different, so the breakdown doesn’t add up to it."
                  : ""}
              </p>
            </section>
          ) : (
            <p className="card-note">The Prototype Lab has no breakdown by sub-sector for {inventory.year}.</p>
          )}

          <section className="stack" aria-labelledby={`sources-${key}`}>
            <h3 className="drawer-heading" id={`sources-${key}`}>
              Sources
            </h3>
            {sources.length > 0 ? (
              <EvidenceBox label="Documents" note={`Emission factors: ${EXAMPLE_FACTORS}`}>
                {sources.map((source) => (
                  <Citation key={source} label={source} />
                ))}
              </EvidenceBox>
            ) : (
              <EvidenceBox noEvidence="No source in the example data" />
            )}
          </section>
        </div>
      </DrawerPopup>
    </DrawerRoot>
  );
}
