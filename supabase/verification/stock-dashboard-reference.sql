-- Read-only SQL reference for the Stock dashboard indicators.
-- Run against an isolated Supabase copy using a read-only connection.

WITH attribution_movements AS (
  SELECT DISTINCT sm.id, sm.assignment_id
  FROM public.stock_movements sm
  WHERE sm.movement_type IN ('assignment', 'reassignment')
),
unresolved_assignments AS (
  SELECT a.*
  FROM public.stock_assignments a
  WHERE a.equipment_id IS NULL
    AND a.deleted_at IS NULL
),
dashboard_counts AS (
  SELECT
    (SELECT count(*)
     FROM public.stock_models m
     WHERE m.is_active IS TRUE) AS active_models,
    (SELECT count(*)
     FROM public.stock_assignments a
     WHERE a.status = 'assigned'
       AND a.ended_at IS NULL
       AND a.deleted_at IS NULL) AS assigned_equipment,
    (SELECT count(*)
     FROM public.stock_assignments a
     WHERE a.status = 'returned'
       AND a.ended_at IS NULL
       AND a.deleted_at IS NULL
       AND a.condition IS NOT NULL
       AND a.condition IS DISTINCT FROM 'broken') AS available_historical_equipment,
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
    (SELECT count(*) FROM public.stock_equipments) AS physical_equipment
)
SELECT *
FROM dashboard_counts;

-- Detail rows for reconciliation. These counts are diagnostic only and are
-- not additional dashboard KPIs.
SELECT
  count(*) FILTER (WHERE equipment_id IS NULL AND deleted_at IS NULL) AS unresolved_legacy_assignments,
  count(*) FILTER (
    WHERE equipment_id IS NULL
      AND deleted_at IS NULL
      AND (serial_number IS NOT NULL OR imei_1 IS NOT NULL OR imei_2 IS NOT NULL)
  ) AS identifiable_unresolved_assignments,
  count(*) FILTER (WHERE equipment_id IS NOT NULL AND deleted_at IS NULL) AS linked_assignment_rows,
  count(*) FILTER (
    WHERE equipment_id IS NOT NULL
      AND deleted_at IS NULL
      AND status = 'assigned'
      AND ended_at IS NULL
  ) AS active_linked_assignment_rows,
  count(DISTINCT equipment_id) FILTER (
    WHERE equipment_id IS NOT NULL
      AND deleted_at IS NULL
      AND status = 'assigned'
      AND ended_at IS NULL
  ) AS distinct_active_equipment
FROM public.stock_assignments;

-- Combined inventory dimensions keep physical and historical origins separate.
SELECT
  coalesce(c.name, 'Catégorie inconnue') AS category_name,
  count(*) FILTER (WHERE source = 'physical') AS physical_count,
  count(*) FILTER (WHERE source = 'historical') AS historical_count,
  count(*) AS total_count
FROM (
  SELECT 'physical'::text AS source, e.model_id
  FROM public.stock_equipments e
  UNION ALL
  SELECT 'historical'::text AS source, a.stock_model_id AS model_id
  FROM public.stock_assignments a
  WHERE a.equipment_id IS NULL
    AND a.deleted_at IS NULL
) inventory
LEFT JOIN public.stock_models m ON m.id = inventory.model_id
LEFT JOIN public.stock_categories c ON c.id = m.category_id
GROUP BY c.name
ORDER BY c.name;

-- Physical status KPIs remain physical-only. The dashboard status section
-- additionally exposes historical assignments with their own source column.
SELECT
  e.operational_status,
  count(*) AS physical_count
FROM public.stock_equipments e
GROUP BY e.operational_status
ORDER BY e.operational_status;

SELECT
  s.name AS subsidiary_name,
  count(*) FILTER (WHERE inventory.source = 'physical') AS physical_count,
  count(*) FILTER (WHERE inventory.source = 'historical') AS historical_count,
  count(*) AS total_count
FROM (
  SELECT 'physical'::text AS source, e.subsidiary_id, NULL::text AS historical_name
  FROM public.stock_equipments e
  UNION ALL
  SELECT 'historical'::text AS source, NULL::uuid AS subsidiary_id, a.subsidiary AS historical_name
  FROM public.stock_assignments a
  WHERE a.equipment_id IS NULL
    AND a.deleted_at IS NULL
) inventory
JOIN public.subsidiaries s
  ON s.id = inventory.subsidiary_id
  OR lower(btrim(s.name)) = lower(btrim(inventory.historical_name))
GROUP BY s.id, s.name
ORDER BY s.name;

-- Historical assignments are retained as historical materials until a
-- validated, manual link to an existing stock_equipments row is made.
