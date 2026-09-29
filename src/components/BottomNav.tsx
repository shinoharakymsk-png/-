import type { AppMode } from '../types'

export function BottomNav({ mode, onChange }: { mode: AppMode; onChange: (mode: AppMode) => void }) {
  return (
    <nav className="bottom-nav" aria-label="メインナビゲーション">
      <button type="button" className={mode === 'dream' ? 'bottom-nav-item active' : 'bottom-nav-item'} onClick={() => onChange('dream')} aria-current={mode === 'dream' ? 'page' : undefined}>
        <span className="bottom-nav-icon" aria-hidden="true">💡</span>
        <span><strong>妄想モード</strong><small>企画を探す</small></span>
      </button>
      <span className="bottom-nav-divider" aria-hidden="true" />
      <button type="button" className={mode === 'real' ? 'bottom-nav-item active' : 'bottom-nav-item'} onClick={() => onChange('real')} aria-current={mode === 'real' ? 'page' : undefined}>
        <span className="bottom-nav-icon" aria-hidden="true">🎬</span>
        <span><strong>実写（リアル）</strong><small>メディアを観る</small></span>
      </button>
    </nav>
  )
}
