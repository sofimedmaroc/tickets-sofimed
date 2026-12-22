-- Unify availability eligibility and use equipment -> assignment lock order.
-- Apply only after reviewing the preflight query in the migration description.
BEGIN;

DO $$
DECLARE
  v_unassessed_available_count bigint;
  v_other_invalid_available_count bigint;
BEGIN
  SELECT
    count(*) FILTER (WHERE asset_condition IS NULL),
    count(*) FILTER (
      WHERE presence_confirmed IS DISTINCT FROM TRUE
         OR deactivated_at IS NOT NULL
         OR asset_condition = 'broken'
    )
  INTO v_unassessed_available_count, v_other_invalid_available_count
  FROM public.stock_equipments
  WHERE operational_status = 'available';

  IF v_unassessed_available_count + v_other_invalid_available_count > 0 THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = format(
        'Availability constraint not installed: %s available rows have NULL asset_condition and %s violate another availability rule',
        v_unassessed_available_count,
        v_other_invalid_available_count
      ),
      HINT = 'Review the affected equipment rows manually. Do not invent or automatically fill asset_condition, then prepare a separately reviewed constraint application.';
  END IF;
END;
$$;

ALTER TABLE public.stock_equipments
  DROP CONSTRAINT IF EXISTS stock_equipments_availability_check;

ALTER TABLE public.stock_equipments
  ADD CONSTRAINT stock_equipments_availability_check
  CHECK (
    operational_status <> 'available'
    OR (
      presence_confirmed IS TRUE
      AND deactivated_at IS NULL
      AND asset_condition IS NOT NULL
      AND asset_condition IS DISTINCT FROM 'broken'
    )
  );

