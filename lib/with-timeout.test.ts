import assert from 'node:assert/strict'
import test from 'node:test'

import { withTimeout } from './with-timeout.ts'

test('withTimeout returns an action result before the deadline', async () => {
  assert.equal(await withTimeout(Promise.resolve('done'), 100, 'timed out'), 'done')
})

test('withTimeout rejects a stalled action at the deadline', async () => {
  const stalled = new Promise<never>(() => {})
  await assert.rejects(
    withTimeout(stalled, 20, 'search timed out'),
    /search timed out/,
  )
})
