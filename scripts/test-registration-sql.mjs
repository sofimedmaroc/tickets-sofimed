import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'

const existingAdmin = '00000000-0000-0000-0000-000000000001'
const applicant = '00000000-0000-0000-0000-000000000002'
const rejected = '00000000-0000-0000-0000-000000000003'
const adminCreated = '00000000-0000-0000-0000-000000000004'
const hasSession = '00000000-0000-0000-0000-000000000005'
const alreadyConfirmed = '00000000-0000-0000-0000-000000000006'
const adminCreatedAtInsert = '00000000-0000-0000-0000-000000000007'
const legacySession = '10000000-0000-0000-0000-000000000001'
const applicantSession = '10000000-0000-0000-0000-000000000002'

test('migration et états Auth dans PostgreSQL isolé', async (t) => {
  const db = new PGlite()
  try {
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role BYPASSRLS;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.role', true), '')
      $$;
      CREATE TABLE auth.users (
        id uuid PRIMARY KEY, email text, raw_app_meta_data jsonb,
        raw_user_meta_data jsonb, banned_until timestamptz,
        encrypted_password text, email_confirmed_at timestamptz
      );
      CREATE TABLE auth.sessions (id uuid PRIMARY KEY, user_id uuid);
      CREATE TABLE public.profiles (
        id uuid PRIMARY KEY, email text NOT NULL, full_name text NOT NULL,
        department text NOT NULL, subsidiary text NOT NULL, job_title text,
        phone_number text, role text NOT NULL, avatar_url text, is_active boolean
      );
      INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data, encrypted_password, email_confirmed_at)
      VALUES ('${existingAdmin}', 'admin@example.com', '{}', '{}', 'admin-hash', now());
      INSERT INTO public.profiles (id, email, full_name, department, subsidiary, role, is_active)
      VALUES ('${existingAdmin}', 'admin@example.com', 'Admin', 'IT', 'Main', 'admin', true);
      INSERT INTO auth.sessions VALUES ('${legacySession}', '${existingAdmin}');
    `)
    await db.exec(await readFile(new URL('../_db/26_registration_validation.sql', import.meta.url), 'utf8'))

    await t.test('les administrateurs et sessions existants sont préservés', async () => {
      const { rows } = await db.query(`SELECT p.role, p.is_active, p.account_status, u.encrypted_password, u.banned_until,
        EXISTS(SELECT 1 FROM auth.sessions s WHERE s.id = '${legacySession}') AS session_preserved
        FROM public.profiles p JOIN auth.users u ON u.id = p.id WHERE p.id = '${existingAdmin}'`)
      assert.equal(rows[0].role, 'admin')
      assert.equal(rows[0].is_active, true)
      assert.equal(rows[0].account_status, 'approved')
      assert.equal(rows[0].encrypted_password, 'admin-hash')
      assert.equal(rows[0].banned_until, null)
      assert.equal(rows[0].session_preserved, true)
    })

    await t.test('une inscription est en attente, bloquée et sans privilèges', async () => {
      await db.exec(`INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data, encrypted_password)
        VALUES ('${applicant}', 'user@example.com', '{}', '{"role":"admin","department":"secret","full_name":"Applicant"}', 'initial-hash')`)
      const { rows } = await db.query(`SELECT p.role, p.is_active, p.account_status, p.department, u.banned_until
        FROM public.profiles p JOIN auth.users u ON u.id = p.id WHERE p.id = '${applicant}'`)
      assert.equal(rows[0].role, 'user')
      assert.equal(rows[0].account_status, 'pending')
      assert.equal(rows[0].is_active, false)
      assert.notEqual(rows[0].department, 'secret')
      assert.ok(rows[0].banned_until)
      await db.exec("SELECT set_config('request.jwt.claim.role', 'authenticated', false)")
      await assert.rejects(db.exec(`UPDATE public.profiles SET account_status = 'approved', is_active = true WHERE id = '${applicant}'`))
      await db.exec("SELECT set_config('request.jwt.claim.role', 'service_role', false)")
    })

    await t.test('la validation conserve les données et exige un nouveau mot de passe', async () => {
      await db.exec(`UPDATE public.profiles SET account_status = 'approved', is_active = true WHERE id = '${applicant}'`)
      const { rows } = await db.query(`SELECT p.account_status, p.is_active, u.banned_until, u.encrypted_password
        FROM public.profiles p JOIN auth.users u ON u.id = p.id WHERE p.id = '${applicant}'`)
      assert.equal(rows[0].account_status, 'approved')
      assert.equal(rows[0].is_active, true)
      assert.equal(rows[0].banned_until, null)
      assert.equal(rows[0].encrypted_password, null)
      assert.equal((await db.query('SELECT count(*)::int AS n FROM auth.sessions')).rows[0].n, 1)
    })

    await t.test('le refus garde le compte bloqué', async () => {
      await db.exec(`INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
        VALUES ('${rejected}', 'rejected@example.com', '{}', '{}');
        UPDATE public.profiles SET account_status = 'rejected', is_active = false WHERE id = '${rejected}'`)
      const { rows } = await db.query(`SELECT p.account_status, p.is_active, u.banned_until
        FROM public.profiles p JOIN auth.users u ON u.id = p.id WHERE p.id = '${rejected}'`)
      assert.equal(rows[0].account_status, 'rejected')
      assert.equal(rows[0].is_active, false)
      assert.ok(rows[0].banned_until)
    })

    await t.test('la création par administrateur fonctionne quand GoTrue écrit app_metadata après INSERT', async () => {
      await db.exec(`INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data, encrypted_password)
        VALUES ('${adminCreated}', 'new-admin@example.com', '{"provider":"email"}',
          '{"full_name":"New Admin","role":"admin","department":"IT","subsidiary":"Main"}', 'created-hash');
        UPDATE auth.users SET raw_app_meta_data = '{"provider":"email","admin_created":true}' WHERE id = '${adminCreated}';
        UPDATE auth.users SET email_confirmed_at = now() WHERE id = '${adminCreated}'`)
      const { rows } = await db.query(`SELECT p.account_status, p.is_active, p.role, p.department, u.banned_until, u.encrypted_password
        FROM public.profiles p JOIN auth.users u ON u.id = p.id WHERE p.id = '${adminCreated}'`)
      assert.equal(rows[0].account_status, 'approved')
      assert.equal(rows[0].is_active, true)
      assert.equal(rows[0].role, 'admin')
      assert.equal(rows[0].department, 'IT')
      assert.equal(rows[0].banned_until, null)
      assert.equal(rows[0].encrypted_password, 'created-hash')
    })

    await t.test('la création par administrateur fonctionne également si app_metadata est présent à INSERT', async () => {
      await db.exec(`INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data, encrypted_password)
        VALUES ('${adminCreatedAtInsert}', 'admin-at-insert@example.com', '{"admin_created":true}',
          '{"role":"admin","department":"IT","subsidiary":"Main"}', 'created-hash')`)
      const { rows } = await db.query(`SELECT p.account_status, p.is_active, p.role, u.banned_until, u.encrypted_password
        FROM public.profiles p JOIN auth.users u ON u.id = p.id WHERE p.id = '${adminCreatedAtInsert}'`)
      assert.equal(rows[0].account_status, 'approved')
      assert.equal(rows[0].is_active, true)
      assert.equal(rows[0].role, 'admin')
      assert.equal(rows[0].banned_until, null)
      assert.equal(rows[0].encrypted_password, 'created-hash')
    })

    await t.test('les décisions sont bloquées si des sessions existent, sans les supprimer', async () => {
      await db.exec(`INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
        VALUES ('${hasSession}', 'session@example.com', '{}', '{}');
        INSERT INTO auth.sessions VALUES ('${applicantSession}', '${hasSession}')`)
      for (const decision of ['approved', 'rejected']) {
        await assert.rejects(
          db.exec(`UPDATE public.profiles SET account_status = '${decision}', is_active = ${decision === 'approved'} WHERE id = '${hasSession}'`),
          /registration_has_sessions/
        )
      }
      await assert.rejects(
        db.exec(`UPDATE auth.users SET raw_app_meta_data = '{"admin_created":true}' WHERE id = '${hasSession}'`),
        /registration_has_sessions/
      )
      const { rows } = await db.query(`SELECT p.account_status, p.is_active, u.banned_until,
        EXISTS(SELECT 1 FROM auth.sessions WHERE id = '${applicantSession}') AS session_preserved
        FROM public.profiles p JOIN auth.users u ON u.id = p.id WHERE p.id = '${hasSession}'`)
      assert.equal(rows[0].account_status, 'pending')
      assert.equal(rows[0].is_active, false)
      assert.ok(rows[0].banned_until)
      assert.equal(rows[0].session_preserved, true)
    })

    await t.test('une adresse confirmée prématurément ne peut pas être validée', async () => {
      await db.exec(`INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data, email_confirmed_at)
        VALUES ('${alreadyConfirmed}', 'confirmed@example.com', '{}', '{}', now())`)
      await assert.rejects(db.exec(`UPDATE public.profiles SET account_status = 'approved', is_active = true WHERE id = '${alreadyConfirmed}'`))
      assert.equal((await db.query(`SELECT account_status FROM public.profiles WHERE id = '${alreadyConfirmed}'`)).rows[0].account_status, 'pending')
    })
  } finally {
    await db.close()
  }
})
