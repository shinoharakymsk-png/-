import { useEffect } from 'react'
import type { Program } from '../types'
import { MediaPlayer } from './MediaPlayer'

const mediumLabel: Record<Program['medium'], string> = { tv: 'テレビ', radio: 'ラジオ', stream: 'ネット配信' }

export function ProgramDetail({ program, feedback, onClose, onVote }: {
  program: Program
  feedback?: string
  onClose: () => void
  onVote: (programId: string, mediaAssetId?: string) => void
}) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div className="modal-backdrop detail-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <article className="modal-panel detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <button type="button" className="icon-button detail-close" onClick={onClose} aria-label="閉じる">×</button>
        <div className={`detail-art program-art art-${program.coverTheme} ${program.thumbnailUrl ? 'has-thumbnail' : ''}`}>
          {program.thumbnailUrl && <img className="program-thumbnail" src={program.thumbnailUrl} alt="" />}
          <span className="art-topline"><span>{mediumLabel[program.medium]}</span><span className="art-live"><i /> ON AIR</span></span>
          {!program.thumbnailUrl && <span className="art-emoji" aria-hidden="true">{program.medium === 'tv' ? '📡' : program.medium === 'radio' ? '🎙️' : '✨'}</span>}
          <span className="art-caption"><small>{program.category.name}</small><strong>{program.platform}</strong></span>
        </div>
        <div className="detail-copy">
          <p className="eyebrow">企画書 / PRODUCER'S NOTE</p>
          <h2 id="detail-title">{program.title}</h2>
          <p className="detail-description">{program.description}</p>
          <div className="detail-byline"><span className="producer-avatar">{program.producerName.slice(0, 1)}</span><span><small>プロデューサー</small><strong>{program.producerName}</strong></span><span className="detail-score">視聴率 <b>{program.totalVotes.toLocaleString('ja-JP')}</b> pt</span></div>
          <div className="tag-list detail-tags">{program.tags.map((tag) => <span className="tag-chip static-tag" key={tag}>{tag}</span>)}</div>
          {program.media.length > 0 ? (
            <section className="detail-media"><div className="detail-section-title"><h3>🎬 実写（リアル）</h3><span>{program.media.length}件</span></div>
              {program.media.map((asset) => <div className="detail-media-item" key={asset.id}><MediaPlayer asset={asset} />{asset.kind !== 'image' && <button type="button" className="on-air-button detail-on-air" onClick={() => onVote(program.id, asset.id)}><span aria-hidden="true">▶</span> この動画・音声をオンエア <b>+1</b></button>}</div>)}
            </section>
          ) : <p className="no-media-note">実写メディアはまだありません。実現した動画・音声・画像の投稿をお待ちしています！</p>}
          <div className="detail-footer"><span className="share-copy">みんなの連打が視聴率に反映されます。</span><button type="button" className="button-primary detail-main-vote" onClick={() => onVote(program.id)}>▶ オンエア！ <strong>{program.totalVotes.toLocaleString('ja-JP')}</strong></button></div>
        </div>
        {feedback && <div className="vote-burst detail-burst" role="status" aria-live="polite">{feedback}<small>+1 視聴率</small></div>}
      </article>
    </div>
  )
}
