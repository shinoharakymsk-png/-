import type { RankingKind, Rankings, RankingRow } from '../types'

const number = new Intl.NumberFormat('ja-JP')
const rankingOptions: Array<{ id: RankingKind; label: string; icon: string; title: string; caption: string }> = [
  { id: 'overall', label: '総合', icon: '🏆', title: '総合ランキング', caption: '全メディア・全企画の累計' },
  { id: 'trending', label: '急上昇', icon: '🔥', title: '急上昇', caption: '直近の連打が多い順' },
  { id: 'today', label: '本日', icon: '☀️', title: '本日の人気', caption: '直近24時間のオンエア数' },
  { id: 'week', label: '週間', icon: '📈', title: '週間ランキング', caption: '直近7日間のオンエア数' },
  { id: 'month', label: '月間', icon: '🗓️', title: '月間ランキング', caption: '直近30日間のオンエア数' },
  { id: 'newest', label: '新着', icon: '✨', title: '新着企画', caption: '新しく投稿された番組' },
]

function RankingList({ items, onSelect, showRecent }: { items: RankingRow[]; onSelect: (id: string) => void; showRecent: boolean }) {
  if (!items.length) return <p className="ranking-empty">まだオンエアはありません。最初の一票を！</p>
  return (
    <ol className="ranking-list">
      {items.slice(0, 5).map((item, index) => (
        <li key={item.program.id}>
          <button type="button" onClick={() => onSelect(item.program.id)} className="ranking-row">
            <span className={`rank-number rank-${index + 1}`}>{String(index + 1).padStart(2, '0')}</span>
            <span className="rank-copy"><strong>{item.program.title}</strong><small>{item.program.category.name}</small></span>
            <span className="rank-score"><b>{number.format(showRecent ? item.recentVotes : item.program.totalVotes)}</b><small>{showRecent ? '期間pt' : '累計pt'}</small></span>
          </button>
        </li>
      ))}
    </ol>
  )
}

export function RankingPanel({ rankings, kind, windowMinutes, onKind, onSelect }: {
  rankings: Rankings
  kind: RankingKind
  windowMinutes: number
  onKind: (kind: RankingKind) => void
  onSelect: (id: string) => void
}) {
  const option = rankingOptions.find((item) => item.id === kind) ?? rankingOptions[0]!
  const items = rankings[kind]
  const showRecent = kind !== 'overall' && kind !== 'newest'
  return (
    <aside className="ranking-panel" id="rankings">
      <section className="ranking-card ranking-card-hot">
        <div className="ranking-heading"><span className="ranking-icon">{option.icon}</span><div><p className="eyebrow">LIVE / ON AIR POINTS</p><h2>{option.title}</h2></div><span className="live-pill"><i /> LIVE</span></div>
        <p className="ranking-caption">{kind === 'trending' ? `直近${windowMinutes}分` : option.caption}</p>
        <div className="ranking-tabs" role="tablist" aria-label="ランキングの種類">
          {rankingOptions.map((item) => <button type="button" key={item.id} role="tab" aria-selected={kind === item.id} className={kind === item.id ? 'ranking-tab active' : 'ranking-tab'} onClick={() => onKind(item.id)}>{item.label}</button>)}
        </div>
        <RankingList items={items} onSelect={onSelect} showRecent={showRecent} />
      </section>
      <div className="ranking-note"><span aria-hidden="true">📣</span><p>あなたの連打が、番組の視聴率になる。</p></div>
    </aside>
  )
}
