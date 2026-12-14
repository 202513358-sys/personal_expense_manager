import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore'
import { db } from './firebase'

export type TransactionFields = {
  type: 'income' | 'expense'
  amount: number
  date: string
  category: string
  memo: string
}

export type Transaction = TransactionFields & { id: string }

export type TransactionCommand =
  | { kind: 'create'; fields: TransactionFields }
  | { kind: 'update'; id: string; fields: TransactionFields }
  | { kind: 'remove'; id: string }

type CompletionListener = (command: TransactionCommand) => void

type Specification<T> = {
  isSatisfiedBy(candidate: T): boolean
}

export function transactionInMonth(month: string): Specification<Transaction> {
  return {
    isSatisfiedBy(transaction) {
      return transaction.date.slice(0, 7) === month
    },
  }
}

function transactionCollection(uid: string) {
  return collection(db, 'users', uid, 'transactions')
}

function transactionDocument(uid: string, id: string) {
  return doc(transactionCollection(uid), id)
}

async function applyCommand(uid: string, command: TransactionCommand) {
  switch (command.kind) {
    case 'create':
      await addDoc(transactionCollection(uid), {
        ...command.fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      break

    case 'update':
      await updateDoc(transactionDocument(uid, command.id), {
        ...command.fields,
        updatedAt: serverTimestamp(),
      })
      break

    case 'remove':
      await deleteDoc(transactionDocument(uid, command.id))
      break
  }
}

export function createTransactionWorkflow() {
  const listeners = new Set<CompletionListener>()

  return {
    subscribe(
      uid: string,
      onChange: (transactions: Transaction[]) => void,
      onError: (error: unknown) => void,
    ) {
      const sorted = query(transactionCollection(uid), orderBy('date', 'desc'))
      return onSnapshot(
        sorted,
        (snapshot) => {
          onChange(
            snapshot.docs.map((document) => ({
              ...(document.data() as TransactionFields),
              id: document.id,
            })),
          )
        },
        onError,
      )
    },

    async execute(uid: string, command: TransactionCommand) {
      await applyCommand(uid, command)

      for (const listener of listeners) {
        listener(command)
      }
    },

    onCompleted(listener: CompletionListener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
