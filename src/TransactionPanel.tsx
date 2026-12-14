import { useEffect, useState } from 'react'
import type { SubmitEvent } from 'react'
import { FirebaseError } from 'firebase/app'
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
import MonthlySummary from './MonthlySummary'

type Transaction = {
  id: string
  type: 'income' | 'expense'
  amount: number
  date: string
  category: string
  memo: string
}

const won = new Intl.NumberFormat('ko-KR', {
  style: 'currency',
  currency: 'KRW',
})

function localToday() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function firestoreMessage(error: unknown, fallback: string) {
  if (error instanceof FirebaseError && error.code === 'permission-denied') {
    return '거래 접근 권한이 없습니다. 로그인 상태와 Firestore 규칙을 확인해 주세요.'
  }
  return fallback
}

export default function TransactionPanel({ uid }: { uid: string }) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [month, setMonth] = useState(() => localToday().slice(0, 7))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const transactionBusy = saving || deletingId !== null

  useEffect(() => {
    const transactionsRef = collection(db, 'users', uid, 'transactions')
    const transactionsQuery = query(transactionsRef, orderBy('date', 'desc'))

    return onSnapshot(
      transactionsQuery,
      (snapshot) => {
        setTransactions(
          snapshot.docs.map((document) => {
            const data = document.data() as Omit<Transaction, 'id'>
            return { ...data, id: document.id }
          }),
        )
        setLoadError('')
        setLoading(false)
      },
      (error) => {
        setLoadError(
          firestoreMessage(error, '거래 목록을 불러오지 못했습니다. 새로고침해 주세요.'),
        )
        setLoading(false)
      },
    )
  }, [uid])

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (transactionBusy) return

    const form = event.currentTarget
    const values = new FormData(form)
    const type = values.get('type')
    const rawAmount = String(values.get('amount') ?? '').trim()
    const amount = Number(rawAmount)
    const date = String(values.get('date') ?? '')
    const category = String(values.get('category') ?? '').trim()
    const memo = String(values.get('memo') ?? '').trim()

    setNotice('')
    setSaveError('')

    if (!/^[0-9]+$/.test(rawAmount) || !Number.isSafeInteger(amount) || amount <= 0) {
      setSaveError('금액은 0보다 큰 원 단위 정수로 입력해 주세요. 예: 4500')
      return
    }

    if ((type !== 'income' && type !== 'expense') || !date || !category) {
      setSaveError('거래 유형, 날짜, 카테고리를 모두 입력해 주세요.')
      return
    }

    setSaving(true)
    try {
      const fields = {
        type,
        amount,
        date,
        category,
        memo,
        updatedAt: serverTimestamp(),
      }

      if (editing) {
        await updateDoc(doc(db, 'users', uid, 'transactions', editing.id), fields)
        setEditing(null)
        setNotice('거래를 수정했습니다.')
      } else {
        await addDoc(collection(db, 'users', uid, 'transactions'), {
          ...fields,
          createdAt: serverTimestamp(),
        })
        form.reset()
        setNotice('거래를 저장했습니다.')
      }

      setMonth(date.slice(0, 7))
    } catch (error) {
      setSaveError(
        firestoreMessage(error, '거래를 저장하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.'),
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(transaction: Transaction) {
    if (transactionBusy) return

    const confirmed = window.confirm(
      `${transaction.date} · ${transaction.category} · ${won.format(transaction.amount)} 거래를 삭제할까요?`,
    )
    if (!confirmed) return

    setNotice('')
    setSaveError('')
    setDeletingId(transaction.id)

    try {
      await deleteDoc(doc(db, 'users', uid, 'transactions', transaction.id))
      if (editing?.id === transaction.id) setEditing(null)
      setNotice('거래를 삭제했습니다.')
    } catch (error) {
      setSaveError(
        firestoreMessage(error, '거래를 삭제하지 못했습니다. 다시 시도해 주세요.'),
      )
    } finally {
      setDeletingId(null)
    }
  }

  const monthlyTransactions = transactions.filter(
    (transaction) => transaction.date.slice(0, 7) === month,
  )

  const totals = monthlyTransactions.reduce(
    (sum, transaction) => {
      sum[transaction.type] += transaction.amount
      return sum
    },
    { income: 0, expense: 0 },
  )

  const today = localToday()
  const defaultDate = today.slice(0, 7) === month ? today : `${month}-01`

  return (
    <>
      <p>
        <label htmlFor="transaction-month">조회할 월</label>{' '}
        <input
          id="transaction-month"
          type="month"
          value={month}
          disabled={transactionBusy}
          onChange={(event) => {
            const nextMonth = event.target.value
            if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(nextMonth)) return
            setEditing(null)
            setSaveError('')
            setNotice('')
            setMonth(nextMonth)
          }}
        />
      </p>

      <MonthlySummary
        key={`${uid}:${month}`}
        uid={uid}
        month={month}
        income={totals.income}
        expense={totals.expense}
        totalsReady={!loading && !loadError}
      />

      <section aria-labelledby="transaction-form-title">
        <h2 id="transaction-form-title">{editing ? '거래 수정' : '거래 등록'}</h2>

        <form key={editing ? `edit:${editing.id}` : `new:${month}`} onSubmit={handleSubmit}>
          <fieldset disabled={transactionBusy}>
            <legend>거래 정보</legend>

            <p>
              <label htmlFor="transaction-type">거래 유형</label><br />
              <select id="transaction-type" name="type" defaultValue={editing?.type ?? 'expense'}>
                <option value="expense">지출</option>
                <option value="income">수입</option>
              </select>
            </p>

            <p>
              <label htmlFor="transaction-amount">금액(원)</label><br />
              <input
                id="transaction-amount"
                name="amount"
                inputMode="numeric"
                placeholder="예: 4500"
                defaultValue={editing?.amount ?? ''}
                required
              />
            </p>

            <p>
              <label htmlFor="transaction-date">날짜</label><br />
              <input
                id="transaction-date"
                name="date"
                type="date"
                defaultValue={editing?.date ?? defaultDate}
                required
              />
            </p>

            <p>
              <label htmlFor="transaction-category">카테고리</label><br />
              <input
                id="transaction-category"
                name="category"
                placeholder="예: 식비"
                maxLength={30}
                defaultValue={editing?.category ?? ''}
                required
              />
            </p>

            <p>
              <label htmlFor="transaction-memo">메모(선택)</label><br />
              <input
                id="transaction-memo"
                name="memo"
                placeholder="예: 카페"
                maxLength={100}
                defaultValue={editing?.memo ?? ''}
              />
            </p>

            <button type="submit">
              {saving ? '저장 중…' : editing ? '수정 저장' : '거래 저장'}
            </button>{' '}
            {editing && (
              <button
                type="button"
                onClick={() => {
                  setEditing(null)
                  setSaveError('')
                  setNotice('')
                }}
              >
                수정 취소
              </button>
            )}
          </fieldset>
        </form>

        {saveError && <p role="alert">{saveError}</p>}
        {notice && <p role="status">{notice}</p>}
      </section>

      <section aria-labelledby="transaction-list-title">
        <h2 id="transaction-list-title">거래 내역 · {month}</h2>
        {loading ? (
          <p role="status">거래를 불러오는 중입니다.</p>
        ) : loadError ? (
          <p role="alert">{loadError}</p>
        ) : monthlyTransactions.length === 0 ? (
          <p>선택한 달에 등록한 거래가 없습니다.</p>
        ) : (
          <ul>
            {monthlyTransactions.map((transaction) => (
              <li key={transaction.id}>
                {transaction.date} · {transaction.type === 'income' ? '수입' : '지출'}
                {' · '}{transaction.category}{' · '}{won.format(transaction.amount)}
                {transaction.memo && ` · ${transaction.memo}`}{' '}
                <button
                  type="button"
                  disabled={transactionBusy}
                  onClick={() => {
                    setEditing(transaction)
                    setSaveError('')
                    setNotice('')
                  }}
                >
                  수정
                </button>{' '}
                <button
                  type="button"
                  disabled={transactionBusy}
                  onClick={() => void handleDelete(transaction)}
                >
                  {deletingId === transaction.id ? '삭제 중…' : '삭제'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}