import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { allowedUploadTypes, api } from '../api'
import type { AuthUser, Category, Medium, MediaKind, Program, ProgramDraft } from '../types'

const mediumOptions: { id: Medium; label: string; icon: string; hint: string }[] = [
  { id: 'tv', label: 'テレビ', icon: '📺', hint: '地上波・BS・24時間ニュース風' },
  { id: 'radio', label: 'ラジオ', icon: '📻', hint: '深夜ラジオ・Podcast・AM/FM風' },
  { id: 'stream', label: 'ネット配信', icon: '🌐', hint: 'YouTube・Twitch・サブスク風' },
]

function fileKind(file: File): MediaKind | undefined {
  if (file.type.startsWith('image/')) return 'image'
  if (file.type.startsWith('video/')) return 'video'
  if (file.type.startsWith('audio/')) return 'audio'
  return undefined
}
function acceptedFor(medium: Medium, kind: MediaKind | undefined) {
  return kind === 'image' || (medium === 'tv' && kind === 'video') || (medium === 'radio' && kind === 'audio') || (medium === 'stream' && (kind === 'video' || kind === 'audio'))
}
function maxFileBytes(kind: MediaKind) { return kind === 'image' ? 10 * 1024 * 1024 : 100 * 1024 * 1024 }
function formatSize(bytes: number) { return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB` }

export function ProgramComposer({ categories, onClose, onCreated, onCreateCategory, user }: {
  categories: Category[]
  onClose: () => void
  onCreated: (program: Program) => void
  onCreateCategory: (name: string) => Promise<Category>
  user: AuthUser | null
}) {
  const [medium, setMedium] = useState<Medium>('tv')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [platform, setPlatform] = useState('地上波ゴールデン風')
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '')
  const [producerName, setProducerName] = useState(user?.producerName ?? '匿名プロデューサー')
  const [tagsInput, setTagsInput] = useState('')
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null)
  const [mediaFiles, setMediaFiles] = useState<Array<{ file: File; kind: MediaKind }>>([])
  const [addingCategory, setAddingCategory] = useState(false)
  const [newCategory, setNewCategory] = useState('')
  const [uploading, setUploading] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const thumbnailPreview = useMemo(() => thumbnailFile ? URL.createObjectURL(thumbnailFile) : '', [thumbnailFile])
  const producerValue = user && producerName === '匿名プロデューサー' ? user.producerName : producerName
  const selectedCategoryId = categories.some((category) => category.id === categoryId) ? categoryId : categories[0]?.id ?? ''

  useEffect(() => () => { if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview) }, [thumbnailPreview])

  function changeMedium(value: Medium) {
    setMedium(value)
    if (value === 'tv') setPlatform('地上波ゴールデン風')
    if (value === 'radio') setPlatform('深夜ラジオ風')
    if (value === 'stream') setPlatform('ライブ配信風')
    setMediaFiles((current) => current.filter((item) => acceptedFor(value, item.kind)))
  }

  function chooseThumbnail(file?: File) {
    if (!file) { setThumbnailFile(null); return }
    if (!file.type.startsWith('image/')) { setError('サムネイルは画像ファイルを選んでください。'); return }
    if (file.size > 5 * 1024 * 1024) { setError('サムネイル画像は5MB以下にしてください。'); return }
    setError('')
    setThumbnailFile(file)
  }

  function addMedia(files: FileList | null) {
    if (!files) return
    const next = [...mediaFiles]
    for (const file of Array.from(files)) {
      const kind = fileKind(file)
      if (!kind || !acceptedFor(medium, kind)) {
        setError(medium === 'tv' ? 'テレビは動画、または画像を追加してください。' : medium === 'radio' ? 'ラジオは音声、または画像を追加してください。' : '対応する画像・動画・音声を選んでください。')
        continue
      }
      if (file.size > maxFileBytes(kind)) { setError(`${kind === 'image' ? '画像' : '動画・音声'}は${kind === 'image' ? '10MB' : '100MB'}以下にしてください。`); continue }
      if (next.length >= 6) { setError('実写メディアは6件まで追加できます。'); break }
      next.push({ file, kind })
    }
    setMediaFiles(next)
  }

  async function addCategory() {
    if (!newCategory.trim()) return
    try {
      const category = await onCreateCategory(newCategory.trim())
      setCategoryId(category.id)
      setNewCategory('')
      setAddingCategory(false)
      setError('')
    } catch (categoryError) {
      setError(categoryError instanceof Error ? categoryError.message : 'カテゴリーを追加できませんでした。')
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSaving(true)
    const uploadedMedia: NonNullable<ProgramDraft['media']> = []
    try {
      let thumbnailUrl: string | undefined
      if (thumbnailFile) {
        setUploading('サムネイルをアップロード中…')
        thumbnailUrl = (await api.uploadAsset(thumbnailFile, 'thumbnail')).url
      }
      for (const [index, item] of mediaFiles.entries()) {
        setUploading(`メディアをアップロード中… ${index + 1}/${mediaFiles.length}`)
        const result = await api.uploadAsset(item.file, 'media')
        uploadedMedia.push({ kind: item.kind, title: item.file.name.replace(/\.[^.]+$/, '').slice(0, 120) || (item.kind === 'image' ? '番組画像' : '実写メディア'), url: result.url })
      }
      setUploading('企画を保存中…')
      const draft: ProgramDraft = {
        title: title.trim(), description: description.trim(), medium, platform: platform.trim(), categoryId: selectedCategoryId,
        producerName: producerValue.trim(),
        tags: tagsInput.split(/[、,\s]+/).map((tag) => tag.trim()).filter(Boolean).slice(0, 12),
        thumbnailUrl, media: uploadedMedia,
      }
      onCreated(await api.createProgram(draft))
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : '保存に失敗しました。')
    } finally {
      setSaving(false)
      setUploading('')
    }
  }

  const mediaAccept = medium === 'tv'
    ? `${allowedUploadTypes('media', 'video')},${allowedUploadTypes('media', 'image')}`
    : medium === 'radio'
      ? `${allowedUploadTypes('media', 'audio')},${allowedUploadTypes('media', 'image')}`
      : allowedUploadTypes('media')

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose() }}>
      <section className="modal-panel composer-modal" role="dialog" aria-modal="true" aria-labelledby="composer-title">
        <div className="modal-heading">
          <div><p className="eyebrow">NEW PROGRAM / 企画書</p><h2 id="composer-title">番組を企画する</h2><p>思いついたら、まずはオンエア。</p></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="閉じる" disabled={saving}>×</button>
        </div>
        <form className="composer-form" onSubmit={submit}>
          <fieldset className="medium-select">
            <legend>メディア種別 <span className="required-mark">必須</span></legend>
            <div className="medium-option-grid">
              {mediumOptions.map((option) => <button type="button" key={option.id} className={medium === option.id ? 'medium-option selected' : 'medium-option'} onClick={() => changeMedium(option.id)} aria-pressed={medium === option.id}><span>{option.icon}</span><strong>{option.label}</strong><small>{option.hint}</small></button>)}
            </div>
          </fieldset>
          <label className="field-label">企画タイトル <span className="required-mark">必須</span><input required minLength={3} maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="例：深夜のコンビニ、全商品を本気で検証。" /></label>
          <label className="field-label">企画の内容 <span className="required-mark">必須</span><textarea required minLength={12} maxLength={1200} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="どんな番組？誰が何をする？視聴者が見たくなるポイントは？" /></label>
          <div className="field-row">
            <label className="field-label">カテゴリー <span className="required-mark">必須</span><select required value={selectedCategoryId} onChange={(event) => setCategoryId(event.target.value)}><option value="" disabled>選択してください</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
            <label className="field-label">放送・配信イメージ<input required maxLength={80} value={platform} onChange={(event) => setPlatform(event.target.value)} placeholder="深夜ラジオ風" /></label>
          </div>
          {addingCategory && <div className="category-inline-form composer-category-form"><input maxLength={32} value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder="新しいカテゴリー名" aria-label="新しいカテゴリー名" /><button type="button" onClick={() => void addCategory()}>追加</button></div>}
          <button type="button" className="category-add-link composer-category-toggle" onClick={() => setAddingCategory((current) => !current)}>{addingCategory ? '追加フォームを閉じる' : '＋ 新しいカテゴリーを追加'}</button>
          <div className="field-row">
            <label className="field-label">プロデューサー名 <span className="required-mark">必須</span><input required maxLength={32} value={producerValue} onChange={(event) => setProducerName(event.target.value)} /></label>
            <label className="field-label">タグ（自由入力）<input value={tagsInput} onChange={(event) => setTagsInput(event.target.value)} placeholder="#水ダウ風, #予算無限, #深夜3時" /></label>
          </div>
          <section className="upload-section" aria-label="サムネイル画像">
            <div className="upload-section-heading"><strong>🖼️ サムネイル</strong><span>任意</span></div>
            <label className="upload-dropzone"><input type="file" accept={allowedUploadTypes('thumbnail')} onChange={(event) => chooseThumbnail(event.target.files?.[0])} /><span>{thumbnailPreview ? <img src={thumbnailPreview} alt="サムネイルのプレビュー" /> : '＋'}</span><small>{thumbnailFile ? `${thumbnailFile.name} · ${formatSize(thumbnailFile.size)}` : 'JPG・PNG・WebP・AVIF / 5MBまで'}</small></label>
            {thumbnailFile && <button type="button" className="upload-remove" onClick={() => setThumbnailFile(null)}>画像を外す</button>}
          </section>
          <section className="media-registration">
            <div className="upload-section-heading"><strong>🎬 実写メディア</strong><span>任意・最大6件</span></div>
            <p className="field-hint">テレビ＝動画、ラジオ＝音声、ネット配信＝動画・音声。画像も追加できます。ご自身に投稿・公開する権利のあるファイルをご利用ください。</p>
            <label className="upload-media-button"><input type="file" multiple accept={mediaAccept} onChange={(event) => { addMedia(event.target.files); event.currentTarget.value = '' }} />＋ 動画・音声・画像を選ぶ</label>
            <ul className="selected-media-list">{mediaFiles.map(({ file, kind }, index) => <li key={`${file.name}-${file.lastModified}-${index}`}><span>{kind === 'video' ? '🎞️' : kind === 'audio' ? '🎧' : '🖼️'}</span><span className="selected-media-copy"><strong>{file.name}</strong><small>{formatSize(file.size)}</small></span><button type="button" onClick={() => setMediaFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={`${file.name}を削除`}>×</button></li>)}</ul>
            <p className="field-hint">サムネイル5MB、画像10MB、動画・音声100MBまで。動画・音声はブラウザ内で再生できます。</p>
          </section>
          <p className="producer-note">{user ? `ログイン中：${user.producerName}` : 'ログインなしで投稿できます。アカウントは任意です。'}</p>
          {uploading && <p className="upload-progress" role="status">{uploading}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions"><button type="button" className="button-secondary" onClick={onClose} disabled={saving}>あとで</button><button type="submit" className="button-primary" disabled={saving || categories.length === 0}>{saving ? uploading || '保存中…' : '企画をオンエア！ ✦'}</button></div>
        </form>
      </section>
    </div>
  )
}
