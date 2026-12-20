-- The local data warehouse: the three layers C40 approved for the DS (13 Nov),
-- here in one local Postgres instead of Aurora.
--   raw      what each app sent, as it sent it. Never changed.
--   staging  typed rows, one per snapshot, for the contracts this service reads.
--   marts    what apps read, with row-level security.
CREATE SCHEMA IF NOT EXISTS raw;
CREATE SCHEMA IF NOT EXISTS staging;
CREATE SCHEMA IF NOT EXISTS marts;

CREATE TABLE IF NOT EXISTS raw.snapshot (
  app_id        text NOT NULL,
  snapshot_id   uuid NOT NULL,
  seq           bigint NOT NULL,
  contract      text NOT NULL,
  owner_sub     text NOT NULL,
  inventory_id  uuid NOT NULL,
  made_ready_at timestamptz,
  -- The contract's values, by id: { "INV-TOTAL": 1477300, … }
  payload       jsonb NOT NULL,
  loaded_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (app_id, snapshot_id)
);

-- How far each app's snapshots have been read.
CREATE TABLE IF NOT EXISTS raw.app_cursor (
  app_id       text PRIMARY KEY,
  last_seq     bigint NOT NULL DEFAULT 0,
  last_load_at timestamptz
);

-- contract dummy-to-warehouse
CREATE TABLE IF NOT EXISTS staging.inventory (
  app_id            text NOT NULL,
  snapshot_id       uuid NOT NULL,
  owner_sub         text NOT NULL,
  inventory_id      uuid NOT NULL,
  city              text NOT NULL,
  year              integer NOT NULL,
  total             numeric NOT NULL,
  stationary_energy numeric,
  transportation    numeric,
  waste             numeric,
  made_ready_at     timestamptz,
  PRIMARY KEY (app_id, snapshot_id),
  FOREIGN KEY (app_id, snapshot_id) REFERENCES raw.snapshot (app_id, snapshot_id)
);

-- One row per Ready to Report inventory, with the year before for comparison.
-- security_invoker: the reader's row-level security applies through the view.
CREATE OR REPLACE VIEW marts.inventory WITH (security_invoker = true) AS
SELECT i.app_id, i.owner_sub, i.inventory_id, i.city, i.year, i.total,
       i.stationary_energy, i.transportation, i.waste, i.made_ready_at,
       previous.total AS previous_total
  FROM staging.inventory i
  LEFT JOIN LATERAL (
    SELECT p.total FROM staging.inventory p
     WHERE p.owner_sub = i.owner_sub AND p.city = i.city AND p.year = i.year - 1
     ORDER BY p.made_ready_at DESC LIMIT 1
  ) previous ON true;

-- Row-level security. The marts are read as marts_reader, with ds.owner_sub
-- set to the person. They see their own rows only. Tenancy is by person for
-- now: the identity service gives no organisation yet (org_ids is empty).
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'marts_reader') THEN
    CREATE ROLE marts_reader NOLOGIN;
  END IF;
END $$;
GRANT USAGE ON SCHEMA staging, marts TO marts_reader;
GRANT SELECT ON staging.inventory, marts.inventory TO marts_reader;
ALTER TABLE staging.inventory ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS own_rows ON staging.inventory;
CREATE POLICY own_rows ON staging.inventory FOR SELECT TO marts_reader
  USING (owner_sub = current_setting('ds.owner_sub', true));
