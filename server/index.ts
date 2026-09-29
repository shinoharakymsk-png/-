import express, { type NextFunction, type Request, type Response } from 'express'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  castVote,
  createProgram,
  getCategories,
  getProgram,
  getRankings,
  getTags,
  listPrograms,
} from './db.js'
import type { Medium, MediaKind } from '../src/types.js'

const app = express()
const port = Number(process.env.PORT ?? 3001)
const mediaDir = resolve(process.cwd(), 'public', 'media')
const distDir = resolve(process.cwd(), 'dist')
const mediums: Medium[] = ['tv', 'radio', 'stream']
const mediaKinds: MediaKind[] = ['video', 'audio']
const allowedWindows = new Set([15, 60, 360])

app.disable('x-powered-by')
app.use(express.json({ limit: '256kb' }))
app.use('/media', express.static(mediaDir, { fallthrough: true, maxAge: '1h' }))

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'planba-api' }))

app.get('/api/meta', (_req, res) => {
  res.json({ categories: getCategories(), tags: getTags() })
})

app.get('/api/programs', (req, res) => {
  const mode = (req.query.mode ?? 'dream').toString()
  const q = req.query.q?.toString().trim() || undefined
  const categoryId = req.query.category?.toString() || undefined
  const tag = req.query.tag?.toString().trim() || undefined
  if (mode !== 'dream' && mode !== 'real') {
    res.status(400).json({ error: 'モードの指定が正しくありません。' })
    return
  }
  if ([q, categoryId, tag].filter(Boolean).length > 1) {
    res.status(400).json({ error: '検索はキーワード・カテゴリー・タグから1種類ずつ独立して使ってください。' })
    return
  }
  if (q && q.length > 80) {
    res.status(400).json({ error: '検索キーワードは80文字以内で入力してください。' })
    return
  }
  res.json(listPrograms({ mode, q, categoryId, tag }))
})

app.get('/api/programs/:id', (req, res) => {
  const program = getProgram(req.params.id)
  if (!program) {
    res.status(404).json({ error: '企画が見つかりませんでした。' })
    return
  }
  res.json(program)
})

app.post('/api/programs', (req, res) => {
  const body = req.body as Record<string, unknown>
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const description = typeof body.description === 'string' ? body.description.trim() : ''
  const medium = body.medium
  const platform = typeof body.platform === 'string' ? body.platform.trim() : ''
  const categoryId = typeof body.categoryId === 'string' ? body.categoryId : ''
  const producerName = typeof body.producerName === 'string' ? body.producerName.trim() : ''
  const rawTags = Array.isArray(body.tags) ? body.tags : []
  const tags = rawTags.filter((tag): tag is string => typeof tag === 'string').map((tag) => tag.trim()).filter(Boolean).slice(0, 10)
  const mediaKind = body.mediaKind
  const mediaUrl = typeof body.mediaUrl === 'string' ? body.mediaUrl.trim() : ''
  const mediaTitle = typeof body.mediaTitle === 'string' ? body.mediaTitle.trim() : ''

  if (title.length < 3 || title.length > 80) {
    res.status(400).json({ error: '企画タイトルは3〜80文字で入力してください。' })
    return
  }
  if (description.length < 10 || description.length > 1200) {
    res.status(400).json({ error: '企画内容は10〜1,200文字で入力してください。' })
    return
  }
  if (typeof medium !== 'string' || !mediums.includes(medium as Medium)) {
    res.status(400).json({ error: 'メディア種別（テレビ・ラジオ・ネット配信）を1つ選択してください。' })
    return
  }
  if (!platform || platform.length > 60) {
    res.status(400).json({ error: '放送・配信のイメージを60文字以内で入力してください。' })
    return
  }
  if (!producerName || producerName.length > 30) {
    res.status(400).json({ error: 'プロデューサー名を30文字以内で入力してください。' })
    return
  }
  if (!getCategories().some((category) => category.id === categoryId)) {
    res.status(400).json({ error: 'カテゴリーを選択してください。' })
    return
  }
  if (tags.some((tag) => tag.replace(/^#/, '').length > 24)) {
    res.status(400).json({ error: 'タグはそれぞれ24文字以内で入力してください。' })
    return
  }
  if (mediaUrl && !/^https?:\/\//i.test(mediaUrl) && !mediaUrl.startsWith('/media/')) {
    res.status(400).json({ error: 'メディアURLはhttps://またはアプリ内 /media/ から始めてください。' })
    return
  }
  if (mediaUrl && (typeof mediaKind !== 'string' || !mediaKinds.includes(mediaKind as MediaKind))) {
    res.status(400).json({ error: 'メディアURLを登録する場合は動画または音声を選択してください。' })
    return
  }
  if (mediaUrl && ((medium === 'tv' && mediaKind !== 'video') || (medium === 'radio' && mediaKind !== 'audio'))) {
    res.status(400).json({ error: 'テレビは動画、ラジオは音声を登録してください。ネット配信は動画または音声を選べます。' })
    return
  }

  try {
    const program = createProgram({
      id: `pb-${randomUUID()}`,
      title,
      description,
      medium: medium as Medium,
      platform,
      categoryId,
      producerName,
      tags,
      coverTheme: ['coral', 'lilac', 'blue', 'yellow', 'mint'][Math.floor(Math.random() * 5)]!,
      mediaKind: mediaKind as MediaKind | undefined,
      mediaUrl: mediaUrl || undefined,
      mediaTitle: mediaTitle || undefined,
    })
    res.status(201).json(program)
  } catch (error) {
    console.error('create program failed', error)
    res.status(500).json({ error: '企画の保存に失敗しました。時間をおいて再度お試しください。' })
  }
})

app.post('/api/programs/:id/votes', (req, res) => {
  const mediaAssetId = typeof req.body?.mediaAssetId === 'string' ? req.body.mediaAssetId : undefined
  const result = castVote(req.params.id, mediaAssetId)
  if (!result) {
    res.status(404).json({ error: '企画またはメディアが見つかりませんでした。' })
    return
  }
  res.status(201).json({ programId: req.params.id, totalVotes: result.totalVotes, createdAt: result.createdAt })
})

app.get('/api/rankings', (req, res) => {
  const requested = Number(req.query.windowMinutes ?? 60)
  const windowMinutes = allowedWindows.has(requested) ? requested : 60
  res.json(getRankings(windowMinutes))
})

if (existsSync(join(distDir, 'index.html'))) {
  app.use(express.static(distDir, { index: false, maxAge: '1h' }))
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(join(distDir, 'index.html')))
}

app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) return next(error)
  const message = error instanceof Error ? error.message : 'Unknown error'
  console.error('request failed', message)
  res.status(400).json({ error: 'リクエストを処理できませんでした。入力内容を確認してください。' })
})

app.listen(port, '0.0.0.0', () => {
  console.info(`PLAN-BA API listening on http://0.0.0.0:${port}`)
})
