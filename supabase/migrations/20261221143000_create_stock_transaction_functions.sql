-- Transactional stock operations.
--
-- This migration only defines protected database functions. It does not create,
-- map, update or delete any existing equipment or assignment.
--
-- Calls made by an authenticated user use auth.uid() as the actor. Calls made
-- with the service-role key must pass the authenticated application actor ID
-- explicitly so every operation remains attributable to a real admin profile.
--
-- Apply only after the reviewed structural migration has succeeded and only
-- after the accompanying application validation has been approved.

BEGIN;

-- Resolve and authorize the effective stock actor.
--
-- Direct authenticated calls are restricted to an active admin. The trusted
-- service role must supply an active admin actor because auth.uid() is null
-- for service-role requests.
CREATE OR REPLACE FUNCTION public.resolve_stock_actor(
  p_service_actor_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
  v_role text;
BEGIN
  IF auth.role() = 'authenticated' THEN
    v_actor_id := auth.uid();

    IF p_service_actor_id IS NOT NULL
       AND p_service_actor_id IS DISTINCT FROM v_actor_id THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'The supplied actor does not match the authenticated user';
    END IF;
  ELSIF auth.role() = 'service_role' THEN
    v_actor_id := p_service_actor_id;

    IF v_actor_id IS NULL THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'A service-role operation requires an explicit actor';
    END IF;
  ELSE
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'Authentication is required';
  END IF;

  SELECT p.role
  INTO v_role
  FROM public.profiles p
  WHERE p.id = v_actor_id
    AND p.is_active IS TRUE;

  IF NOT FOUND OR v_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'Stock write access is restricted to active administrators';
  END IF;

  RETURN v_actor_id;
END;
$$;

-- Create a physical equipment and its initial stock entry atomically.
--
-- Identifiers are not normalized or invented. Blank strings become NULL. The
-- unique verified-serial and inventory-number indexes remain authoritative.
CREATE OR REPLACE FUNCTION public.create_stock_equipment(
  p_model_id uuid,
  p_equipment_number text DEFAULT NULL,
  p_serial_number text DEFAULT NULL,
  p_imei_1 text DEFAULT NULL,
  p_imei_2 text DEFAULT NULL,
  p_ip_address text DEFAULT NULL,
  p_asset_condition text DEFAULT NULL,
  p_operational_status text DEFAULT 'unconfirmed',
  p_presence_confirmed boolean DEFAULT NULL,
  p_serial_verified boolean DEFAULT false,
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
  v_equipment_id uuid;
BEGIN
  IF p_model_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22004', MESSAGE = 'A model is required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.stock_models sm
    WHERE sm.id = p_model_id
      AND sm.is_active IS TRUE
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'The selected model is inactive or does not exist';
  END IF;

  IF p_operational_status = 'assigned' THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'A new equipment cannot be created as assigned';
  END IF;

  IF p_subsidiary_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.subsidiaries s WHERE s.id = p_subsidiary_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'The selected subsidiary does not exist';
  END IF;

  IF p_ip_address IS NOT NULL
     AND btrim(p_ip_address) <> ''
     AND NOT public.stock_ip_is_valid(p_ip_address) THEN
    RAISE EXCEPTION USING ERRCODE = '22P02', MESSAGE = 'The IP address is invalid';
  END IF;

  IF p_operational_status = 'available' AND p_asset_condition IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Unassessed equipment cannot be made available';
  END IF;

  INSERT INTO public.stock_equipments (
    model_id,
    equipment_number,
    serial_number,
    imei_1,
    imei_2,
    ip_address,
    asset_condition,
    operational_status,
    presence_confirmed,
    serial_verified,
    reconciliation_status,
    subsidiary_id,
    location,
    acquisition_date,
    deactivated_at,
    created_by,
    updated_by
  )
  VALUES (
    p_model_id,
    NULLIF(btrim(p_equipment_number), ''),
    NULLIF(btrim(p_serial_number), ''),
    NULLIF(btrim(p_imei_1), ''),
    NULLIF(btrim(p_imei_2), ''),
    NULLIF(btrim(p_ip_address), ''),
    p_asset_condition,
    p_operational_status,
    p_presence_confirmed,
    COALESCE(p_serial_verified, false),
    'confirmed',
    p_subsidiary_id,
    NULLIF(btrim(p_location), ''),
    p_acquisition_date,
    CASE WHEN p_operational_status = 'retired' THEN clock_timestamp() END,
    v_actor_id,
    v_actor_id
  )
  RETURNING id INTO v_equipment_id;

  INSERT INTO public.stock_movements (
    equipment_id,
    movement_type,
    occurred_at,
    actor_id,
    to_subsidiary_id,
    to_location,
    old_status,
    new_status,
    comment
  )
  VALUES (
    v_equipment_id,
    'entry',
    clock_timestamp(),
    v_actor_id,
    p_subsidiary_id,
    NULLIF(btrim(p_location), ''),
    NULL,
    p_operational_status,
    NULLIF(btrim(p_comment), '')
  );

  INSERT INTO public.stock_logs (
    entity_type,
    entity_id,
    action,
    actor_id,
    new_values,
    description,
    metadata
  )
  VALUES (
    'stock_equipment',
    v_equipment_id,
    'stock_equipment_created',
    v_actor_id,
    jsonb_build_object(
      'model_id', p_model_id,
      'operational_status', p_operational_status,
      'presence_confirmed', p_presence_confirmed
    ),
    'Physical stock equipment created',
    jsonb_build_object('source', 'transaction_function')
  );

  RETURN v_equipment_id;
END;
$$;

-- Update one equipment atomically and append a movement whenever its
-- operational situation, location or subsidiary changes.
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

-- Assign one physical equipment to one collaborator atomically.
--
-- The equipment and any active assignment are locked. The partial unique
-- index uq_stock_assignments_active_equipment remains the final protection
-- against concurrent double assignment.
CREATE OR REPLACE FUNCTION public.assign_stock_equipment(
  p_equipment_id uuid,
  p_collaborator_id uuid,
  p_subsidiary_id uuid,
  p_location text DEFAULT NULL,
  p_comment text DEFAULT NULL,
  p_assigned_at timestamptz DEFAULT clock_timestamp(),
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
  v_profile record;
  v_subsidiary_name text;
  v_assignment_id uuid;
  v_effective_at timestamptz := COALESCE(p_assigned_at, clock_timestamp());
BEGIN
  IF p_equipment_id IS NULL OR p_collaborator_id IS NULL OR p_subsidiary_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '22004',
      MESSAGE = 'Equipment, collaborator and subsidiary are required';
  END IF;

  SELECT e.*
  INTO v_equipment
  FROM public.stock_equipments e
  WHERE e.id = p_equipment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Equipment does not exist';
  END IF;

  IF v_equipment.deactivated_at IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Deactivated equipment cannot be assigned';
  END IF;

  IF v_equipment.presence_confirmed IS NOT TRUE
     OR v_equipment.operational_status <> 'available'
     OR v_equipment.asset_condition IS NULL
     OR v_equipment.asset_condition = 'broken' THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'Equipment is not physically confirmed and available for assignment';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.stock_assignments sa
    WHERE sa.equipment_id = p_equipment_id
      AND sa.ended_at IS NULL
    FOR UPDATE
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23505',
      MESSAGE = 'This equipment already has an active assignment';
  END IF;

  SELECT p.id, p.full_name, p.department, p.subsidiary
  INTO v_profile
  FROM public.profiles p
  WHERE p.id = p_collaborator_id
    AND p.is_active IS TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'The collaborator is inactive or does not exist';
  END IF;

  SELECT s.name
  INTO v_subsidiary_name
  FROM public.subsidiaries s
  WHERE s.id = p_subsidiary_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'The selected subsidiary does not exist';
  END IF;

  INSERT INTO public.stock_assignments (
    stock_model_id,
    user_id,
    serial_number,
    imei_1,
    imei_2,
    ip_address,
    condition,
    status,
    assigned_date,
    notes,
    department,
    subsidiary,
    equipment_id,
    assigned_at,
    assigned_by,
    legacy_migration_status
  )
  VALUES (
    v_equipment.model_id,
    p_collaborator_id,
    v_equipment.serial_number,
    v_equipment.imei_1,
    v_equipment.imei_2,
    v_equipment.ip_address::inet,
    v_equipment.asset_condition,
    'assigned',
    v_effective_at::date,
    NULLIF(btrim(p_comment), ''),
    v_profile.department,
    v_subsidiary_name,
    p_equipment_id,
    v_effective_at,
    v_actor_id,
    'confirmed'
  )
  RETURNING id INTO v_assignment_id;

  UPDATE public.stock_equipments
  SET
    operational_status = 'assigned',
    subsidiary_id = p_subsidiary_id,
    location = NULLIF(btrim(p_location), ''),
    updated_by = v_actor_id,
    updated_at = clock_timestamp()
  WHERE id = p_equipment_id;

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
    p_equipment_id,
    v_assignment_id,
    'assignment',
    v_effective_at,
    v_actor_id,
    p_collaborator_id,
    v_equipment.subsidiary_id,
    p_subsidiary_id,
    v_equipment.location,
    NULLIF(btrim(p_location), ''),
    v_equipment.operational_status,
    'assigned',
    NULLIF(btrim(p_comment), '')
  );

  INSERT INTO public.stock_logs (
    entity_type,
    entity_id,
    action,
    actor_id,
    old_values,
    new_values,
    description
  )
  VALUES (
    'stock_assignment',
    v_assignment_id,
    'stock_equipment_assigned',
    v_actor_id,
    jsonb_build_object(
      'equipment_status', v_equipment.operational_status
    ),
    jsonb_build_object(
      'equipment_id', p_equipment_id,
      'collaborator_id', p_collaborator_id,
      'equipment_status', 'assigned',
      'subsidiary_id', p_subsidiary_id
    ),
    'Stock equipment assigned to a collaborator'
  );

  RETURN v_assignment_id;
END;
$$;

-- Return one active assignment and update the physical equipment atomically.
CREATE OR REPLACE FUNCTION public.return_stock_equipment(
  p_assignment_id uuid,
  p_return_condition text,
  p_new_status text,
  p_location text DEFAULT NULL,
  p_comment text DEFAULT NULL,
  p_returned_at timestamptz DEFAULT clock_timestamp(),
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
  v_effective_at timestamptz := COALESCE(p_returned_at, clock_timestamp());
BEGIN
  -- Lock the equipment before the assignment, in the same order as
  -- update_stock_equipment, to avoid deadlocks.
  PERFORM 1
  FROM public.stock_equipments e
  WHERE e.id = (
    SELECT sa.equipment_id FROM public.stock_assignments sa WHERE sa.id = p_assignment_id
  )
  FOR UPDATE;

  SELECT a.*
  INTO v_assignment
  FROM public.stock_assignments a
  WHERE a.id = p_assignment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Assignment does not exist';
  END IF;

  IF v_assignment.equipment_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'Legacy assignment is not linked to a physical equipment';
  END IF;

  IF v_assignment.ended_at IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Assignment has already ended';
  END IF;

  IF v_effective_at < v_assignment.assigned_at THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Return date is before the assignment date';
  END IF;

  IF p_return_condition IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22004', MESSAGE = 'A return condition is required';
  END IF;

  IF p_new_status IS NULL OR p_new_status NOT IN ('available', 'maintenance', 'out_of_service', 'retired', 'lost') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid return status';
  END IF;

  IF p_new_status = 'available'
     AND (
       p_return_condition IS NULL
       OR p_return_condition = 'broken'
     ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'Broken or unassessed equipment cannot be made available';
  END IF;

  SELECT e.*
  INTO v_equipment
  FROM public.stock_equipments e
  WHERE e.id = v_assignment.equipment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Assigned equipment does not exist';
  END IF;

  IF v_equipment.presence_confirmed IS NOT TRUE THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'Presence must be confirmed before recording a return';
  END IF;

  UPDATE public.stock_assignments
  SET
    status = 'returned',
    returned_date = v_effective_at::date,
    ended_at = v_effective_at,
    ended_by = v_actor_id,
    end_reason = 'return',
    return_condition = p_return_condition,
    return_comment = NULLIF(btrim(p_comment), ''),
    updated_at = clock_timestamp()
  WHERE id = p_assignment_id;

  UPDATE public.stock_equipments
  SET
    asset_condition = p_return_condition,
    operational_status = p_new_status,
    presence_confirmed = (p_new_status <> 'lost'),
    deactivated_at = CASE WHEN p_new_status = 'retired' THEN v_effective_at ELSE deactivated_at END,
    location = NULLIF(btrim(p_location), ''),
    updated_by = v_actor_id,
    updated_at = clock_timestamp()
  WHERE id = v_equipment.id;

  INSERT INTO public.stock_movements (
    equipment_id,
    assignment_id,
    movement_type,
    occurred_at,
    actor_id,
    collaborator_id,
    old_status,
    new_status,
    to_location,
    comment,
    metadata
  )
  VALUES (
    v_equipment.id,
    v_assignment.id,
    'return',
    v_effective_at,
    v_actor_id,
    v_assignment.user_id,
    v_equipment.operational_status,
    p_new_status,
    NULLIF(btrim(p_location), ''),
    NULLIF(btrim(p_comment), ''),
    jsonb_build_object(
      'previous_collaborator_id', v_assignment.user_id,
      'return_condition', p_return_condition
    )
  );

  INSERT INTO public.stock_logs (
    entity_type,
    entity_id,
    action,
    actor_id,
    old_values,
    new_values,
    description
  )
  VALUES (
    'stock_assignment',
    v_assignment.id,
    'stock_equipment_returned',
    v_actor_id,
    jsonb_build_object(
      'status', v_assignment.status,
      'equipment_status', v_equipment.operational_status,
      'collaborator_id', v_assignment.user_id
    ),
    jsonb_build_object(
      'status', 'returned',
      'equipment_status', p_new_status,
      'return_condition', p_return_condition,
      'collaborator_id', v_assignment.user_id
    ),
    'Stock equipment returned'
  );

  RETURN v_assignment.id;
END;
$$;

-- Close one active assignment and create the next one atomically.
--
-- The physical equipment never becomes available between the two
-- assignments, and the old collaborator is retained on the ended assignment.
CREATE OR REPLACE FUNCTION public.reassign_stock_equipment(
  p_assignment_id uuid,
  p_new_collaborator_id uuid,
  p_new_subsidiary_id uuid,
  p_location text DEFAULT NULL,
  p_comment text DEFAULT NULL,
  p_reassigned_at timestamptz DEFAULT clock_timestamp(),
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
  v_profile record;
  v_subsidiary_name text;
  v_new_assignment_id uuid;
  v_effective_at timestamptz := COALESCE(p_reassigned_at, clock_timestamp());
BEGIN
  IF p_assignment_id IS NULL
     OR p_new_collaborator_id IS NULL
     OR p_new_subsidiary_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '22004',
      MESSAGE = 'Assignment, new collaborator and subsidiary are required';
  END IF;

  -- Lock the equipment before the assignment, in the same order as
  -- update_stock_equipment, to avoid deadlocks.
  PERFORM 1
  FROM public.stock_equipments e
  WHERE e.id = (
    SELECT sa.equipment_id FROM public.stock_assignments sa WHERE sa.id = p_assignment_id
  )
  FOR UPDATE;

  SELECT a.*
  INTO v_assignment
  FROM public.stock_assignments a
  WHERE a.id = p_assignment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Assignment does not exist';
  END IF;

  IF v_assignment.equipment_id IS NULL OR v_assignment.ended_at IS NOT NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'Only an active assignment linked to physical equipment can be reassigned';
  END IF;

  SELECT e.*
  INTO v_equipment
  FROM public.stock_equipments e
  WHERE e.id = v_assignment.equipment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Assigned equipment does not exist';
  END IF;

  IF v_equipment.deactivated_at IS NOT NULL
     OR v_equipment.operational_status <> 'assigned'
     OR v_equipment.presence_confirmed IS NOT TRUE
     OR v_equipment.asset_condition IS NULL
     OR v_equipment.asset_condition = 'broken' THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'Equipment is not eligible for reassignment';
  END IF;

  IF p_new_collaborator_id = v_assignment.user_id THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Equipment is already assigned to this collaborator';
  END IF;

  IF v_effective_at < v_assignment.assigned_at THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Reassignment date is before the assignment date';
  END IF;

  SELECT p.id, p.department, p.subsidiary
  INTO v_profile
  FROM public.profiles p
  WHERE p.id = p_new_collaborator_id
    AND p.is_active IS TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'The new collaborator is inactive or does not exist';
  END IF;

  SELECT s.name
  INTO v_subsidiary_name
  FROM public.subsidiaries s
  WHERE s.id = p_new_subsidiary_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'The selected subsidiary does not exist';
  END IF;

  UPDATE public.stock_assignments
  SET
    status = 'returned',
    returned_date = v_effective_at::date,
    ended_at = v_effective_at,
    ended_by = v_actor_id,
    end_reason = 'reassignment',
    return_comment = NULLIF(btrim(p_comment), ''),
    updated_at = clock_timestamp()
  WHERE id = v_assignment.id;

  INSERT INTO public.stock_assignments (
    stock_model_id,
    user_id,
    serial_number,
    imei_1,
    imei_2,
    ip_address,
    condition,
    status,
    assigned_date,
    notes,
    department,
    subsidiary,
    equipment_id,
    assigned_at,
    assigned_by,
    legacy_migration_status
  )
  VALUES (
    v_equipment.model_id,
    p_new_collaborator_id,
    v_equipment.serial_number,
    v_equipment.imei_1,
    v_equipment.imei_2,
    v_equipment.ip_address::inet,
    v_equipment.asset_condition,
    'assigned',
    v_effective_at::date,
    NULLIF(btrim(p_comment), ''),
    v_profile.department,
    v_subsidiary_name,
    v_equipment.id,
    v_effective_at,
    v_actor_id,
    'confirmed'
  )
  RETURNING id INTO v_new_assignment_id;

  UPDATE public.stock_equipments
  SET
    subsidiary_id = p_new_subsidiary_id,
    location = NULLIF(btrim(p_location), ''),
    updated_by = v_actor_id,
    updated_at = clock_timestamp()
  WHERE id = v_equipment.id;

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
    comment,
    metadata
  )
  VALUES (
    v_equipment.id,
    v_new_assignment_id,
    'reassignment',
    v_effective_at,
    v_actor_id,
    p_new_collaborator_id,
    v_equipment.subsidiary_id,
    p_new_subsidiary_id,
    v_equipment.location,
    NULLIF(btrim(p_location), ''),
    'assigned',
    'assigned',
    NULLIF(btrim(p_comment), ''),
    jsonb_build_object(
      'previous_assignment_id', v_assignment.id,
      'previous_collaborator_id', v_assignment.user_id,
      'new_assignment_id', v_new_assignment_id,
      'new_collaborator_id', p_new_collaborator_id
    )
  );

  INSERT INTO public.stock_logs (
    entity_type,
    entity_id,
    action,
    actor_id,
    old_values,
    new_values,
    description
  )
  VALUES (
    'stock_assignment',
    v_new_assignment_id,
    'stock_equipment_reassigned',
    v_actor_id,
    jsonb_build_object(
      'assignment_id', v_assignment.id,
      'collaborator_id', v_assignment.user_id
    ),
    jsonb_build_object(
      'assignment_id', v_new_assignment_id,
      'collaborator_id', p_new_collaborator_id,
      'subsidiary_id', p_new_subsidiary_id
    ),
    'Stock equipment reassigned to another collaborator'
  );

  RETURN v_new_assignment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_stock_actor(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_stock_actor(uuid)
  TO service_role;

REVOKE ALL ON FUNCTION public.create_stock_equipment(
  uuid, text, text, text, text, text, text, text, boolean, boolean,
  uuid, text, date, text, uuid
)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_stock_equipment(
  uuid, text, text, text, text, text, text, text, boolean, boolean,
  uuid, text, date, text, uuid
)
TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.update_stock_equipment(
  uuid, text, text, text, text, text, text, text, boolean, boolean,
  uuid, text, date, text, uuid
)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_stock_equipment(
  uuid, text, text, text, text, text, text, text, boolean, boolean,
  uuid, text, date, text, uuid
)
TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.assign_stock_equipment(
  uuid, uuid, uuid, text, text, timestamptz, uuid
)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_stock_equipment(
  uuid, uuid, uuid, text, text, timestamptz, uuid
)
TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.return_stock_equipment(
  uuid, text, text, text, text, timestamptz, uuid
)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.return_stock_equipment(
  uuid, text, text, text, text, timestamptz, uuid
)
TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.reassign_stock_equipment(
  uuid, uuid, uuid, text, text, timestamptz, uuid
)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reassign_stock_equipment(
  uuid, uuid, uuid, text, text, timestamptz, uuid
)
TO authenticated, service_role;

COMMIT;

-- Recommended rollback before application rollout. This removes only the
-- functions and does not undo any operations recorded by them. After any
-- function has been used, preserve and audit its stock_movements and stock_logs
-- before considering removal.
--
-- BEGIN;
-- DROP FUNCTION IF EXISTS public.reassign_stock_equipment(
--   uuid, uuid, uuid, text, text, timestamptz, uuid
-- );
-- DROP FUNCTION IF EXISTS public.return_stock_equipment(
--   uuid, text, text, text, text, timestamptz, uuid
-- );
-- DROP FUNCTION IF EXISTS public.assign_stock_equipment(
--   uuid, uuid, uuid, text, text, timestamptz, uuid
-- );
-- DROP FUNCTION IF EXISTS public.update_stock_equipment(
--   uuid, text, text, text, text, text, text, text, boolean, boolean,
--   uuid, text, date, text, uuid
-- );
-- DROP FUNCTION IF EXISTS public.create_stock_equipment(
--   uuid, text, text, text, text, text, text, text, boolean, boolean,
--   uuid, text, date, text, uuid
-- );
-- DROP FUNCTION IF EXISTS public.resolve_stock_actor(uuid);
-- COMMIT;
