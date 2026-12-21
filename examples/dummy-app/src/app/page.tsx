import Link from "next/link";
import { AppTabs } from "@/components/app-tabs";
import { SectorChartCard, TrendChartCard } from "@/components/charts";
import { EvidenceUpload } from "@/components/evidence-upload";
import {
  Alert,
  Badge,
  Button,
  Card,
  Citation,
  EmptyState,
  EvidenceBox,
  KeyFigure,
  MissingValue,
  PageHeader,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRoot,
  TableRow,
} from "@/components/gds";
import { Help } from "@/components/help";
import { InventoryForm } from "@/components/inventory-form";
import { SectorDetails } from "@/components/sector-details";
import { SettingsPanel } from "@/components/settings-panel";
import { APP } from "@/ds-app";
import { CONTRACT } from "@/lib/contract";
import { type Inventory, listInventories } from "@/lib/db";
import { ds } from "@/lib/ds";
import {
  EXAMPLE_CITY,
  EXAMPLE_FIGURES,
  EXAMPLE_INVENTORY_DETAILS,
  EXAMPLE_MISSING,
  EXAMPLE_PLAN,
  EXAMPLE_POPULATION,
  EXAMPLE_SOURCES,
  EXAMPLE_YEAR,
  SECTORS,
} from "@/lib/example";
import { change, day, decimal, moment, share, signedPercent, tonnes } from "@/lib/format";
import { startExample } from "./actions";

