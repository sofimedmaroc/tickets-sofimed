-- Correct active-assignment subsidiary denormalization during physical transfers.
-- This migration changes a function definition only and does not update stock rows.

BEGIN;
CREATE OR REPLACE FUNCTION public.update_stock_equipment(
  p_equipment_id uuid,
  p_equipment_number text DEFAULT NULL,
  p_serial_number text DEFAULT NULL,
  p_imei_1 text DEFAULT NULL,
  p_imei_2 text DEFAULT NULL,
  p_ip_address text DEFAULT NULL,
  p_asset_condition text DEFAULT NULL,
  p_operational_status text DEFAULT NULL,
  p_presence_confirmed boolean DEFAULT NULL,
  p_serial_verified boolean DEFAULT NULL,
  p_subsidiary_id uuid DEFAULT NULL,
  p_location text DEFAULT NULL,
  p_acquisition_date date DEFAULT NULL,
  p_comment text DEFAULT NULL,
  p_actor_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid := public.resolve_stock_actor(p_actor_id);
  v_equipment public.stock_equipments%ROWTYPE;
  v_new_status text;
  v_movement_type text;
  v_has_active_assignment boolean;
  v_active_assignment_id uuid;
  v_active_collaborator_id uuid;
  v_destination_subsidiary text;
  v_updated public.stock_equipments%ROWTYPE;
BEGIN
  SELECT e.*
  INTO v_equipment
  FROM public.stock_equipments e
  WHERE e.id = p_equipment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Equipment does not exist';
  END IF;

  SELECT sa.id, sa.user_id
  INTO v_active_assignment_id, v_active_collaborator_id
  FROM public.stock_assignments sa
  WHERE sa.equipment_id = p_equipment_id
    AND sa.ended_at IS NULL
  FOR UPDATE;
  v_has_active_assignment := FOUND;

  v_new_status := COALESCE(p_operational_status, v_equipment.operational_status);

  IF v_equipment.operational_status = 'retired' AND v_new_status <> 'retired' THEN
    RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Retired equipment cannot be reactivated';
  END IF;

  IF v_has_active_assignment AND v_new_status <> 'assigned' THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'An actively assigned equipment must remain assigned';
  END IF;

  IF NOT v_has_active_assignment AND v_new_status = 'assigned' THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'Use the assignment function to mark equipment as assigned';
  END IF;

  IF p_subsidiary_id IS NOT NULL THEN
    SELECT s.name
    INTO v_destination_subsidiary
    FROM public.subsidiaries s
    WHERE s.id = p_subsidiary_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'The selected subsidiary does not exist';
    END IF;
  END IF;

  IF p_ip_address IS NOT NULL
     AND btrim(p_ip_address) <> ''
     AND NOT public.stock_ip_is_valid(p_ip_address) THEN
    RAISE EXCEPTION USING ERRCODE = '22P02', MESSAGE = 'The IP address is invalid';
  END IF;

  IF v_new_status = 'available'
     AND (
       COALESCE(p_presence_confirmed, v_equipment.presence_confirmed) IS NOT TRUE
       OR COALESCE(p_asset_condition, v_equipment.asset_condition) IS NULL
       OR COALESCE(p_asset_condition, v_equipment.asset_condition) = 'broken'
       OR v_equipment.deactivated_at IS NOT NULL
     ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'Unavailable equipment cannot be made available';
  END IF;

  UPDATE public.stock_equipments
  SET
    equipment_number = COALESCE(NULLIF(btrim(p_equipment_number), ''), equipment_number),
    serial_number = COALESCE(NULLIF(btrim(p_serial_number), ''), serial_number),
    imei_1 = COALESCE(NULLIF(btrim(p_imei_1), ''), imei_1),
    imei_2 = COALESCE(NULLIF(btrim(p_imei_2), ''), imei_2),
    ip_address = COALESCE(NULLIF(btrim(p_ip_address), ''), ip_address),
    asset_condition = COALESCE(p_asset_condition, asset_condition),
    operational_status = v_new_status,
    presence_confirmed = COALESCE(p_presence_confirmed, presence_confirmed),
    -- A changed serial number must be verified again.
    serial_verified = COALESCE(
      p_serial_verified,
      CASE
        WHEN NULLIF(btrim(p_serial_number), '') IS DISTINCT FROM serial_number
             AND NULLIF(btrim(p_serial_number), '') IS NOT NULL THEN false
        ELSE serial_verified
      END
    ),
    deactivated_at = CASE
      WHEN v_new_status = 'retired' THEN COALESCE(deactivated_at, clock_timestamp())
      ELSE deactivated_at
    END,
    subsidiary_id = COALESCE(p_subsidiary_id, subsidiary_id),
    location = COALESCE(NULLIF(btrim(p_location), ''), location),
    acquisition_date = COALESCE(p_acquisition_date, acquisition_date),
    updated_by = v_actor_id,
    updated_at = clock_timestamp()
  WHERE id = v_equipment.id
  RETURNING * INTO v_updated;

  -- Keep the current assignment's denormalized subsidiary in sync on a
  -- physical transfer. The appended movement retains the from/to values.
  IF v_has_active_assignment
     AND COALESCE(p_subsidiary_id, v_equipment.subsidiary_id)
         IS DISTINCT FROM v_equipment.subsidiary_id THEN
    UPDATE public.stock_assignments
    SET subsidiary = v_destination_subsidiary,
        updated_at = clock_timestamp()
    WHERE id = v_active_assignment_id;
  END IF;

  IF v_new_status = 'retired'
     AND v_equipment.operational_status <> 'retired' THEN
    v_movement_type := 'retirement';
  ELSIF v_new_status = 'lost'
        AND v_equipment.operational_status <> 'lost' THEN
    v_movement_type := 'loss';
  ELSIF v_new_status = 'maintenance'
     AND v_equipment.operational_status <> 'maintenance' THEN
    v_movement_type := 'maintenance_start';
  ELSIF v_equipment.operational_status = 'maintenance'
        AND v_new_status <> 'maintenance' THEN
    v_movement_type := 'maintenance_end';
  ELSIF COALESCE(p_subsidiary_id, v_equipment.subsidiary_id)
        IS DISTINCT FROM v_equipment.subsidiary_id THEN
    v_movement_type := 'transfer';
  ELSIF v_new_status <> v_equipment.operational_status
        OR COALESCE(NULLIF(btrim(p_location), ''), v_equipment.location)
           IS DISTINCT FROM v_equipment.location THEN
    v_movement_type := 'status_change';
  END IF;

  IF v_movement_type IS NOT NULL THEN
    INSERT INTO public.stock_movements (
      equipment_id,
      assignment_id,
      movement_type,
      occurred_at,
      actor_id,
      collaborator_id,
      from_subsidiary_id,
      to_subsidiary_id,
      from_location,
      to_location,
      old_status,
      new_status,
      comment
    )
    VALUES (
      v_equipment.id,
      v_active_assignment_id,
      v_movement_type,
      clock_timestamp(),
      v_actor_id,
      v_active_collaborator_id,
      v_equipment.subsidiary_id,
      COALESCE(p_subsidiary_id, v_equipment.subsidiary_id),
      v_equipment.location,
      COALESCE(NULLIF(btrim(p_location), ''), v_equipment.location),
      v_equipment.operational_status,
      v_new_status,
      NULLIF(btrim(p_comment), '')
    );
  END IF;

  INSERT INTO public.stock_logs (
    entity_type,
    entity_id,
    action,
    actor_id,
    old_values,
    new_values,
    description,
    metadata
  )
  VALUES (
    'stock_equipment',
    v_equipment.id,
    'stock_equipment_updated',
    v_actor_id,
    to_jsonb(v_equipment),
    to_jsonb(v_updated),
    'Physical stock equipment updated',
    jsonb_build_object('comment', NULLIF(btrim(p_comment), ''))
  );

  RETURN v_equipment.id;
END;
$$;
COMMIT;