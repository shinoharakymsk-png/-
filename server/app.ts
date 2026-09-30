import express, { type NextFunction, type Request, type Response } from 'express'
import multer from 'multer'
import { handleUpload } from '@vercel/blob/client'
import { randomBytes, randomUUID } from 'node:crypto'
import { extname, join } from 'node:path'
import { existsSync, mkdirSync, unlinkSync } from 'node:fs'
import type { MediaKind, Program } from '../src/types.js'
import * as store from './repository.js'
import { hashPassword, hashSessionToken, normalizeUsername, verifyPassword } from './security.js'

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1)
app.use(express.json({ limit: '1mb' }))
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store')
  next()
})

const uploadDirectory = process.env.UPLOAD_DIR ?? join(process.cwd(), 'data', 'uploads')
if (!process.env.VERCEL) mkdirSync(uploadDirectory, { recursive: true })
const allowedImage = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
const allowedVideo = new Set(['video/mp4', 'video/webm', 'video/quicktime'])
const allowedAudio = new Set(['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/ogg', 'audio/aac', 'audio/webm'])
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDirectory),
    filename: (_req, file, callback) => {
      const suffix = extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 10)
      callback(null, `${randomUUID()}${suffix}`)
    },
  }),
  limits: { fileSize: 100 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => callback(null, allowedImage.has(file.mimetype) || allowedVideo.has(file.mimetype) || allowedAudio.has(file.mimetype)),
})

if (!process.env.VERCEL) app.use('/uploads', express.static(uploadDirectory, { maxAge: '1h', fallthrough: false, index: false }))

function asyncRoute(handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => { void handler(req, res, next).catch(next) }
}
function fail(res: Response, status: number, message: string) { return res.status(status).json({ error: message }) }
function stringValue(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const result = value.trim()
  return result.length > 0 && [...result].length <= max ? result : null
}
function validMedium(value: unknown): value is Program['medium'] { return value === 'tv' || value === 'radio' || value === 'stream' }
function routeParam(value: string | string[] | undefined): string { return Array.isArray(value) ? value[0] ?? '' : value ?? '' }
function safeUploadedUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  if (/^\/uploads\/[A-Za-z0-9._-]+$/.test(value)) return !process.env.VERCEL && existsSync(join(uploadDirectory, value.slice('/uploads/'.length)))
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && (url.hostname.endsWith('.blob.vercel-storage.com') || url.hostname === 'public.blob.vercel-storage.com')
  } catch { return false }
}
function cookieToken(req: Request): string | undefined {
  const cookie = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('planba_session='))
  return cookie ? decodeURIComponent(cookie.slice('planba_session='.length)) : undefined
}
function setSessionCookie(res: Response, token: string) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  res.setHeader('Set-Cookie', `planba_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 60 * 60}${secure}`)
}
function clearSessionCookie(res: Response) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  res.setHeader('Set-Cookie', `planba_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`)
}
async function currentUser(req: Request) {
  const token = cookieToken(req)
  return token ? store.getSession(hashSessionToken(token)) : undefined
}
function platformFor(medium: Program['medium'], input?: string): string {
  if (input?.trim()) return input.trim()
  return medium === 'tv' ? 'テレビ番組' : medium === 'radio' ? 'ラジオ・ポッドキャスト' : 'ネット配信'
}
function mediaKindFromMime(mime: string): MediaKind | undefined {
  if (allowedImage.has(mime)) return 'image'
  if (allowedVideo.has(mime)) return 'video'
  if (allowedAudio.has(mime)) return 'audio'
  return undefined
}

