import {
  Alert,
  Badge,
  Button,
  Card,
  KeyFigure,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRoot,
  TableRow,
  TextField,
} from "@/components/gds";
import { APP } from "@/ds-app";
import { CONTRACT } from "@/lib/contract";
import { type Inventory, listInventories } from "@/lib/db";
import { ds } from "@/lib/ds";
import { EXAMPLE_CITY, EXAMPLE_YEAR } from "@/lib/example";
import { makeReady, saveInventory, startExample } from "./actions";

const tonnes = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const day = (date: Date) => date.toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" });
const moment = (date: Date) =>
  date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC";

function ExampleNotice() {
  return (
    <Alert kind="info" title="Example data">
      {EXAMPLE_CITY} is a simulated city from the Prototype Lab. These figures aren’t real.
    </Alert>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [viewer, params] = await Promise.all([ds.getViewer(), searchParams]);

  if (!viewer) {
    return (
      <main id="main" className="page">
        <div className="page-head">
          <h1>{APP.name}</h1>
          <p>{APP.tagline}</p>
        </div>
        {params.signin === "failed" ? (
          <Alert kind="critical" title="Signing in didn’t work">
            Try again. If it keeps happening, contact your Digital Service administrator.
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
      <div className="page-head">
        <h1>{APP.name}</h1>
        <p>{APP.tagline}</p>
      </div>
      <ExampleNotice />
      <div className="live" aria-live="polite">
        <Outcome params={params} latest={latest} />
      </div>

      {inventories.length === 0 ? (
        <Card title="Start with the example inventory">
          <div className="stack">
            <p className="muted">
              Adds {EXAMPLE_CITY}’s {EXAMPLE_YEAR} inventory as a draft, with the Prototype Lab’s example figures. You
              can change them, then make it Ready to Report.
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
      ) : (
        inventories.map((inventory) => (
          <InventoryCard
            key={inventory.id}
            inventory={inventory}
            previous={inventories.find((other) => other.year === inventory.year - 1)}
            readOnly={readOnly}
          />
        ))
      )}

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
        </dl>
      </Card>
    </main>
  );
}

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
  const change = previous && previous.total > 0 ? ((inventory.total - previous.total) / previous.total) * 100 : null;
  const headingId = `inventory-${inventory.year}`;

  return (
    <Card
      title={<span id={headingId}>{`${inventory.city} ${inventory.year} inventory`}</span>}
      actions={<Badge kind={ready ? "good" : "neutral"}>{ready ? "Ready to Report" : "Draft"}</Badge>}
      aria-labelledby={headingId}
    >
      <div className="stack">
        <KeyFigure
          label="Total emissions"
          value={tonnes.format(inventory.total)}
          unit="t CO₂e"
          delta={
            change === null
              ? undefined
              : `${change < 0 ? "−" : "+"}${percent.format(Math.abs(change))} % vs ${previous!.year}`
          }
          deltaTone={change === null ? undefined : change < 0 ? "good" : change > 0 ? "bad" : "neutral"}
          provenance="Example data from the Prototype Lab"
        />

        {editable ? (
          <form className="form">
            <input type="hidden" name="id" value={inventory.id} />
            <div className="figures">
              {inventory.sectors.map((sector) => (
                <TextField
                  key={sector.code}
                  label={sector.label}
                  name={sector.code}
                  defaultValue={String(sector.emissions)}
                  inputMode="numeric"
                  pattern="[0-9 ,]*"
                  required
                  suffix="t CO₂e"
                />
              ))}
            </div>
            <p className="muted">
              Ready to Report locks the inventory and sends it to the Digital Service data warehouse, where Report reads
              it.
            </p>
            <div className="actions">
              <Button type="submit" variant="secondary" formAction={saveInventory}>
                Save draft
              </Button>
              <Button type="submit" formAction={makeReady}>
                Mark Ready to Report
              </Button>
            </div>
          </form>
        ) : (
          <>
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
                </TableRow>
              </TableHead>
              <TableBody>
                {inventory.sectors.map((sector) => (
                  <TableRow key={sector.code}>
                    <TableCell>{sector.label}</TableCell>
                    <TableCell numeric>{tonnes.format(sector.emissions)}</TableCell>
                    <TableCell numeric>
                      {inventory.total > 0 ? `${percent.format((sector.emissions / inventory.total) * 100)} %` : "–"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </TableRoot>
            <p className="muted">
              {ready && inventory.readyAt
                ? `Made Ready to Report on ${day(inventory.readyAt)}. ` +
                  (inventory.sentAt
                    ? `Sent to the data warehouse ${moment(inventory.sentAt)}.`
                    : "Waiting for the data warehouse to pick it up.")
                : "A draft. Read only while viewing as someone."}
            </p>
          </>
        )}
      </div>
    </Card>
  );
}
