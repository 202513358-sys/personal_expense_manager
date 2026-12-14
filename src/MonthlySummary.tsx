import { useEffect, useState } from 'react'
import type { SubmitEvent } from 'react'
import { FirebaseError } from 'firebase/app'
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from './firebase'

const won = new Intl.NumberFormat('ko-KR', {
  style: 'currency',
  currency: 'KRW',
})

type Props = {
  uid: string
  month: string
  income: number
  expense: number
  totalsReady: boolean
}

export default function MonthlySummary({
  uid,
  month,
  income,
  expense,
  totalsReady,
}: Props) {
  const [budget, setBudget] = useState<number | null>(null)
  const [draft, setDraft] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    return onSnapshot(
      doc(db, 'users', uid, 'budgets', month),
      (snapshot) => {
        if (!snapshot.exists()) {
          setBudget(null)
          setLoadError('')
        } else {
          const amount = snapshot.data().amount
          if (
            typeof amount === 'number' &&
            Number.isSafeInteger(amount) &&
            amount >= 0
          ) {
            setBudget(amount)
            setLoadError('')
          } else {
            setBudget(null)
            setLoadError('저장된 예산 금액을 읽을 수 없습니다.')
          }
        }
        setLoading(false)
      },
      (error) => {
        setLoadError(
          error.code === 'permission-denied'
            ? '예산 접근 권한이 없습니다. Firestore 규칙을 확인해 주세요.'
            : '예산을 불러오지 못했습니다. 새로고침해 주세요.',
        )
        setLoading(false)
      },
    )
  }, [uid, month])

  async function handleSave(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || loading || loadError) return

    setNotice('')
    setSaveError('')

    const raw = String(new FormData(event.currentTarget).get('budget') ?? '').trim()
    const amount = Number(raw)

    if (!/^[0-9]+$/.test(raw) || !Number.isSafeInteger(amount) || amount < 0) {
      setSaveError('예산은 0 이상의 원 단위 정수로 입력해 주세요. 예: 20000')
      return
    }

    setSaving(true)
    try {
      await setDoc(
        doc(db, 'users', uid, 'budgets', month),
        { amount, updatedAt: serverTimestamp() },
        { merge: true },
      )
      setBudget(amount)
      setDraft(null)
      setNotice('월 예산을 저장했습니다.')
    } catch (error) {
      setSaveError(
        error instanceof FirebaseError && error.code === 'permission-denied'
          ? '예산을 저장할 권한이 없습니다. Firestore 규칙을 확인해 주세요.'
          : '예산을 저장하지 못했습니다. 다시 시도해 주세요.',
      )
    } finally {
      setSaving(false)
    }
  }

  const remaining = budget === null ? null : budget - expense

  return (
    <section aria-labelledby="monthly-summary-title">
      <h2 id="monthly-summary-title">월별 요약 · {month}</h2>

      <dl>
        <dt>수입</dt>
        <dd>{totalsReady ? won.format(income) : '—'}</dd>
        <dt>지출</dt>
        <dd>{totalsReady ? won.format(expense) : '—'}</dd>
        <dt>잔액</dt>
        <dd>{totalsReady ? won.format(income - expense) : '—'}</dd>
        <dt>월 예산</dt>
        <dd>{loading || loadError ? '—' : budget === null ? '미설정' : won.format(budget)}</dd>
        <dt>남은 예산</dt>
        <dd>
          {!totalsReady || loading || loadError
            ? '—'
            : remaining === null
              ? '예산 미설정'
              : remaining < 0
                ? `${won.format(-remaining)} 초과`
                : won.format(remaining)}
        </dd>
      </dl>

      <form onSubmit={handleSave}>
        <label htmlFor="monthly-budget">월 예산(원)</label>{' '}
        <input
          id="monthly-budget"
          name="budget"
          inputMode="numeric"
          placeholder="예: 20000"
          value={draft ?? (budget === null ? '' : String(budget))}
          onChange={(event) => {
            setDraft(event.target.value)
            setNotice('')
            setSaveError('')
          }}
          disabled={loading || saving || Boolean(loadError)}
          required
        />{' '}
        <button type="submit" disabled={loading || saving || Boolean(loadError)}>
          {saving ? '저장 중…' : '예산 저장'}
        </button>
      </form>

      {loading && <p role="status">예산을 불러오는 중입니다.</p>}
      {loadError && <p role="alert">{loadError}</p>}
      {saveError && <p role="alert">{saveError}</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
  )
}