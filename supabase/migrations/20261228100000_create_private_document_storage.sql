-- Private bucket for confidential report PDFs. Apply only after the user-archive
-- migration has added profiles.archived_at.

BEGIN;

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'private-documents',
  'private-documents',
  false,
  26214400,
  ARRAY['application/pdf']::text[]
)
ON CONFLICT (id) DO NOTHING;

DO $migration$
BEGIN
  IF to_regclass('public.equipment_reports') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.equipment_reports ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Equipment reports viewable by authenticated" ON public.equipment_reports';
    EXECUTE 'DROP POLICY IF EXISTS "Authenticated users can view equipment reports" ON public.equipment_reports';
    EXECUTE 'DROP POLICY IF EXISTS "Users can create equipment reports" ON public.equipment_reports';
    EXECUTE 'DROP POLICY IF EXISTS "Active stock managers can read equipment reports" ON public.equipment_reports';
    EXECUTE 'DROP POLICY IF EXISTS "Active stock managers can create equipment reports" ON public.equipment_reports';

    EXECUTE $policy$
      CREATE POLICY "Active stock managers can read equipment reports"
      ON public.equipment_reports
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = auth.uid()::text
            AND p.is_active IS TRUE
            AND p.archived_at IS NULL
            AND p.role IN ('admin', 'manager')
        )
      )
    $policy$;

    EXECUTE $policy$
      CREATE POLICY "Active stock managers can create equipment reports"
      ON public.equipment_reports
      FOR INSERT
      TO authenticated
      WITH CHECK (
        created_by = auth.uid()
        AND EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = auth.uid()::text
            AND p.is_active IS TRUE
            AND p.archived_at IS NULL
            AND p.role IN ('admin', 'manager')
        )
      )
    $policy$;
  END IF;

  IF to_regclass('public.equipment_report_status_history') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.equipment_report_status_history ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Active stock managers can read report status history" ON public.equipment_report_status_history';
    EXECUTE 'DROP POLICY IF EXISTS "Active stock managers can create report status history" ON public.equipment_report_status_history';
    EXECUTE $policy$
      CREATE POLICY "Active stock managers can read report status history"
      ON public.equipment_report_status_history
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = auth.uid()::text
            AND p.is_active IS TRUE
            AND p.archived_at IS NULL
            AND p.role IN ('admin', 'manager')
        )
      )
    $policy$;
    EXECUTE $policy$
      CREATE POLICY "Active stock managers can create report status history"
      ON public.equipment_report_status_history
      FOR INSERT
      TO authenticated
      WITH CHECK (
        changed_by = auth.uid()
        AND EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = auth.uid()::text
            AND p.is_active IS TRUE
            AND p.archived_at IS NULL
            AND p.role IN ('admin', 'manager')
        )
      )
    $policy$;
  END IF;

  IF to_regclass('public.equipment_report_attachments') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.equipment_report_attachments ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Active stock managers can read report attachments" ON public.equipment_report_attachments';
    EXECUTE 'DROP POLICY IF EXISTS "Active stock managers can create report attachments" ON public.equipment_report_attachments';
    EXECUTE $policy$
      CREATE POLICY "Active stock managers can read report attachments"
      ON public.equipment_report_attachments
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = auth.uid()::text
            AND p.is_active IS TRUE
            AND p.archived_at IS NULL
            AND p.role IN ('admin', 'manager')
        )
      )
    $policy$;
    EXECUTE $policy$
      CREATE POLICY "Active stock managers can create report attachments"
      ON public.equipment_report_attachments
      FOR INSERT
      TO authenticated
      WITH CHECK (
        uploaded_by = auth.uid()
        AND EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = auth.uid()::text
            AND p.is_active IS TRUE
            AND p.archived_at IS NULL
            AND p.role IN ('admin', 'manager')
        )
      )
    $policy$;
  END IF;
END;
$migration$;

DROP POLICY IF EXISTS "Active stock managers can read private reports"
  ON storage.objects;
CREATE POLICY "Active stock managers can read private reports"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'private-documents'
    AND name ~ '^reports/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}\.pdf$'
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()::text
        AND p.is_active IS TRUE
        AND p.archived_at IS NULL
        AND p.role IN ('admin', 'manager')
    )
  );

DROP POLICY IF EXISTS "Active stock managers can upload private reports"
  ON storage.objects;
CREATE POLICY "Active stock managers can upload private reports"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'private-documents'
    AND name ~ '^reports/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}\.pdf$'
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()::text
        AND p.is_active IS TRUE
        AND p.archived_at IS NULL
        AND p.role IN ('admin', 'manager')
    )
  );

COMMIT;
