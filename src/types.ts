export type Medium = 'tv' | 'radio' | 'stream'
export type MediaKind = 'video' | 'audio' | 'image'
export type UploadKind = 'thumbnail' | 'media'
export type AppMode = 'dream' | 'real'
export type RankingKind = 'overall' | 'trending' | 'today' | 'week' | 'month' | 'newest'

export interface Category {
  id: string
  name: string
}

export interface Tag {
  id: string
  name: string
}

export interface MediaAsset {
  id: string
  programId: string
  kind: MediaKind
  title: string
  url: string
  attribution?: string | null
}

export interface Program {
  id: string
  title: string
  description: string
  medium: Medium
  platform: string
  category: Category
  producerName: string
  coverTheme: string
  thumbnailUrl?: string | null
  tags: string[]
  totalVotes: number
  createdAt: string
  media: MediaAsset[]
}

export interface ProgramDraft {
  title: string
  description: string
  medium: Medium
  platform: string
  categoryId: string
  producerName: string
  tags: string[]
  thumbnailUrl?: string
  media?: Array<Pick<MediaAsset, 'kind' | 'title' | 'url'>>
}

export interface RankingRow {
  program: Program
  recentVotes: number
}

export interface Rankings {
  overall: RankingRow[]
  trending: RankingRow[]
  today: RankingRow[]
  week: RankingRow[]
  month: RankingRow[]
  newest: RankingRow[]
  windowMinutes: number
}

export interface AuthUser {
  id: string
  producerName: string
}

export interface UploadResult {
  url: string
  fileName: string
  contentType: string
}

export interface Meta {
  categories: Category[]
  tags: Tag[]
}
