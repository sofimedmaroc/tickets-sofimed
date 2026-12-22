-- Read-only SQL reference for the four Stock dashboard indicators.
-- Run against an isolated Supabase copy using a read-only connection.

WITH active_assignment_equipment AS (
  SELECT DISTINCT a.equipment_id
  FROM public.stock_assignments a
  WHERE a.equipment_id IS NOT NULL
    AND a.status = 'assigned'
    AND a.ended_at IS NULL
),
unresolved_assignments AS (
  SELECT a.*
  FROM public.stock_assignments a
  WHERE a.equipment_id IS NULL
),
attribution_movements AS (
  SELECT DISTINCT sm.id, sm.assignment_id
  FROM public.stock_movements sm
  WHERE sm.movement_type IN ('assignment', 'reassignment')
),
dashboard_counts AS (
  SELECT
    (SELECT count(*)
     FROM public.stock_models m
     WHERE m.is_active IS TRUE) AS active_models,
    (
      (SELECT count(*) FROM active_assignment_equipment)
      + (SELECT count(*)
         FROM unresolved_assignments a
         WHERE a.status = 'assigned'
           AND a.ended_at IS NULL)
    ) AS assigned_equipment,
    (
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
         ))
      + (SELECT count(*)
         FROM unresolved_assignments a
         WHERE a.status = 'returned'
           AND a.ended_at IS NULL
           AND a.condition IS NOT NULL
           AND a.condition IS DISTINCT FROM 'broken')
    ) AS available_equipment,
    (
      (SELECT count(*) FROM attribution_movements)
      + (SELECT count(*)
         FROM unresolved_assignments a
         WHERE NOT EXISTS (
           SELECT 1
           FROM attribution_movements m
           WHERE m.assignment_id = a.id
         ))
    ) AS attribution_operations,
    (
      (SELECT count(*) FROM public.stock_equipments)
      + (SELECT count(*) FROM unresolved_assignments)
    ) AS physical_equipment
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

-- The application statistic adds unresolved active assignments to
-- distinct_active_equipment. If active_linked_assignment_rows differs from
-- distinct_active_equipment, duplicate linked rows require investigation.
