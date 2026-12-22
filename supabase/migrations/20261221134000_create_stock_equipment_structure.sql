-- Stock structure migration - additive only.
--
-- This migration intentionally does not backfill stock_equipments or change
-- existing rows. It creates the target structure while preserving all current
-- UUIDs, assignment rows, model rows and generic logs.
--
-- Apply only after a verified backup and on an isolated copy first.

BEGIN;

CREATE TABLE IF NOT EXISTS public.stock_equipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  model_id uuid NOT NULL
    REFERENCES public.stock_models(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,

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

  subsidiary_id uuid
    REFERENCES public.subsidiaries(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  location text,
  acquisition_date date,
  deactivated_at timestamptz,

  legacy_model_id uuid
    REFERENCES public.stock_models(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  legacy_assignment_id uuid
    REFERENCES public.stock_assignments(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  legacy_old_id integer,
  legacy_data jsonb NOT NULL DEFAULT '{}'::jsonb,

  created_by uuid
    REFERENCES public.profiles(id)
    ON UPDATE RESTRICT
    ON DELETE SET NULL,
  updated_by uuid
    REFERENCES public.profiles(id)
    ON UPDATE RESTRICT
    ON DELETE SET NULL,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT stock_equipments_asset_condition_check
    CHECK (
      asset_condition IS NULL
      OR asset_condition IN (
        'new',
        'excellent',
        'good',
        'fair',
        'poor',
        'broken'
      )
    ),

  CONSTRAINT stock_equipments_operational_status_check
    CHECK (
      operational_status IN (
        'unconfirmed',
        'available',
        'assigned',
        'maintenance',
        'out_of_service',
        'retired',
        'lost'
      )
    ),

  CONSTRAINT stock_equipments_reconciliation_status_check
    CHECK (
      reconciliation_status IN (
        'unresolved',
        'candidate',
        'confirmed',
        'rejected'
      )
    ),

  CONSTRAINT stock_equipments_availability_check
    CHECK (
      operational_status <> 'available'
      OR (
        presence_confirmed IS TRUE
        AND deactivated_at IS NULL
        AND asset_condition IS DISTINCT FROM 'broken'
      )
    )
);

CREATE INDEX IF NOT EXISTS idx_stock_equipments_model_id
  ON public.stock_equipments(model_id);

CREATE INDEX IF NOT EXISTS idx_stock_equipments_subsidiary_id
  ON public.stock_equipments(subsidiary_id);

CREATE INDEX IF NOT EXISTS idx_stock_equipments_operational_status
  ON public.stock_equipments(operational_status);

CREATE INDEX IF NOT EXISTS idx_stock_equipments_reconciliation_status
  ON public.stock_equipments(reconciliation_status);

CREATE INDEX IF NOT EXISTS idx_stock_equipments_serial_search
  ON public.stock_equipments(lower(btrim(serial_number)))
  WHERE serial_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_stock_equipments_imei_1
  ON public.stock_equipments(imei_1)
  WHERE imei_1 IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_stock_equipments_imei_2
  ON public.stock_equipments(imei_2)
  WHERE imei_2 IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_stock_equipments_equipment_number
  ON public.stock_equipments(lower(btrim(equipment_number)))
  WHERE equipment_number IS NOT NULL
    AND btrim(equipment_number) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS uq_stock_equipments_verified_serial
  ON public.stock_equipments(lower(btrim(serial_number)))
  WHERE serial_number IS NOT NULL
    AND btrim(serial_number) <> ''
    AND serial_verified IS TRUE;

ALTER TABLE public.stock_assignments
  ADD COLUMN IF NOT EXISTS equipment_id uuid
    REFERENCES public.stock_equipments(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS assigned_at timestamptz,
  ADD COLUMN IF NOT EXISTS assigned_by uuid
    REFERENCES public.profiles(id)
    ON UPDATE RESTRICT
    ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS ended_at timestamptz,
  ADD COLUMN IF NOT EXISTS ended_by uuid
    REFERENCES public.profiles(id)
    ON UPDATE RESTRICT
    ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS end_reason text,
  ADD COLUMN IF NOT EXISTS return_condition text,
  ADD COLUMN IF NOT EXISTS return_comment text,
  ADD COLUMN IF NOT EXISTS legacy_migration_status text
    NOT NULL DEFAULT 'unresolved';

CREATE INDEX IF NOT EXISTS idx_stock_assignments_equipment_id
  ON public.stock_assignments(equipment_id);

-- One active assignment per equipment.
CREATE UNIQUE INDEX IF NOT EXISTS uq_stock_assignments_active_equipment
  ON public.stock_assignments(equipment_id)
  WHERE equipment_id IS NOT NULL AND ended_at IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.stock_assignments'::regclass
      AND conname = 'stock_assignments_legacy_migration_status_check'
  ) THEN
    ALTER TABLE public.stock_assignments
      ADD CONSTRAINT stock_assignments_legacy_migration_status_check
      CHECK (
        legacy_migration_status IN (
          'unresolved',
          'mapped',
          'confirmed',
          'rejected'
        )
      );
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  equipment_id uuid NOT NULL
    REFERENCES public.stock_equipments(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  assignment_id uuid
    REFERENCES public.stock_assignments(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,

  movement_type text NOT NULL,
  occurred_at timestamptz NOT NULL,

  actor_id uuid
    REFERENCES public.profiles(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  collaborator_id uuid
    REFERENCES public.profiles(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,

  from_subsidiary_id uuid
    REFERENCES public.subsidiaries(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  to_subsidiary_id uuid
    REFERENCES public.subsidiaries(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,

  from_location text,
  to_location text,
  old_status text,
  new_status text,
  comment text,
  legacy_log_id uuid
    REFERENCES public.logs(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,

  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT stock_movements_type_check
    CHECK (
      movement_type IN (
        'entry',
        'assignment',
        'return',
        'reassignment',
        'transfer',
        'maintenance_start',
        'maintenance_end',
        'status_change',
        'retirement',
        'loss',
        'legacy_snapshot'
      )
    )
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_equipment_date
  ON public.stock_movements(equipment_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_stock_movements_assignment_id
  ON public.stock_movements(assignment_id);

CREATE INDEX IF NOT EXISTS idx_stock_movements_collaborator_id
  ON public.stock_movements(collaborator_id);

CREATE INDEX IF NOT EXISTS idx_stock_movements_actor_id
  ON public.stock_movements(actor_id);

CREATE INDEX IF NOT EXISTS idx_stock_movements_type_date
  ON public.stock_movements(movement_type, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_stock_movements_legacy_log_id
  ON public.stock_movements(legacy_log_id)
  WHERE legacy_log_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.stock_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_log_id uuid UNIQUE
    REFERENCES public.logs(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,

  entity_type text NOT NULL,
  entity_id uuid,
  action text NOT NULL,

  actor_id uuid
    REFERENCES public.profiles(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,

  old_values jsonb,
  new_values jsonb,
  changes jsonb,
  description text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stock_logs_entity
  ON public.stock_logs(entity_type, entity_id);

CREATE INDEX IF NOT EXISTS idx_stock_logs_action
  ON public.stock_logs(action);

CREATE INDEX IF NOT EXISTS idx_stock_logs_actor_id
  ON public.stock_logs(actor_id);

CREATE INDEX IF NOT EXISTS idx_stock_logs_created_at
  ON public.stock_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS public.stock_migration_map (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  source_table text NOT NULL,
  source_id uuid NOT NULL,
  target_table text NOT NULL,
  target_id uuid NOT NULL,

  match_type text NOT NULL,
  confidence text NOT NULL,
  resolution_status text NOT NULL DEFAULT 'pending',
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,

  reviewed_by uuid
    REFERENCES public.profiles(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  reviewed_at timestamptz,

  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT stock_migration_map_source_target_key
    UNIQUE (source_table, source_id, target_table),

  CONSTRAINT stock_migration_map_confidence_check
    CHECK (
      confidence IN (
        'high',
        'manual',
        'ambiguous',
        'unresolved'
      )
    ),

  CONSTRAINT stock_migration_map_resolution_status_check
    CHECK (
      resolution_status IN (
        'pending',
        'approved',
        'rejected'
      )
    ),

  CONSTRAINT stock_migration_map_review_check
    CHECK (
      (
        resolution_status = 'pending'
        AND reviewed_at IS NULL
        AND reviewed_by IS NULL
      )
      OR (
        resolution_status <> 'pending'
        AND reviewed_at IS NOT NULL
        AND reviewed_by IS NOT NULL
      )
    )
);

CREATE INDEX IF NOT EXISTS idx_stock_migration_map_target
  ON public.stock_migration_map(target_table, target_id);

CREATE INDEX IF NOT EXISTS idx_stock_migration_map_resolution
  ON public.stock_migration_map(resolution_status, confidence);

CREATE OR REPLACE FUNCTION public.prevent_stock_history_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Stock history is append-only';
END;
$$;

DROP TRIGGER IF EXISTS stock_movements_immutable
  ON public.stock_movements;

CREATE TRIGGER stock_movements_immutable
  BEFORE UPDATE OR DELETE ON public.stock_movements
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_stock_history_mutation();

DROP TRIGGER IF EXISTS stock_logs_immutable
  ON public.stock_logs;

CREATE TRIGGER stock_logs_immutable
  BEFORE UPDATE OR DELETE ON public.stock_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_stock_history_mutation();

DROP TRIGGER IF EXISTS stock_movements_no_truncate
  ON public.stock_movements;
CREATE TRIGGER stock_movements_no_truncate
  BEFORE TRUNCATE ON public.stock_movements
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.prevent_stock_history_mutation();

DROP TRIGGER IF EXISTS stock_logs_no_truncate
  ON public.stock_logs;
CREATE TRIGGER stock_logs_no_truncate
  BEFORE TRUNCATE ON public.stock_logs
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.prevent_stock_history_mutation();

DROP TRIGGER IF EXISTS update_stock_equipments_updated_at
  ON public.stock_equipments;

CREATE TRIGGER update_stock_equipments_updated_at
  BEFORE UPDATE ON public.stock_equipments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.stock_equipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_migration_map ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS stock_equipments_admin_all
  ON public.stock_equipments;
CREATE POLICY stock_equipments_admin_all
  ON public.stock_equipments
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.is_active IS TRUE
        AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.is_active IS TRUE
        AND p.role = 'admin'
    )
  );

DROP POLICY IF EXISTS stock_equipments_manager_read
  ON public.stock_equipments;
CREATE POLICY stock_equipments_manager_read
  ON public.stock_equipments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.is_active IS TRUE
        AND p.role = 'manager'
    )
  );

DROP POLICY IF EXISTS stock_movements_read
  ON public.stock_movements;
CREATE POLICY stock_movements_read
  ON public.stock_movements
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.is_active IS TRUE
        AND p.role IN ('admin', 'manager')
    )
  );

DROP POLICY IF EXISTS stock_logs_read
  ON public.stock_logs;
CREATE POLICY stock_logs_read
  ON public.stock_logs
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.is_active IS TRUE
        AND p.role IN ('admin', 'manager')
    )
  );

DROP POLICY IF EXISTS stock_migration_map_admin_read
  ON public.stock_migration_map;
CREATE POLICY stock_migration_map_admin_read
  ON public.stock_migration_map
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.is_active IS TRUE
        AND p.role = 'admin'
    )
  );

REVOKE ALL ON public.stock_equipments
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON public.stock_movements
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON public.stock_logs
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON public.stock_migration_map
  FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT ON public.stock_equipments TO authenticated;
GRANT SELECT ON public.stock_movements TO authenticated;
GRANT SELECT ON public.stock_logs TO authenticated;
GRANT SELECT ON public.stock_migration_map TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.stock_equipments
  TO service_role;
GRANT SELECT, INSERT
  ON public.stock_movements, public.stock_logs
  TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.stock_migration_map
  TO service_role;

REVOKE ALL ON FUNCTION public.prevent_stock_history_mutation()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prevent_stock_history_mutation()
  TO service_role;

COMMIT;

-- Rollback procedure: use only before application code is switched to the new
-- structure and only after confirming that no equipment, movement or stock log
-- created through this migration needs to be retained.
--
-- The recommended rollback is a separately reviewed migration containing:
--
-- BEGIN;
-- DROP TRIGGER IF EXISTS stock_movements_immutable
--   ON public.stock_movements;
-- DROP TRIGGER IF EXISTS stock_logs_immutable
--   ON public.stock_logs;
-- DROP TRIGGER IF EXISTS update_stock_equipments_updated_at
--   ON public.stock_equipments;
--
-- DROP TABLE IF EXISTS public.stock_migration_map;
-- DROP TABLE IF EXISTS public.stock_logs;
-- DROP TABLE IF EXISTS public.stock_movements;
--
-- ALTER TABLE public.stock_assignments
--   DROP COLUMN IF EXISTS legacy_migration_status,
--   DROP COLUMN IF EXISTS return_comment,
--   DROP COLUMN IF EXISTS return_condition,
--   DROP COLUMN IF EXISTS end_reason,
--   DROP COLUMN IF EXISTS ended_by,
--   DROP COLUMN IF EXISTS ended_at,
--   DROP COLUMN IF EXISTS assigned_by,
--   DROP COLUMN IF EXISTS assigned_at,
--   DROP COLUMN IF EXISTS equipment_id;
--
-- DROP TABLE IF EXISTS public.stock_equipments;
-- DROP FUNCTION IF EXISTS public.prevent_stock_history_mutation();
-- COMMIT;
--
-- Warning: the rollback comments above are destructive by design. Once rows
-- exist in the new tables, restore from the verified backup instead of running
-- an empty-schema rollback without an explicit data-retention decision.