-- One record per person: enough to show that the app has its own data,
-- keyed by the DS user id (the OIDC sub, the same in every app).
CREATE TABLE IF NOT EXISTS record (
  owner_sub   text PRIMARY KEY,
  owner_email text,
  value       text NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
