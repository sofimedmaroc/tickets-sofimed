BEGIN;

CREATE TABLE IF NOT EXISTS public.stock_assignment_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL
    REFERENCES public.stock_assignments(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  document_reference text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending_signature',
  generation_status text NOT NULL DEFAULT 'pending',
  document_snapshot jsonb NOT NULL,
  generated_file_path text UNIQUE,
  signed_file_path text UNIQUE,
  generated_at timestamptz,
  generated_by uuid REFERENCES public.profiles(id) ON UPDATE RESTRICT ON DELETE SET NULL,
  signed_at timestamptz,
  signed_by uuid REFERENCES public.profiles(id) ON UPDATE RESTRICT ON DELETE SET NULL,
  generation_started_at timestamptz,
  generation_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT stock_assignment_documents_assignment_id_key UNIQUE (assignment_id),
  CONSTRAINT stock_assignment_documents_status_check
    CHECK (status IN ('pending_signature', 'signed')),
  CONSTRAINT stock_assignment_documents_generation_status_check
    CHECK (generation_status IN ('pending', 'generating', 'ready', 'failed')),
  CONSTRAINT stock_assignment_documents_snapshot_check
    CHECK (jsonb_typeof(document_snapshot) = 'object'),
  CONSTRAINT stock_assignment_documents_ready_file_check
    CHECK (
      generation_status <> 'ready'
      OR (generated_file_path IS NOT NULL AND generated_at IS NOT NULL)
    ),
  CONSTRAINT stock_assignment_documents_signed_state_check
    CHECK (
      (status = 'pending_signature'
        AND signed_file_path IS NULL
        AND signed_at IS NULL
        AND signed_by IS NULL)
      OR
      (status = 'signed'
        AND signed_file_path IS NOT NULL
        AND signed_at IS NOT NULL
        AND signed_by IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_stock_assignment_documents_generation_status
  ON public.stock_assignment_documents(generation_status)
  WHERE generation_status IN ('pending', 'failed');

ALTER TABLE public.stock_assignment_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active stock managers can read assignment documents"
  ON public.stock_assignment_documents;
CREATE POLICY "Active stock managers can read assignment documents"
  ON public.stock_assignment_documents
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id::text = auth.uid()::text
        AND p.is_active IS TRUE
        AND p.archived_at IS NULL
        AND p.role IN ('admin', 'manager')
    )
  );

REVOKE ALL ON public.stock_assignment_documents
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.stock_assignment_documents TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.stock_assignment_documents TO service_role;

COMMIT;
