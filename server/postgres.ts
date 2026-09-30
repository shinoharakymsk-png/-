import { Pool, type PoolClient } from '@neondatabase/serverless'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import type { AuthUser, Category, MediaAsset, Program, RankingRow, Rankings } from '../src/types.js'
import type { NewProgramInput, ProgramFilters } from './db.js'

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for the PostgreSQL store.')

const globalForPlanba = globalThis as typeof globalThis & { planbaPool?: Pool }
const pool = globalForPlanba.planbaPool ?? new Pool({ connectionString: process.env.DATABASE_URL, max: 1, connectionTimeoutMillis: 10_000 })
globalForPlanba.planbaPool = pool

const categories = [
  ['cat-check', 'ガチ検証', 1],
  ['cat-talk', '雑談・1人喋り', 2],
  ['cat-doc', '密着ドキュメント', 3],
  ['cat-advice', 'お悩み相談', 4],
  ['cat-food', 'グルメ・食', 5],
  ['cat-challenge', 'ゆるチャレンジ', 6],
] as const

const demoPrograms = [
  { id: 'pb-01', title: '深夜のコンビニ新作スイーツ、全部実況します。', description: '24時間ニュース風のスタジオから、今夜発売の新作スイーツを真剣に速報。味・食感・パッケージを現場からテンポよく検証します。', medium: 'tv', platform: '深夜ローカル局', category: 'cat-check', producer: '夜ふかし編成部', theme: 'coral', tags: ['#深夜3時', '#ガチ検証', '#コンビニ'], votes: 18 },
  { id: 'pb-02', title: '帰り道の5分だけ、今日のことを話そう。', description: '眠れない夜の視聴者から届く小さな悩みを、ひとり喋りのパーソナリティが一緒にほどく深夜ラジオ。答えより「聞いてもらえた」を大切に。', medium: 'radio', platform: '深夜ラジオ', category: 'cat-advice', producer: '午前二時のDJ', theme: 'lilac', tags: ['#作業用', '#お悩み相談', '#深夜3時'], votes: 14 },
  { id: 'pb-03', title: '片づけが終わるまで、配信終了できません。', description: '散らかった部屋を視聴者と一緒に片づける参加型配信。15分ごとに小さな目標を決めて、達成したらみんなでオンエア！', medium: 'stream', platform: 'ライブ配信', category: 'cat-challenge', producer: '片づけ見習いP', theme: 'blue', tags: ['#作業用', '#一緒にやろう', '#連帯責任'], votes: 11 },
  { id: 'pb-04', title: 'コンビニおにぎり、目隠しで銘柄当て選手権。', description: '食のプロと芸人が、具材だけを頼りに定番おにぎりを当てるガチ勝負。正解しても外れても、最後は全員で一番好きな味を発表。', medium: 'tv', platform: 'バラエティ特番', category: 'cat-food', producer: 'おにぎり企画室', theme: 'yellow', tags: ['#食べ比べ', '#予算無限', '#勝負'], votes: 8 },
  { id: 'pb-05', title: '街の看板だけで一句つくる、散歩ドキュメント。', description: 'いつもの街を歩き、目に入った文字だけで即興の一句をつくる。名作が生まれるかは運しだい、寄り道も全部番組に。', medium: 'stream', platform: 'ドキュメント配信', category: 'cat-doc', producer: '歩く放送作家', theme: 'mint', tags: ['#散歩', '#ゆる企画', '#言葉遊び'], votes: 6 },
  { id: 'pb-06', title: '深夜3時のどうでもいい話、まだ起きてる？', description: '寝落ち歓迎。冷蔵庫の中身から急に宇宙の話まで、リスナーのメッセージで脱線し続けるゆるいひとりラジオ。', medium: 'radio', platform: 'ポッドキャスト', category: 'cat-talk', producer: '寝落ち歓迎係', theme: 'night', tags: ['#深夜3時', '#雑談', '#作業用'], votes: 10 },
] as const

