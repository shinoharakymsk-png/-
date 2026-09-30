import type { AppMode, Program } from '../types'
import { MediaPlayer } from './MediaPlayer'

const mediumLabel: Record<Program['medium'], string> = { tv: 'テレビ', radio: 'ラジオ', stream: 'ネット配信' }
const mediumIcon: Record<Program['medium'], string> = { tv: '📺', radio: '📻', stream: '🌐' }
const mediumClass: Record<Program['medium'], string> = { tv: 'badge-tv', radio: 'badge-radio', stream: 'badge-stream' }
const number = new Intl.NumberFormat('ja-JP')

interface Props {
  program: Program
  mode: AppMode
  feedback?: string
  onVote: (programId: string, mediaAssetId?: string) => void
  onOpen: (program: Program) => void
  onTag: (tag: string) => void
}

export function ProgramCard({ program, mode, feedback, onVote, onOpen, onTag }: Props) {
  const playable = program.media[0]
  return (
    <article className="program-card">
      <button type="button" className={`program-art art-${program.coverTheme} ${program.thumbnailUrl ? 'has-thumbnail' : ''}`} onClick={() => onOpen(program)} aria-label={`${program.title}の詳細`}>
        {program.thumbnailUrl && <img className="program-thumbnail" src={program.thumbnailUrl} alt="" loading="lazy" />}
        <span className="art-topline"><span>{mediumIcon[program.medium]} {mediumLabel[program.medium]}</span><span className="art-live"><i /> ON AIR</span></span>
        {!program.thumbnailUrl && <span className="art-emoji" aria-hidden="true">{program.medium === 'tv' ? '📡' : program.medium === 'radio' ? '🎙️' : '✨'}</span>}
        <span className="art-caption"><small>{program.category.name}</small><strong>{program.platform}</strong></span>
        {!program.thumbnailUrl && <><span className="art-spark art-spark-one" aria-hidden="true">✦</span><span className="art-spark art-spark-two" aria-hidden="true">✳</span></>}
      </button>
      <div className="program-card-body">
        <div className="card-eyebrow-row"><span className={`medium-badge ${mediumClass[program.medium]}`}>{mediumIcon[program.medium]} {mediumLabel[program.medium]}</span><span className="card-category">{program.category.name}</span></div>
        <h3 className="program-title-heading"><button type="button" className="program-title-button" onClick={() => onOpen(program)}>{program.title}</button></h3>
        <p className="program-description">{program.description}</p>
        {mode === 'real' && playable && <MediaPlayer asset={playable} compact />}
        <div className="tag-list" aria-label="タグ">{program.tags.slice(0, 3).map((item) => <button type="button" className="tag-chip" key={item} onClick={() => onTag(item)}>{item}</button>)}</div>
        <div className="program-card-bottom">
          <button type="button" className="producer-link" onClick={() => onOpen(program)}><span className="producer-avatar">{program.producerName.slice(0, 1)}</span><span>{program.producerName}</span></button>
          <button type="button" className="on-air-button" onClick={() => onVote(program.id, mode === 'real' ? playable?.id : undefined)} aria-label={`オンエア。現在${number.format(program.totalVotes)}ポイント`}><span aria-hidden="true">▶</span> ON AIR <b>{number.format(program.totalVotes)}</b></button>
        </div>
      </div>
      {feedback && <div className="vote-burst" role="status" aria-live="polite">{feedback}<small>+1 視聴率</small></div>}
    </article>
  )
}