app.get('/api/health', (_req, res) => res.json({ ok: true }))
app.get('/api/meta', asyncRoute(async (_req, res) => {
  const [categories, tags] = await Promise.all([store.getCategories(), store.getTags()])
  res.json({ categories, tags })
}))
app.get('/api/programs', asyncRoute(async (req, res) => {
  const mode = req.query.mode === 'real' ? 'real' : 'dream'
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : undefined
  const categoryId = typeof req.query.category === 'string' ? req.query.category : undefined
  const tag = typeof req.query.tag === 'string' ? req.query.tag.trim().slice(0, 48) : undefined
  res.json(await store.listPrograms({ mode, q, categoryId, tag }))
}))
app.get('/api/programs/:id', asyncRoute(async (req, res) => {
  const program = await store.getProgram(routeParam(req.params.id))
  if (!program) return fail(res, 404, '企画が見つかりません。')
  res.json(program)
}))
app.post('/api/categories', asyncRoute(async (req, res) => {
  const name = stringValue(req.body?.name, 32)
  if (!name) return fail(res, 400, 'カテゴリー名は1〜32文字で入力してください。')
  try {
    res.status(201).json(await store.createCategory(randomUUID(), name))
  } catch (error) {
    if (error instanceof Error && error.message.includes('すでにあります')) return fail(res, 409, error.message)
    throw error
  }
}))
app.post('/api/programs', asyncRoute(async (req, res) => {
  const title = stringValue(req.body?.title, 120)
  const description = stringValue(req.body?.description, 1200)
  const producerName = stringValue(req.body?.producerName, 32)
  const categoryId = stringValue(req.body?.categoryId, 80)
  const medium = req.body?.medium
  if (!title || !description || [...description].length < 12 || !producerName || !categoryId || !validMedium(medium)) {
    return fail(res, 400, '番組名・説明（12文字以上）・プロデューサー名・カテゴリー・メディア種別を確認してください。')
  }
  const categories = await store.getCategories()
  if (!categories.some((category) => category.id === categoryId)) return fail(res, 400, 'カテゴリーを選択してください。')
  const thumbnailUrl = req.body?.thumbnailUrl ? req.body.thumbnailUrl : undefined
  if (thumbnailUrl && !safeUploadedUrl(thumbnailUrl)) return fail(res, 400, 'サムネイルはアプリからアップロードした画像を選んでください。')
  const mediaInput = Array.isArray(req.body?.media) ? req.body.media : []
  if (mediaInput.length > 6) return fail(res, 400, '実写メディアは6件までです。')
  const media: Array<{ id: string; kind: MediaKind; title: string; url: string }> = []
  for (const item of mediaInput) {
    if (!item || !['video', 'audio', 'image'].includes(item.kind) || !safeUploadedUrl(item.url)) return fail(res, 400, 'メディアはアップロード済みの画像・動画・音声を選んでください。')
    const kind = item.kind as MediaKind
    if (kind !== 'image' && medium === 'tv' && kind !== 'video') return fail(res, 400, 'テレビ企画の実写メディアは動画形式を選んでください。')
    if (kind !== 'image' && medium === 'radio' && kind !== 'audio') return fail(res, 400, 'ラジオ企画の実写メディアは音声形式を選んでください。')
    media.push({ id: randomUUID(), kind, title: stringValue(item.title, 120) ?? 'アップロードメディア', url: item.url })
  }
  const tags = Array.isArray(req.body?.tags) ? req.body.tags.filter((tag: unknown): tag is string => typeof tag === 'string').map((tag: string) => tag.trim().slice(0, 48)).filter(Boolean).slice(0, 12) : []
  const coverTheme = ['coral', 'lilac', 'blue', 'yellow', 'mint', 'night'].includes(req.body?.coverTheme) ? req.body.coverTheme : 'coral'
  const input = {
    id: randomUUID(), title, description, producerName, categoryId, medium,
    platform: platformFor(medium, typeof req.body?.platform === 'string' ? req.body.platform : undefined),
    tags, coverTheme, thumbnailUrl, media,
  }
  res.status(201).json(await store.createProgram(input))
}))
app.get('/api/rankings', asyncRoute(async (req, res) => {
  const requested = Number(req.query.windowMinutes)
  const windowMinutes = Number.isFinite(requested) ? Math.max(5, Math.min(1440, Math.floor(requested))) : 60
  res.json(await store.getRankings(windowMinutes))
}))
app.post('/api/programs/:id/votes', asyncRoute(async (req, res) => {
  const mediaAssetId = typeof req.body?.mediaAssetId === 'string' ? req.body.mediaAssetId : undefined
  const programId = routeParam(req.params.id)
  const vote = await store.castVote(programId, mediaAssetId)
  if (!vote) return fail(res, 404, '企画またはメディアが見つかりません。')
  res.status(201).json({ programId, ...vote })
}))

