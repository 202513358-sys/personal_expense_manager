import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore'
import type { DocumentSnapshot } from 'firebase/firestore'
import { db } from './firebase'

export type MonthlyBudget = {
  amount: number
}

type BudgetChange = (budget: MonthlyBudget | null) => void
type BudgetError = (error: unknown) => void

export interface BudgetRepository {
  subscribe(
    uid: string,
    month: string,
    onChange: BudgetChange,
    onError: BudgetError,
  ): () => void

  save(uid: string, month: string, budget: MonthlyBudget): Promise<void>
}

class InvalidBudgetDocumentError extends Error {
  constructor() {
    super('저장된 예산 금액을 읽을 수 없습니다.')
    this.name = 'InvalidBudgetDocumentError'
  }
}

const budgetDocumentAdapter = {
  fromSnapshot(snapshot: DocumentSnapshot): MonthlyBudget | null {
    if (!snapshot.exists()) return null

    const amount: unknown = snapshot.data().amount
    if (
      typeof amount !== 'number' ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    ) {
      throw new InvalidBudgetDocumentError()
    }

    return { amount }
  },

  toDocument(budget: MonthlyBudget) {
    return {
      amount: budget.amount,
      updatedAt: serverTimestamp(),
    }
  },
}

function budgetRef(uid: string, month: string) {
  return doc(db, 'users', uid, 'budgets', month)
}

export function isInvalidBudgetDocument(error: unknown): boolean {
  return error instanceof InvalidBudgetDocumentError
}

export const budgetRepository: BudgetRepository = {
  subscribe(uid, month, onChange, onError) {
    return onSnapshot(
      budgetRef(uid, month),
      (snapshot) => {
        let budget: MonthlyBudget | null

        try {
          budget = budgetDocumentAdapter.fromSnapshot(snapshot)
        } catch (error) {
          onError(error)
          return
        }

        onChange(budget)
      },
      onError,
    )
  },

  save(uid, month, budget) {
    return setDoc(
      budgetRef(uid, month),
      budgetDocumentAdapter.toDocument(budget),
      { merge: true },
    )
  },
}