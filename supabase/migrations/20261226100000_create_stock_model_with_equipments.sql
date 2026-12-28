-- Create a stock model and its initial physical equipment in one transaction.
-- This migration only adds a protected RPC; it does not change existing rows.

BEGIN;

CREATE OR REPLACE FUNCTION public.create_stock_model_with_equipments(
  p_name text,
  p_description text,
  p_category_id uuid,
  p_brand text,
  p_model text,
  p_characteristics text,
  p_specifications jsonb,
  p_purchase_price numeric,
  p_sell_price numeric,
  p_initial_quantity integer,
  p_equipment_items jsonb,
  p_actor_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid := public.resolve_stock_actor(p_actor_id);
  v_model_id uuid;
  v_item jsonb;
  v_equipment_number text;
  v_serial_number text;
  v_imei_1 text;
  v_imei_2 text;
  v_ip_address text;
  v_asset_condition text;
  v_presence_confirmed boolean;
  v_serial_verified boolean;
  v_operational_status text;
BEGIN
  IF NULLIF(btrim(p_name), '') IS NULL
     OR NULLIF(btrim(p_brand), '') IS NULL
     OR NULLIF(btrim(p_model), '') IS NULL
     OR p_category_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'A model name, category, brand and model are required';
  END IF;

  IF p_initial_quantity IS NULL OR p_initial_quantity < 0 OR p_initial_quantity > 100 THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'Initial quantity must be between 0 and 100';
  END IF;

  IF jsonb_typeof(p_equipment_items) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_equipment_items) <> p_initial_quantity THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'Initial equipment item count must match initial quantity';
  END IF;

  IF p_specifications IS NOT NULL
     AND jsonb_typeof(p_specifications) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'Model specifications must be a JSON object';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.stock_categories sc
    WHERE sc.id = p_category_id
      AND sc.is_active IS TRUE
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23503',
      MESSAGE = 'The selected stock category is inactive or does not exist';
  END IF;

  INSERT INTO public.stock_models (
    name,
    description,
    category_id,
    brand,
    model,
    characteristics,
    specifications,
    purchase_price,
    sell_price,
    is_active
  )
  VALUES (
    btrim(p_name),
    NULLIF(btrim(p_description), ''),
    p_category_id,
    btrim(p_brand),
    btrim(p_model),
    NULLIF(btrim(p_characteristics), ''),
    COALESCE(p_specifications, '{}'::jsonb),
    p_purchase_price,
    p_sell_price,
    TRUE
  )
  RETURNING id INTO v_model_id;

  FOR v_item IN
    SELECT value
    FROM jsonb_array_elements(p_equipment_items)
  LOOP
    IF jsonb_typeof(v_item) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION USING
        ERRCODE = '22023',
        MESSAGE = 'Each initial equipment item must be a JSON object';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM (VALUES
        ('equipment_number'),
        ('serial_number'),
        ('imei_1'),
        ('imei_2'),
        ('ip_address')
      ) AS text_field(field_name)
      WHERE v_item ? field_name
        AND jsonb_typeof(v_item -> field_name) NOT IN ('string', 'null')
    ) THEN
      RAISE EXCEPTION USING
        ERRCODE = '22023',
        MESSAGE = 'Equipment identifiers must be text values';
    END IF;

    IF (v_item ? 'presence_confirmed'
        AND jsonb_typeof(v_item -> 'presence_confirmed') NOT IN ('boolean', 'null'))
       OR (v_item ? 'serial_verified'
        AND jsonb_typeof(v_item -> 'serial_verified') NOT IN ('boolean', 'null')) THEN
      RAISE EXCEPTION USING
        ERRCODE = '22023',
        MESSAGE = 'Equipment confirmation fields must be boolean values';
    END IF;

    IF v_item ? 'asset_condition'
       AND jsonb_typeof(v_item -> 'asset_condition') NOT IN ('string', 'null') THEN
      RAISE EXCEPTION USING
        ERRCODE = '22023',
        MESSAGE = 'Equipment condition must be a text value';
    END IF;

    v_equipment_number := NULLIF(btrim(v_item ->> 'equipment_number'), '');
    v_serial_number := NULLIF(btrim(v_item ->> 'serial_number'), '');
    v_imei_1 := NULLIF(btrim(v_item ->> 'imei_1'), '');
    v_imei_2 := NULLIF(btrim(v_item ->> 'imei_2'), '');
    v_ip_address := NULLIF(btrim(v_item ->> 'ip_address'), '');
    v_asset_condition := NULLIF(btrim(v_item ->> 'asset_condition'), '');
    v_presence_confirmed := COALESCE((v_item ->> 'presence_confirmed')::boolean, FALSE);
    v_serial_verified := COALESCE((v_item ->> 'serial_verified')::boolean, FALSE);

    IF v_serial_verified AND v_serial_number IS NULL THEN
      RAISE EXCEPTION USING
        ERRCODE = '22023',
        MESSAGE = 'A serial number is required to mark it as verified';
    END IF;

    IF v_asset_condition IS NOT NULL
       AND v_asset_condition NOT IN ('new', 'excellent', 'good', 'fair', 'poor', 'broken') THEN
      RAISE EXCEPTION USING
        ERRCODE = '22023',
        MESSAGE = 'Equipment condition is not supported';
    END IF;

    v_operational_status := CASE
      WHEN v_presence_confirmed AND v_asset_condition IS NOT NULL AND v_asset_condition <> 'broken'
        THEN 'available'
      WHEN v_presence_confirmed AND v_asset_condition = 'broken'
        THEN 'out_of_service'
      ELSE 'unconfirmed'
    END;

    PERFORM public.create_stock_equipment(
      p_model_id => v_model_id,
      p_equipment_number => v_equipment_number,
      p_serial_number => v_serial_number,
      p_imei_1 => v_imei_1,
      p_imei_2 => v_imei_2,
      p_ip_address => v_ip_address,
      p_asset_condition => v_asset_condition,
      p_operational_status => v_operational_status,
      p_presence_confirmed => v_presence_confirmed,
      p_serial_verified => v_serial_verified,
      p_actor_id => v_actor_id
    );
  END LOOP;

  RETURN v_model_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_stock_model_with_equipments(
  text, text, uuid, text, text, text, jsonb, numeric, numeric, integer, jsonb, uuid
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_stock_model_with_equipments(
  text, text, uuid, text, text, text, jsonb, numeric, numeric, integer, jsonb, uuid
)
TO service_role;

COMMIT;
