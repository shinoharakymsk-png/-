import { useState, type FormEvent } from 'react'
import { api } from '../api'
import type { AuthUser } from '../types'

export function AuthDialog({ onClose, onAuthenticated }: { onClose: () => void; onAuthenticated: (user: AuthUser) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [producerName, setProducerName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const result = mode === 'register' ? await api.register(producerName.trim(), password) : await api.login(producerName.trim(), password)
      onAuthenticated(result.user)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : '認証できませんでした。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop auth-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose() }}>
      <section className="modal-panel auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <div className="modal-heading"><div><p className="eyebrow">PRODUCER ACCOUNT</p><h2 id="auth-title">{mode === 'login' ? 'プロデューサーログイン' : 'アカウントをつくる'}</h2><p>メールアドレス不要。視聴・投票・投稿はログインなしでも利用できます。</p></div><button type="button" className="icon-button" onClick={onClose} aria-label="閉じる" disabled={saving}>×</button></div>
        <form className="auth-form" onSubmit={submit}>
          <label className="field-label">表示名<input required minLength={3} maxLength={24} autoComplete="username" value={producerName} onChange={(event) => setProducerName(event.target.value)} placeholder="3〜24文字" /></label>
          <label className="field-label">パスワード<input required minLength={mode === 'register' ? 10 : 1} maxLength={72} type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === 'register' ? '10文字以上' : 'パスワード'} /></label>
          <p className="auth-note">登録情報はこのサイトのプロデューサー表示にのみ使用します。パスワードはハッシュ化して保存します。</p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="button-primary auth-submit" disabled={saving}>{saving ? '確認中…' : mode === 'login' ? 'ログイン' : '無料で登録'}</button>
          <button type="button" className="auth-mode-toggle" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}>{mode === 'login' ? 'アカウントを持っていない方はこちら' : 'すでにアカウントをお持ちの方はこちら'}</button>
        </form>
      </section>
    </div>
  )
}
