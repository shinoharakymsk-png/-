import Database from 'better-sqlite3'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Category, MediaAsset, Program, RankingRow } from '../src/types.js'

const databasePath = process.env.DB_PATH ?? join(process.cwd(), 'data', 'planba.sqlite')
mkdirSync(dirname(databasePath), { recursive: true })
export const db = new Database(databasePath)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')
db.exec(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'))
db.exec('CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)')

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
  {
    id: 'pb-01', title: '深夜のコンビニ新作スイーツ、全部実況します。', description: '24時間ニュース風のスタジオから、今夜発売の新作スイーツを真剣に速報。味・食感・パッケージを現場からテンポよく検証します。', medium: 'tv', platform: '深夜ローカル局', category: 'cat-check', producer: '夜ふかし編成部', theme: 'coral', tags: ['#深夜3時', '#ガチ検証', '#コンビニ'], votes: 18,
  },
  {
    id: 'pb-02', title: '帰り道の5分だけ、今日のことを話そう。', description: '眠れない夜の視聴者から届く小さな悩みを、ひとり喋りのパーソナリティが一緒にほどく深夜ラジオ。答えより「聞いてもらえた」を大切に。', medium: 'radio', platform: '深夜ラジオ', category: 'cat-advice', producer: '午前二時のDJ', theme: 'lilac', tags: ['#作業用', '#お悩み相談', '#深夜3時'], votes: 14,
  },
  {
    id: 'pb-03', title: '片づけが終わるまで、配信終了できません。', description: '散らかった部屋を視聴者と一緒に片づける参加型配信。15分ごとに小さな目標を決めて、達成したらみんなでオンエア！', medium: 'stream', platform: 'ライブ配信', category: 'cat-challenge', producer: '片づけ見習いP', theme: 'blue', tags: ['#作業用', '#一緒にやろう', '#連帯責任'], votes: 11,
  },
  {
    id: 'pb-04', title: 'コンビニおにぎり、目隠しで銘柄当て選手権。', description: '食のプロと芸人が、具材だけを頼りに定番おにぎりを当てるガチ勝負。正解しても外れても、最後は全員で一番好きな味を発表。', medium: 'tv', platform: 'バラエティ特番', category: 'cat-food', producer: 'おにぎり企画室', theme: 'yellow', tags: ['#食べ比べ', '#予算無限', '#勝負'], votes: 8,
  },
  {
    id: 'pb-05', title: '街の看板だけで一句つくる、散歩ドキュメント。', description: 'いつもの街を歩き、目に入った文字だけで即興の一句をつくる。名作が生まれるかは運しだい、寄り道も全部番組に。', medium: 'stream', platform: 'ドキュメント配信', category: 'cat-doc', producer: '歩く放送作家', theme: 'mint', tags: ['#散歩', '#ゆる企画', '#言葉遊び'], votes: 6,
  },
  {
    id: 'pb-06', title: '深夜3時のどうでもいい話、まだ起きてる？', description: '寝落ち歓迎。冷蔵庫の中身から急に宇宙の話まで、リスナーのメッセージで脱線し続けるゆるいひとりラジオ。', medium: 'radio', platform: 'ポッドキャスト', category: 'cat-talk', producer: '寝落ち歓迎係', theme: 'night', tags: ['#深夜3時', '#雑談', '#作業用'], votes: 10,
  },
  {
    id: 'pb-07', title: '3時間、無言で集中するだけの作業配信。', description: '余計なトークもBGMもなし。開始と休憩の合図だけを共有して、各自の作業を進めるための静かな配信企画。', medium: 'stream', platform: '作業配信', category: 'cat-talk', producer: '無言の編成', theme: 'mint', tags: ['#作業用', '#無言', '#集中'], votes: 4,
  },
  {
    id: 'pb-08', title: '冷房の設定を1℃変えたら、本当に快適？', description: '温度計と湿度計を持ち込んで、一週間の体感を記録。数字だけではわからない「ちょうどよさ」をみんなで検証。', medium: 'tv', platform: '検証番組', category: 'cat-check', producer: '暮らし実験班', theme: 'coral', tags: ['#ガチ検証', '#暮らし', '#1℃の壁'], votes: 3,
  },
]
const insertProgram = db.prepare(`INSERT OR IGNORE INTO programs
  (id, title, description, medium, platform, category_id, producer_name, cover_theme, total_votes, created_at, updated_at)
  VALUES (@id, @title, @description, @medium, @platform, @category, @producer, @theme, 0, @createdAt, @createdAt)`)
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
  const seedTransaction = db.transaction(() => {
    for (const item of demoPrograms) {
      for (let i = 0; i < item.votes; i += 1) {
        const minutesAgo = item.id === 'pb-01' || item.id === 'pb-02' ? i * 2 : 240 + i * 11
        const createdAt = new Date(Date.now() - minutesAgo * 60_000).toISOString()
        addVote.run(item.id, createdAt)
        increment.run(item.id)
      }
    }
    db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run('demo-votes-v1', 'loaded')
  })
  seedTransaction()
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
  total_votes: number
  created_at: string
}
interface TagRow { name: string }
interface MediaRow { id: string; program_id: string; kind: MediaAsset['kind']; title: string; url: string; attribution: string | null }

