import { useState, type FormEvent } from 'react'
import { api } from '../api'
import type { Category, Medium, MediaKind, Program, ProgramDraft } from '../types'

const mediumOptions: { id: Medium; label: string; icon: string; hint: string }[] = [
  { id: 'tv', label: 'テレビ', icon: '📺', hint: '地上波・BS・24時間ニュース風' },
  { id: 'radio', label: 'ラジオ', icon: '📻', hint: '深夜ラジオ・Podcast・AM/FM風' },
  { id: 'stream', label: 'ネット配信', icon: '🌐', hint: 'YouTube・Twitch・サブスク風' },
]

export function ProgramComposer({ categories, onClose, onCreated }: {
  categories: Category[]
  onClose: () => void
  onCreated: (program: Program) => void
}) {
  const [medium, setMedium] = useState<Medium>('tv')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [platform, setPlatform] = useState('地上波ゴールデン風')
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '')
  const [producerName, setProducerName] = useState('匿名プロデューサー')
  const [tagsInput, setTagsInput] = useState('')
  const [mediaKind, setMediaKind] = useState<MediaKind>('video')
  const [mediaUrl, setMediaUrl] = useState('')
  const [mediaTitle, setMediaTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function changeMedium(value: Medium) {
    setMedium(value)
    if (value === 'tv') { setPlatform('地上波ゴールデン風'); setMediaKind('video') }
    if (value === 'radio') { setPlatform('深夜ラジオ風'); setMediaKind('audio') }
    if (value === 'stream') { setPlatform('ライブ配信風'); setMediaKind('video') }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSaving(true)
    const draft: ProgramDraft = {
      title,
      description,
      medium,
      platform,
      categoryId,
      producerName,
      tags: tagsInput.split(/[、,\s]+/).map((tag) => tag.trim()).filter(Boolean),
      mediaKind,
      mediaUrl: mediaUrl.trim() || undefined,
      mediaTitle: mediaTitle.trim() || undefined,
    }
    try {
      const program = await api.createProgram(draft)
      onCreated(program)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : '保存に失敗しました。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="modal-panel composer-modal" role="dialog" aria-modal="true" aria-labelledby="composer-title">
        <div className="modal-heading">
          <div><p className="eyebrow">NEW PROGRAM / 企画書</p><h2 id="composer-title">番組を企画する</h2><p>思いついたら、まずはオンエア。</p></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="閉じる">×</button>
        </div>
        <form className="composer-form" onSubmit={submit}>
          <fieldset className="medium-select">
            <legend>メディア種別 <span className="required-mark">必須</span></legend>
            <div className="medium-option-grid">
              {mediumOptions.map((option) => (
                <button type="button" key={option.id} className={medium === option.id ? 'medium-option selected' : 'medium-option'} onClick={() => changeMedium(option.id)} aria-pressed={medium === option.id}>
                  <span>{option.icon}</span><strong>{option.label}</strong><small>{option.hint}</small>
                </button>
              ))}
            </div>
          </fieldset>
          <label className="field-label">企画タイトル <span className="required-mark">必須</span>
            <input required minLength={3} maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="例：深夜のコンビニ、全商品を本気で検証。" />
          </label>
          <label className="field-label">企画の内容 <span className="required-mark">必須</span>
            <textarea required minLength={10} maxLength={1200} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="どんな番組？誰が何をする？視聴者が見たくなるポイントは？" />
          </label>
          <div className="field-row">
            <label className="field-label">カテゴリー <span className="required-mark">必須</span>
              <select required value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                <option value="" disabled>選択してください</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label className="field-label">放送・配信イメージ <span className="required-mark">必須</span>
              <input required maxLength={60} value={platform} onChange={(event) => setPlatform(event.target.value)} placeholder="深夜ラジオ風" />
            </label>
          </div>
          <div className="field-row">
            <label className="field-label">プロデューサー名 <span className="required-mark">必須</span>
              <input required maxLength={30} value={producerName} onChange={(event) => setProducerName(event.target.value)} />
            </label>
            <label className="field-label">タグ（自由入力）
              <input value={tagsInput} onChange={(event) => setTagsInput(event.target.value)} placeholder="#水ダウ風, #予算無限, #深夜3時" />
            </label>
          </div>
          <div className="media-registration">
            <div><strong>実写メディアを登録</strong><small>URLは任意。実写モードで再生できます。</small></div>
            <div className="field-row">
              <label className="field-label">メディア形式
                <select value={mediaKind} onChange={(event) => setMediaKind(event.target.value as MediaKind)}>
                  {(medium === 'tv' ? ['video'] : medium === 'radio' ? ['audio'] : ['video', 'audio']).map((kind) => <option key={kind} value={kind}>{kind === 'video' ? '動画' : '音声'}</option>)}
                </select>
              </label>
              <label className="field-label">メディアタイトル
                <input value={mediaTitle} onChange={(event) => setMediaTitle(event.target.value)} placeholder="企画の実写版・第1回" />
              </label>
            </div>
            <label className="field-label">動画・音声URL
              <input type="url" value={mediaUrl} onChange={(event) => setMediaUrl(event.target.value)} placeholder="https://...（未登録でも投稿できます）" />
            </label>
            <p className="field-hint">テレビ＝動画、ラジオ＝音声、ネット配信＝動画または音声。投稿するメディアの利用権を確認してください。</p>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions"><button type="button" className="button-secondary" onClick={onClose}>あとで</button><button type="submit" className="button-primary" disabled={saving || categories.length === 0}>{saving ? '保存中…' : '企画をオンエア！ ✦'}</button></div>
        </form>
      </section>
    </div>
  )
}
