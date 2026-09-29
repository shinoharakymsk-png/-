export type Medium = 'tv' | 'radio' | 'stream'
export type MediaKind = 'video' | 'audio'
export type AppMode = 'dream' | 'real'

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
  mediaKind?: MediaKind
  mediaUrl?: string
  mediaTitle?: string
}

export interface RankingRow {
  program: Program
  recentVotes: number
}

export interface Rankings {
  overall: RankingRow[]
  trending: RankingRow[]
  windowMinutes: number
}

export interface Meta {
  categories: Category[]
  tags: Tag[]
}
