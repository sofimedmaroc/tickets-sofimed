import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

const database = new PGlite()
const actorId = "11111111-1111-4111-8111-111111111111"
const secondAdminId = "22222222-2222-4222-8222-222222222222"
const noEquipmentUserId = "33333333-3333-4333-8333-333333333333"
const oneEquipmentUserId = "44444444-4444-4444-8444-444444444444"
const multiEquipmentUserId = "55555555-5555-4555-8555-555555555555"
const brokenEquipmentUserId = "66666666-6666-4666-8666-666666666666"
const rollbackUserId = "77777777-7777-4777-8777-777777777777"
const inactiveAttemptUserId = "88888888-8888-4888-8888-888888888888"
const categoryId = "99999999-9999-4999-8999-999999999999"
const modelId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const subsidiaryId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"

const equipmentIds = {
  one: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  multiAvailable: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  multiBroken: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  broken: "ffffffff-ffff-4fff-8fff-ffffffffffff",
  rollbackFirst: "12121212-1212-4121-8121-121212121212",
  rollbackSecond: "13131313-1313-4131-8131-131313131313",
}

async function addEquipmentAndAssignment(id, userId, serial) {
  const { rows } = await database.query(`
    INSERT INTO public.stock_equipments (
      id, model_id, serial_number, asset_condition, operational_status,
      presence_confirmed, serial_verified, reconciliation_status, subsidiary_id
    )
    VALUES ($1, $2, $3, 'good', 'assigned', true, true, 'confirmed', $4)
    RETURNING id
  `, [id, modelId, serial, subsidiaryId])
  assert.equal(rows[0].id, id)

  const assignment = await database.query(`
    INSERT INTO public.stock_assignments (
      stock_model_id, user_id, equipment_id, serial_number, condition,
      status, assigned_date, assigned_at, assigned_by, subsidiary,
      legacy_migration_status
    )
    VALUES ($1, $2, $3, $4, 'good', 'assigned', CURRENT_DATE, now(), $5, 'HQ', 'confirmed')
    RETURNING id
  `, [modelId, userId, id, serial, actorId])
  return assignment.rows[0].id
}

async function archiveUser(userId, reason, returns = [], who = actorId) {
  const { rows } = await database.query(`
    SELECT public.archive_stock_user(
      p_user_id => $1,
      p_archive_reason => $2,
      p_return_items => $3::jsonb,
      p_actor_id => $4
    ) AS result
  `, [userId, reason, JSON.stringify(returns), who])
  return rows[0].result
}

