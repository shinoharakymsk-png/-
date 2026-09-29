import type { RankingRow } from '../types'

const number = new Intl.NumberFormat('ja-JP')

function RankingList({ items, onSelect }: { items: RankingRow[]; onSelect: (id: string) => void }) {
  if (!items.length) return <p className="ranking-empty">まだオンエアはありません。最初の一票を！</p>
  return (
    <ol className="ranking-list">
      {items.slice(0, 5).map((item, index) => (
        <li key={item.program.id}>
          <button type="button" onClick={() => onSelect(item.program.id)} className="ranking-row">
            <span className={`rank-number rank-${index + 1}`}>{String(index + 1).padStart(2, '0')}</span>
            <span className="rank-copy"><strong>{item.program.title}</strong><small>{item.program.category.name}</small></span>
            <span className="rank-score"><b>{number.format(item.program.totalVotes)}</b><small>{item.recentVotes > 0 ? `+${number.format(item.recentVotes)}` : 'pt'}</small></span>
          </button>
        </li>
      ))}
    </ol>
  )
}

export function RankingPanel({ overall, trending, windowMinutes, onSelect }: {
  overall: RankingRow[]
  trending: RankingRow[]
  windowMinutes: number
  onSelect: (id: string) => void
}) {
  return (
    <aside className="ranking-panel">
      <section className="ranking-card ranking-card-hot">
        <div className="ranking-heading"><span className="ranking-icon">🔥</span><div><p className="eyebrow">いま、バズってる</p><h2>急上昇</h2></div><span className="live-pill"><i /> LIVE</span></div>
        <p className="ranking-caption">直近{windowMinutes}分の連打数で集計</p>
        <RankingList items={trending} onSelect={onSelect} />
      </section>
      <section className="ranking-card">
        <div className="ranking-heading"><span className="ranking-icon">🏆</span><div><p className="eyebrow">みんなの定番</p><h2>総合ランキング</h2></div></div>
        <p className="ranking-caption">全メディア・全企画の累計</p>
        <RankingList items={overall} onSelect={onSelect} />
      </section>
      <div className="ranking-note"><span aria-hidden="true">📣</span><p>あなたの連打が、番組の視聴率になる。</p></div>
    </aside>
  )
}
