import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth'
import type { User } from 'firebase/auth'
import { auth } from './firebase'
import TransactionPanel from './TransactionPanel'

const labels = ['이번 달 수입', '이번 달 지출', '이번 달 잔액', '남은 예산']

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser)
      setChecking(false)
    })
  }, [])

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    const form = event.currentTarget
    const values = new FormData(form)
    const email = String(values.get('email') ?? '').trim()
    const password = String(values.get('password') ?? '')

    setError('')
    setBusy(true)
    try {
      await signInWithEmailAndPassword(auth, email, password)
      form.reset()
    } catch {
      setError('로그인하지 못했습니다. 이메일, 비밀번호 또는 네트워크 연결을 확인해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  async function handleLogout() {
    if (busy) return

    setError('')
    setBusy(true)
    try {
      await signOut(auth)
    } catch {
      setError('로그아웃하지 못했습니다. 잠시 후 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main>
      <header>
        <p>개인 가계부</p>
        <h1>한눈가계부</h1>
        <p>수입과 지출을 기록하고 월 예산을 확인하세요.</p>
      </header>

      {error && <p role="alert">{error}</p>}

      {checking ? (
        <p role="status">로그인 상태를 확인하고 있습니다.</p>
      ) : !user ? (
        <section>
          <h2>로그인</h2>
          <p>등록된 이메일과 비밀번호를 입력하세요.</p>
          <form onSubmit={handleLogin}>
            <p>
              <label htmlFor="email">이메일</label><br />
              <input id="email" name="email" type="email"
                autoComplete="username" required />
            </p>
            <p>
              <label htmlFor="password">비밀번호</label><br />
              <input id="password" name="password" type="password"
                autoComplete="current-password" required />
            </p>
            <button type="submit" disabled={busy}>
              {busy ? '로그인 중…' : '로그인'}
            </button>
          </form>
        </section>
      ) : (
        <>
          <p>{user.email} 계정으로 로그인했습니다.</p>
          <button type="button" onClick={handleLogout} disabled={busy}>
            {busy ? '로그아웃 중…' : '로그아웃'}
          </button>

          <section>
            <h2>월별 요약</h2>
            <dl>
              {labels.map((label) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>—</dd>
                </div>
              ))}
            </dl>
          </section>

          <TransactionPanel key={user.uid} uid={user.uid} />
        </>
      )}
    </main>
  )
}