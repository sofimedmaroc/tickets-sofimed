-- Explicit, administrator-reviewed mapping of an existing legacy assignment
-- to an existing physical equipment. No equipment or movement is created.
BEGIN;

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
  v_map_id uuid;
BEGIN
  IF p_assignment_id IS NULL OR p_equipment_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22004', MESSAGE = 'Assignment and equipment are required';
  END IF;

  SELECT * INTO v_assignment
  FROM public.stock_assignments
  WHERE id = p_assignment_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Assignment does not exist';
  END IF;
  IF v_assignment.equipment_id IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'Assignment is already reconciled';
  END IF;

  -- The equipment row lock serializes concurrent mappings to the same item.
  SELECT * INTO v_equipment
  FROM public.stock_equipments
  WHERE id = p_equipment_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Physical equipment does not exist';
  END IF;
  IF v_assignment.stock_model_id IS DISTINCT FROM v_equipment.model_id THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Assignment and equipment models do not match';
  END IF;
  IF v_equipment.legacy_assignment_id IS NOT NULL
     AND v_equipment.legacy_assignment_id IS DISTINCT FROM v_assignment.id THEN
    RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'Equipment is already mapped to another legacy assignment';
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
  IF v_assignment.status = 'assigned' AND v_assignment.ended_at IS NULL
     AND EXISTS (
       SELECT 1 FROM public.stock_assignments a
       WHERE a.equipment_id = p_equipment_id
         AND a.ended_at IS NULL
         AND a.status = 'assigned'
         AND a.id <> p_assignment_id
     ) THEN
    RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'Equipment already has an active assignment';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.stock_assignments a
    WHERE a.equipment_id = p_equipment_id
      AND a.ended_at IS NULL
      AND a.id <> p_assignment_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'Equipment already has an unclosed assignment';
  END IF;

  UPDATE public.stock_assignments
  SET equipment_id = p_equipment_id,
      legacy_migration_status = 'confirmed'
  WHERE id = p_assignment_id
    AND equipment_id IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'Assignment changed during reconciliation';
  END IF;

  UPDATE public.stock_equipments
  SET legacy_assignment_id = p_assignment_id,
      reconciliation_status = 'confirmed'
  WHERE id = p_equipment_id;

  INSERT INTO public.stock_migration_map (
    source_table, source_id, target_table, target_id,
    match_type, confidence, resolution_status, evidence,
    reviewed_by, reviewed_at
  ) VALUES (
    'stock_assignments', p_assignment_id, 'stock_equipments', p_equipment_id,
    'manual', 'manual', 'approved',
    jsonb_build_object('method', 'explicit_admin_confirmation'),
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
    'Historical assignment manually linked to an existing physical equipment',
    jsonb_build_object('equipment_id', p_equipment_id)
  );

  RETURN p_assignment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.reconcile_stock_assignment(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_stock_assignment(uuid, uuid, uuid)
  TO authenticated, service_role;

COMMIT;