CREATE OR REPLACE FUNCTION public.reconcile_stock_assignment(
  p_assignment_id uuid,
  p_equipment_id uuid,
  p_actor_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid := public.resolve_stock_actor(p_actor_id);
  v_assignment public.stock_assignments%ROWTYPE;
  v_equipment public.stock_equipments%ROWTYPE;
  v_assignment_end date;
  v_is_active boolean;
BEGIN
  IF p_assignment_id IS NULL OR p_equipment_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22004', MESSAGE = 'Assignment and equipment are required';
  END IF;

  -- Match the equipment -> assignment lock order used by assignment,
  -- return, reassignment and equipment update RPCs.
  SELECT e.*
  INTO v_equipment
  FROM public.stock_equipments e
  WHERE e.id = p_equipment_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Physical equipment does not exist';
  END IF;

  SELECT a.*
  INTO v_assignment
  FROM public.stock_assignments a
  WHERE a.id = p_assignment_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Assignment does not exist';
  END IF;
  IF v_assignment.equipment_id IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'Assignment is already reconciled';
  END IF;
  IF v_assignment.stock_model_id IS DISTINCT FROM v_equipment.model_id THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Assignment and equipment models do not match';
  END IF;
  IF v_assignment.serial_number IS NOT NULL AND v_equipment.serial_number IS NOT NULL
     AND lower(btrim(v_assignment.serial_number)) <> lower(btrim(v_equipment.serial_number)) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Serial numbers conflict';
  END IF;
  IF v_assignment.imei_1 IS NOT NULL AND v_equipment.imei_1 IS NOT NULL
     AND btrim(v_assignment.imei_1) <> btrim(v_equipment.imei_1) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'IMEI 1 conflicts';
  END IF;
  IF v_assignment.imei_2 IS NOT NULL AND v_equipment.imei_2 IS NOT NULL
     AND btrim(v_assignment.imei_2) <> btrim(v_equipment.imei_2) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'IMEI 2 conflicts';
  END IF;
  IF v_assignment.assigned_date IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22004', MESSAGE = 'Assignment has no start date and cannot be verified';
  END IF;

  v_is_active := v_assignment.status = 'assigned' AND v_assignment.ended_at IS NULL;
  v_assignment_end := CASE
    WHEN v_is_active THEN NULL
    ELSE COALESCE(v_assignment.returned_date, v_assignment.ended_at::date)
  END;
  IF NOT v_is_active AND v_assignment_end IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023',
      MESSAGE = 'A finished historical assignment needs a recorded end date to verify its period';
  END IF;
  IF v_assignment_end IS NOT NULL AND v_assignment_end < v_assignment.assigned_date THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Assignment end date is before its start date';
  END IF;

  IF v_is_active AND (
    v_equipment.presence_confirmed IS NOT TRUE
    OR v_equipment.operational_status <> 'available'
    OR v_equipment.asset_condition IS NULL
    OR v_equipment.asset_condition = 'broken'
    OR v_equipment.deactivated_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '55000',
      MESSAGE = 'Active assignment cannot be reconciled: equipment is not physically eligible';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.stock_assignments a
    WHERE a.equipment_id = p_equipment_id
      AND a.id <> p_assignment_id
      AND a.assigned_date IS NOT NULL
      AND daterange(
        a.assigned_date,
        CASE
          WHEN a.status = 'assigned' AND a.ended_at IS NULL THEN NULL
          -- Unknown end date: treat as open-ended so it blocks overlaps.
          WHEN COALESCE(a.returned_date, a.ended_at::date) IS NULL THEN NULL
          ELSE GREATEST(COALESCE(a.returned_date, a.ended_at::date), a.assigned_date)
        END,
        '[)'
      ) && daterange(v_assignment.assigned_date, v_assignment_end, '[)')
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23505',
      MESSAGE = 'Assignment period overlaps another assignment for this equipment';
  END IF;

  UPDATE public.stock_assignments
  SET equipment_id = p_equipment_id,
      legacy_migration_status = 'confirmed',
      ended_at = CASE
        WHEN NOT v_is_active AND ended_at IS NULL
          THEN v_assignment_end::timestamp AT TIME ZONE 'UTC'
        ELSE ended_at
      END
  WHERE id = p_assignment_id
    AND equipment_id IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'Assignment changed during reconciliation';
  END IF;

  UPDATE public.stock_equipments
  SET legacy_assignment_id = COALESCE(legacy_assignment_id, p_assignment_id),
      reconciliation_status = 'confirmed',
      operational_status = CASE WHEN v_is_active THEN 'assigned' ELSE operational_status END,
      updated_by = v_actor_id,
      updated_at = clock_timestamp()
  WHERE id = p_equipment_id;

  INSERT INTO public.stock_migration_map (
    source_table, source_id, target_table, target_id,
    match_type, confidence, resolution_status, evidence,
    reviewed_by, reviewed_at
  ) VALUES (
    'stock_assignments', p_assignment_id, 'stock_equipments', p_equipment_id,
    'manual', 'manual', 'approved',
    jsonb_build_object(
      'method', 'explicit_admin_confirmation',
      'period_start', v_assignment.assigned_date,
      'period_end', v_assignment_end
    ),
    v_actor_id, clock_timestamp()
  )
  ON CONFLICT (source_table, source_id, target_table) DO UPDATE
  SET target_id = EXCLUDED.target_id,
      match_type = EXCLUDED.match_type,
      confidence = EXCLUDED.confidence,
      resolution_status = EXCLUDED.resolution_status,
      evidence = EXCLUDED.evidence,
      reviewed_by = EXCLUDED.reviewed_by,
      reviewed_at = EXCLUDED.reviewed_at
  WHERE public.stock_migration_map.resolution_status = 'rejected';
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'A reconciliation decision already exists';
  END IF;

  INSERT INTO public.stock_logs (
    entity_type, entity_id, action, actor_id,
    old_values, new_values, description, metadata
  ) VALUES (
    'stock_assignment', p_assignment_id, 'stock_assignment_manually_reconciled', v_actor_id,
    jsonb_build_object('equipment_id', NULL, 'legacy_migration_status', v_assignment.legacy_migration_status),
    jsonb_build_object('equipment_id', p_equipment_id, 'legacy_migration_status', 'confirmed'),
    'Historical stock assignment manually linked to an existing physical equipment',
    jsonb_build_object(
      'equipment_id', p_equipment_id,
      'period_start', v_assignment.assigned_date,
      'period_end', v_assignment_end
    )
  );

  RETURN p_assignment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.reconcile_stock_assignment(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_stock_assignment(uuid, uuid, uuid)
  TO authenticated, service_role;

COMMIT;