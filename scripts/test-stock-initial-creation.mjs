import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

const database = new PGlite()
const actorId = "11111111-1111-4111-8111-111111111111"
const categoryId = "22222222-2222-4222-8222-222222222222"

async function createModel(name, items) {
  const { rows } = await database.query(`
    SELECT public.create_stock_model_with_equipments(
      p_name => $1,
      p_description => NULL,
      p_category_id => $2,
      p_brand => 'HP',
      p_model => $1,
      p_characteristics => NULL,
      p_specifications => NULL,
      p_purchase_price => NULL,
      p_sell_price => NULL,
      p_initial_quantity => $3,
      p_equipment_items => $4::jsonb,
      p_actor_id => $5
    ) AS model_id
  `, [name, categoryId, items.length, JSON.stringify(items), actorId])
  return rows[0].model_id
}

async function expectCreationFailure(items, name) {
  const before = await database.query(`
    SELECT
      (SELECT count(*) FROM public.stock_models) AS models,
      (SELECT count(*) FROM public.stock_equipments) AS equipment,
      (SELECT count(*) FROM public.stock_movements) AS movements,
      (SELECT count(*) FROM public.stock_logs) AS logs
  `)
  await assert.rejects(createModel(name, items))
  const after = await database.query(`
    SELECT
      (SELECT count(*) FROM public.stock_models) AS models,
      (SELECT count(*) FROM public.stock_equipments) AS equipment,
      (SELECT count(*) FROM public.stock_movements) AS movements,
      (SELECT count(*) FROM public.stock_logs) AS logs
  `)
  assert.deepEqual(after.rows[0], before.rows[0], `${name} failure must roll back all writes`)
}

