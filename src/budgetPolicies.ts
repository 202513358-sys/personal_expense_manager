import type { BudgetRepository } from './budgetRepository'

type BudgetStatus = 'available' | 'spent' | 'exceeded'
type FormatAmount = (amount: number) => string
type BudgetDisplayStrategy = (remaining: number, format: FormatAmount) => string

const displayStrategies: Record<BudgetStatus, BudgetDisplayStrategy> = {
  available: (remaining, format) => format(remaining),
  spent: (_remaining, format) => `${format(0)} · 예산 소진`,
  exceeded: (remaining, format) => `${format(-remaining)} 초과`,
}

export function describeBudget(
  budget: number | null,
  expense: number,
  format: FormatAmount,
): string {
  if (budget === null) return '예산 미설정'

  const remaining = budget - expense
  const status: BudgetStatus =
    remaining > 0 ? 'available' : remaining === 0 ? 'spent' : 'exceeded'

  return displayStrategies[status](remaining, format)
}

export function isValidBudgetAmount(amount: number): boolean {
  return Number.isSafeInteger(amount) && amount >= 0
}

export function withBudgetValidation(repository: BudgetRepository): BudgetRepository {
  return {
    subscribe(uid, month, onChange, onError) {
      return repository.subscribe(uid, month, onChange, onError)
    },

    async save(uid, month, budget) {
      if (!isValidBudgetAmount(budget.amount)) {
        throw new RangeError('예산은 0 이상의 원 단위 정수여야 합니다.')
      }

      await repository.save(uid, month, budget)
    },
  }
}