app.post('/api/uploads', (req, res, next) => {
  if (process.env.VERCEL) return fail(res, 410, '本番では署名付きBlobアップロードを使用してください。')
  next()
}, upload.single('file'), (req, res) => {
  if (!req.file) return fail(res, 400, '対応形式の画像・動画・音声ファイルを選んでください。')
  const kind = req.body?.kind
  const mediaKind = mediaKindFromMime(req.file.mimetype)
  const isThumbnail = kind === 'thumbnail'
  if (!mediaKind || (isThumbnail && mediaKind !== 'image') || (isThumbnail && req.file.size > 5 * 1024 * 1024)) {
    unlinkSync(req.file.path)
    return fail(res, 400, isThumbnail ? 'サムネイル画像は5MB以下にしてください。' : '対応する画像・動画・音声を選んでください。')
  }
  if (!isThumbnail && req.file.size > (mediaKind === 'image' ? 10 * 1024 * 1024 : 100 * 1024 * 1024)) {
    unlinkSync(req.file.path)
    return fail(res, 413, mediaKind === 'image' ? '画像は10MB以下にしてください。' : '動画・音声は100MB以下にしてください。')
  }
  res.status(201).json({ url: `/uploads/${req.file.filename}`, fileName: req.file.originalname, contentType: req.file.mimetype })
})

app.post('/api/blob-upload', asyncRoute(async (req, res) => {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return fail(res, 503, '公開ストレージが未設定です。')
  const result = await handleUpload({
    body: req.body,
    request: req,
    token: process.env.BLOB_READ_WRITE_TOKEN,
    onBeforeGenerateToken: async (pathname, clientPayload) => {
      let kind: string | undefined
      try { kind = (JSON.parse(clientPayload ?? '{}') as { kind?: string }).kind } catch { kind = undefined }
      const isThumbnail = kind === 'thumbnail'
      if ((kind !== 'thumbnail' && kind !== 'media') || (isThumbnail && !pathname.startsWith('planba/thumbnail/')) || (kind === 'media' && !pathname.startsWith('planba/media/'))) throw new Error('Invalid upload path.')
      const types = isThumbnail ? [...allowedImage] : [...allowedImage, ...allowedVideo, ...allowedAudio]
      return {
        allowedContentTypes: types,
        maximumSizeInBytes: isThumbnail ? 5 * 1024 * 1024 : 100 * 1024 * 1024,
        tokenPayload: JSON.stringify({ kind }),
      }
    },
    onUploadCompleted: async () => undefined,
  })
  res.status(200).json(result)
}))

app.get('/api/auth/me', asyncRoute(async (req, res) => res.json({ user: await currentUser(req) ?? null })))
app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const producerName = stringValue(req.body?.producerName, 24)
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  if (!producerName || [...producerName].length < 3) return fail(res, 400, '表示名は3〜24文字で入力してください。')
  if (password.length < 10 || password.length > 72) return fail(res, 400, 'パスワードは10〜72文字で設定してください。')
  const username = normalizeUsername(producerName)
  if (!/^[\p{L}\p{N}_-]{3,24}$/u.test(username)) return fail(res, 400, '表示名は文字・数字・_・-を使ってください。')
  if (await store.findUser(username)) return fail(res, 409, 'この表示名はすでに使われています。')
  const user = await store.createUser({ id: randomUUID(), username, producerName, passwordHash: await hashPassword(password) })
  const token = randomBytes(32).toString('base64url')
  await store.createSession(hashSessionToken(token), user.id, new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString())
  setSessionCookie(res, token)
  res.status(201).json({ user })
}))
app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const username = normalizeUsername(typeof req.body?.producerName === 'string' ? req.body.producerName : '')
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  if (!username || !password) return fail(res, 400, '表示名とパスワードを入力してください。')
  const account = await store.findUser(username)
  if (!account || !await verifyPassword(password, account.passwordHash)) return fail(res, 401, '表示名またはパスワードが違います。')
  const token = randomBytes(32).toString('base64url')
  await store.createSession(hashSessionToken(token), account.id, new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString())
  setSessionCookie(res, token)
  res.json({ user: { id: account.id, producerName: account.producerName } })
}))
app.post('/api/auth/logout', asyncRoute(async (req, res) => {
  const token = cookieToken(req)
  if (token) await store.deleteSession(hashSessionToken(token))
  clearSessionCookie(res)
  res.status(204).end()
}))

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof multer.MulterError) {
    return fail(res, error.code === 'LIMIT_FILE_SIZE' ? 413 : 400, error.code === 'LIMIT_FILE_SIZE' ? 'ファイルの上限サイズを超えています。' : 'アップロードを受け付けられませんでした。')
  }
  console.error('[PLAN-BA API]', error)
  if (res.headersSent) return
  const message = error instanceof Error ? error.message : 'サーバーでエラーが発生しました。'
  res.status(500).json({ error: process.env.NODE_ENV === 'production' ? 'サーバーでエラーが発生しました。' : message })
})

export default app