function materialize(row: ProgramRow): Program {
  const tags = db.prepare(`SELECT t.name FROM tags t JOIN program_tags pt ON pt.tag_id = t.id WHERE pt.program_id = ? ORDER BY t.name`).all(row.id) as TagRow[]
  const media = db.prepare(`SELECT id, program_id, kind, title, url, attribution FROM media_assets WHERE program_id = ? ORDER BY created_at DESC`).all(row.id) as MediaRow[]
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    medium: row.medium,
    platform: row.platform,
    category: { id: row.category_id, name: row.category_name } satisfies Category,
    producerName: row.producer_name,
    coverTheme: row.cover_theme,
    tags: tags.map((tag) => tag.name),
    totalVotes: row.total_votes,
    createdAt: row.created_at,
    media: media.map((item) => ({ id: item.id, programId: item.program_id, kind: item.kind, title: item.title, url: item.url, attribution: item.attribution })),
  }
}

const SELECT_PROGRAM = `SELECT p.*, c.name AS category_name FROM programs p JOIN categories c ON c.id = p.category_id`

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
    where.push('(p.title LIKE @term ESCAPE \'\\\' COLLATE NOCASE OR p.description LIKE @term ESCAPE \'\\\' COLLATE NOCASE OR p.producer_name LIKE @term COLLATE NOCASE)')
    const escaped = filters.q.replace(/[\\%_]/g, '\\$&')
    params.term = `%${escaped}%`
  }
  if (filters.categoryId) { where.push('p.category_id = @category'); params.category = filters.categoryId }
  if (filters.tag) {
    where.push('EXISTS (SELECT 1 FROM program_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.program_id = p.id AND t.normalized_name = @tag)')
    params.tag = filters.tag.replace(/^#/, '').toLocaleLowerCase('ja-JP')
  }
  const sql = `${SELECT_PROGRAM}${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY p.created_at DESC, p.id ASC`
  return (db.prepare(sql).all(params) as ProgramRow[]).map(materialize)
}

export function getProgram(id: string): Program | undefined {
  const row = db.prepare(`${SELECT_PROGRAM} WHERE p.id = ?`).get(id) as ProgramRow | undefined
  return row ? materialize(row) : undefined
}

export function getCategories(): Category[] {
  return db.prepare('SELECT id, name FROM categories ORDER BY sort_order, name').all() as Category[]
}