/** A discreet line, not an alert: everything in this app is example data. */
function ExampleNote() {
  return (
    <p className="example-note">
      <Badge kind="info">Example data</Badge>
      <span>{EXAMPLE_CITY} is a simulated city from the Prototype Lab. These figures aren’t real.</span>
    </p>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [viewer, params] = await Promise.all([ds.getViewer(), searchParams]);

  if (!viewer) {
    return (
      <main id="main" className="page">
        <div className="page-top">
          <PageHeader title={APP.name} subtitle={APP.tagline} />
          <ExampleNote />
        </div>
        {params.signin === "failed" ? (
          <Alert kind="critical" title="Signing in didn’t work">
            Try again. If it keeps happening, contact your Digital Service administrator.
          </Alert>
        ) : null}
        {params.signin === "cancelled" ? (
          <Alert kind="info" title="You didn’t sign in">
            Sign in below to use the app. If you can’t, contact your Digital Service administrator.
          </Alert>
        ) : null}
        <Card title="Sign in to continue">
          <p className="muted">Use your Digital Service account.</p>
          <div>
            <Button nativeButton={false} render={<a href="/auth/login?returnTo=%2F" className="button-link" role="link" />}>
              Sign in with Digital Service
            </Button>
          </div>
        </Card>
      </main>
    );
  }

  // While an OEF admin views as someone, this is that person's page, read only.
  const { user, readOnly, actor } = viewer;
  const inventories = await listInventories(user.sub);
  const latest = inventories[0];

  return (
    <main id="main" className="page">
      <div className="page-top">
        <PageHeader
          title={APP.name}
          subtitle={APP.tagline}
          actions={
            readOnly ? (
              <Badge kind="warning" dot>
                Read only
              </Badge>
            ) : undefined
          }
        />
        <ExampleNote />
      </div>

      <div className="live" aria-live="polite">
        <Outcome params={params} latest={latest} />
      </div>

      <AppTabs
        panels={{
          overview: <Overview inventories={inventories} readOnly={readOnly} />,
          inventory: <InventoryPanel inventories={inventories} readOnly={readOnly} />,
          sources: <SourcesPanel latest={latest} readOnly={readOnly} />,
          settings: <SettingsPanel />,
        }}
      />

      <Card title="How this app works in Digital Service">
        <dl className="facts">
          <dt>Signed in</dt>
          <dd>
            {actor
              ? `${actor.name ?? actor.email ?? "An OEF admin"} is viewing as ${user.name ?? user.email ?? "someone"}, read only.`
              : `With Digital Service, as ${user.name ?? user.email ?? "you"}.`}
          </dd>
          <dt>Its data</dt>
          <dd>In {APP.name}’s own database. No other app reads it.</dd>
          <dt>Data warehouse</dt>
          <dd>
            When an inventory is Ready to Report, the Digital Service data warehouse gets its year, city, total and each
            sector, as the contract <code>{CONTRACT}</code> lists them. Your home in Digital Service shows them.
          </dd>
          <dt>Design</dt>
          <dd>Built with the Digital Service design system: its components, its charts and its tokens.</dd>
        </dl>
      </Card>
    </main>
  );
}

/** At most one alert on the page: what the last action did. */
function Outcome({ params, latest }: { params: Record<string, string | undefined>; latest?: Inventory }) {
  if (params.error === "figures") {
    return (
      <Alert kind="critical" title="Nothing was saved">
        Enter each figure as a whole number of tonnes, 0 or more.
      </Alert>
    );
  }
  if (params.error === "locked") {
    return (
      <Alert kind="warning" title="Nothing was saved">
        This inventory is Ready to Report, so it is locked.
      </Alert>
    );
  }
  if (params.done === "saved") return <Alert kind="good" title="Draft saved" />;
  if (params.done === "started") {
    return (
      <Alert kind="good" title="The example inventory is ready to work on">
        Change any figure, then make it Ready to Report.
      </Alert>
    );
  }
  if (params.done === "ready" && latest) {
    return (
      <Alert kind="good" title={`${latest.city} ${latest.year} inventory is Ready to Report`}>
        {latest.sentAt
          ? "It is locked now, and the data warehouse has it. Your Digital Service home shows it."
          : "It is locked now. The data warehouse picks it up within a minute."}
      </Alert>
    );
  }
  return null;
}

function StartCard({ readOnly }: { readOnly: boolean }) {
  return (
    <Card title="Start with the example inventory" elevated>
      <div className="stack">
        <p className="muted">
          Adds {EXAMPLE_CITY}’s {EXAMPLE_YEAR} inventory as a draft, with the Prototype Lab’s example figures. You can
          change them, then make it Ready to Report.
        </p>
        {readOnly ? (
          <p className="muted">Read only while viewing as someone.</p>
        ) : (
          <form action={startExample}>
            <Button type="submit">Start with the example inventory</Button>
          </form>
        )}
      </div>
    </Card>
  );
}

/** Where an inventory stands with the data warehouse, in one sentence. */
function statusLine(inventory: Inventory, readOnly: boolean): string {
  if (inventory.status === "ready" && inventory.readyAt) {
    return (
      `Made Ready to Report on ${day(inventory.readyAt)}. ` +
      (inventory.sentAt
        ? `Sent to the data warehouse ${moment(inventory.sentAt)}.`
        : "Waiting for the data warehouse to pick it up.")
    );
  }
  return readOnly
    ? "A draft. Read only while viewing as someone."
    : `A draft, last saved ${moment(inventory.updatedAt)}. Only Ready to Report inventories go to the data warehouse.`;
}

const statusBadge = (inventory: Inventory) => (
  <Badge kind={inventory.status === "ready" ? "good" : "neutral"}>
    {inventory.status === "ready" ? "Ready to Report" : "Draft"}
  </Badge>
);

function Overview({ inventories, readOnly }: { inventories: Inventory[]; readOnly: boolean }) {
  if (inventories.length === 0) {
    return (
      <>
        <StartCard readOnly={readOnly} />
        <div className="chart-grid">
          <Card eyebrow="From the inventories in this app" title="Emissions by sector">
            <EmptyState title="No inventory yet">
              <p>Start with the example inventory to see it here, sector by sector.</p>
            </EmptyState>
          </Card>
          <TrendChartCard />
        </div>
      </>
    );
  }

  const latest = inventories[0];
  const previous = inventories.find((other) => other.year === latest.year - 1);
  const delta = change(latest.total, previous?.total);
  const largest = [...latest.sectors].sort((a, b) => b.emissions - a.emissions)[0];
  const ready = inventories.filter((inventory) => inventory.status === "ready");
  const sent = ready.filter((inventory) => inventory.sentAt);
  const from = `From the ${latest.year} inventory · ${latest.status === "ready" ? "Ready to Report" : "a draft"}`;

  return (
    <>
      <Card
        eyebrow={from}
        title={`Key figures, ${latest.year}`}
        actions={
          <Help label="About key figures">
            Key figures come from the latest inventory in this app. A draft shows here too, but only Ready to Report
            inventories go to the data warehouse.
          </Help>
        }
      >
        <div className="key-figures">
          <KeyFigure
            label="Total emissions"
            value={tonnes(latest.total)}
            unit="t CO₂e"
            delta={delta === null ? undefined : `${signedPercent(delta)} vs ${previous!.year}`}
            deltaTone={delta === null ? undefined : delta < 0 ? "good" : delta > 0 ? "bad" : "neutral"}
            provenance={previous ? `Against the ${previous.year} inventory` : "No inventory for the year before"}
          />
          <KeyFigure
            label="Emissions per person"
            value={
              latest.year === EXAMPLE_POPULATION.year ? (
                decimal(latest.total / EXAMPLE_POPULATION.people)
              ) : (
                <MissingValue reason="not-applicable">no population figure</MissingValue>
              )
            }
            unit={latest.year === EXAMPLE_POPULATION.year ? "t CO₂e" : undefined}
            provenance={`Population ${tonnes(EXAMPLE_POPULATION.people)} · ${EXAMPLE_POPULATION.source}`}
          />
          <KeyFigure
            label={largest ? `Largest sector: ${largest.label}` : "Largest sector"}
            value={largest && latest.total > 0 ? decimal((largest.emissions / latest.total) * 100) : "–"}
            unit="% of the total"
            provenance={largest ? `${tonnes(largest.emissions)} t CO₂e` : undefined}
          />
          <KeyFigure
            label="Ready to Report"
            value={`${ready.length} of ${inventories.length}`}
            unit={inventories.length === 1 ? "inventory" : "inventories"}
            provenance={
              ready.length === 0
                ? "A draft doesn’t go to the data warehouse"
                : sent.length === ready.length
                  ? "All in the data warehouse"
                  : `${ready.length - sent.length} waiting for the data warehouse`
            }
          />
        </div>
      </Card>

      <div className="chart-grid">
        <SectorChartCard
          inventories={inventories.map((inventory) => ({
            year: inventory.year,
            sectors: inventory.sectors.map(({ code, emissions }) => ({ code, emissions })),
          }))}
        />
        <TrendChartCard />
      </div>

      <section className="stack" aria-labelledby="overview-inventories">
        <h2 className="section-title" id="overview-inventories">
          Inventories
        </h2>
        <div className="inventory-grid">
          {inventories.map((inventory) => (
            <Card
              key={inventory.id}
              title={<span id={`overview-${inventory.year}`}>{`${inventory.city} ${inventory.year} inventory`}</span>}
              actions={statusBadge(inventory)}
              aria-labelledby={`overview-${inventory.year}`}
            >
              <div className="stack">
                <p className="figure-line">
                  <strong>{tonnes(inventory.total)}</strong> t CO₂e
                </p>
                <p className="muted">{statusLine(inventory, readOnly)}</p>
                <p>
                  <Link href="/?tab=inventory">
                    {inventory.status === "draft" && !readOnly ? "Change it in Inventory" : "See it in Inventory"}
                  </Link>
                </p>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </>
  );
}

function InventoryPanel({ inventories, readOnly }: { inventories: Inventory[]; readOnly: boolean }) {
  if (inventories.length === 0) return <StartCard readOnly={readOnly} />;
  return (
    <>
      {inventories.map((inventory) => (
        <InventoryCard
          key={inventory.id}
          inventory={inventory}
          previous={inventories.find((other) => other.year === inventory.year - 1)}
          readOnly={readOnly}
        />
      ))}
    </>
  );
}

function InventoryCard({
  inventory,
  previous,
  readOnly,
}: {
  inventory: Inventory;
  previous?: Inventory;
  readOnly: boolean;
}) {
  const ready = inventory.status === "ready";
  const editable = !ready && !readOnly;
  const headingId = `inventory-${inventory.year}`;

  return (
    <Card
      title={<span id={headingId}>{`${inventory.city} ${inventory.year} inventory`}</span>}
      actions={statusBadge(inventory)}
      aria-labelledby={headingId}
    >
      {editable ? (
        <InventoryForm
          id={inventory.id}
          city={inventory.city}
          year={inventory.year}
          sectors={inventory.sectors}
          labFigures={EXAMPLE_FIGURES[inventory.year]}
          details={inventory.sectors.map((sector) => (
            <SectorDetails key={sector.code} inventory={inventory} code={sector.code} trigger="name" />
          ))}
        />
      ) : (
        <div className="stack">
          <KeyFigure
            label="Total emissions"
            value={tonnes(inventory.total)}
            unit="t CO₂e"
            delta={
              previous && previous.total > 0
                ? `${signedPercent(change(inventory.total, previous.total)!)} vs ${previous.year}`
                : undefined
            }
            deltaTone={
              previous
                ? inventory.total < previous.total
                  ? "good"
                  : inventory.total > previous.total
                    ? "bad"
                    : "neutral"
                : undefined
            }
            provenance={ready ? "Locked: Ready to Report" : "A draft, as last saved"}
          />
          <TableRoot aria-label={`Emissions by sector, ${inventory.city} ${inventory.year}`}>
            <TableHead>
              <TableRow>
                <TableHeaderCell scope="col">Sector</TableHeaderCell>
                <TableHeaderCell scope="col" numeric>
                  Emissions (t CO₂e)
                </TableHeaderCell>
                <TableHeaderCell scope="col" numeric>
                  Share
                </TableHeaderCell>
                {previous ? (
                  <TableHeaderCell scope="col" numeric>
                    Change on {previous.year}
                  </TableHeaderCell>
                ) : null}
                <TableHeaderCell scope="col">
                  <span className="visually-hidden">Details</span>
                </TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {inventory.sectors.map((sector) => {
                const before = previous?.sectors.find((s) => s.code === sector.code)?.emissions;
                const sectorChange = change(sector.emissions, before);
                return (
                  <TableRow key={sector.code}>
                    <TableCell>{sector.label}</TableCell>
                    <TableCell numeric>{tonnes(sector.emissions)}</TableCell>
                    <TableCell numeric>{share(sector.emissions, inventory.total)}</TableCell>
                    {previous ? (
                      <TableCell numeric>
                        {sectorChange === null ? <MissingValue reason="not-applicable" /> : signedPercent(sectorChange)}
                      </TableCell>
                    ) : null}
                    <TableCell className="cell-action">
                      <SectorDetails inventory={inventory} code={sector.code} trigger="details" />
                    </TableCell>
                  </TableRow>
                );
              })}
              <TableRow className="total-row">
                <TableCell>Total</TableCell>
                <TableCell numeric>{tonnes(inventory.total)}</TableCell>
                <TableCell numeric>100.0 %</TableCell>
                {previous ? (
                  <TableCell numeric>{signedPercent(change(inventory.total, previous.total) ?? 0)}</TableCell>
                ) : null}
                <TableCell />
              </TableRow>
            </TableBody>
          </TableRoot>
          <p className="muted">{statusLine(inventory, readOnly)}</p>
        </div>
      )}
    </Card>
  );
}

function SourcesPanel({ latest, readOnly }: { latest?: Inventory; readOnly: boolean }) {
  const gpc: { name: string; code?: string; note: string }[] = [
    { name: "I · Stationary energy", code: "sta", note: "Required" },
    { name: "II · Transportation", code: "tra", note: "Required" },
    { name: "III · Waste", code: "was", note: "Required" },
    { name: "IV · Industrial processes and product use (IPPU)", note: "Optional, NE with a reason" },
    { name: "V · Agriculture, forestry and other land use (AFOLU)", note: "Optional, NE with a reason" },
  ];

  return (
    <>
      <p className="muted panel-intro">
        Where {EXAMPLE_CITY}’s figures come from, what isn’t estimated and how the inventory was made, as the Prototype
        Lab’s example data records them.
      </p>

      <div className="chart-grid">
        <Card eyebrow="Prototype Lab example, 2026" title="Where the figures come from">
          <div className="stack-lg">
            {SECTORS.map((sector) => (
              <div key={sector.code} className="source-row">
                <p className="source-row__label">{sector.label}</p>
                {EXAMPLE_SOURCES[sector.code].length > 0 ? (
                  <EvidenceBox label="Documents">
                    {EXAMPLE_SOURCES[sector.code].map((source) => (
                      <Citation key={source} label={source} />
                    ))}
                  </EvidenceBox>
                ) : (
                  <EvidenceBox noEvidence="No source in the example data" />
                )}
              </div>
            ))}
            <div className="source-row">
              <p className="source-row__label">Base year and targets</p>
              <EvidenceBox
                label="Source"
                note={`Base year ${EXAMPLE_PLAN.baseYear}: ${tonnes(EXAMPLE_PLAN.baseYearEmissions)} t CO₂e. Targets: ${tonnes(
                  EXAMPLE_PLAN.target2030,
                )} t CO₂e by 2030 (−30 %) and ${tonnes(EXAMPLE_PLAN.target2035)} t CO₂e by 2035 (−55 %).`}
              >
                <Citation label={EXAMPLE_PLAN.name} page={EXAMPLE_PLAN.baseYearPage} />
              </EvidenceBox>
            </div>
          </div>
        </Card>

        <Card eyebrow="Prototype Lab example, 2026" title="About this inventory">
          <dl className="facts">
            {EXAMPLE_INVENTORY_DETAILS.map(([term, value]) => (
              <div key={term} className="facts__row">
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      <Card
        title="What isn’t estimated"
        actions={
          <Help label="About notation keys">
            A notation key says why a value is missing. NO, not occurring: the activity doesn’t happen in the city. NE,
            not estimated: it happens but there’s no data yet, and a reason is required.
          </Help>
        }
      >
        <div className="stack-lg">
          <TableRoot aria-label="GPC sectors in the latest inventory">
            <TableHead>
              <TableRow>
                <TableHeaderCell scope="col">GPC sector</TableHeaderCell>
                <TableHeaderCell scope="col" numeric>
                  {latest ? `${latest.year} inventory (t CO₂e)` : "Latest inventory (t CO₂e)"}
                </TableHeaderCell>
                <TableHeaderCell scope="col">At GPC BASIC</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {gpc.map((row) => {
                const value = row.code ? latest?.sectors.find((s) => s.code === row.code)?.emissions : undefined;
                return (
                  <TableRow key={row.name}>
                    <TableCell>{row.name}</TableCell>
                    <TableCell numeric>
                      {value !== undefined ? (
                        tonnes(value)
                      ) : row.code ? (
                        <MissingValue reason="pending">no inventory yet</MissingValue>
                      ) : (
                        <MissingValue reason="not-estimated" />
                      )}
                    </TableCell>
                    <TableCell>{row.note}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </TableRoot>

          <TableRoot aria-label="Values that aren’t there, and why">
            <TableHead>
              <TableRow>
                <TableHeaderCell scope="col">Sector</TableHeaderCell>
                <TableHeaderCell scope="col">What</TableHeaderCell>
                <TableHeaderCell scope="col">Value</TableHeaderCell>
                <TableHeaderCell scope="col">Why</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {EXAMPLE_MISSING.map((row) => (
                <TableRow key={row.what + row.sector}>
                  <TableCell>{row.sector}</TableCell>
                  <TableCell>{row.what}</TableCell>
                  <TableCell>
                    <MissingValue reason={row.reason} />
                  </TableCell>
                  <TableCell>
                    {row.why}
                    {row.source ? <span className="cell-note">{` Source: ${row.source}.`}</span> : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </TableRoot>
          <p className="card-note">The Prototype Lab’s examples, the same for every inventory in this app.</p>
        </div>
      </Card>

      <Card title="Add source documents" eyebrow="Example only">
        <EvidenceUpload readOnly={readOnly} />
      </Card>
    </>
  );
}
