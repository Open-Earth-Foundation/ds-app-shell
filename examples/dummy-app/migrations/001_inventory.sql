-- The Dummy app's own data: example inventories, one per person and year.
-- No other app reads these tables. The data warehouse gets what it needs from
-- the snapshots below, through this app's API (contracts/dummy-to-warehouse.yaml).
CREATE TABLE IF NOT EXISTS inventory (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_sub   text NOT NULL,
  owner_email text,
  city        text NOT NULL,
  year        integer NOT NULL,
  status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'ready')),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  ready_at    timestamptz,
  UNIQUE (owner_sub, year)
);

-- Emissions by sector, in t CO2e.
CREATE TABLE IF NOT EXISTS inventory_sector (
  inventory_id uuid NOT NULL REFERENCES inventory (id) ON DELETE CASCADE,
  code         text NOT NULL,
  label        text NOT NULL,
  position     integer NOT NULL,
  emissions    numeric NOT NULL CHECK (emissions >= 0),
  PRIMARY KEY (inventory_id, code)
);

-- Each time an inventory is made Ready to Report, the values its contract asks
-- for, written in the same transaction (an outbox): none is lost if the
-- warehouse is down. The warehouse reads them in seq order.
CREATE TABLE IF NOT EXISTS snapshot (
  seq          bigserial PRIMARY KEY,
  id           uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  -- One per inventory: once Ready to Report, an inventory is locked.
  inventory_id uuid NOT NULL UNIQUE REFERENCES inventory (id) ON DELETE CASCADE,
  owner_sub    text NOT NULL,
  contract     text NOT NULL,
  payload      jsonb NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  -- When the warehouse first read it.
  sent_at      timestamptz
);