async function inTransaction<T>(action: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await action(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function initialize(): Promise<void> {
  const schema = readFileSync(new URL('../db/schema.postgres.sql', import.meta.url), 'utf8')
  for (const statement of schema.split(';').map((part) => part.trim()).filter(Boolean)) await pool.query(statement)
  for (const [id, name, order] of categories) {
    await pool.query('INSERT INTO categories (id, name, sort_order) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING', [id, name, order])
  }
  const marker = await pool.query("SELECT value FROM app_meta WHERE key = 'demo-votes-v1'")
  if (marker.rows.length) return
  await inTransaction(async (client) => {
    const stamp = new Date(Date.now() - 12 * 60 * 60 * 1000)
    for (const item of demoPrograms) {
      const createdAt = stamp.toISOString()
      await client.query(`INSERT INTO programs (id, title, description, medium, platform, category_id, producer_name, cover_theme, thumbnail_url, total_votes, created_at, updated_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NULL,0,$9,$9) ON CONFLICT (id) DO NOTHING`, [item.id, item.title, item.description, item.medium, item.platform, item.category, item.producer, item.theme, createdAt])
      for (const raw of item.tags) {
        const name = raw.startsWith('#') ? raw : `#${raw}`
        const normalized = name.replace(/^#/, '').toLocaleLowerCase('ja-JP')
        const tagId = `tag-${Buffer.from(normalized).toString('hex').slice(0, 20)}`
        await client.query('INSERT INTO tags (id, name, normalized_name) VALUES ($1,$2,$3) ON CONFLICT (normalized_name) DO NOTHING', [tagId, name, normalized])
        const tag = await client.query('SELECT id FROM tags WHERE normalized_name = $1', [normalized])
        if (tag.rows[0]) await client.query('INSERT INTO program_tags (program_id, tag_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [item.id, tag.rows[0].id])
      }
    }
    const now = new Date().toISOString()
    const media = [
      ['media-pb-03', 'pb-03', 'video', '片づけ作業のデモ映像', 'https://www.w3schools.com/html/mov_bbb.mp4', 'W3Schools HTML video demo sample (Big Buck Bunny)'],
      ['media-pb-02', 'pb-02', 'audio', 'PLAN-BA 深夜ラジオ・デモジングル', '/media/planba-jingle.wav', 'PLAN-BA demo audio, synthesized for this prototype'],
      ['media-pb-06', 'pb-06', 'audio', '深夜3時のオープニング・デモ', '/media/planba-jingle.wav', 'PLAN-BA demo audio, synthesized for this prototype'],
    ] as const
    for (const [id, programId, kind, title, url, attribution] of media) {
      await client.query('INSERT INTO media_assets (id, program_id, kind, title, url, attribution, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING', [id, programId, kind, title, url, attribution, now])
    }
    for (const item of demoPrograms) {
      for (let i = 0; i < item.votes; i += 1) {
        const minutesAgo = item.id === 'pb-01' || item.id === 'pb-02' ? i * 2 : 240 + i * 11
        await client.query('INSERT INTO vote_events (program_id, created_at) VALUES ($1,$2)', [item.id, new Date(Date.now() - minutesAgo * 60_000).toISOString()])
      }
      await client.query('UPDATE programs SET total_votes = $1 WHERE id = $2', [item.votes, item.id])
    }
    await client.query("INSERT INTO app_meta (key, value) VALUES ('demo-votes-v1','loaded') ON CONFLICT (key) DO NOTHING")
  })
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
  total_votes: number | string
  created_at: string | Date
  window_votes?: number | string
}
interface MediaRow { id: string; program_id: string; kind: MediaAsset['kind']; title: string; url: string; attribution: string | null }
const selectProgram = 'SELECT p.*, c.name AS category_name FROM programs p JOIN categories c ON c.id = p.category_id'

function timestamp(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}

async function materialize(row: ProgramRow): Promise<Program> {
  const [tagResult, mediaResult] = await Promise.all([
    pool.query('SELECT t.name FROM tags t JOIN program_tags pt ON pt.tag_id = t.id WHERE pt.program_id = $1 ORDER BY t.name', [row.id]),
    pool.query('SELECT id, program_id, kind, title, url, attribution FROM media_assets WHERE program_id = $1 ORDER BY created_at DESC', [row.id]),
  ])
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
    tags: tagResult.rows.map((tag: { name: string }) => tag.name),
    totalVotes: Number(row.total_votes),
    createdAt: timestamp(row.created_at),
    media: (mediaResult.rows as MediaRow[]).map((item) => ({ id: item.id, programId: item.program_id, kind: item.kind, title: item.title, url: item.url, attribution: item.attribution })),
  }
}

export async function listPrograms(filters: ProgramFilters): Promise<Program[]> {
  const where: string[] = []
  const values: unknown[] = []
  const add = (clause: string, value: unknown) => { values.push(value); where.push(clause.replace('?', `$${values.length}`)) }
  if (filters.mode === 'real') where.push('EXISTS (SELECT 1 FROM media_assets m WHERE m.program_id = p.id)')
  if (filters.q) {
    const escaped = filters.q.replace(/[\\%_]/g, '\\$&')
    const placeholder = `$${values.push(`%${escaped}%`)}`
    where.push(`(p.title ILIKE ${placeholder} ESCAPE E'\\\\' OR p.description ILIKE ${placeholder} ESCAPE E'\\\\' OR p.producer_name ILIKE ${placeholder} ESCAPE E'\\\\')`)
  }
  if (filters.categoryId) add('p.category_id = ?', filters.categoryId)
  if (filters.tag) add('EXISTS (SELECT 1 FROM program_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.program_id = p.id AND t.normalized_name = ?)', filters.tag.replace(/^#/, '').toLocaleLowerCase('ja-JP'))
  const sql = `${selectProgram}${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY p.created_at DESC, p.id ASC LIMIT 100`
  const result = await pool.query(sql, values)
  return Promise.all((result.rows as ProgramRow[]).map(materialize))
}

export async function getProgram(id: string): Promise<Program | undefined> {
  const result = await pool.query(`${selectProgram} WHERE p.id = $1`, [id])
  return result.rows[0] ? materialize(result.rows[0] as ProgramRow) : undefined
}

export async function getCategories(): Promise<Category[]> {
  const result = await pool.query('SELECT id, name FROM categories ORDER BY sort_order, name')
  return result.rows as Category[]
}

export async function createCategory(id: string, name: string): Promise<Category> {
  const duplicate = await pool.query('SELECT id, name FROM categories WHERE lower(name) = lower($1)', [name])
  if (duplicate.rows[0]) throw new Error('同じ名前のカテゴリーがすでにあります。')
  const result = await pool.query('INSERT INTO categories (id, name, sort_order) VALUES ($1,$2,(SELECT COALESCE(MAX(sort_order),0)+1 FROM categories)) RETURNING id, name', [id, name])
  return result.rows[0] as Category
}

export async function getTags(): Promise<{ id: string; name: string }[]> {
  const result = await pool.query('SELECT t.id, t.name FROM tags t JOIN program_tags pt ON pt.tag_id = t.id GROUP BY t.id ORDER BY COUNT(pt.program_id) DESC, t.name LIMIT 16')
  return result.rows as { id: string; name: string }[]
}

async function rankBy(windowMinutes?: number, newest = false): Promise<RankingRow[]> {
  let sql: string
  let values: unknown[] = []
  if (newest) sql = `${selectProgram} ORDER BY p.created_at DESC LIMIT 8`
  else if (windowMinutes) {
    sql = 'SELECT p.*, c.name AS category_name, COUNT(v.id)::int AS window_votes FROM programs p JOIN categories c ON c.id = p.category_id LEFT JOIN vote_events v ON v.program_id = p.id AND v.created_at >= $1 GROUP BY p.id, c.name ORDER BY window_votes DESC, p.total_votes DESC, p.created_at DESC LIMIT 8'
    values = [new Date(Date.now() - windowMinutes * 60_000).toISOString()]
  } else sql = `${selectProgram} ORDER BY p.total_votes DESC, p.created_at DESC LIMIT 8`
  const result = await pool.query(sql, values)
  return Promise.all((result.rows as ProgramRow[]).map(async (row) => ({ program: await materialize(row), recentVotes: Number(row.window_votes ?? 0) })))
}

export async function getRankings(windowMinutes: number): Promise<Rankings> {
  const [overall, trending, today, week, month, newest] = await Promise.all([
    rankBy(), rankBy(windowMinutes), rankBy(24 * 60), rankBy(7 * 24 * 60), rankBy(30 * 24 * 60), rankBy(undefined, true),
  ])
  return { overall, trending, today, week, month, newest, windowMinutes }
}

export async function createProgram(input: NewProgramInput): Promise<Program> {
  await inTransaction(async (client) => {
    const now = new Date().toISOString()
    await client.query(`INSERT INTO programs (id,title,description,medium,platform,category_id,producer_name,cover_theme,thumbnail_url,total_votes,created_at,updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0,$10,$10)`, [input.id, input.title, input.description, input.medium, input.platform, input.categoryId, input.producerName, input.coverTheme, input.thumbnailUrl ?? null, now])
    for (const asset of input.media ?? []) await client.query('INSERT INTO media_assets (id,program_id,kind,title,url,attribution,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)', [asset.id, input.id, asset.kind, asset.title, asset.url, '投稿者がアップロードしたメディア', now])
    for (const raw of input.tags) {
      const trimmed = raw.trim()
      const name = trimmed.startsWith('#') ? trimmed : `#${trimmed}`
      const normalized = name.replace(/^#/, '').toLocaleLowerCase('ja-JP')
      if (!normalized) continue
      const tagId = `tag-${Buffer.from(normalized).toString('hex').slice(0, 20)}`
      await client.query('INSERT INTO tags (id,name,normalized_name) VALUES ($1,$2,$3) ON CONFLICT (normalized_name) DO NOTHING', [tagId, name, normalized])
      const tag = await client.query('SELECT id FROM tags WHERE normalized_name = $1', [normalized])
      if (tag.rows[0]) await client.query('INSERT INTO program_tags (program_id,tag_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [input.id, tag.rows[0].id])
    }
  })
  const program = await getProgram(input.id)
  if (!program) throw new Error('作成した企画を読み込めませんでした。')
  return program
}

export async function castVote(programId: string, mediaAssetId?: string): Promise<{ totalVotes: number; createdAt: string } | undefined> {
  return inTransaction(async (client) => {
    const program = await client.query('SELECT id FROM programs WHERE id = $1', [programId])
    if (!program.rows[0]) return undefined
    if (mediaAssetId) {
      const media = await client.query('SELECT id FROM media_assets WHERE id = $1 AND program_id = $2', [mediaAssetId, programId])
      if (!media.rows[0]) return undefined
    }
    const createdAt = new Date().toISOString()
    await client.query('INSERT INTO vote_events (program_id, media_asset_id, created_at) VALUES ($1,$2,$3)', [programId, mediaAssetId ?? null, createdAt])
    const result = await client.query('UPDATE programs SET total_votes = total_votes + 1, updated_at = $1 WHERE id = $2 RETURNING total_votes', [createdAt, programId])
    return { totalVotes: Number(result.rows[0].total_votes), createdAt }
  })
}

export async function findUser(username: string): Promise<{ id: string; username: string; producerName: string; passwordHash: string } | undefined> {
  const result = await pool.query('SELECT id, username, producer_name, password_hash FROM users WHERE username = $1', [username])
  const row = result.rows[0] as { id: string; username: string; producer_name: string; password_hash: string } | undefined
  return row ? { id: row.id, username: row.username, producerName: row.producer_name, passwordHash: row.password_hash } : undefined
}

export async function createUser(user: { id: string; username: string; producerName: string; passwordHash: string }): Promise<AuthUser> {
  await pool.query('INSERT INTO users (id,username,producer_name,password_hash,created_at) VALUES ($1,$2,$3,$4,$5)', [user.id, user.username, user.producerName, user.passwordHash, new Date().toISOString()])
  return { id: user.id, producerName: user.producerName }
}

export async function createSession(tokenHash: string, userId: string, expiresAt: string): Promise<void> {
  const now = new Date().toISOString()
  await pool.query('INSERT INTO sessions (token_hash,user_id,expires_at,created_at) VALUES ($1,$2,$3,$4)', [tokenHash, userId, expiresAt, now])
  await pool.query('DELETE FROM sessions WHERE expires_at <= $1', [now])
}

export async function getSession(tokenHash: string): Promise<AuthUser | undefined> {
  const result = await pool.query('SELECT u.id, u.producer_name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > $2', [tokenHash, new Date().toISOString()])
  const row = result.rows[0] as { id: string; producer_name: string } | undefined
  return row ? { id: row.id, producerName: row.producer_name } : undefined
}

export async function deleteSession(tokenHash: string): Promise<void> {
  await pool.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash])
}

export const newId = () => randomUUID()
