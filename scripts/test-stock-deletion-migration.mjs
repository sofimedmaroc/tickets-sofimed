import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

const database = new PGlite()
const adminId = "11111111-1111-4111-8111-111111111111"
const collaboratorId = "22222222-2222-4222-8222-222222222222"
const otherCollaboratorId = "23232323-2323-4232-8232-232323232323"
const categoryId = "33333333-3333-4333-8333-333333333333"
const subsidiaryId = "34343434-3434-4343-8343-343434343434"
const activeModelId = "44444444-4444-4444-8444-444444444444"
const activeEquipmentId = "55555555-5555-4555-8555-555555555555"
const activeAssignmentId = "66666666-6666-4666-8666-666666666666"
const archivedModelId = "77777777-7777-4777-8777-777777777777"
const archivedEquipmentId = "88888888-8888-4888-8888-888888888888"
const archivedAssignmentId = "99999999-9999-4999-8999-999999999999"
const emptyModelId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const staleModelId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const staleEquipmentId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
const staleAssignmentId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"
const noEquipmentModelId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee"
const noEquipmentAssignmentId1 = "ffffffff-ffff-4fff-8fff-ffffffffffff"
const noEquipmentAssignmentId2 = "12121212-1212-4121-8121-121212121212"
const pendingNoEquipmentModelId = "29292929-2929-4929-8929-292929292929"
const pendingNoEquipmentAssignmentId = "30303030-3030-4030-8030-303030303030"
const mixedModelId = "13131313-1313-4131-8131-131313131313"
const mixedActiveEquipmentId = "14141414-1414-4141-8141-141414141414"
const mixedActiveAssignmentId = "15151515-1515-4151-8151-151515151515"
const mixedArchivedEquipmentId = "16161616-1616-4161-8161-161616161616"
const mixedArchivedAssignmentId = "17171717-1717-4171-8171-171717171717"
const rollbackModelId = "18181818-1818-4181-8181-181818181818"
const rollbackEquipmentId = "19191919-1919-4191-8191-191919191919"
const rollbackAssignmentId = "20202020-2020-4020-8020-202020202020"
const reassignmentModelId = "22222222-2222-4222-8222-222222222223"
const reassignmentEquipmentId = "23232323-2323-4232-8232-232323232324"
const reassignmentAssignmentId = "24242424-2424-4242-8242-242424242424"
const reconciliationModelId = "25252525-2525-4252-8252-252525252525"
const reconciliationEquipmentId = "26262626-2626-4262-8262-262626262626"
const reconciliationAssignmentId = "27272727-2727-4272-8272-272727272727"

async function createModel(id, modelNumber) {
  await database.query(`
    INSERT INTO public.stock_models (id, model_number, name, category_id, brand, model)
    VALUES ($1, $2, $3, $4, 'Test', 'Model')
  `, [id, modelNumber, modelNumber, categoryId])
}

