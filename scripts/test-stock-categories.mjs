import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'

const realRequire = createRequire(import.meta.url)

function setup(overrides = {}) {
  const state = {
    authenticated: true,
    models: [],
    category: { id: 'category-1', name: 'Initial' },
    revalidated: [],
    ...overrides,
  }
  const supabaseAdmin = {
    from(table) {
      let operation
      return {
        select() { return this },
        eq() { return this },
        update(values) { operation = 'update'; state.update = values; return this },
        delete() { operation = 'delete'; state.deleted = true; return this },
        async limit() { return { data: state.models, error: state.modelsError } },
        async single() {
          assert.equal(table, 'stock_categories')
          assert.equal(operation, 'update')
          return { data: state.updateError ? null : { ...state.category, ...state.update }, error: state.updateError }
        },
        async maybeSingle() {
          assert.equal(table, 'stock_categories')
          assert.equal(operation, 'delete')
          return { data: state.deleteError ? null : state.category, error: state.deleteError }
        },
      }
    },
  }
  const source = readFileSync(new URL('../app/dashboard/stock/categories/_actions.ts', import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const exports = {}
  const dependencies = {
    '@/lib/supabase-admin': { supabaseAdmin },
    '@/lib/stock-security': {
      requireStockAdmin: async () => {
        if (!state.authenticated) throw new Error('Authentication required')
        return { id: 'user-1', role: 'admin', is_active: true, archived_at: null }
      },
    },
    'next/cache': { revalidatePath: path => state.revalidated.push(path) },
    '../../tickets/_actions': { getCurrentUserId: async () => state.authenticated ? 'user-1' : null },
  }
  runInNewContext(compiled, {
    exports,
    require: name => name in dependencies ? dependencies[name] : realRequire(name),
    console: { error() {} },
  })
  return { state, actions: exports }
}

function categoryForm(name = 'Catégorie modifiée', status = 'true') {
  const form = new FormData()
  form.set('name', name)
  form.set('description', 'Description modifiée')
  form.set('icon', '📦')
  if (status !== null) form.set('is_active', status)
  return form
}

test('la modification enregistre les champs et le statut, puis actualise la page', async () => {
  const { state, actions } = setup()
  const result = await actions.updateStockCategory('category-1', categoryForm('  Nouvelle catégorie  ', 'false'))
  assert.equal(result.success, true)
  assert.equal(state.update.name, 'Nouvelle catégorie')
  assert.equal(state.update.description, 'Description modifiée')
  assert.equal(state.update.icon, '📦')
  assert.equal(state.update.is_active, false)
  assert.equal(state.revalidated[0], '/dashboard/stock/categories')
})

test('la modification refuse les données invalides et signale les erreurs de base de données', async () => {
  const { state, actions } = setup()
  assert.ok((await actions.updateStockCategory('category-1', categoryForm('  '))).error)
  assert.ok((await actions.updateStockCategory('category-1', categoryForm('Nom', null))).error)
  assert.equal(state.update, undefined)
  state.updateError = { message: 'Nom déjà utilisé' }
  assert.equal((await actions.updateStockCategory('category-1', categoryForm())).error, 'Nom déjà utilisé')
  assert.equal(state.revalidated.length, 0)
})

test('la suppression bloque les catégories utilisées, y compris en cas de concurrence', async () => {
  const linked = setup({ models: [{ id: 'model-1' }] })
  assert.match((await linked.actions.deleteStockCategory('category-1')).error, /utilisée par des modèles/)
  assert.equal(linked.state.deleted, undefined)

  const concurrent = setup({ deleteError: { code: '23503', message: 'foreign key violation' } })
  assert.match((await concurrent.actions.deleteStockCategory('category-1')).error, /utilisée par des modèles/)
  assert.equal(concurrent.state.revalidated.length, 0)
})

test('la suppression confirme uniquement une catégorie réellement supprimée', async () => {
  const existing = setup()
  assert.equal((await existing.actions.deleteStockCategory('category-1')).success, true)
  assert.equal(existing.state.revalidated[0], '/dashboard/stock/categories')

  const missing = setup({ category: null })
  assert.match((await missing.actions.deleteStockCategory('category-1')).error, /n'existe plus/)
  assert.equal(missing.state.revalidated.length, 0)

  const unauthenticated = setup({ authenticated: false })
  assert.ok((await unauthenticated.actions.deleteStockCategory('category-1')).error)
  assert.equal(unauthenticated.state.deleted, undefined)
})