export function getTags(): { id: string; name: string }[] {
  return db.prepare(`SELECT t.id, t.name FROM tags t JOIN program_tags pt ON pt.tag_id = t.id GROUP BY t.id ORDER BY COUNT(pt.program_id) DESC, t.name LIMIT 16`).all() as { id: string; name: string }[]
}

export function getRankings(windowMinutes: number): { overall: RankingRow[]; trending: RankingRow[]; windowMinutes: number } {
  const all = (db.prepare(`${SELECT_PROGRAM} ORDER BY p.total_votes DESC, p.created_at DESC LIMIT 8`).all() as ProgramRow[]).map(materialize)
  const recent = (db.prepare(`SELECT p.id, COUNT(v.id) AS recent_votes FROM programs p LEFT JOIN vote_events v ON v.program_id = p.id AND v.created_at >= ? GROUP BY p.id ORDER BY recent_votes DESC, p.total_votes DESC LIMIT 8`).all(new Date(Date.now() - windowMinutes * 60_000).toISOString()) as { id: string; recent_votes: number }[])
  const trending = recent.map(({ id, recent_votes }) => ({ program: getProgram(id)!, recentVotes: recent_votes }))
    .filter((item) => item.program)
  return {
    overall: all.map((program) => ({ program, recentVotes: recent.find((item) => item.id === program.id)?.recent_votes ?? 0 })),
    trending,
    windowMinutes,
  }
}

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
  mediaKind?: MediaAsset['kind']
  mediaUrl?: string
  mediaTitle?: string
}

export function createProgram(input: NewProgramInput): Program {
  const createdAt = new Date().toISOString()
  const create = db.transaction(() => {
    db.prepare(`INSERT INTO programs (id, title, description, medium, platform, category_id, producer_name, cover_theme, total_votes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`).run(input.id, input.title, input.description, input.medium, input.platform, input.categoryId, input.producerName, input.coverTheme, createdAt, createdAt)
    if (input.mediaUrl && input.mediaKind) {
      db.prepare(`INSERT INTO media_assets (id, program_id, kind, title, url, attribution, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(`media-${input.id}`, input.id, input.mediaKind, input.mediaTitle?.trim() || input.title, input.mediaUrl, '投稿者が登録したメディア', createdAt)
    }
    for (const raw of input.tags) {
      const name = raw.trim().startsWith('#') ? raw.trim() : `#${raw.trim()}`
      const normalized = name.replace(/^#/, '').toLocaleLowerCase('ja-JP')
      if (!normalized) continue
      const tagId = `tag-${Buffer.from(normalized).toString('hex').slice(0, 20)}`
      db.prepare('INSERT OR IGNORE INTO tags (id, name, normalized_name) VALUES (?, ?, ?)').run(tagId, name, normalized)
      const tag = selectTag.get(normalized)
      if (tag) attachTag.run(input.id, tag.id)
    }
  })
  create()
  return getProgram(input.id)!
}

export function castVote(programId: string, mediaAssetId?: string): { totalVotes: number; createdAt: string } | undefined {
  const createdAt = new Date().toISOString()
  const transaction = db.transaction(() => {
    const program = db.prepare('SELECT id FROM programs WHERE id = ?').get(programId)
    if (!program) return undefined
    if (mediaAssetId) {
      const validMedia = db.prepare('SELECT id FROM media_assets WHERE id = ? AND program_id = ?').get(mediaAssetId, programId)
      if (!validMedia) return undefined
    }
    db.prepare('INSERT INTO vote_events (program_id, media_asset_id, created_at) VALUES (?, ?, ?)').run(programId, mediaAssetId ?? null, createdAt)
    db.prepare('UPDATE programs SET total_votes = total_votes + 1, updated_at = ? WHERE id = ?').run(createdAt, programId)
    const result = db.prepare('SELECT total_votes FROM programs WHERE id = ?').get(programId) as { total_votes: number }
    return result.total_votes
  })
  const totalVotes = transaction()
  return totalVotes === undefined ? undefined : { totalVotes, createdAt }
}