function returnedItem(assignmentId, condition = "good", nextStatus = "available") {
  return {
    assignment_id: assignmentId,
    physically_returned: true,
    condition,
    next_status: nextStatus,
    location: "Magasin",
    comment: "Contrôle de restitution",
  }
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
      email text NOT NULL,
      full_name text NOT NULL,
      department text NOT NULL,
      subsidiary text NOT NULL,
      role text NOT NULL,
      is_active boolean NOT NULL,
      account_status text NOT NULL DEFAULT 'approved',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE public.subsidiaries (id uuid PRIMARY KEY, name text NOT NULL);
    CREATE TABLE public.stock_categories (id uuid PRIMARY KEY, is_active boolean NOT NULL DEFAULT true);
    CREATE TABLE public.stock_models (
      id uuid PRIMARY KEY,
      model_number text UNIQUE NOT NULL,
      name text NOT NULL,
      description text,
      category_id uuid,
      brand text NOT NULL,
      model text NOT NULL,
      characteristics text,
      specifications jsonb,
      purchase_price numeric,
      sell_price numeric,
      is_active boolean NOT NULL DEFAULT true
    );
    CREATE TABLE public.stock_assignments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      assignment_number text,
      stock_model_id uuid,
      user_id uuid,
      equipment_id uuid,
      serial_number text,
      imei_1 text,
      imei_2 text,
      ip_address inet,
      condition text,
      status text,
      assigned_date date,
      returned_date date,
      notes text,
      department text,
      subsidiary text,
      assigned_at timestamptz,
      assigned_by uuid,
      ended_at timestamptz,
      ended_by uuid,
      end_reason text,
      return_condition text,
      return_comment text,
      legacy_migration_status text,
      updated_at timestamptz NOT NULL DEFAULT now()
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
      legacy_model_id uuid,
      legacy_assignment_id uuid,
      legacy_old_id integer,
      legacy_data jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_by uuid,
      updated_by uuid,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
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
    INSERT INTO public.profiles (id, email, full_name, department, subsidiary, role, is_active)
    VALUES
      ('${actorId}', 'admin@example.test', 'Admin', 'IT', 'HQ', 'admin', true),
      ('${secondAdminId}', 'admin2@example.test', 'Admin 2', 'IT', 'HQ', 'admin', true),
      ('${noEquipmentUserId}', 'none@example.test', 'No Equipment', 'Ops', 'HQ', 'user', true),
      ('${oneEquipmentUserId}', 'one@example.test', 'One Equipment', 'Ops', 'HQ', 'user', true),
      ('${multiEquipmentUserId}', 'multi@example.test', 'Multiple Equipment', 'Ops', 'HQ', 'user', true),
      ('${brokenEquipmentUserId}', 'broken@example.test', 'Broken Equipment', 'Ops', 'HQ', 'user', true),
      ('${rollbackUserId}', 'rollback@example.test', 'Rollback Equipment', 'Ops', 'HQ', 'user', true),
      ('${inactiveAttemptUserId}', 'inactive@example.test', 'Inactive Attempt', 'Ops', 'HQ', 'user', false);
    INSERT INTO public.subsidiaries VALUES ('${subsidiaryId}', 'HQ');
    INSERT INTO public.stock_categories VALUES ('${categoryId}', true);
    INSERT INTO public.stock_models (
      id, model_number, name, category_id, brand, model, is_active
    ) VALUES ('${modelId}', 'MDL-TEST-1', 'Test laptop', '${categoryId}', 'HP', 'EliteBook', true);
    CREATE UNIQUE INDEX uq_stock_assignments_active_equipment
      ON public.stock_assignments(equipment_id)
      WHERE equipment_id IS NOT NULL AND ended_at IS NULL;
  `)

  const transactionFunctions = await readFile(
    new URL("../supabase/migrations/20261221143000_create_stock_transaction_functions.sql", import.meta.url),
    "utf8",
  )
  await database.exec(transactionFunctions)

  const migration = await readFile(
    new URL("../supabase/migrations/20261227100000_archive_users_with_stock_returns.sql", import.meta.url),
    "utf8",
  )
  await database.exec(migration)
  await database.exec(migration)

  const noGearResult = await archiveUser(noEquipmentUserId, "Départ de l’entreprise")
  assert.equal(noGearResult.archived_now, true)
  assert.equal(noGearResult.returned_count, 0)
  assert.equal(noGearResult.pending_count, 0)
  await assert.rejects(database.query(
    "UPDATE public.profiles SET is_active = true WHERE id = $1",
    [noEquipmentUserId],
  ))
  await assert.rejects(database.query(
    "UPDATE public.profiles SET archived_at = NULL WHERE id = $1",
    [noEquipmentUserId],
  ))

  const oneAssignment = await addEquipmentAndAssignment(
    equipmentIds.one,
    oneEquipmentUserId,
    "SERIAL-ONE",
  )
  const oneResult = await archiveUser(
    oneEquipmentUserId,
    "Fin de contrat",
    [returnedItem(oneAssignment)],
  )
  assert.equal(oneResult.returned_count, 1)
  assert.equal(oneResult.pending_count, 0)
  const oneState = await database.query(`
    SELECT p.is_active, p.archived_at IS NOT NULL AS archived, p.archive_reason,
           a.status AS assignment_status, a.ended_at IS NOT NULL AS assignment_ended,
           a.archive_return_status, e.operational_status AS equipment_status
    FROM public.profiles p
    JOIN public.stock_assignments a ON a.user_id = p.id
    JOIN public.stock_equipments e ON e.id = a.equipment_id
    WHERE p.id = $1
  `, [oneEquipmentUserId])
  assert.deepEqual(oneState.rows[0], {
    is_active: false,
    archived: true,
    archive_reason: "Fin de contrat",
    assignment_status: "returned",
    assignment_ended: true,
    archive_return_status: "returned",
    equipment_status: "available",
  })

  const multiAvailableAssignment = await addEquipmentAndAssignment(
    equipmentIds.multiAvailable,
    multiEquipmentUserId,
    "SERIAL-MULTI-1",
  )
  const multiBrokenAssignment = await addEquipmentAndAssignment(
    equipmentIds.multiBroken,
    multiEquipmentUserId,
    "SERIAL-MULTI-2",
  )
  const legacyMultiAssignment = await database.query(`
    INSERT INTO public.stock_assignments (
      stock_model_id, user_id, serial_number, condition, status,
      assigned_date, assigned_at, assigned_by, subsidiary, legacy_migration_status
    )
    VALUES ($1, $2, 'LEGACY-MULTI', 'good', 'assigned', CURRENT_DATE, now(), $3, 'HQ', 'unresolved')
    RETURNING id
  `, [modelId, multiEquipmentUserId, actorId])
  const partialResult = await archiveUser(
    multiEquipmentUserId,
    "Départ",
    [returnedItem(multiAvailableAssignment)],
  )
  assert.equal(partialResult.returned_count, 1)
  assert.equal(partialResult.pending_count, 2)
  const waitingState = await database.query(`
    SELECT a.status, a.ended_at, a.archive_return_status, e.operational_status
    FROM public.stock_assignments a
    JOIN public.stock_equipments e ON e.id = a.equipment_id
    WHERE a.id = $1
  `, [multiBrokenAssignment])
  assert.deepEqual(waitingState.rows[0], {
    status: "assigned",
    ended_at: null,
    archive_return_status: "pending",
    operational_status: "assigned",
  })

  const completedPartialReturn = await archiveUser(
    multiEquipmentUserId,
    null,
    [returnedItem(multiBrokenAssignment, "broken", "out_of_service")],
  )
  assert.equal(completedPartialReturn.archived_now, false)
  assert.equal(completedPartialReturn.pending_count, 1)
  const legacyWaiting = await database.query(`
    SELECT status, ended_at, archive_return_status
    FROM public.stock_assignments WHERE id = $1
  `, [legacyMultiAssignment.rows[0].id])
  assert.deepEqual(legacyWaiting.rows[0], {
    status: "assigned",
    ended_at: null,
    archive_return_status: "pending",
  })
  const brokenState = await database.query(`
    SELECT a.status, a.archive_return_status, e.operational_status, e.asset_condition
    FROM public.stock_assignments a
    JOIN public.stock_equipments e ON e.id = a.equipment_id
    WHERE a.id = $1
  `, [multiBrokenAssignment])
  assert.deepEqual(brokenState.rows[0], {
    status: "returned",
    archive_return_status: "returned",
    operational_status: "out_of_service",
    asset_condition: "broken",
  })

  const brokenAssignment = await addEquipmentAndAssignment(
    equipmentIds.broken,
    brokenEquipmentUserId,
    "SERIAL-BROKEN",
  )
  await assert.rejects(archiveUser(
    brokenEquipmentUserId,
    "Fin de contrat",
    [returnedItem(brokenAssignment, "broken", "available")],
  ))
  const brokenRollback = await database.query(`
    SELECT p.is_active, a.status, a.ended_at, e.operational_status
    FROM public.profiles p
    JOIN public.stock_assignments a ON a.user_id = p.id
    JOIN public.stock_equipments e ON e.id = a.equipment_id
    WHERE p.id = $1
  `, [brokenEquipmentUserId])
  assert.deepEqual(brokenRollback.rows[0], {
    is_active: true,
    status: "assigned",
    ended_at: null,
    operational_status: "assigned",
  })

  const rollbackFirst = await addEquipmentAndAssignment(
    equipmentIds.rollbackFirst,
    rollbackUserId,
    "SERIAL-ROLLBACK-1",
  )
  const rollbackSecond = await addEquipmentAndAssignment(
    equipmentIds.rollbackSecond,
    rollbackUserId,
    "SERIAL-ROLLBACK-2",
  )
  const beforeFailure = await database.query(`
    SELECT
      (SELECT count(*) FROM public.stock_movements) AS movements,
      (SELECT count(*) FROM public.stock_logs) AS logs
  `)
  await assert.rejects(archiveUser(rollbackUserId, "Rollback test", [
    returnedItem(rollbackFirst),
    returnedItem(rollbackSecond, "broken", "available"),
  ]))
  const afterFailure = await database.query(`
    SELECT
      (SELECT count(*) FROM public.stock_movements) AS movements,
      (SELECT count(*) FROM public.stock_logs) AS logs
  `)
  assert.deepEqual(afterFailure.rows[0], beforeFailure.rows[0])
  const rollbackState = await database.query(`
    SELECT p.is_active, p.archived_at, a.status, a.ended_at,
           a.archive_return_status, e.operational_status
    FROM public.profiles p
    JOIN public.stock_assignments a ON a.user_id = p.id
    JOIN public.stock_equipments e ON e.id = a.equipment_id
    WHERE p.id = $1
    ORDER BY a.id
  `, [rollbackUserId])
  assert.equal(rollbackState.rows.length, 2)
  for (const row of rollbackState.rows) {
    assert.equal(row.is_active, true)
    assert.equal(row.archived_at, null)
    assert.equal(row.status, "assigned")
    assert.equal(row.ended_at, null)
    assert.equal(row.archive_return_status, "not_applicable")
    assert.equal(row.operational_status, "assigned")
  }

  const reassignedId = "15151515-1515-4151-8151-151515151515"
  await database.query(`
    INSERT INTO public.profiles (id, email, full_name, department, subsidiary, role, is_active)
    VALUES ($1, 'new-owner@example.test', 'New Owner', 'Ops', 'HQ', 'user', true)
  `, [reassignedId])
  await database.query(`
    SELECT public.assign_stock_equipment(
      p_equipment_id => $1,
      p_collaborator_id => $2,
      p_subsidiary_id => $3,
      p_actor_id => $4
    )
  `, [equipmentIds.multiAvailable, reassignedId, subsidiaryId, actorId])
  const reassignmentHistory = await database.query(`
    SELECT user_id, status, ended_at, archive_return_status
    FROM public.stock_assignments
    WHERE equipment_id = $1
    ORDER BY assigned_at
  `, [equipmentIds.multiAvailable])
  assert.equal(reassignmentHistory.rows.length, 2)
  assert.equal(reassignmentHistory.rows[0].status, "returned")
  assert.ok(reassignmentHistory.rows[0].ended_at)
  assert.equal(reassignmentHistory.rows[0].archive_return_status, "returned")
  assert.equal(reassignmentHistory.rows[1].user_id, reassignedId)
  assert.equal(reassignmentHistory.rows[1].status, "assigned")
  assert.equal(reassignmentHistory.rows[1].ended_at, null)

  await assert.rejects(database.query(`
    SELECT public.assign_stock_equipment(
      p_equipment_id => $1,
      p_collaborator_id => $2,
      p_subsidiary_id => $3,
      p_actor_id => $4
    )
  `, [equipmentIds.one, oneEquipmentUserId, subsidiaryId, actorId]))
  await assert.rejects(database.query(`
    INSERT INTO public.stock_assignments (
      stock_model_id, user_id, condition, status, assigned_date
    ) VALUES ($1, $2, 'good', 'assigned', CURRENT_DATE)
  `, [modelId, oneEquipmentUserId]))

  const previouslyDisabledResult = await archiveUser(
    inactiveAttemptUserId,
    "Archivage d’un compte déjà désactivé",
  )
  assert.equal(previouslyDisabledResult.archived_now, true)

  await assert.rejects(archiveUser(
    noEquipmentUserId,
    "Unauthorized",
    [],
    inactiveAttemptUserId,
  ))
  await assert.rejects(archiveUser(actorId, "Self archive"))
  await assert.rejects(archiveUser(secondAdminId, "Last admin guard", [], secondAdminId))

  const auditCounts = await database.query(`
    SELECT
      count(*) FILTER (WHERE action = 'user_archived')::integer AS archived_events,
      count(*) FILTER (WHERE action = 'user_archive_returns_recorded')::integer AS return_events,
      count(*) FILTER (WHERE action = 'stock_equipment_returned')::integer AS physical_returns
    FROM public.stock_logs
  `)
  assert.ok(auditCounts.rows[0].archived_events >= 4)
  assert.ok(auditCounts.rows[0].return_events >= 1)
  assert.ok(auditCounts.rows[0].physical_returns >= 3)

  console.log("Stock user archival, restitution, authorization and rollback tests passed.")
} finally {
  await database.close()
}
