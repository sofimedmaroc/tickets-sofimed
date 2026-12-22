-- Corrective migration prepared after the first transactional migration was
-- applied. It does not create or modify stock data.
--
-- The stock RPCs use a local safe cast instead of pg_input_is_valid(), which
-- is unavailable on some supported Supabase PostgreSQL versions. CIDR network
-- values are rejected because this field represents a host address.

BEGIN;

CREATE OR REPLACE FUNCTION public.stock_ip_is_valid(p_input text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
STRICT
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  ignored_value inet;
BEGIN
  BEGIN
    ignored_value := btrim(p_input)::inet;
    RETURN masklen(ignored_value) = CASE family(ignored_value)
      WHEN 4 THEN 32
      WHEN 6 THEN 128
      ELSE -1
    END;
  EXCEPTION
    WHEN invalid_text_representation THEN
      RETURN false;
  END;
END;
$$;

-- Compatibility shim for create_stock_equipment/update_stock_equipment
-- versions already installed from the preceding migration. PostgreSQL
-- resolves the native pg_catalog function first where it exists; on older
-- versions, this public implementation supplies the missing signature.
CREATE OR REPLACE FUNCTION public.pg_input_is_valid(
  p_input text,
  p_type_name text
)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
STRICT
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF p_type_name <> 'inet' THEN
    RETURN false;
  END IF;
  RETURN public.stock_ip_is_valid(p_input);
END;
$$;

REVOKE ALL ON FUNCTION public.stock_ip_is_valid(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.stock_ip_is_valid(text)
  TO service_role;
REVOKE ALL ON FUNCTION public.pg_input_is_valid(text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pg_input_is_valid(text, text)
  TO service_role;

COMMIT;

-- Rollback before any use by the stock transaction functions:
--
-- BEGIN;
-- DROP FUNCTION IF EXISTS public.stock_ip_is_valid(text);
-- DROP FUNCTION IF EXISTS public.pg_input_is_valid(text, text);
-- COMMIT;
