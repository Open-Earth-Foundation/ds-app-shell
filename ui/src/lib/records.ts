// The DS data warehouse, through the records service (services/records locally,
// core-records later). The shell reads the marts only, with the person's own
// token: row-level security returns their rows, or the rows of the person an
// OEF admin is viewing as.

const RECORDS_URL = (process.env.RECORDS_URL ?? 'http://localhost:3200').replace(/\/+$/, '');

export interface WarehouseInventory {
  app: string;
  inventoryId: string;
  city: string;
  year: number;
  /** t CO2e */
  total: number;
  /** The same city's year before, if the warehouse has it. */
  previousTotal: number | null;
  madeReadyAt: string | null;
}

/** The person's Ready to Report inventories, newest year first. Null when the warehouse can't be reached. */
export async function myWarehouseInventories(token: string): Promise<WarehouseInventory[] | null> {
  try {
    const response = await fetch(`${RECORDS_URL}/me/inventories`, {
      headers: { accept: 'application/json', authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;
    return ((await response.json()) as { data: WarehouseInventory[] }).data;
  } catch {
    return null;
  }
}
