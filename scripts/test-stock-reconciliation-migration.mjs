import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

const db = new PGlite()
const ids = {
  model: "10000000-0000-4000-8000-000000000001",
  otherModel: "10000000-0000-4000-8000-000000000002",
  firstEnded: "20000000-0000-4000-8000-000000000001",
  secondEnded: "20000000-0000-4000-8000-000000000002",
  currentActive: "20000000-0000-4000-8000-000000000003",
  conflictingActive: "20000000-0000-4000-8000-000000000004",
  wrongModel: "20000000-0000-4000-8000-000000000005",
  overlappingEnded: "20000000-0000-4000-8000-000000000008",
  raceOne: "20000000-0000-4000-8000-000000000006",
  raceTwo: "20000000-0000-4000-8000-000000000007",
  equipment: "30000000-0000-4000-8000-000000000001",
  raceEquipment: "30000000-0000-4000-8000-000000000002",
  unknownEquipment: "30000000-0000-4000-8000-000000000099",
  unknownConditionEquipment: "30000000-0000-4000-8000-000000000003",
  brokenEquipment: "30000000-0000-4000-8000-000000000004",
  collaborator: "40000000-0000-4000-8000-000000000001",
  actor: "50000000-0000-4000-8000-000000000001",
}

try {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE TABLE public.stock_models (id uuid PRIMARY KEY);
    CREATE TABLE public.stock_assignments (
      id uuid PRIMARY KEY, assignment_number text, stock_model_id uuid NOT NULL, user_id uuid NOT NULL,
      serial_number text, imei_1 text, imei_2 text, condition text, status text NOT NULL,
      assigned_date date NOT NULL, returned_date date, notes text, department text, subsidiary text,
      equipment_id uuid, assigned_at timestamptz, assigned_by uuid, ended_at timestamptz,
      ended_by uuid, end_reason text, return_condition text, return_comment text,
      legacy_migration_status text NOT NULL DEFAULT 'unresolved', created_at timestamptz DEFAULT now(),
      updated_at timestamptz DEFAULT now()
    );
    CREATE TABLE public.stock_equipments (
      id uuid PRIMARY KEY, model_id uuid NOT NULL, equipment_number text, serial_number text,
      imei_1 text, imei_2 text, operational_status text NOT NULL, legacy_assignment_id uuid,
      reconciliation_status text NOT NULL DEFAULT 'unresolved', deactivated_at timestamptz,
      presence_confirmed boolean, asset_condition text,
      updated_by uuid, updated_at timestamptz DEFAULT now()
    );
    CREATE UNIQUE INDEX uq_stock_assignments_active_equipment
      ON public.stock_assignments(equipment_id) WHERE equipment_id IS NOT NULL AND ended_at IS NULL;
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
    INSERT INTO public.stock_models VALUES ('${ids.model}'), ('${ids.otherModel}');
    INSERT INTO public.stock_equipments (id, model_id, serial_number, operational_status, presence_confirmed, asset_condition) VALUES
      ('${ids.equipment}', '${ids.model}', 'SER-01', 'available', true, 'good'),
      ('${ids.raceEquipment}', '${ids.model}', NULL, 'available', true, 'good'),
      ('${ids.unknownConditionEquipment}', '${ids.model}', NULL, 'unconfirmed', true, NULL),
      ('${ids.brokenEquipment}', '${ids.model}', NULL, 'unconfirmed', true, 'broken');
    INSERT INTO public.stock_assignments
      (id, assignment_number, stock_model_id, user_id, serial_number, status, assigned_date, returned_date, notes, department, subsidiary)
    VALUES
      ('${ids.firstEnded}', 'ASG-1', '${ids.model}', '${ids.collaborator}', 'SER-01', 'returned', DATE '2023-01-01', DATE '2023-12-31', 'old note 1', 'D1', 'Branch A'),
      ('${ids.secondEnded}', 'ASG-2', '${ids.model}', '${ids.collaborator}', 'SER-01', 'returned', DATE '2024-01-01', DATE '2024-12-31', 'old note 2', 'D2', 'Branch A'),
      ('${ids.currentActive}', 'ASG-3', '${ids.model}', '${ids.collaborator}', 'SER-01', 'assigned', DATE '2025-01-01', NULL, 'active note', 'D3', 'Branch A'),
      ('${ids.conflictingActive}', 'ASG-4', '${ids.model}', '${ids.collaborator}', NULL, 'assigned', DATE '2025-02-01', NULL, NULL, NULL, NULL),
      ('${ids.wrongModel}', 'ASG-5', '${ids.otherModel}', '${ids.collaborator}', NULL, 'assigned', DATE '2025-03-01', NULL, NULL, NULL, NULL),
      ('${ids.raceOne}', 'ASG-6', '${ids.model}', '${ids.collaborator}', NULL, 'assigned', DATE '2025-01-01', NULL, NULL, NULL, NULL),
      ('${ids.raceTwo}', 'ASG-7', '${ids.model}', '${ids.collaborator}', NULL, 'assigned', DATE '2025-01-01', NULL, NULL, NULL, NULL),
      ('${ids.overlappingEnded}', 'ASG-8', '${ids.model}', '${ids.collaborator}', 'SER-01', 'returned', DATE '2025-02-01', DATE '2025-03-01', NULL, NULL, NULL);
  `)

  const firstMigration = await readFile(new URL("../supabase/migrations/20261222100000_reconcile_stock_assignment_manually.sql", import.meta.url), "utf8")
  const correction = await readFile(new URL("../supabase/migrations/20261222110000_allow_sequential_stock_reconciliation.sql", import.meta.url), "utf8")
  const targetedCorrection = await readFile(new URL("../supabase/migrations/20261222120000_enforce_stock_availability_and_lock_order.sql", import.meta.url), "utf8")
  await db.exec(firstMigration)
  await db.exec(correction)
  await db.exec(targetedCorrection)

  const oldBefore = (await db.query(`SELECT assignment_number, user_id, assigned_date, returned_date, serial_number, notes, department, subsidiary FROM public.stock_assignments WHERE id='${ids.firstEnded}'`)).rows[0]
  const expectedStats = [
    { active: 0, unresolved: 7, physical: 4, available: 2 },
    { active: 0, unresolved: 6, physical: 4, available: 2 },
    { active: 1, unresolved: 5, physical: 4, available: 1 },
  ]
  for (const [index, assignmentId] of [ids.firstEnded, ids.secondEnded, ids.currentActive].entries()) {
    await db.query(`SELECT public.reconcile_stock_assignment('${assignmentId}', '${ids.equipment}', '${ids.actor}')`)
    const currentStats = (await db.query(`
      SELECT
        (SELECT count(*)::int FROM public.stock_assignments WHERE equipment_id IS NOT NULL AND status='assigned' AND ended_at IS NULL) AS active,
        (SELECT count(*)::int FROM public.stock_assignments WHERE equipment_id IS NULL) AS unresolved,
        (SELECT count(*)::int FROM public.stock_equipments) AS physical,
        (SELECT count(*)::int FROM public.stock_equipments e WHERE e.operational_status='available'
          AND NOT EXISTS (SELECT 1 FROM public.stock_assignments a WHERE a.equipment_id=e.id AND a.status='assigned' AND a.ended_at IS NULL)) AS available
    `)).rows[0]
    assert.deepEqual(currentStats, expectedStats[index])
  }
  const oldAfter = (await db.query(`SELECT assignment_number, user_id, assigned_date, returned_date, serial_number, notes, department, subsidiary FROM public.stock_assignments WHERE id='${ids.firstEnded}'`)).rows[0]
  assert.deepEqual(oldAfter, oldBefore)
  assert.equal((await db.query(`SELECT count(*)::int AS n FROM public.stock_assignments WHERE equipment_id='${ids.equipment}'`)).rows[0].n, 3)
  assert.equal((await db.query(`SELECT legacy_assignment_id FROM public.stock_equipments WHERE id='${ids.equipment}'`)).rows[0].legacy_assignment_id, ids.firstEnded)
  assert.equal((await db.query(`SELECT operational_status FROM public.stock_equipments WHERE id='${ids.equipment}'`)).rows[0].operational_status, "assigned")
  assert.equal((await db.query(`SELECT count(*)::int AS n FROM public.stock_migration_map WHERE target_id='${ids.equipment}' AND resolution_status='approved'`)).rows[0].n, 3)
  assert.equal((await db.query("SELECT count(*)::int AS n FROM public.stock_logs WHERE action='stock_assignment_manually_reconciled'")).rows[0].n, 3)
  await assert.rejects(
    db.query(`INSERT INTO public.stock_equipments (id, model_id, operational_status, presence_confirmed, asset_condition) VALUES ('30000000-0000-4000-8000-000000000010', '${ids.model}', 'available', true, NULL)`),
    /stock_equipments_availability_check/
  )
  await assert.rejects(
    db.query(`INSERT INTO public.stock_equipments (id, model_id, operational_status, presence_confirmed, asset_condition) VALUES ('30000000-0000-4000-8000-000000000011', '${ids.model}', 'available', true, 'broken')`),
    /stock_equipments_availability_check/
  )
  await assert.rejects(
    db.query(`INSERT INTO public.stock_equipments (id, model_id, operational_status, presence_confirmed, asset_condition) VALUES ('30000000-0000-4000-8000-000000000012', '${ids.model}', 'available', false, 'good')`),
    /stock_equipments_availability_check/
  )

  await assert.rejects(db.query(`SELECT public.reconcile_stock_assignment('${ids.overlappingEnded}', '${ids.equipment}', '${ids.actor}')`), /overlaps another assignment/)
  await assert.rejects(db.query(`SELECT public.reconcile_stock_assignment('${ids.conflictingActive}', '${ids.unknownConditionEquipment}', '${ids.actor}')`), /physically eligible/)
  await assert.rejects(db.query(`SELECT public.reconcile_stock_assignment('${ids.conflictingActive}', '${ids.brokenEquipment}', '${ids.actor}')`), /physically eligible/)
  await assert.rejects(db.query(`SELECT public.reconcile_stock_assignment('${ids.wrongModel}', '${ids.equipment}', '${ids.actor}')`), /models do not match/)
  await assert.rejects(db.query(`SELECT public.reconcile_stock_assignment('${ids.conflictingActive}', '${ids.unknownEquipment}', '${ids.actor}')`), /does not exist/)

  const raceResults = await Promise.allSettled([
    db.query(`SELECT public.reconcile_stock_assignment('${ids.raceOne}', '${ids.raceEquipment}', '${ids.actor}')`),
    db.query(`SELECT public.reconcile_stock_assignment('${ids.raceTwo}', '${ids.raceEquipment}', '${ids.actor}')`),
  ])
  assert.equal(raceResults.filter((result) => result.status === "fulfilled").length, 1)
  assert.equal((await db.query(`SELECT count(*)::int AS n FROM public.stock_assignments WHERE equipment_id='${ids.raceEquipment}' AND ended_at IS NULL AND status='assigned'`)).rows[0].n, 1)

  console.log("Sequential stock reconciliation migration validation passed.")
} finally {
  await db.close()
}
