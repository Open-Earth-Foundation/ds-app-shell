import assert from "node:assert/strict";
import { test } from "node:test";
import { parseKeys } from "./config.ts";
import { inventoryRow } from "./contracts.ts";

test("dummy-to-warehouse values become a staging row", () => {
  assert.deepEqual(
    inventoryRow({ "INV-YEAR": 2026, "INV-CITY": "Riverton", "INV-TOTAL": 1477300, "INV-STA": 811700, "INV-TRA": 466300, "INV-WAS": 199300 }),
    { city: "Riverton", year: 2026, total: 1477300, stationaryEnergy: 811700, transportation: 466300, waste: 199300 },
  );
});

test("a snapshot missing a required value is not staged", () => {
  assert.equal(inventoryRow({ "INV-YEAR": 2026, "INV-TOTAL": 1 }), null);
  assert.equal(inventoryRow({ "INV-YEAR": "2026", "INV-CITY": "Riverton", "INV-TOTAL": 1 }), null);
  assert.equal(inventoryRow({ "INV-YEAR": 2026.5, "INV-CITY": "Riverton", "INV-TOTAL": 1 }), null);
});

test("app keys parse from app=key pairs", () => {
  const keys = parseKeys("dummy=abc=,other=xyz, broken");
  assert.equal(keys.get("dummy"), "abc=");
  assert.equal(keys.get("other"), "xyz");
  assert.equal(keys.size, 2);
});
