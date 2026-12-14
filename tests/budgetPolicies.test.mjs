import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  describeBudget,
  isValidBudgetAmount,
  withBudgetValidation,
} from '../src/budgetPolicies.ts'

const format = (amount) => `${amount}원`

test('예산 미설정과 남음, 소진, 초과를 구분한다', () => {
  assert.equal(describeBudget(null, 8000, format), '예산 미설정')
  assert.equal(describeBudget(20000, 8000, format), '12000원')
  assert.equal(describeBudget(8000, 8000, format), '0원 · 예산 소진')
  assert.equal(describeBudget(5000, 8000, format), '3000원 초과')
})

test('0원과 양의 정수를 허용한다', () => {
  for (const amount of [0, 1, 20000]) {
    assert.equal(isValidBudgetAmount(amount), true)
  }
})

test('음수, 소수, NaN, 무한대, 안전 정수 범위 초과를 거절한다', () => {
  for (const amount of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(isValidBudgetAmount(amount), false)
  }
})

test('잘못된 예산은 원래 저장소의 save를 한 번도 호출하지 않는다', async () => {
  const calls = []
  const repository = {
    subscribe() {
      return () => {}
    },
    async save(...args) {
      calls.push(args)
    },
  }

  const validated = withBudgetValidation(repository)
  await assert.rejects(
    () => validated.save('test-user', '2026-12', { amount: -1 }),
    RangeError,
  )
  assert.deepEqual(calls, [])
})

test('유효한 0원 예산은 계정과 월을 유지해 한 번만 저장한다', async () => {
  const calls = []
  const repository = {
    subscribe() {
      return () => {}
    },
    async save(...args) {
      calls.push(args)
    },
  }

  const validated = withBudgetValidation(repository)
  await validated.save('test-user', '2026-12', { amount: 0 })
  assert.deepEqual(calls, [['test-user', '2026-12', { amount: 0 }]])
})
