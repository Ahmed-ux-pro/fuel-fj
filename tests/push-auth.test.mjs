import assert from 'node:assert/strict'
import test from 'node:test'
import { pushOperatorAuthError } from '../lib/push-auth.ts'

const originalSecret = process.env.CRON_SECRET

test('operator endpoints fail closed when the secret is missing', () => {
  delete process.env.CRON_SECRET
  const result = pushOperatorAuthError(new Request('https://fuel.test/api/push/cron'))
  assert.equal(result.status, 503)
})

test('operator endpoints reject missing or incorrect bearer credentials', () => {
  process.env.CRON_SECRET = 'unit-test-secret'
  const missing = pushOperatorAuthError(new Request('https://fuel.test/api/push/cron'))
  const incorrect = pushOperatorAuthError(new Request('https://fuel.test/api/push/cron', {
    headers: { authorization: 'Bearer wrong-secret' },
  }))
  assert.equal(missing.status, 401)
  assert.equal(incorrect.status, 401)
})

test('operator endpoints accept the configured bearer credential', () => {
  process.env.CRON_SECRET = 'unit-test-secret'
  const result = pushOperatorAuthError(new Request('https://fuel.test/api/push/cron', {
    headers: { authorization: 'Bearer unit-test-secret' },
  }))
  assert.equal(result, null)
})

test('temporary test environment is restored', () => {
  if (originalSecret === undefined) delete process.env.CRON_SECRET
  else process.env.CRON_SECRET = originalSecret
  assert.equal(process.env.CRON_SECRET, originalSecret)
})
