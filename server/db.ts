import Database from 'better-sqlite3'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { AuthUser, Category, MediaAsset, MediaKind, Program, RankingRow, Rankings } from '../src/types.js'

const databasePath = process.env.DB_PATH ?? join(process.cwd(), 'data', 'planba.sqlite')
mkdirSync(dirname(databasePath), { recursive: true })
export const db = new Database(databasePath)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')
db.exec(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'))

function migrateExistingDatabase() {
  const programColumns = db.prepare("PRAGMA table_info('programs')").all() as Array<{ name: string }>
  if (!programColumns.some((column) => column.name === 'thumbnail_url')) {
    db.exec('ALTER TABLE programs ADD COLUMN thumbnail_url TEXT')
  }
  const mediaTable = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'media_assets'").get() as { sql: string } | undefined
  if (mediaTable && !mediaTable.sql.includes("'image'")) {
    db.pragma('foreign_keys = OFF')
    db.exec('BEGIN IMMEDIATE')
    try {
      db.exec(`CREATE TABLE media_assets_new (
        id TEXT PRIMARY KEY,
        program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
        kind TEXT NOT NULL CHECK (kind IN ('video', 'audio', 'image')),
        title TEXT NOT NULL,
        url TEXT NOT NULL,
        attribution TEXT,
        created_at TEXT NOT NULL
      )`)
      db.exec('INSERT INTO media_assets_new (id, program_id, kind, title, url, attribution, created_at) SELECT id, program_id, kind, title, url, attribution, created_at FROM media_assets')
      db.exec('DROP TABLE media_assets')
      db.exec('ALTER TABLE media_assets_new RENAME TO media_assets')
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    } finally {
      db.pragma('foreign_keys = ON')
    }
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_media_assets_program ON media_assets(program_id, created_at DESC)')
}
migrateExistingDatabase()

const categories = [
  ['cat-check', 'ガチ検証', 1],
  ['cat-talk', '雑談・1人喋り', 2],
  ['cat-doc', '密着ドキュメント', 3],
  ['cat-advice', 'お悩み相談', 4],
  ['cat-food', 'グルメ・食', 5],
  ['cat-challenge', 'ゆるチャレンジ', 6],
] as const
const upsertCategory = db.prepare('INSERT OR IGNORE INTO categories (id, name, sort_order) VALUES (?, ?, ?)')
for (const row of categories) upsertCategory.run(...row)

const demoPrograms = [
  { id: 'pb-01', title: '深夜のコンビニ新作スイーツ、全部実況します。', description: '24時間ニュース風のスタジオから、今夜発売の新作スイーツを真剣に速報。味・食感・パッケージを現場からテンポよく検証します。', medium: 'tv', platform: '深夜ローカル局', category: 'cat-check', producer: '夜ふかし編成部', theme: 'coral', tags: ['#深夜3時', '#ガチ検証', '#コンビニ'], votes: 18 },
  { id: 'pb-02', title: '帰り道の5分だけ、今日のことを話そう。', description: '眠れない夜の視聴者から届く小さな悩みを、ひとり喋りのパーソナリティが一緒にほどく深夜ラジオ。答えより「聞いてもらえた」を大切に。', medium: 'radio', platform: '深夜ラジオ', category: 'cat-advice', producer: '午前二時のDJ', theme: 'lilac', tags: ['#作業用', '#お悩み相談', '#深夜3時'], votes: 14 },
  { id: 'pb-03', title: '片づけが終わるまで、配信終了できません。', description: '散らかった部屋を視聴者と一緒に片づける参加型配信。15分ごとに小さな目標を決めて、達成したらみんなでオンエア！', medium: 'stream', platform: 'ライブ配信', category: 'cat-challenge', producer: '片づけ見習いP', theme: 'blue', tags: ['#作業用', '#一緒にやろう', '#連帯責任'], votes: 11 },
  { id: 'pb-04', title: 'コンビニおにぎり、目隠しで銘柄当て選手権。', description: '食のプロと芸人が、具材だけを頼りに定番おにぎりを当てるガチ勝負。正解しても外れても、最後は全員で一番好きな味を発表。', medium: 'tv', platform: 'バラエティ特番', category: 'cat-food', producer: 'おにぎり企画室', theme: 'yellow', tags: ['#食べ比べ', '#予算無限', '#勝負'], votes: 8 },
  { id: 'pb-05', title: '街の看板だけで一句つくる、散歩ドキュメント。', description: 'いつもの街を歩き、目に入った文字だけで即興の一句をつくる。名作が生まれるかは運しだい、寄り道も全部番組に。', medium: 'stream', platform: 'ドキュメント配信', category: 'cat-doc', producer: '歩く放送作家', theme: 'mint', tags: ['#散歩', '#ゆる企画', '#言葉遊び'], votes: 6 },
  { id: 'pb-06', title: '深夜3時のどうでもいい話、まだ起きてる？', description: '寝落ち歓迎。冷蔵庫の中身から急に宇宙の話まで、リスナーのメッセージで脱線し続けるゆるいひとりラジオ。', medium: 'radio', platform: 'ポッドキャスト', category: 'cat-talk', producer: '寝落ち歓迎係', theme: 'night', tags: ['#深夜3時', '#雑談', '#作業用'], votes: 10 },
  { id: 'pb-07', title: '3時間、無言で集中するだけの作業配信。', description: '余計なトークもBGMもなし。開始と休憩の合図だけを共有して、各自の作業を進めるための静かな配信企画。', medium: 'stream', platform: '作業配信', category: 'cat-talk', producer: '無言の編成', theme: 'mint', tags: ['#作業用', '#無言', '#集中'], votes: 4 },
  { id: 'pb-08', title: '冷房の設定を1℃変えたら、本当に快適？', description: '温度計と湿度計を持ち込んで、一週間の体感を記録。数字だけではわからない「ちょうどよさ」をみんなで検証。', medium: 'tv', platform: '検証番組', category: 'cat-check', producer: '暮らし実験班', theme: 'coral', tags: ['#ガチ検証', '#暮らし', '#1℃の壁'], votes: 3 },
] as const
const insertProgram = db.prepare(`INSERT OR IGNORE INTO programs
  (id, title, description, medium, platform, category_id, producer_name, cover_theme, thumbnail_url, total_votes, created_at, updated_at)
  VALUES (@id, @title, @description, @medium, @platform, @category, @producer, @theme, NULL, 0, @createdAt, @createdAt)`)
const insertTag = db.prepare('INSERT OR IGNORE INTO tags (id, name, normalized_name) VALUES (?, ?, ?)')
const selectTag = db.prepare('SELECT id FROM tags WHERE normalized_name = ?') as Database.Statement<[string], { id: string } | undefined>
const attachTag = db.prepare('INSERT OR IGNORE INTO program_tags (program_id, tag_id) VALUES (?, ?)')
for (const item of demoPrograms) {
  const createdAt = new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString()
  insertProgram.run({ ...item, createdAt })
  for (const name of item.tags) {
    const normalized = name.replace(/^#/, '').toLocaleLowerCase('ja-JP')
    const id = `tag-${Buffer.from(normalized).toString('hex').slice(0, 20)}`
    insertTag.run(id, name.startsWith('#') ? name : `#${name}`, normalized)
    const tag = selectTag.get(normalized)
    if (tag) attachTag.run(item.id, tag.id)
  }
}

const videoSample = 'https://www.w3schools.com/html/mov_bbb.mp4'
const mediaSeed = db.prepare(`INSERT OR IGNORE INTO media_assets
  (id, program_id, kind, title, url, attribution, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
const now = new Date().toISOString()
mediaSeed.run('media-pb-03', 'pb-03', 'video', '片づけ作業のデモ映像', videoSample, 'W3Schools HTML video demo sample (Big Buck Bunny)', now)
mediaSeed.run('media-pb-02', 'pb-02', 'audio', 'PLAN-BA 深夜ラジオ・デモジングル', '/media/planba-jingle.wav', 'PLAN-BA demo audio, synthesized for this prototype', now)
mediaSeed.run('media-pb-06', 'pb-06', 'audio', '深夜3時のオープニング・デモ', '/media/planba-jingle.wav', 'PLAN-BA demo audio, synthesized for this prototype', now)

const isSeeded = db.prepare('SELECT value FROM app_meta WHERE key = ?').get('demo-votes-v1') as { value: string } | undefined
if (!isSeeded) {
  const addVote = db.prepare('INSERT INTO vote_events (program_id, created_at) VALUES (?, ?)')
  const increment = db.prepare('UPDATE programs SET total_votes = total_votes + 1 WHERE id = ?')
  db.transaction(() => {
    for (const item of demoPrograms) {
      for (let i = 0; i < item.votes; i += 1) {
        const minutesAgo = item.id === 'pb-01' || item.id === 'pb-02' ? i * 2 : 240 + i * 11
        const createdAt = new Date(Date.now() - minutesAgo * 60_000).toISOString()
        addVote.run(item.id, createdAt)
        increment.run(item.id)
      }
    }
    db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run('demo-votes-v1', 'loaded')
  })()
}

interface ProgramRow {
  id: string
  title: string
  description: string
  medium: Program['medium']
  platform: string
  category_id: string
  category_name: string
  producer_name: string
  cover_theme: string
  thumbnail_url: string | null
  total_votes: number
  created_at: string
}
interface TagRow { name: string }
interface MediaRow { id: string; program_id: string; kind: MediaAsset['kind']; title: string; url: string; attribution: string | null }

function materialize(row: ProgramRow): Program {
  const tags = db.prepare('SELECT t.name FROM tags t JOIN program_tags pt ON pt.tag_id = t.id WHERE pt.program_id = ? ORDER BY t.name').all(row.id) as TagRow[]
  const media = db.prepare('SELECT id, program_id, kind, title, url, attribution FROM media_assets WHERE program_id = ? ORDER BY created_at DESC').all(row.id) as MediaRow[]
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    medium: row.medium,
    platform: row.platform,
    category: { id: row.category_id, name: row.category_name } satisfies Category,
    producerName: row.producer_name,
    coverTheme: row.cover_theme,
    thumbnailUrl: row.thumbnail_url,
    tags: tags.map((tag) => tag.name),
    totalVotes: Number(row.total_votes),
    createdAt: row.created_at,
    media: media.map((item) => ({ id: item.id, programId: item.program_id, kind: item.kind, title: item.title, url: item.url, attribution: item.attribution })),
  }
}

const SELECT_PROGRAM = 'SELECT p.*, c.name AS category_name FROM programs p JOIN categories c ON c.id = p.category_id'

export interface ProgramFilters {
  mode: 'dream' | 'real'
  q?: string
  categoryId?: string
  tag?: string
}

export function listPrograms(filters: ProgramFilters): Program[] {
  const where: string[] = []
  const params: Record<string, string> = {}
  if (filters.mode === 'real') where.push('EXISTS (SELECT 1 FROM media_assets m WHERE m.program_id = p.id)')
  if (filters.q) {
    where.push("(p.title LIKE @term ESCAPE '\\' COLLATE NOCASE OR p.description LIKE @term ESCAPE '\\' COLLATE NOCASE OR p.producer_name LIKE @term COLLATE NOCASE)")
    params.term = `%${filters.q.replace(/[\\%_]/g, '\\$&')}%`
  }
  if (filters.categoryId) { where.push('p.category_id = @category'); params.category = filters.categoryId }
  if (filters.tag) {
    where.push('EXISTS (SELECT 1 FROM program_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.program_id = p.id AND t.normalized_name = @tag)')
    params.tag = filters.tag.replace(/^#/, '').toLocaleLowerCase('ja-JP')
  }
  const sql = `${SELECT_PROGRAM}${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY p.created_at DESC, p.id ASC LIMIT 100`
  return (db.prepare(sql).all(params) as ProgramRow[]).map(materialize)
}

export function getProgram(id: string): Program | undefined {
  const row = db.prepare(`${SELECT_PROGRAM} WHERE p.id = ?`).get(id) as ProgramRow | undefined
  return row ? materialize(row) : undefined
}

export function getCategories(): Category[] {
  return db.prepare('SELECT id, name FROM categories ORDER BY sort_order, name').all() as Category[]
}

export function createCategory(id: string, name: string): Category {
  const duplicate = db.prepare('SELECT id, name FROM categories WHERE lower(name) = lower(?)').get(name) as Category | undefined
  if (duplicate) throw new Error('同じ名前のカテゴリーがすでにあります。')
  const sortOrder = Number((db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM categories').get() as { next: number }).next)
  db.prepare('INSERT INTO categories (id, name, sort_order) VALUES (?, ?, ?)').run(id, name, sortOrder)
  return { id, name }
}

export function getTags(): { id: string; name: string }[] {
  return db.prepare('SELECT t.id, t.name FROM tags t JOIN program_tags pt ON pt.tag_id = t.id GROUP BY t.id ORDER BY COUNT(pt.program_id) DESC, t.name LIMIT 16').all() as { id: string; name: string }[]
}

function rankBy(voteWindowMinutes?: number, newest = false): RankingRow[] {
  const since = voteWindowMinutes ? new Date(Date.now() - voteWindowMinutes * 60_000).toISOString() : ''
  const rows = newest
    ? db.prepare(`${SELECT_PROGRAM} ORDER BY p.created_at DESC LIMIT 8`).all() as ProgramRow[]
    : voteWindowMinutes
      ? db.prepare(`SELECT p.*, c.name AS category_name, COUNT(v.id) AS window_votes FROM programs p JOIN categories c ON c.id = p.category_id LEFT JOIN vote_events v ON v.program_id = p.id AND v.created_at >= ? GROUP BY p.id ORDER BY window_votes DESC, p.total_votes DESC, p.created_at DESC LIMIT 8`).all(since) as ProgramRow[]
      : db.prepare(`${SELECT_PROGRAM} ORDER BY p.total_votes DESC, p.created_at DESC LIMIT 8`).all() as ProgramRow[]
  return rows.map((row) => ({ program: materialize(row), recentVotes: Number((row as ProgramRow & { window_votes?: number }).window_votes ?? 0) }))
}

export function getRankings(windowMinutes: number): Rankings {
  return {
    overall: rankBy(),
    trending: rankBy(windowMinutes),
    today: rankBy(24 * 60),
    week: rankBy(7 * 24 * 60),
    month: rankBy(30 * 24 * 60),
    newest: rankBy(undefined, true),
    windowMinutes,
  }
}

export interface NewMediaInput { id: string; kind: MediaKind; title: string; url: string }
export interface NewProgramInput {
  id: string
  title: string
  description: string
  medium: Program['medium']
  platform: string
  categoryId: string
  producerName: string
  tags: string[]
  coverTheme: string
  thumbnailUrl?: string
  media?: NewMediaInput[]
}

export function createProgram(input: NewProgramInput): Program {
  const createdAt = new Date().toISOString()
  db.transaction(() => {
    db.prepare(`INSERT INTO programs (id, title, description, medium, platform, category_id, producer_name, cover_theme, thumbnail_url, total_votes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`).run(input.id, input.title, input.description, input.medium, input.platform, input.categoryId, input.producerName, input.coverTheme, input.thumbnailUrl ?? null, createdAt, createdAt)
    const insertMedia = db.prepare('INSERT INTO media_assets (id, program_id, kind, title, url, attribution, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    for (const asset of input.media ?? []) insertMedia.run(asset.id, input.id, asset.kind, asset.title, asset.url, '投稿者がアップロードしたメディア', createdAt)
    for (const raw of input.tags) {
      const trimmed = raw.trim()
      const name = trimmed.startsWith('#') ? trimmed : `#${trimmed}`
      const normalized = name.replace(/^#/, '').toLocaleLowerCase('ja-JP')
      if (!normalized) continue
      const tagId = `tag-${Buffer.from(normalized).toString('hex').slice(0, 20)}`
      db.prepare('INSERT OR IGNORE INTO tags (id, name, normalized_name) VALUES (?, ?, ?)').run(tagId, name, normalized)
      const tag = selectTag.get(normalized)
      if (tag) attachTag.run(input.id, tag.id)
    }
  })()
  return getProgram(input.id)!
}

export function castVote(programId: string, mediaAssetId?: string): { totalVotes: number; createdAt: string } | undefined {
  const createdAt = new Date().toISOString()
  const transaction = db.transaction(() => {
    const program = db.prepare('SELECT id FROM programs WHERE id = ?').get(programId)
    if (!program) return undefined
    if (mediaAssetId && !db.prepare('SELECT id FROM media_assets WHERE id = ? AND program_id = ?').get(mediaAssetId, programId)) return undefined
    db.prepare('INSERT INTO vote_events (program_id, media_asset_id, created_at) VALUES (?, ?, ?)').run(programId, mediaAssetId ?? null, createdAt)
    db.prepare('UPDATE programs SET total_votes = total_votes + 1, updated_at = ? WHERE id = ?').run(createdAt, programId)
    return Number((db.prepare('SELECT total_votes FROM programs WHERE id = ?').get(programId) as { total_votes: number }).total_votes)
  })()
  return transaction === undefined ? undefined : { totalVotes: transaction, createdAt }
}

export function findUser(username: string): { id: string; username: string; producerName: string; passwordHash: string } | undefined {
  const row = db.prepare('SELECT id, username, producer_name, password_hash FROM users WHERE username = ?').get(username) as { id: string; username: string; producer_name: string; password_hash: string } | undefined
  return row ? { id: row.id, username: row.username, producerName: row.producer_name, passwordHash: row.password_hash } : undefined
}

export function createUser(user: { id: string; username: string; producerName: string; passwordHash: string }): AuthUser {
  db.prepare('INSERT INTO users (id, username, producer_name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)').run(user.id, user.username, user.producerName, user.passwordHash, new Date().toISOString())
  return { id: user.id, producerName: user.producerName }
}

export function createSession(tokenHash: string, userId: string, expiresAt: string) {
  const now = new Date().toISOString()
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(tokenHash, userId, expiresAt, now)
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
}

export function getSession(tokenHash: string): AuthUser | undefined {
  const row = db.prepare('SELECT u.id, u.producer_name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?').get(tokenHash, new Date().toISOString()) as { id: string; producer_name: string } | undefined
  return row ? { id: row.id, producerName: row.producer_name } : undefined
}

export function deleteSession(tokenHash: string) {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash)
}
