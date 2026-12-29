-- Read-only inventory for manual reconciliation of unlinked legacy rows.
-- Run against a read-only connection to an isolated Supabase copy.
-- This script deliberately contains SELECT statements only.

SELECT
  (SELECT count(*) FROM public.stock_models) AS model_count,
  (SELECT count(*) FROM public.stock_assignments WHERE deleted_at IS NULL) AS operational_assignment_count,
  (SELECT count(*) FROM public.stock_assignments WHERE deleted_at IS NOT NULL) AS audit_tombstone_count,
  (SELECT count(*) FROM public.stock_assignments WHERE equipment_id IS NULL AND deleted_at IS NULL) AS unlinked_legacy_count,
  (SELECT count(*) FROM public.stock_assignments WHERE equipment_id IS NOT NULL AND deleted_at IS NULL) AS linked_assignment_count,
  (SELECT count(*) FROM public.stock_equipments) AS physical_equipment_count;

-- Candidate review queue. These fields are evidence for a human reviewer;
-- matching identifiers alone must never trigger an automatic link.
SELECT
  a.id AS assignment_id,
  a.stock_model_id,
  a.user_id AS historical_user_id,
  a.serial_number,
  a.imei_1,
  a.imei_2,
  a.ip_address::text AS ip_address,
  a.assigned_date,
  a.returned_date,
  a.status,
  a.subsidiary,
  a.ended_at,
  a.legacy_migration_status
FROM public.stock_assignments a
WHERE a.equipment_id IS NULL
  AND a.deleted_at IS NULL
ORDER BY a.assigned_date, a.id;

-- Existing physical equipment and identifiers, to compare manually.
SELECT
  e.id AS equipment_id,
  e.model_id,
  e.equipment_number,
  e.serial_number,
  e.imei_1,
  e.imei_2,
  e.ip_address::text AS ip_address,
  e.presence_confirmed,
  e.reconciliation_status,
  e.created_at
FROM public.stock_equipments e
ORDER BY e.created_at, e.id;
