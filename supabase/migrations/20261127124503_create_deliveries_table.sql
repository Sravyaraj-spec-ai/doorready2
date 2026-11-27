/*
# Create deliveries table for DoorReady

1. New Tables
- `deliveries` — one row per parcel accepted at the security desk.
  - `id` (uuid, primary key, default gen_random_uuid())
  - `resident_name` (text, not null) — resident the parcel belongs to
  - `flat_number` (text, not null) — flat/unit identifier, e.g. A-101
  - `courier` (text, not null) — courier name, e.g. Amazon, Delhivery
  - `tracking_id` (text, not null) — courier tracking ID
  - `description` (text) — parcel description
  - `payment_type` (text, not null, 'Prepaid' or 'COD')
  - `cod_amount` (numeric, null for prepaid)
  - `status` (text, not null) — Pending Approval | Ready for Collection | Rejected | Collected
  - `notes` (text) — history / handover notes
  - `created_at`, `updated_at` (timestamptz)
  - `approved_at` (timestamptz) — when COD approval was given
  - `collected_at` (timestamptz) — when parcel was handed to resident

2. Security
- Enable RLS on `deliveries`.
- Grant SELECT/INSERT/UPDATE to anon + authenticated (no-auth, single-tenant guard-desk app; data is intentionally shared).
- Policies allow anon + authenticated full CRUD except DELETE (no UI deletes parcels).

3. Notes
- Index on flat_number and tracking_id for search.
*/

CREATE TABLE IF NOT EXISTS deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_name text NOT NULL,
  flat_number text NOT NULL,
  courier text NOT NULL,
  tracking_id text NOT NULL,
  description text,
  payment_type text NOT NULL CHECK (payment_type IN ('Prepaid', 'COD')),
  cod_amount numeric NOT NULL DEFAULT 0 CHECK (cod_amount >= 0),
  status text NOT NULL DEFAULT 'Pending Approval'
    CHECK (status IN ('Pending Approval', 'Ready for Collection', 'Rejected', 'Collected')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  collected_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_deliveries_flat_number ON deliveries (flat_number);
CREATE INDEX IF NOT EXISTS idx_deliveries_tracking_id ON deliveries (tracking_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_created_at ON deliveries (created_at DESC);

ALTER TABLE deliveries ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON deliveries TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON deliveries TO service_role;

DROP POLICY IF EXISTS "deliveries_select" ON deliveries;
CREATE POLICY "deliveries_select"
ON deliveries FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "deliveries_insert" ON deliveries;
CREATE POLICY "deliveries_insert"
ON deliveries FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "deliveries_update" ON deliveries;
CREATE POLICY "deliveries_update"
ON deliveries FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);
