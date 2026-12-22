import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

const database = new PGlite()
const sourceId = "11111111-1111-4111-8111-111111111111"
const destinationId = "22222222-2222-4222-8222-222222222222"
const equipmentId = "33333333-3333-4333-8333-333333333333"
const assignmentId = "44444444-4444-4444-8444-444444444444"
const collaboratorId = "55555555-5555-4555-8555-555555555555"
const actorId = "66666666-6666-4666-8666-666666666666"

try {
  await database.exec(`
    CREATE TABLE public.subsidiaries (id uuid PRIMARY KEY, name text NOT NULL);
    CREATE TABLE public.stock_equipments (
      id uuid PRIMARY KEY, equipment_number text, serial_number text, imei_1 text, imei_2 text,
      ip_address text, asset_condition text, operational_status text, presence_confirmed boolean,
      serial_verified boolean, deactivated_at timestamptz, subsidiary_id uuid, location text,
      acquisition_date date, updated_by uuid, updated_at timestamptz
    );
    CREATE TABLE public.stock_assignments (
      id uuid PRIMARY KEY, equipment_id uuid, user_id uuid, ended_at timestamptz,
      subsidiary text, updated_at timestamptz
    );
    CREATE TABLE public.stock_movements (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), equipment_id uuid, assignment_id uuid,
      movement_type text, occurred_at timestamptz, actor_id uuid, collaborator_id uuid,
      from_subsidiary_id uuid, to_subsidiary_id uuid, from_location text, to_location text,
      old_status text, new_status text, comment text
    );
    CREATE TABLE public.stock_logs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), entity_type text, entity_id uuid,
      action text, actor_id uuid, old_values jsonb, new_values jsonb,
      description text, metadata jsonb
    );
    CREATE FUNCTION public.resolve_stock_actor(uuid) RETURNS uuid
      LANGUAGE sql IMMUTABLE AS 'SELECT $1';
    CREATE FUNCTION public.stock_ip_is_valid(text) RETURNS boolean
      LANGUAGE sql IMMUTABLE AS 'SELECT true';
    INSERT INTO public.subsidiaries VALUES
      ('${sourceId}', 'Filiale source'), ('${destinationId}', 'Filiale destination');
    INSERT INTO public.stock_equipments
      (id, operational_status, presence_confirmed, asset_condition, subsidiary_id, location)
      VALUES ('${equipmentId}', 'assigned', true, 'good', '${sourceId}', 'Bureau A');
    INSERT INTO public.stock_assignments
      (id, equipment_id, user_id, subsidiary)
      VALUES ('${assignmentId}', '${equipmentId}', '${collaboratorId}', 'Filiale source');
  `)

  const migration = await readFile(
    new URL("../supabase/migrations/20261221200000_fix_stock_transfer_assignment_consistency.sql", import.meta.url),
    "utf8",
  )
  await database.exec(migration)
  await database.query(`
    SELECT public.update_stock_equipment(
      p_equipment_id := '${equipmentId}',
      p_subsidiary_id := '${destinationId}',
      p_actor_id := '${actorId}'
    )
  `)

  const { rows: assignments } = await database.query(
    `SELECT subsidiary FROM public.stock_assignments WHERE id = '${assignmentId}'`,
  )
  const { rows: movements } = await database.query(
    `SELECT movement_type, assignment_id, collaborator_id, from_subsidiary_id, to_subsidiary_id
     FROM public.stock_movements WHERE equipment_id = '${equipmentId}'`,
  )

  assert.equal(assignments[0].subsidiary, "Filiale destination")
  assert.deepEqual(movements[0], {
    movement_type: "transfer",
    assignment_id: assignmentId,
    collaborator_id: collaboratorId,
    from_subsidiary_id: sourceId,
    to_subsidiary_id: destinationId,
  })
  console.log("Stock transfer migration validation passed.")
} finally {
  await database.close()
}