function getFunctionDefinition(sql, functionName) {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${functionName}(`)
  assert.notEqual(start, -1, `Could not find production function ${functionName}`)
  const bodyStart = sql.indexOf("AS $$", start)
  assert.notEqual(bodyStart, -1, `Could not find function body for ${functionName}`)
  const end = sql.indexOf("$$;", bodyStart)
  assert.notEqual(end, -1, `Could not find function terminator for ${functionName}`)
  return sql.slice(start, end + 3)
}

async function createAssignment({
  modelId,
  equipmentId,
  assignmentId,
  status,
  endedAt = null,
}) {
  await database.query(`
    INSERT INTO public.stock_equipments (
      id, model_id, operational_status, presence_confirmed, asset_condition, location
    ) VALUES ($1, $2, $3, true, 'good', 'Warehouse')
  `, [equipmentId, modelId, status === "assigned" && endedAt === null ? "assigned" : "available"])
  await database.query(`
    INSERT INTO public.stock_assignments (
      id, assignment_number, stock_model_id, user_id, equipment_id,
      status, assigned_date, assigned_at, condition, ended_at, archive_return_status
    ) VALUES (
      $1, $2, $3, $4, $5, $6, CURRENT_DATE, now(), 'good', $7,
      'not_applicable'
    )
  `, [
    assignmentId,
    `ASG-${assignmentId.slice(0, 8)}`,
    modelId,
    collaboratorId,
    equipmentId,
    status,
    endedAt,
  ])
}

async function deleteAssignment(assignmentId, options = {}) {
  return asServiceRole(() => database.query(`
      SELECT public.delete_stock_assignment_with_audit(
        p_assignment_id => $1,
        p_physical_return_confirmed => $2,
        p_return_condition => $3,
        p_new_status => $4,
        p_actor_id => $5
      )
    `, [
      assignmentId,
      options.physicalReturnConfirmed ?? false,
      options.returnCondition ?? null,
      options.newStatus ?? null,
      options.actorId ?? adminId,
    ]))
}

async function deleteModel(modelId, actorId = adminId) {
  return asServiceRole(() => database.query(`
      SELECT public.delete_stock_model_if_unused(
        p_model_id => $1,
        p_actor_id => $2
      )
    `, [modelId, actorId]))
}

async function asServiceRole(operation) {
  return asDatabaseRole("service_role", operation)
}

async function asDatabaseRole(role, operation) {
  assert.ok(["service_role", "authenticated"].includes(role))
  await database.exec(`SET ROLE ${role}`)
  try {
    return await operation()
  } finally {
    await database.exec("RESET ROLE")
  }
}

try {
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.role() RETURNS text
      LANGUAGE sql STABLE
      AS $function$
        SELECT COALESCE(
          NULLIF(current_setting('request.jwt.claim.role', true), ''),
          'service_role'
        )
      $function$;
    CREATE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE
      AS $function$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
      $function$;
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY,
      role text NOT NULL,
      is_active boolean NOT NULL,
      archived_at timestamptz,
      full_name text,
      department text,
      subsidiary text
    );
    CREATE TABLE public.stock_categories (id uuid PRIMARY KEY);
    CREATE TABLE public.stock_models (
      id uuid PRIMARY KEY,
      model_number text NOT NULL UNIQUE,
      name text NOT NULL,
      description text,
      category_id uuid REFERENCES public.stock_categories(id),
      brand text NOT NULL,
      model text NOT NULL,
      characteristics text,
      specifications jsonb,
      purchase_price numeric,
      sell_price numeric,
      is_active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE public.stock_equipments (
      id uuid PRIMARY KEY,
      model_id uuid NOT NULL REFERENCES public.stock_models(id) ON DELETE RESTRICT,
      legacy_model_id uuid REFERENCES public.stock_models(id) ON DELETE RESTRICT,
      equipment_number text,
      serial_number text,
      imei_1 text,
      imei_2 text,
      ip_address inet,
      operational_status text NOT NULL,
      presence_confirmed boolean,
      asset_condition text,
      subsidiary_id uuid,
      location text,
      deactivated_at timestamptz,
      legacy_assignment_id uuid,
      reconciliation_status text NOT NULL DEFAULT 'unresolved',
      updated_by uuid,
      updated_at timestamptz
    );
    CREATE TABLE public.stock_assignments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      assignment_number text NOT NULL DEFAULT ('ASG-' || gen_random_uuid()::text),
      stock_model_id uuid NOT NULL REFERENCES public.stock_models(id) ON DELETE RESTRICT,
      user_id uuid NOT NULL REFERENCES public.profiles(id),
      equipment_id uuid REFERENCES public.stock_equipments(id) ON DELETE RESTRICT,
      status text NOT NULL,
      assigned_date date NOT NULL,
      assigned_at timestamptz,
      assigned_by uuid,
      returned_date date,
      ended_at timestamptz,
      ended_by uuid,
      end_reason text,
      condition text,
      return_condition text,
      return_comment text,
      archive_return_status text NOT NULL DEFAULT 'not_applicable',
      serial_number text,
      imei_1 text,
      imei_2 text,
      ip_address text,
      notes text,
      department text,
      subsidiary text,
      archived_date date,
      archived_by uuid,
      last_user_id uuid,
      archive_reason text,
      legacy_migration_status text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE public.stock_movements (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      equipment_id uuid NOT NULL REFERENCES public.stock_equipments(id) ON DELETE RESTRICT,
      assignment_id uuid REFERENCES public.stock_assignments(id) ON DELETE RESTRICT,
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
    CREATE TABLE public.stock_assignment_documents (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      assignment_id uuid NOT NULL REFERENCES public.stock_assignments(id) ON DELETE RESTRICT,
      generated_file_path text,
      signed_file_path text
    );
    CREATE TABLE public.subsidiaries (
      id uuid PRIMARY KEY,
      name text NOT NULL
    );
    CREATE TABLE public.stock_migration_map (
      source_table text NOT NULL,
      source_id uuid NOT NULL,
      target_table text NOT NULL,
      target_id uuid NOT NULL,
      match_type text NOT NULL,
      confidence text NOT NULL,
      resolution_status text NOT NULL,
      evidence jsonb NOT NULL,
      reviewed_by uuid,
      reviewed_at timestamptz NOT NULL,
      UNIQUE (source_table, source_id, target_table)
    );
    GRANT SELECT, INSERT, UPDATE, DELETE
      ON public.stock_assignments, public.stock_models
      TO service_role;
    GRANT SELECT ON public.profiles TO authenticated;
    CREATE FUNCTION public.prevent_stock_history_mutation()
    RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'Stock history is append-only';
    END;
    $$;
    INSERT INTO public.profiles (id, role, is_active)
    VALUES
      ('${adminId}', 'admin', true),
      ('${collaboratorId}', 'user', true),
      ('${otherCollaboratorId}', 'user', true);
    INSERT INTO public.stock_categories VALUES ('${categoryId}');
    INSERT INTO public.subsidiaries VALUES ('${subsidiaryId}', 'Test Office');
  `)

  const stockFunctionsMigration = await readFile(
    new URL("../supabase/migrations/20261221143000_create_stock_transaction_functions.sql", import.meta.url),
    "utf8",
  )
  const reconciliationMigration = await readFile(
    new URL("../supabase/migrations/20261222120000_enforce_stock_availability_and_lock_order.sql", import.meta.url),
    "utf8",
  )
  await database.exec([
    getFunctionDefinition(stockFunctionsMigration, "resolve_stock_actor"),
    getFunctionDefinition(stockFunctionsMigration, "assign_stock_equipment"),
    getFunctionDefinition(stockFunctionsMigration, "return_stock_equipment"),
    getFunctionDefinition(stockFunctionsMigration, "reassign_stock_equipment"),
    getFunctionDefinition(reconciliationMigration, "reconcile_stock_assignment"),
  ].join("\n"))
  await database.exec(`
    REVOKE ALL ON FUNCTION public.resolve_stock_actor(uuid)
      FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.resolve_stock_actor(uuid) TO service_role;
  `)

  const migration = await readFile(
    new URL("../supabase/migrations/20261229160000_safe_stock_assignment_and_model_deletion.sql", import.meta.url),
    "utf8",
  )
  await database.exec(migration)
  await database.exec(migration)

  async function setJwt(role, userId = null) {
    await database.query(`
      SELECT set_config('request.jwt.claim.role', $1, false),
             set_config('request.jwt.claim.sub', $2, false)
    `, [role, userId || ""])
  }

  await setJwt("authenticated", collaboratorId)
  await assert.rejects(
    asDatabaseRole("authenticated", () => database.query(`
      SELECT public.assign_stock_equipment(
        p_equipment_id => $1,
        p_collaborator_id => $2,
        p_subsidiary_id => $3,
        p_actor_id => $4
      )
    `, [
      activeEquipmentId,
      collaboratorId,
      subsidiaryId,
      adminId,
    ])),
    (error) => error.code === "42501",
  )
  await assert.rejects(
    asDatabaseRole("authenticated", () => database.query(`
      SELECT public.assign_stock_equipment(
        p_equipment_id => $1,
        p_collaborator_id => $2,
        p_subsidiary_id => $3
      )
    `, [activeEquipmentId, collaboratorId, subsidiaryId])),
    (error) => error.code === "42501",
  )
  await database.query(
    "UPDATE public.profiles SET archived_at = now() WHERE id = $1",
    [adminId],
  )
  await setJwt("authenticated", adminId)
  await assert.rejects(
    asDatabaseRole("authenticated", () => database.query(`
      SELECT public.assign_stock_equipment(
        p_equipment_id => $1,
        p_collaborator_id => $2,
        p_subsidiary_id => $3
      )
    `, [activeEquipmentId, collaboratorId, subsidiaryId])),
    (error) => error.code === "42501",
  )
  await database.query(
    "UPDATE public.profiles SET archived_at = NULL WHERE id = $1",
    [adminId],
  )
  await setJwt("service_role")

  await createModel(activeModelId, "MDL-ACTIVE")
  await createAssignment({
    modelId: activeModelId,
    equipmentId: activeEquipmentId,
    assignmentId: activeAssignmentId,
    status: "assigned",
  })
  await database.query(`
    INSERT INTO public.stock_assignment_documents (
      assignment_id, generated_file_path, signed_file_path
    ) VALUES ($1, 'reports/generated.pdf', 'reports/signed.pdf')
  `, [activeAssignmentId])

  await assert.rejects(deleteAssignment(activeAssignmentId, { actorId: collaboratorId }))
  await assert.rejects(deleteAssignment(activeAssignmentId))
  const unchangedBeforeReturn = await database.query(`
    SELECT a.deleted_at, a.status, e.operational_status,
           (SELECT count(*)::integer FROM public.stock_movements) AS movement_count
    FROM public.stock_assignments a
    JOIN public.stock_equipments e ON e.id = a.equipment_id
    WHERE a.id = $1
  `, [activeAssignmentId])
  assert.deepEqual(unchangedBeforeReturn.rows[0], {
    deleted_at: null,
    status: "assigned",
    operational_status: "assigned",
    movement_count: 0,
  })

  await deleteAssignment(activeAssignmentId, {
    physicalReturnConfirmed: true,
    returnCondition: "good",
    newStatus: "available",
  })
  const activeResult = await database.query(`
    SELECT a.deleted_at IS NOT NULL AS deleted, a.deleted_by, a.stock_model_id, a.user_id, a.status,
           e.operational_status, e.location,
           (SELECT count(*)::integer FROM public.stock_movements WHERE assignment_id = a.id) AS movements,
           (SELECT count(*)::integer FROM public.stock_assignment_documents WHERE assignment_id = a.id) AS documents,
           (SELECT count(*)::integer FROM public.stock_assignment_deletion_archive WHERE assignment_id = a.id) AS archives,
           (SELECT deleted_by FROM public.stock_assignment_deletion_archive WHERE assignment_id = a.id) AS archived_by
    FROM public.stock_assignments a
    JOIN public.stock_equipments e ON e.id = $2
    WHERE a.id = $1
  `, [activeAssignmentId, activeEquipmentId])
  assert.deepEqual(activeResult.rows[0], {
    deleted: true,
    deleted_by: adminId,
    stock_model_id: null,
    user_id: collaboratorId,
    status: "returned",
    operational_status: "available",
    location: "Warehouse",
    movements: 1,
    documents: 1,
    archives: 1,
    archived_by: adminId,
  })

  await setJwt("authenticated", collaboratorId)
  const collaboratorArchiveRows = await asDatabaseRole("authenticated", () =>
    database.query("SELECT count(*)::integer AS count FROM public.stock_assignment_deletion_archive"),
  )
  assert.equal(collaboratorArchiveRows.rows[0].count, 0)
  await setJwt("authenticated", adminId)
  const adminArchiveRows = await asDatabaseRole("authenticated", () =>
    database.query("SELECT count(*)::integer AS count FROM public.stock_assignment_deletion_archive"),
  )
  assert.equal(adminArchiveRows.rows[0].count, 1)
  await setJwt("service_role")
  await assert.rejects(deleteAssignment(activeAssignmentId, {
    physicalReturnConfirmed: true,
    returnCondition: "good",
    newStatus: "available",
  }))

  const activeCounterAfterTombstone = await database.query(`
    SELECT count(*)::integer AS count
    FROM public.stock_assignments
    WHERE equipment_id = $1 AND deleted_at IS NULL
  `, [activeEquipmentId])
  assert.equal(activeCounterAfterTombstone.rows[0].count, 0)

  const reassignedAfterDeletion = await asServiceRole(() => database.query(`
      SELECT public.assign_stock_equipment(
        p_equipment_id => $1,
        p_collaborator_id => $2,
        p_subsidiary_id => $3,
        p_actor_id => $4
      ) AS assignment_id
    `, [activeEquipmentId, collaboratorId, subsidiaryId, adminId]))
  assert.ok(reassignedAfterDeletion.rows[0].assignment_id)
  const reassignedState = await database.query(`
    SELECT e.operational_status,
           (SELECT count(*)::integer
            FROM public.stock_assignments a
            WHERE a.equipment_id = e.id AND a.deleted_at IS NULL
              AND a.status = 'assigned' AND a.ended_at IS NULL) AS active_count
    FROM public.stock_equipments e
    WHERE e.id = $1
  `, [activeEquipmentId])
  assert.deepEqual(reassignedState.rows[0], {
    operational_status: "assigned",
    active_count: 1,
  })

  await createModel(reassignmentModelId, "MDL-REASSIGNMENT")
  await createAssignment({
    modelId: reassignmentModelId,
    equipmentId: reassignmentEquipmentId,
    assignmentId: reassignmentAssignmentId,
    status: "assigned",
  })
  const reassignmentResult = await asServiceRole(() => database.query(`
      SELECT public.reassign_stock_equipment(
        p_assignment_id => $1,
        p_new_collaborator_id => $2,
        p_new_subsidiary_id => $3,
        p_actor_id => $4
      ) AS assignment_id
    `, [reassignmentAssignmentId, otherCollaboratorId, subsidiaryId, adminId]))
  assert.ok(reassignmentResult.rows[0].assignment_id)
  const reassignmentState = await database.query(`
    SELECT old.status AS old_status,
           old.ended_at IS NOT NULL AS old_ended,
           new.user_id AS new_user_id,
           new.status AS new_status,
           (SELECT count(*)::integer FROM public.stock_movements
            WHERE equipment_id = $1 AND movement_type = 'reassignment') AS movement_count
    FROM public.stock_assignments old
    JOIN public.stock_assignments new ON new.id = $2
    WHERE old.id = $3
  `, [
    reassignmentEquipmentId,
    reassignmentResult.rows[0].assignment_id,
    reassignmentAssignmentId,
  ])
  assert.deepEqual(reassignmentState.rows[0], {
    old_status: "returned",
    old_ended: true,
    new_user_id: otherCollaboratorId,
    new_status: "assigned",
    movement_count: 1,
  })

  await createModel(reconciliationModelId, "MDL-RECONCILIATION")
  await database.query(`
    INSERT INTO public.stock_equipments (
      id, model_id, operational_status, presence_confirmed,
      asset_condition, location
    ) VALUES ($1, $2, 'available', true, 'good', 'Warehouse')
  `, [reconciliationEquipmentId, reconciliationModelId])
  await database.query(`
    INSERT INTO public.stock_assignments (
      id, assignment_number, stock_model_id, user_id, status,
      assigned_date, assigned_at, condition, archive_return_status
    ) VALUES ($1, 'ASG-RECONCILE', $2, $3, 'assigned',
      CURRENT_DATE, now(), 'good', 'not_applicable')
  `, [reconciliationAssignmentId, reconciliationModelId, collaboratorId])
  const reconciliationResult = await asServiceRole(() => database.query(`
      SELECT public.reconcile_stock_assignment(
        p_assignment_id => $1,
        p_equipment_id => $2,
        p_actor_id => $3
      ) AS assignment_id
    `, [reconciliationAssignmentId, reconciliationEquipmentId, adminId]))
  assert.equal(reconciliationResult.rows[0].assignment_id, reconciliationAssignmentId)
  const reconciliationState = await database.query(`
    SELECT a.equipment_id, e.operational_status, e.reconciliation_status,
           m.resolution_status
    FROM public.stock_assignments a
    JOIN public.stock_equipments e ON e.id = a.equipment_id
    JOIN public.stock_migration_map m ON m.source_id = a.id
    WHERE a.id = $1
  `, [reconciliationAssignmentId])
  assert.deepEqual(reconciliationState.rows[0], {
    equipment_id: reconciliationEquipmentId,
    operational_status: "assigned",
    reconciliation_status: "confirmed",
    resolution_status: "approved",
  })

  await assert.rejects(deleteModel(activeModelId))

  await createModel(archivedModelId, "MDL-ARCHIVED")
  await createAssignment({
    modelId: archivedModelId,
    equipmentId: archivedEquipmentId,
    assignmentId: archivedAssignmentId,
    status: "archived",
    endedAt: new Date().toISOString(),
  })
  const movementCountBeforeArchived = await database.query(
    "SELECT count(*)::integer AS count FROM public.stock_movements",
  )
  await assert.rejects(asServiceRole(() => database.query(
    "DELETE FROM public.stock_assignments WHERE id = $1",
    [archivedAssignmentId],
  )))
  await deleteAssignment(archivedAssignmentId)
  const movementCountAfterArchived = await database.query(
    "SELECT count(*)::integer AS count FROM public.stock_movements",
  )
  assert.equal(movementCountAfterArchived.rows[0].count, movementCountBeforeArchived.rows[0].count)
  await assert.rejects(deleteModel(archivedModelId))

  await createModel(mixedModelId, "MDL-MIXED")
  await createAssignment({
    modelId: mixedModelId,
    equipmentId: mixedActiveEquipmentId,
    assignmentId: mixedActiveAssignmentId,
    status: "assigned",
  })
  await createAssignment({
    modelId: mixedModelId,
    equipmentId: mixedArchivedEquipmentId,
    assignmentId: mixedArchivedAssignmentId,
    status: "archived",
    endedAt: new Date().toISOString(),
  })
  await deleteAssignment(mixedArchivedAssignmentId)
  await assert.rejects(deleteModel(mixedModelId))
  await deleteAssignment(mixedActiveAssignmentId, {
    physicalReturnConfirmed: true,
    returnCondition: "good",
    newStatus: "available",
  })
  await assert.rejects(deleteModel(mixedModelId))

  await createModel(staleModelId, "MDL-STALE")
  await createAssignment({
    modelId: staleModelId,
    equipmentId: staleEquipmentId,
    assignmentId: staleAssignmentId,
    status: "archived",
  })
  await database.query(`
    UPDATE public.stock_equipments SET operational_status = 'assigned' WHERE id = $1
  `, [staleEquipmentId])
  const staleMovementCountBefore = await database.query(
    "SELECT count(*)::integer AS count FROM public.stock_movements WHERE assignment_id = $1",
    [staleAssignmentId],
  )
  await assert.rejects(deleteAssignment(staleAssignmentId))
  const staleState = await database.query(`
    SELECT a.deleted_at, e.operational_status,
           (SELECT count(*)::integer FROM public.stock_movements WHERE assignment_id = a.id) AS movement_count
    FROM public.stock_assignments a
    JOIN public.stock_equipments e ON e.id = a.equipment_id
    WHERE a.id = $1
  `, [staleAssignmentId])
  assert.equal(staleState.rows[0].deleted_at, null)
  assert.equal(staleState.rows[0].operational_status, "assigned")
  assert.equal(staleState.rows[0].movement_count, staleMovementCountBefore.rows[0].count)
  await asServiceRole(() => database.query(`
      SELECT public.return_stock_equipment(
        p_assignment_id => $1,
        p_return_condition => 'good',
        p_new_status => 'available',
        p_actor_id => $2
      )
    `, [staleAssignmentId, adminId]))
  const movementsAfterConfirmedLegacyReturn = await database.query(
    "SELECT count(*)::integer AS count FROM public.stock_movements WHERE assignment_id = $1",
    [staleAssignmentId],
  )
  assert.equal(movementsAfterConfirmedLegacyReturn.rows[0].count, 1)
  await deleteAssignment(staleAssignmentId)
  const movementsAfterTombstoningLegacyReturn = await database.query(
    "SELECT count(*)::integer AS count FROM public.stock_movements WHERE assignment_id = $1",
    [staleAssignmentId],
  )
  assert.equal(movementsAfterTombstoningLegacyReturn.rows[0].count, 1)
  const reassignLegacyEquipment = await asServiceRole(() => database.query(`
      SELECT public.assign_stock_equipment(
        p_equipment_id => $1,
        p_collaborator_id => $2,
        p_subsidiary_id => $3,
        p_actor_id => $4
      ) AS assignment_id
    `, [staleEquipmentId, collaboratorId, subsidiaryId, adminId]))
  assert.ok(reassignLegacyEquipment.rows[0].assignment_id)

  await createModel(noEquipmentModelId, "MDL-NO-EQUIPMENT")
  for (const [index, assignmentId] of [
    noEquipmentAssignmentId1,
    noEquipmentAssignmentId2,
  ].entries()) {
    await database.query(`
      INSERT INTO public.stock_assignments (
        id, assignment_number, stock_model_id, user_id, status,
        assigned_date, ended_at, archive_return_status
      ) VALUES ($1, $2, $3, $4, 'archived', CURRENT_DATE, now(), 'not_applicable')
    `, [assignmentId, `ASG-NO-EQ-${index}`, noEquipmentModelId, collaboratorId])
  }
  await database.query(`
    INSERT INTO public.stock_assignment_documents (assignment_id, signed_file_path)
    VALUES ($1, 'reports/archived-signed.pdf')
  `, [noEquipmentAssignmentId1])
  await assert.rejects(asServiceRole(() => database.query(
    "DELETE FROM public.stock_models WHERE id = $1",
    [noEquipmentModelId],
  )))
  await deleteAssignment(noEquipmentAssignmentId1)
  const oneOperationalAssignment = await database.query(`
    SELECT count(*)::integer AS count
    FROM public.stock_assignments
    WHERE stock_model_id = $1 AND deleted_at IS NULL
  `, [noEquipmentModelId])
  assert.equal(oneOperationalAssignment.rows[0].count, 1)
  await assert.rejects(deleteModel(noEquipmentModelId))
  await deleteAssignment(noEquipmentAssignmentId2)
  const noOperationalAssignments = await database.query(`
    SELECT count(*)::integer AS count
    FROM public.stock_assignments
    WHERE stock_model_id = $1 AND deleted_at IS NULL
  `, [noEquipmentModelId])
  assert.equal(noOperationalAssignments.rows[0].count, 0)
  await deleteModel(noEquipmentModelId)
  const retainedArchivedDocument = await database.query(`
    SELECT d.signed_file_path, a.stock_model_id, a.deleted_at IS NOT NULL AS deleted
    FROM public.stock_assignment_documents d
    JOIN public.stock_assignments a ON a.id = d.assignment_id
    WHERE d.assignment_id = $1
  `, [noEquipmentAssignmentId1])
  assert.deepEqual(retainedArchivedDocument.rows[0], {
    signed_file_path: "reports/archived-signed.pdf",
    stock_model_id: null,
    deleted: true,
  })

  await createModel(pendingNoEquipmentModelId, "MDL-PENDING-NO-EQUIPMENT")
  await database.query(`
    INSERT INTO public.stock_assignments (
      id, assignment_number, stock_model_id, user_id, status,
      assigned_date, archive_return_status
    ) VALUES ($1, 'ASG-PENDING-NO-EQUIPMENT', $2, $3, 'archived',
      CURRENT_DATE, 'pending')
  `, [pendingNoEquipmentAssignmentId, pendingNoEquipmentModelId, collaboratorId])
  const pendingMovementCountBefore = await database.query(
    "SELECT count(*)::integer AS count FROM public.stock_movements",
  )
  await assert.rejects(
    deleteAssignment(pendingNoEquipmentAssignmentId),
    (error) => error.message.includes("no linked physical equipment and is awaiting reconciliation"),
  )
  const pendingNoEquipmentState = await database.query(`
    SELECT a.deleted_at, a.archive_return_status, a.equipment_id,
           (SELECT count(*)::integer FROM public.stock_movements) AS movement_count
    FROM public.stock_assignments a
    WHERE a.id = $1
  `, [pendingNoEquipmentAssignmentId])
  assert.deepEqual(pendingNoEquipmentState.rows[0], {
    deleted_at: null,
    archive_return_status: "pending",
    equipment_id: null,
    movement_count: pendingMovementCountBefore.rows[0].count,
  })

  await createModel(emptyModelId, "MDL-EMPTY")
  await deleteModel(emptyModelId)
  await assert.rejects(deleteModel(emptyModelId))

  await assert.rejects(database.query(`
    UPDATE public.stock_assignment_deletion_archive
    SET assignment_snapshot = '{}'::jsonb
    WHERE assignment_id = $1
  `, [activeAssignmentId]))
  await assert.rejects(asServiceRole(() => database.query(`
      UPDATE public.stock_assignments
      SET notes = 'attempted tombstone mutation'
      WHERE id = $1
    `, [activeAssignmentId])))
  await assert.rejects(asServiceRole(() => database.query(
    "DELETE FROM public.stock_assignments WHERE id = $1",
    [activeAssignmentId],
  )))
  await assert.rejects(database.query(
    "DELETE FROM public.stock_assignment_deletion_archive WHERE assignment_id = $1",
    [activeAssignmentId],
  ))

  await assert.rejects(database.query(`
    INSERT INTO public.stock_assignments (
      id, assignment_number, stock_model_id, user_id, status, assigned_date
    ) VALUES ($1, 'ASG-ORPHAN', NULL, $2, 'archived', CURRENT_DATE)
  `, ["21212121-2121-4121-8121-212121212121", collaboratorId]))

  const deletionRpcPrivilege = await database.query(`
    SELECT has_function_privilege(
      'authenticated',
      'public.delete_stock_assignment_with_audit(uuid,boolean,text,text,text,uuid)',
      'EXECUTE'
    ) AS can_delete,
    has_function_privilege(
      'service_role',
      'public.prevent_stock_assignment_tombstone_mutation()',
      'EXECUTE'
    ) AS can_run_assignment_guard,
    has_function_privilege(
      'service_role',
      'public.prevent_stock_model_delete_with_dependencies()',
      'EXECUTE'
    ) AS can_run_model_guard,
    has_function_privilege(
      'authenticated',
      'public.assign_stock_equipment_core(uuid,uuid,uuid,text,text,timestamp with time zone,uuid)',
      'EXECUTE'
    ) AS can_bypass_assignment_lock_wrapper
  `)
  assert.deepEqual(deletionRpcPrivilege.rows[0], {
    can_delete: false,
    can_run_assignment_guard: true,
    can_run_model_guard: true,
    can_bypass_assignment_lock_wrapper: false,
  })

  await createModel(rollbackModelId, "MDL-ROLLBACK")
  await createAssignment({
    modelId: rollbackModelId,
    equipmentId: rollbackEquipmentId,
    assignmentId: rollbackAssignmentId,
    status: "assigned",
  })
  await database.exec(`
    CREATE FUNCTION public.fail_archive_insert_for_test()
    RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.assignment_id = '${rollbackAssignmentId}' THEN
        RAISE EXCEPTION 'injected archive failure';
      END IF;
      RETURN NEW;
    END;
    $$;
    CREATE TRIGGER test_fail_archive_insert
    BEFORE INSERT ON public.stock_assignment_deletion_archive
    FOR EACH ROW EXECUTE FUNCTION public.fail_archive_insert_for_test();
  `)
  const rollbackMovementCountBefore = await database.query(
    "SELECT count(*)::integer AS count FROM public.stock_movements",
  )
  await assert.rejects(deleteAssignment(rollbackAssignmentId, {
    physicalReturnConfirmed: true,
    returnCondition: "good",
    newStatus: "available",
  }))
  const rollbackState = await database.query(`
    SELECT a.deleted_at, a.status, e.operational_status,
           (SELECT count(*)::integer
            FROM public.stock_movements
            WHERE assignment_id = a.id) AS movement_count
    FROM public.stock_assignments a
    JOIN public.stock_equipments e ON e.id = a.equipment_id
    WHERE a.id = $1
  `, [rollbackAssignmentId])
  assert.deepEqual(rollbackState.rows[0], {
    deleted_at: null,
    status: "assigned",
    operational_status: "assigned",
    movement_count: 0,
  })
  assert.equal(
    (await database.query("SELECT count(*)::integer AS count FROM public.stock_movements")).rows[0].count,
    rollbackMovementCountBefore.rows[0].count,
  )
  await database.exec(`
    DROP TRIGGER test_fail_archive_insert ON public.stock_assignment_deletion_archive;
    DROP FUNCTION public.fail_archive_insert_for_test();
  `)

  console.log("Stock deletion migration, real return RPC, reassignment, rollback, audit retention and dependency guards passed.")
} finally {
  await database.close()
}
