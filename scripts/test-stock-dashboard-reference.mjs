import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

const database = new PGlite()
const sql = await readFile(
  new URL("../supabase/verification/stock-dashboard-reference.sql", import.meta.url),
  "utf8",
)

try {
  await database.exec(`
    CREATE TABLE public.stock_models (id uuid PRIMARY KEY, is_active boolean);
    CREATE TABLE public.stock_equipments (
      id uuid PRIMARY KEY, presence_confirmed boolean, operational_status text,
      asset_condition text, deactivated_at timestamptz
    );
    CREATE TABLE public.stock_assignments (
      id uuid PRIMARY KEY, equipment_id uuid, status text, ended_at timestamptz,
      condition text, serial_number text, imei_1 text, imei_2 text,
      deleted_at timestamptz
    );
    CREATE TABLE public.stock_movements (
      id uuid PRIMARY KEY, movement_type text, assignment_id uuid
    );
    INSERT INTO public.stock_models VALUES
      ('10000000-0000-4000-8000-000000000001', true),
      ('10000000-0000-4000-8000-000000000002', false),
      ('10000000-0000-4000-8000-000000000003', true);
    INSERT INTO public.stock_equipments VALUES
      ('20000000-0000-4000-8000-000000000001', true, 'assigned', 'good', NULL),
      ('20000000-0000-4000-8000-000000000002', true, 'available', 'good', NULL),
      ('20000000-0000-4000-8000-000000000003', false, 'available', 'good', NULL),
      ('20000000-0000-4000-8000-000000000004', true, 'available', 'broken', NULL),
      ('20000000-0000-4000-8000-000000000005', true, 'available', NULL, NULL),
      ('20000000-0000-4000-8000-000000000006', true, 'maintenance', 'good', NULL);
    INSERT INTO public.stock_assignments
      (id, equipment_id, status, ended_at, condition) VALUES
      ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'assigned', NULL, 'good'),
      ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'assigned', NULL, 'good'),
      ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000002', 'returned', now(), 'good'),
      ('30000000-0000-4000-8000-000000000004', NULL, 'assigned', NULL, 'new'),
      ('30000000-0000-4000-8000-000000000005', NULL, 'returned', NULL, 'excellent');
    INSERT INTO public.stock_assignments
      (id, equipment_id, status, ended_at, condition, deleted_at) VALUES
      ('30000000-0000-4000-8000-000000000006', NULL, 'assigned', NULL, 'good', now());
    INSERT INTO public.stock_movements VALUES
      ('40000000-0000-4000-8000-000000000001', 'assignment', NULL),
      ('40000000-0000-4000-8000-000000000002', 'reassignment', NULL),
      ('40000000-0000-4000-8000-000000000003', 'return', NULL);
  `)

  const [dashboardSql, remainingSql] = sql.split("-- Detail rows for reconciliation.")
  const [detailsSql] = remainingSql.split("-- Combined inventory dimensions")
  const dashboard = (await database.query(dashboardSql)).rows[0]
  const details = (await database.query(`-- Detail rows for reconciliation.${detailsSql}`)).rows[0]
  assert.deepEqual(dashboard, {
    active_models: 2,
    assigned_equipment: 3,
    available_historical_equipment: 1,
    attribution_operations: 4,
    physical_equipment: 6,
  })
  assert.equal(details.unresolved_legacy_assignments, 2)
  assert.equal(details.distinct_active_equipment, 1)
  assert.equal(details.active_linked_assignment_rows, 2)
  const operationalCount = await database.query(`
    SELECT count(*)::integer AS count
    FROM public.stock_assignments
    WHERE deleted_at IS NULL
  `)
  const tombstoneCount = await database.query(`
    SELECT count(*)::integer AS count
    FROM public.stock_assignments
    WHERE deleted_at IS NOT NULL
  `)
  assert.equal(operationalCount.rows[0].count, 5)
  assert.equal(tombstoneCount.rows[0].count, 1)
  console.log("Stock dashboard SQL reference passed (duplicate active assignment rows counted once).")
} finally {
  await database.close()
}
