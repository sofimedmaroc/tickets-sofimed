-- Read-only SQL reference for the four Stock dashboard indicators.
-- Run against an isolated Supabase copy using a read-only connection.

WITH active_assignment_equipment AS (
  SELECT DISTINCT a.equipment_id
  FROM public.stock_assignments a
  WHERE a.equipment_id IS NOT NULL
    AND a.status = 'assigned'
    AND a.ended_at IS NULL
),
dashboard_counts AS (
  SELECT
    (SELECT count(*)
     FROM public.stock_models m
     WHERE m.is_active IS TRUE) AS active_models,
    (SELECT count(*)
     FROM active_assignment_equipment) AS assigned_equipment,
    (SELECT count(*)
     FROM public.stock_equipments e
     WHERE e.presence_confirmed IS TRUE
       AND e.operational_status = 'available'
       AND e.asset_condition IS NOT NULL
       AND e.asset_condition IS DISTINCT FROM 'broken'
       AND e.deactivated_at IS NULL
       AND NOT EXISTS (
         SELECT 1
         FROM active_assignment_equipment a
         WHERE a.equipment_id = e.id
       )) AS available_equipment,
    (SELECT count(*)
     FROM public.stock_movements sm
     WHERE sm.movement_type IN ('assignment', 'reassignment')) AS attribution_operations
)
SELECT *
FROM dashboard_counts;

-- Detail rows for reconciliation. These counts are diagnostic only and are
-- not additional dashboard KPIs.
SELECT
  count(*) FILTER (WHERE equipment_id IS NULL) AS unresolved_legacy_assignments,
  count(*) FILTER (WHERE equipment_id IS NOT NULL) AS linked_assignment_rows,
  count(*) FILTER (
    WHERE equipment_id IS NOT NULL
      AND status = 'assigned'
      AND ended_at IS NULL
  ) AS active_linked_assignment_rows,
  count(DISTINCT equipment_id) FILTER (
    WHERE equipment_id IS NOT NULL
      AND status = 'assigned'
      AND ended_at IS NULL
  ) AS distinct_active_equipment
FROM public.stock_assignments;

-- The application statistic must agree with distinct_active_equipment above.
-- If active_linked_assignment_rows differs, the data contains duplicate active
-- rows and should be investigated before approving a production rollout.
