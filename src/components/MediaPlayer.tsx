import type { MediaAsset } from '../types'

export function MediaPlayer({ asset, compact = false }: { asset: MediaAsset; compact?: boolean }) {
  return (
    <div className={`media-player ${compact ? 'media-player-compact' : ''}`}>
      {asset.kind === 'image' ? (
        <figure className="image-player"><img src={asset.url} alt={asset.title} loading="lazy" /><figcaption>{asset.title}</figcaption></figure>
      ) : asset.kind === 'video' ? (
        <video controls preload="metadata" playsInline src={asset.url} aria-label={asset.title}>
          お使いのブラウザは動画の再生に対応していません。
        </video>
      ) : (
        <div className="audio-player-wrap">
          <span className="audio-disc" aria-hidden="true">◉</span>
          <div className="audio-player-content">
            <p>{asset.title}</p>
            <audio controls preload="metadata" src={asset.url} aria-label={asset.title}>
              お使いのブラウザは音声の再生に対応していません。
            </audio>
          </div>
        </div>
      )}
      {asset.attribution && <small className="media-attribution">{asset.attribution}</small>}
    </div>
  )
}
