-- P0.1 - Reinforce stock equipment identifier uniqueness.
--
-- This migration is additive and non-destructive. It:
--   1. aborts before any DDL change if existing equipment identifiers collide;
--   2. preserves the existing inventory-number and verified-serial indexes;
--   3. extends serial-number uniqueness to every non-empty serial;
--   4. prevents the same IMEI from appearing in imei_1 or imei_2,
--      including across different equipment rows.
--
-- stock_assignments and all historical rows are only read by this migration.
-- They are never updated, deleted or converted into physical equipment.

BEGIN;

DO $$
DECLARE
  v_duplicate_inventory_count bigint;
  v_duplicate_serial_count bigint;
  v_duplicate_imei_count bigint;
BEGIN
  SELECT count(*)
  INTO v_duplicate_inventory_count
  FROM (
    SELECT lower(btrim(equipment_number))
    FROM public.stock_equipments
    WHERE equipment_number IS NOT NULL
      AND btrim(equipment_number) <> ''
    GROUP BY lower(btrim(equipment_number))
    HAVING count(*) > 1
  ) duplicated_inventory;

  SELECT count(*)
  INTO v_duplicate_serial_count
  FROM (
    SELECT lower(btrim(serial_number))
    FROM public.stock_equipments
    WHERE serial_number IS NOT NULL
      AND btrim(serial_number) <> ''
    GROUP BY lower(btrim(serial_number))
    HAVING count(*) > 1
  ) duplicated_serials;

  SELECT count(*)
  INTO v_duplicate_imei_count
  FROM (
    SELECT normalized_imei
    FROM (
      SELECT
        regexp_replace(btrim(imei_1), '[[:space:].-]', '', 'g') AS normalized_imei
      FROM public.stock_equipments
      WHERE imei_1 IS NOT NULL
        AND regexp_replace(btrim(imei_1), '[[:space:].-]', '', 'g') <> ''

      UNION ALL

      SELECT
        regexp_replace(btrim(imei_2), '[[:space:].-]', '', 'g') AS normalized_imei
      FROM public.stock_equipments
      WHERE imei_2 IS NOT NULL
        AND regexp_replace(btrim(imei_2), '[[:space:].-]', '', 'g') <> ''
    ) equipment_imeis
    GROUP BY normalized_imei
    HAVING count(*) > 1
  ) duplicated_imeis;

  IF
    v_duplicate_inventory_count > 0
    OR v_duplicate_serial_count > 0
    OR v_duplicate_imei_count > 0
  THEN
    RAISE EXCEPTION USING
      ERRCODE = '23505',
      MESSAGE = format(
        'Stock identifier uniqueness preflight failed: %s inventory number groups, %s serial number groups and %s IMEI groups contain duplicates',
        v_duplicate_inventory_count,
        v_duplicate_serial_count,
        v_duplicate_imei_count
      ),
      HINT = 'Review and resolve duplicate stock_equipments rows manually. Do not delete or rewrite historical stock_assignments.';
  END IF;
END;
$$;

-- Preserve and reuse the original inventory index. Create it only when the
-- existing migration has not already installed that constraint.
CREATE UNIQUE INDEX IF NOT EXISTS uq_stock_equipments_equipment_number
  ON public.stock_equipments (lower(btrim(equipment_number)))
  WHERE equipment_number IS NOT NULL
    AND btrim(equipment_number) <> '';

-- A verified serial is already covered by uq_stock_equipments_verified_serial.
-- This broader index adds the missing non-verified serial protection.
CREATE UNIQUE INDEX IF NOT EXISTS uq_stock_equipments_serial_number
  ON public.stock_equipments (lower(btrim(serial_number)))
  WHERE serial_number IS NOT NULL
    AND btrim(serial_number) <> '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.stock_equipments'::regclass
      AND conname = 'stock_equipments_distinct_imei_check'
  ) THEN
    ALTER TABLE public.stock_equipments
      ADD CONSTRAINT stock_equipments_distinct_imei_check
      CHECK (
        imei_1 IS NULL
        OR imei_2 IS NULL
        OR regexp_replace(btrim(imei_1), '[[:space:].-]', '', 'g') = ''
        OR regexp_replace(btrim(imei_2), '[[:space:].-]', '', 'g') = ''
        OR regexp_replace(btrim(imei_1), '[[:space:].-]', '', 'g')
           IS DISTINCT FROM
           regexp_replace(btrim(imei_2), '[[:space:].-]', '', 'g')
      );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_stock_equipment_imei_uniqueness()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_new_imei_1 text;
  v_new_imei_2 text;
BEGIN
  v_new_imei_1 := regexp_replace(COALESCE(NEW.imei_1, ''), '[[:space:].-]', '', 'g');
  v_new_imei_2 := regexp_replace(COALESCE(NEW.imei_2, ''), '[[:space:].-]', '', 'g');

  IF v_new_imei_1 = '' AND v_new_imei_2 = '' THEN
    RETURN NEW;
  END IF;

  -- Serialize IMEI checks with other equipment writes. The preflight and
  -- trigger together avoid a check/insert race on both IMEI columns.
  LOCK TABLE public.stock_equipments IN SHARE ROW EXCLUSIVE MODE;

  IF v_new_imei_1 <> ''
     AND EXISTS (
       SELECT 1
       FROM public.stock_equipments existing
       WHERE existing.id IS DISTINCT FROM NEW.id
         AND (
           regexp_replace(COALESCE(existing.imei_1, ''), '[[:space:].-]', '', 'g') = v_new_imei_1
           OR regexp_replace(COALESCE(existing.imei_2, ''), '[[:space:].-]', '', 'g') = v_new_imei_1
         )
     ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23505',
      MESSAGE = 'This IMEI is already assigned to another physical equipment';
  END IF;

  IF v_new_imei_2 <> ''
     AND EXISTS (
       SELECT 1
       FROM public.stock_equipments existing
       WHERE existing.id IS DISTINCT FROM NEW.id
         AND (
           regexp_replace(COALESCE(existing.imei_1, ''), '[[:space:].-]', '', 'g') = v_new_imei_2
           OR regexp_replace(COALESCE(existing.imei_2, ''), '[[:space:].-]', '', 'g') = v_new_imei_2
         )
     ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23505',
      MESSAGE = 'This IMEI is already assigned to another physical equipment';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stock_equipments_imei_uniqueness
  ON public.stock_equipments;

CREATE TRIGGER stock_equipments_imei_uniqueness
  BEFORE INSERT OR UPDATE OF imei_1, imei_2
  ON public.stock_equipments
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_stock_equipment_imei_uniqueness();

REVOKE ALL ON FUNCTION public.enforce_stock_equipment_imei_uniqueness()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_stock_equipment_imei_uniqueness()
  TO service_role;

COMMIT;
