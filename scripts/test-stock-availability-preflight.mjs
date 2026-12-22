import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

const db = new PGlite()
const migration = await readFile(
  new URL("../supabase/migrations/20261222120000_enforce_stock_availability_and_lock_order.sql", import.meta.url),
  "utf8",
)

try {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE TABLE public.stock_models (id uuid PRIMARY KEY);
    CREATE TABLE public.stock_assignments (
      id uuid PRIMARY KEY, assignment_number text, stock_model_id uuid, user_id uuid,
      serial_number text, imei_1 text, imei_2 text, status text, assigned_date date NOT NULL,
      returned_date date, condition text, notes text, department text, subsidiary text,
      equipment_id uuid, assigned_at timestamptz, assigned_by uuid, ended_at timestamptz,
      ended_by uuid, end_reason text, return_condition text, return_comment text,
      legacy_migration_status text DEFAULT 'unresolved', updated_at timestamptz DEFAULT now()
    );
    CREATE TABLE public.stock_equipments (
      id uuid PRIMARY KEY, model_id uuid NOT NULL, serial_number text, imei_1 text, imei_2 text,
      operational_status text NOT NULL, presence_confirmed boolean, asset_condition text,
      deactivated_at timestamptz, legacy_assignment_id uuid, reconciliation_status text,
      updated_by uuid, updated_at timestamptz DEFAULT now(),
      CONSTRAINT stock_equipments_availability_check CHECK (
        operational_status <> 'available'
        OR (presence_confirmed IS TRUE AND deactivated_at IS NULL AND asset_condition IS DISTINCT FROM 'broken')
      )
    );
    CREATE TABLE public.stock_migration_map (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_table text NOT NULL, source_id uuid NOT NULL,
      target_table text NOT NULL, target_id uuid NOT NULL, match_type text NOT NULL, confidence text NOT NULL,
      resolution_status text NOT NULL DEFAULT 'pending', evidence jsonb NOT NULL DEFAULT '{}',
      reviewed_by uuid, reviewed_at timestamptz,
      CONSTRAINT stock_migration_map_source_target_key UNIQUE(source_table, source_id, target_table)
    );
    CREATE TABLE public.stock_logs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), entity_type text, entity_id uuid, action text,
      actor_id uuid, old_values jsonb, new_values jsonb, description text, metadata jsonb
    );
    CREATE FUNCTION public.resolve_stock_actor(uuid) RETURNS uuid LANGUAGE sql IMMUTABLE AS 'SELECT $1';
    INSERT INTO public.stock_models VALUES ('10000000-0000-4000-8000-000000000001');
    INSERT INTO public.stock_equipments (id, model_id, operational_status, presence_confirmed, asset_condition)
      VALUES ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'available', true, NULL);
  `)

  await assert.rejects(db.exec(migration), /1 available rows have NULL asset_condition/)
  await db.exec("ROLLBACK")
  const row = (await db.query("SELECT operational_status, asset_condition FROM public.stock_equipments")).rows[0]
  assert.deepEqual(row, { operational_status: "available", asset_condition: null })
  assert.equal((await db.query(`
    SELECT count(*)::int AS n
    FROM pg_constraint
    WHERE conrelid = 'public.stock_equipments'::regclass
      AND conname = 'stock_equipments_availability_check'
  `)).rows[0].n, 1)
  console.log("Stock availability preflight safely rejected an unassessed row.")
} finally {
  await db.close()
}
