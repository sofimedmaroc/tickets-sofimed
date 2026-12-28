import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

const database = new PGlite()
const migration = await readFile(
  new URL(
    "../supabase/migrations/20261229110000_create_stock_assignment_documents_phase5.sql",
    import.meta.url,
  ),
  "utf8",
)

await database.exec(`
  CREATE ROLE authenticated;
  CREATE ROLE anon;
  CREATE ROLE service_role BYPASSRLS;
  CREATE SCHEMA auth;
  CREATE FUNCTION auth.uid()
  RETURNS uuid
  LANGUAGE sql
  STABLE
  AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  CREATE TABLE public.profiles (
    id uuid PRIMARY KEY,
    role text NOT NULL,
    is_active boolean NOT NULL,
    archived_at timestamptz
  );
  CREATE TABLE public.stock_assignments (id uuid PRIMARY KEY);
  GRANT SELECT ON public.profiles TO authenticated;
`)

await database.exec(migration)
await database.exec(migration)

const tableState = (
  await database.query(`
    SELECT c.relrowsecurity
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'stock_assignment_documents'
  `)
).rows[0]
assert.equal(tableState.relrowsecurity, true)

const policies = await database.query(`
  SELECT policyname, cmd
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'stock_assignment_documents'
`)
assert.deepEqual(policies.rows, [
  { policyname: "Active stock managers can read assignment documents", cmd: "SELECT" },
])

const managerId = "11111111-1111-4111-8111-111111111111"
const archivedManagerId = "22222222-2222-4222-8222-222222222222"
const assignmentId = "33333333-3333-4333-8333-333333333333"
await database.query(
  `INSERT INTO public.profiles (id, role, is_active, archived_at)
   VALUES ($1, 'manager', true, null), ($2, 'manager', true, now())`,
  [managerId, archivedManagerId],
)
await database.query(
  "INSERT INTO public.stock_assignments (id) VALUES ($1)",
  [assignmentId],
)
await database.query(
  "INSERT INTO public.stock_assignments (id) VALUES ($1)",
  ["55555555-5555-4555-8555-555555555555"],
)

await database.exec("SET ROLE service_role")
await database.query(
  `INSERT INTO public.stock_assignment_documents
    (assignment_id, document_reference, generation_status, document_snapshot)
   VALUES ($1, $2, 'pending', $3::jsonb)`,
  [assignmentId, `MAD-${assignmentId}`, JSON.stringify({ collaborator: "Test" })],
)
await database.exec("RESET ROLE")

await database.query(
  "SELECT set_config('request.jwt.claim.sub', $1, false)",
  [managerId],
)
await database.exec("SET ROLE authenticated")
const managerRead = await database.query(
  "SELECT count(*)::int AS count FROM public.stock_assignment_documents",
)
assert.equal(managerRead.rows[0].count, 1)
await assert.rejects(() =>
  database.query(
    `INSERT INTO public.stock_assignment_documents
      (assignment_id, document_reference, generation_status, document_snapshot)
     VALUES ($1, 'FORBIDDEN', 'pending', '{}'::jsonb)`,
    ["44444444-4444-4444-8444-444444444444"],
  ),
)
await database.exec("RESET ROLE")

await database.query(
  "SELECT set_config('request.jwt.claim.sub', $1, false)",
  [archivedManagerId],
)
await database.exec("SET ROLE authenticated")
const archivedRead = await database.query(
  "SELECT count(*)::int AS count FROM public.stock_assignment_documents",
)
assert.equal(archivedRead.rows[0].count, 0)
await database.exec("RESET ROLE")

await database.exec("SET ROLE service_role")
await assert.rejects(() =>
  database.query(
    `INSERT INTO public.stock_assignment_documents
      (assignment_id, document_reference, status, generation_status, document_snapshot)
     VALUES ($1, 'BAD-STATUS', 'signed', 'pending', '{}'::jsonb)`,
    ["55555555-5555-4555-8555-555555555555"],
  ),
)
await assert.rejects(() =>
  database.query(
    `INSERT INTO public.stock_assignment_documents
      (assignment_id, document_reference, generation_status, document_snapshot)
     VALUES ($1, 'DUPLICATE-ASSIGNMENT', 'pending', '{}'::jsonb)`,
    [assignmentId],
  ),
)
await assert.rejects(() =>
  database.query(
    `INSERT INTO public.stock_assignment_documents
      (assignment_id, document_reference, generation_status, document_snapshot)
     VALUES ($1, 'READY-WITHOUT-PDF', 'ready', '{}'::jsonb)`,
    ["55555555-5555-4555-8555-555555555555"],
  ),
)
await database.query(
  `UPDATE public.stock_assignment_documents
   SET generation_status = 'ready',
       generated_file_path = 'reports/66666666-6666-4666-8666-666666666666.pdf',
       generated_at = now()
   WHERE assignment_id = $1`,
  [assignmentId],
)
await database.query(
  `UPDATE public.stock_assignment_documents
   SET status = 'signed',
       signed_file_path = 'reports/77777777-7777-4777-8777-777777777777.pdf',
       signed_at = now(),
       signed_by = $1
   WHERE assignment_id = $2`,
  [managerId, assignmentId],
)
const signedDocument = (
  await database.query(
    "SELECT status, generation_status FROM public.stock_assignment_documents WHERE assignment_id = $1",
    [assignmentId],
  )
).rows[0]
assert.equal(signedDocument.status, "signed")
assert.equal(signedDocument.generation_status, "ready")
await database.exec("RESET ROLE")

await database.close()
console.log("Phase 5 assignment document migration tests passed.")
