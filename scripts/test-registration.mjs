import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'

const realRequire = createRequire(import.meta.url)
function load(path, dependencies = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText
  const exports = {}
  runInNewContext(compiled, {
    exports,
    require: (name) => name in dependencies ? dependencies[name] : realRequire(name),
    process: { env: { NEXT_PUBLIC_SITE_URL: 'https://example.test' } },
    console: { error() {}, warn() {}, log() {} },
    Date,
  })
  return exports
}

function setup(overrides = {}) {
  const state = {
    actor: { id: 'admin', role: 'admin', is_active: true },
    profile: { email: 'user@sofimedmaroc.com', account_status: 'pending', is_active: false },
    user: { id: 'user', banned_until: '9999-12-31T00:00:00Z' },
    created: 0,
    updates: [],
    emails: 0,
    ...overrides,
  }
  const email = load('../lib/registration-email.ts')
  const admin = {
    rpc: async () => ({ data: !state.notReady, error: state.notReady ? { code: 'missing' } : null }),
    from: () => {
      let update
      const filters = []
      return {
        select() { return this },
        eq(key, value) { filters.push([key, value]); return this },
        update(value) { update = value; state.updates.push({ value, filters }); return this },
        single: async () => ({ data: update ? (state.updatedData || { id: 'user', is_active: true, account_status: 'approved' }) : state.profile, error: state.updateError || null }),
        maybeSingle: async () => ({ data: state.profile, error: null }),
      }
    },
    auth: {
      admin: {
        createUser: async () => { state.created++; return { data: { user: state.user }, error: state.createError || null } },
        getUserById: async () => ({ data: { user: state.user }, error: null }),
        updateUserById: async () => { state.emergencyBan = true; return { error: null } },
      },
      resetPasswordForEmail: async () => { state.emails++; return { error: state.emailError || null } },
    },
  }
  const login = load('../app/auth/login/actions.ts', {
    'next/cache': { revalidatePath() {} },
    '@/utils/supabase/server': { createClient: async () => state.loginClient },
    '@/lib/supabase-admin': { supabaseAdmin: admin },
    '@/lib/registration-email': email,
  })
  const users = load('../app/dashboard/users/_actions.ts', {
    '@/lib/supabase-admin': { supabaseAdmin: admin },
    'next/cache': { revalidatePath() {} },
    '@/app/dashboard/_actions': { getCurrentUserProfile: async () => state.actor },
    '@/lib/registration-email': email,
    uuid: { v4: () => 'new-user' },
    sharp: {},
  })
  return { state, login, users, email }
}

function form(values = {}) {
  const data = new FormData()
  for (const [key, value] of Object.entries({
    full_name: 'Jean Exemple', email: 'user@sofimedmaroc.com',
    password: 'password123', confirm_password: 'password123', ...values,
  })) data.set(key, value)
  return data
}

test('seuls les emails professionnels valides sont acceptés', () => {
  const { email } = setup()
  assert.equal(email.isProfessionalEmail('user@sofimedmaroc.com'), true)
  assert.equal(email.isProfessionalEmail('user@team.sofimedmaroc.com'), true)
  assert.equal(email.isProfessionalEmail('user@sofimedmaroc.com.attacker.test'), false)
  assert.equal(email.isProfessionalEmail('user@gmail.com'), false)
  assert.equal(email.isProfessionalEmail('a..b@sofimedmaroc.com'), false)
})

test('la création refuse les entrées invalides et une migration absente', async () => {
  const invalid = setup()
  assert.ok((await invalid.login.signup(form({ confirm_password: 'different' }))).error)
  assert.ok((await invalid.login.signup(form({ email: 'user@gmail.com' }))).error)
  assert.equal(invalid.state.created, 0)
  const missing = setup({ notReady: true })
  assert.ok((await missing.login.signup(form())).error)
  assert.equal(missing.state.created, 0)
})

test('la demande est créée en attente et les états dangereux sont bloqués', async () => {
  const valid = setup()
  assert.equal((await valid.login.signup(form())).success, true)
  const unsafe = setup({ user: { id: 'user' } })
  assert.ok((await unsafe.login.signup(form())).error)
  assert.equal(unsafe.state.emergencyBan, true)
  const duplicate = setup({ createError: { code: 'email_exists' } })
  assert.equal((await duplicate.login.signup(form())).success, true)
})

test('la connexion déconnecte un compte inactif', async () => {
  let signouts = 0
  const loginClient = {
    auth: {
      signInWithPassword: async () => ({ data: { user: { id: 'user' } }, error: null }),
      signOut: async () => { signouts++ },
    },
    from: () => ({
      select() { return this },
      eq() { return this },
      single: async () => ({ data: { is_active: false }, error: null }),
    }),
  }
  const { login } = setup({ loginClient })
  assert.ok((await login.login(form())).error)
  assert.equal(signouts, 1)
})

test('la connexion signale un refus Auth pour un compte en attente ou refusé', async () => {
  for (const status of ['pending', 'rejected']) {
    const loginClient = {
      auth: { signInWithPassword: async () => ({ data: { user: null }, error: { code: 'user_banned', message: status } }) },
    }
    const { login } = setup({ loginClient })
    assert.ok((await login.login(form())).error)
  }
})

test('la connexion autorise les comptes actifs après validation et les administrateurs existants', async () => {
  for (const id of ['approved-user', 'existing-admin']) {
    let signouts = 0
    const loginClient = {
      auth: {
        signInWithPassword: async () => ({ data: { user: { id } }, error: null }),
        signOut: async () => { signouts++ },
      },
      from: () => ({
        select() { return this },
        eq() { return this },
        single: async () => ({ data: { is_active: true }, error: null }),
      }),
    }
    const { login } = setup({ loginClient })
    assert.equal((await login.login(form())).success, true)
    assert.equal(signouts, 0)
  }
})

test('seul un autre administrateur actif décide ; le refus ne transmet pas de lien', async () => {
  const user = setup({ actor: { id: 'other', role: 'user', is_active: true } })
  assert.ok((await user.users.decideRegistration('user', 'approved')).error)
  const self = setup({ actor: { id: 'user', role: 'admin', is_active: true } })
  assert.ok((await self.users.decideRegistration('user', 'approved')).error)
  const rejected = setup()
  assert.equal((await rejected.users.decideRegistration('user', 'rejected')).success, true)
  assert.equal(rejected.state.emails, 0)
  assert.ok(rejected.state.updates[0].filters.some(([key, value]) => key === 'account_status' && value === 'pending'))
})

test('la validation envoie un lien et signale les échecs de notification', async () => {
  const approved = setup()
  assert.equal((await approved.users.decideRegistration('user', 'approved')).success, true)
  assert.equal(approved.state.emails, 1)
  const failed = setup({ emailError: { message: 'SMTP error' } })
  assert.ok((await failed.users.decideRegistration('user', 'approved')).warning)
})

test('les sessions existantes bloquent la décision et aucun email ne part', async () => {
  const { state, users } = setup({ updateError: { message: 'registration_has_sessions' } })
  const result = await users.decideRegistration('user', 'approved')
  assert.match(result.error, /sessions existantes/)
  assert.equal(state.emails, 0)
})

test('un compte créé par administrateur ne signale pas de succès s’il reste bloqué', async () => {
  const available = setup({ user: { id: 'new-user', banned_until: null } })
  assert.equal((await available.users.createUser(null, form())).success, true)
  const blocked = setup({ user: { id: 'new-user', banned_until: '9999-12-31T00:00:00Z' } })
  assert.ok((await blocked.users.createUser(null, form())).error)
})