try {
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS 'SELECT ''service_role''';
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS 'SELECT NULL::uuid';
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY,
      role text NOT NULL,
      is_active boolean NOT NULL,
      full_name text,
      email text,
      department text,
      subsidiary text
    );
    CREATE TABLE public.subsidiaries (id uuid PRIMARY KEY, name text NOT NULL);
    CREATE TABLE public.stock_categories (
      id uuid PRIMARY KEY,
      is_active boolean NOT NULL DEFAULT true
    );
    CREATE TABLE public.stock_models (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      model_number text UNIQUE NOT NULL DEFAULT ('MDL-' || gen_random_uuid()::text),
      name text NOT NULL,
      description text,
      category_id uuid NOT NULL,
      brand text NOT NULL,
      model text NOT NULL,
      characteristics text,
      specifications jsonb DEFAULT '{}'::jsonb,
      purchase_price numeric,
      sell_price numeric,
      is_active boolean DEFAULT true
    );
    CREATE TABLE public.stock_assignments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      stock_model_id uuid,
      equipment_id uuid,
      user_id uuid,
      status text,
      ended_at timestamptz,
      condition text,
      subsidiary text,
      assigned_at timestamptz,
      assigned_by uuid,
      ended_by uuid,
      end_reason text,
      return_condition text,
      return_comment text,
      legacy_migration_status text
    );
    CREATE TABLE public.stock_equipments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      model_id uuid NOT NULL,
      equipment_number text,
      serial_number text,
      imei_1 text,
      imei_2 text,
      ip_address text,
      asset_condition text,
      operational_status text NOT NULL DEFAULT 'unconfirmed',
      presence_confirmed boolean,
      serial_verified boolean NOT NULL DEFAULT false,
      reconciliation_status text NOT NULL DEFAULT 'unresolved',
      subsidiary_id uuid,
      location text,
      acquisition_date date,
      deactivated_at timestamptz,
      created_by uuid,
      updated_by uuid,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT stock_equipment_condition_check
        CHECK (asset_condition IS NULL OR asset_condition IN ('new', 'excellent', 'good', 'fair', 'poor', 'broken'))
    );
    CREATE TABLE public.stock_movements (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      equipment_id uuid NOT NULL,
      assignment_id uuid,
      movement_type text NOT NULL,
      occurred_at timestamptz NOT NULL,
      actor_id uuid,
      collaborator_id uuid,
      from_subsidiary_id uuid,
      to_subsidiary_id uuid,
      from_location text,
      to_location text,
      old_status text,
      new_status text,
      comment text,
      metadata jsonb NOT NULL DEFAULT '{}'::jsonb
    );
    CREATE TABLE public.stock_logs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      entity_type text NOT NULL,
      entity_id uuid,
      action text NOT NULL,
      actor_id uuid,
      old_values jsonb,
      new_values jsonb,
      description text,
      metadata jsonb
    );
    CREATE FUNCTION public.stock_ip_is_valid(text) RETURNS boolean
      LANGUAGE sql IMMUTABLE AS 'SELECT $1 ~ ''^[0-9.]+$''';
    CREATE UNIQUE INDEX uq_stock_equipments_equipment_number
      ON public.stock_equipments (lower(btrim(equipment_number)))
      WHERE equipment_number IS NOT NULL AND btrim(equipment_number) <> '';
    CREATE UNIQUE INDEX uq_stock_equipments_serial_number
      ON public.stock_equipments (lower(btrim(serial_number)))
      WHERE serial_number IS NOT NULL AND btrim(serial_number) <> '';
    INSERT INTO public.profiles (id, role, is_active)
      VALUES ('${actorId}', 'admin', true);
    INSERT INTO public.stock_categories (id, is_active)
      VALUES ('${categoryId}', true);
  `)

  const transactionFunctions = await readFile(
    new URL("../supabase/migrations/20261221143000_create_stock_transaction_functions.sql", import.meta.url),
    "utf8",
  )
  await database.exec(transactionFunctions)

  const identifierMigration = await readFile(
    new URL("../supabase/migrations/20261225140000_p0_1_enforce_stock_identifier_uniqueness.sql", import.meta.url),
    "utf8",
  )
  await database.exec(identifierMigration)

  const modelCreationMigration = await readFile(
    new URL("../supabase/migrations/20261226100000_create_stock_model_with_equipments.sql", import.meta.url),
    "utf8",
  )
  await database.exec(modelCreationMigration)
  await database.exec(modelCreationMigration)

  const emptyModelId = await createModel("HP model without initial stock", [])
  const emptyModelEquipment = await database.query(
    "SELECT count(*)::integer AS count FROM public.stock_equipments WHERE model_id = $1",
    [emptyModelId],
  )
  assert.equal(emptyModelEquipment.rows[0].count, 0)

  const singleModelId = await createModel("HP EliteBook single", [{
    equipment_number: "HP-001",
    serial_number: "HP-SERIAL-001",
    imei_1: null,
    imei_2: null,
    ip_address: null,
    asset_condition: "new",
    presence_confirmed: true,
    serial_verified: true,
  }])
  const singleEquipment = await database.query(
    "SELECT operational_status FROM public.stock_equipments WHERE model_id = $1",
    [singleModelId],
  )
  assert.equal(singleEquipment.rows[0].operational_status, "available")

  const multiModelId = await createModel("HP EliteBook batch", [
    {
      equipment_number: "HP-002",
      serial_number: "HP-SERIAL-002",
      imei_1: null,
      imei_2: null,
      ip_address: null,
      asset_condition: "good",
      presence_confirmed: true,
      serial_verified: true,
    },
    {
      equipment_number: "HP-003",
      serial_number: "HP-SERIAL-003",
      imei_1: null,
      imei_2: null,
      ip_address: null,
      asset_condition: null,
      presence_confirmed: false,
      serial_verified: false,
    },
    {
      equipment_number: "HP-004",
      serial_number: null,
      imei_1: "111222333",
      imei_2: null,
      ip_address: null,
      asset_condition: "broken",
      presence_confirmed: true,
      serial_verified: false,
    },
  ])
  const batchStatuses = await database.query(`
    SELECT operational_status, count(*)::integer AS count
    FROM public.stock_equipments
    WHERE model_id = $1
    GROUP BY operational_status
    ORDER BY operational_status
  `, [multiModelId])
  assert.deepEqual(batchStatuses.rows, [
    { operational_status: "available", count: 1 },
    { operational_status: "out_of_service", count: 1 },
    { operational_status: "unconfirmed", count: 1 },
  ])

  const stockCounts = await database.query(`
    SELECT
      count(*)::integer AS total,
      count(*) FILTER (WHERE operational_status = 'available')::integer AS available,
      count(*) FILTER (WHERE operational_status = 'assigned')::integer AS assigned,
      count(*) FILTER (WHERE operational_status NOT IN ('available', 'assigned'))::integer AS unavailable
    FROM public.stock_equipments
    WHERE model_id = $1
  `, [multiModelId])
  assert.deepEqual(stockCounts.rows[0], {
    total: 3,
    available: 1,
    assigned: 0,
    unavailable: 2,
  })

  await expectCreationFailure([
    { equipment_number: "HP-DUP-1", serial_number: "DUP-SERIAL", presence_confirmed: false },
    { equipment_number: "HP-DUP-2", serial_number: "dup-serial", presence_confirmed: false },
  ], "duplicate serial rollback")
  await expectCreationFailure([
    { equipment_number: "HP-DUP-IMEI-1", imei_1: "111 222", presence_confirmed: false },
    { equipment_number: "HP-DUP-IMEI-2", imei_2: "111222", presence_confirmed: false },
  ], "duplicate IMEI rollback")
  await expectCreationFailure([
    { equipment_number: "HP-001", presence_confirmed: false },
  ], "existing inventory number rollback")
  await expectCreationFailure([
    { equipment_number: "HP-EXISTING-SERIAL", serial_number: "hp-serial-001", presence_confirmed: false },
  ], "existing serial number rollback")
  await expectCreationFailure([
    { equipment_number: "HP-EXISTING-IMEI", imei_2: "111 222 333", presence_confirmed: false },
  ], "existing IMEI rollback")
  await expectCreationFailure([
    { equipment_number: "HP-ROLLBACK-1", presence_confirmed: false },
    { equipment_number: "HP-ROLLBACK-2", ip_address: "invalid-ip", presence_confirmed: false },
  ], "later item failure rollback")
  await expectCreationFailure(
    Array.from({ length: 101 }, (_, index) => ({
      equipment_number: `HP-OVER-LIMIT-${index + 1}`,
      presence_confirmed: false,
    })),
    "initial quantity limit",
  )

  console.log("Stock initial equipment creation and rollback validation passed.")
} finally {
  await database.close()
}
