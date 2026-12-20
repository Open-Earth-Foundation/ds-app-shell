import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { PoolClient } from "pg";
import { parse } from "yaml";

/**
 * The data contract with the DS data warehouse (contracts/dummy-to-warehouse.yaml,
 * in ds-data-architecture's format). Each value has a SQL query over one
 * inventory, :inventory_id. This app runs them when an inventory is made Ready
 * to Report, so the warehouse gets exactly what the contract says.
 */
export const CONTRACT = "dummy-to-warehouse";

interface ContractValue {
  id: string;
  description: string;
  query: string;
}

let cached: Promise<ContractValue[]> | undefined;

export function contractValues(): Promise<ContractValue[]> {
  cached ??= readFile(join(process.cwd(), "contracts", `${CONTRACT}.yaml`), "utf8").then((text) => {
    const doc = parse(text) as { values?: ContractValue[] };
    const values = doc.values ?? [];
    if (values.length === 0) throw new Error(`contracts/${CONTRACT}.yaml has no values.`);
    return values;
  });
  return cached;
}

/** Postgres numeric comes back as text: give the warehouse numbers. */
function plain(value: unknown): unknown {
  return typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value;
}

/** Runs every query of the contract for one inventory: { "INV-TOTAL": 1477300, … }. */
export async function runContract(client: PoolClient, inventoryId: string): Promise<Record<string, unknown>> {
  const result: Record<string, unknown> = {};
  for (const value of await contractValues()) {
    const sql = value.query.replaceAll(":inventory_id", "$1");
    const { rows } = await client.query({ text: sql, values: [inventoryId], rowMode: "array" });
    result[value.id] = rows[0] ? plain(rows[0][0]) : null;
  }
  return result;
}
