import { upload } from '@vercel/blob/client'
import type { AppMode, AuthUser, Category, Meta, MediaKind, Program, ProgramDraft, Rankings, UploadKind, UploadResult } from './types'

const API = '/api'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  if (init?.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const response = await fetch(`${API}${path}`, { credentials: 'same-origin', ...init, headers })
  const payload: unknown = response.status === 204 ? undefined : await response.json()
  if (!response.ok) {
    const errorMessage = typeof payload === 'object' && payload !== null && 'error' in payload && typeof payload.error === 'string'
      ? payload.error
      : '通信に失敗しました。'
    throw new Error(errorMessage)
  }
  return payload as T
}

export interface FeedFilters {
  mode: AppMode
  q?: string
  categoryId?: string
  tag?: string
}

export const api = {
  programs(filters: FeedFilters) {
    const params = new URLSearchParams({ mode: filters.mode })
    if (filters.q) params.set('q', filters.q)
    if (filters.categoryId) params.set('category', filters.categoryId)
    if (filters.tag) params.set('tag', filters.tag)
    return request<Program[]>(`/programs?${params.toString()}`)
  },
  program(id: string) {
    return request<Program>(`/programs/${encodeURIComponent(id)}`)
  },
  meta() {
    return request<Meta>('/meta')
  },
  rankings(windowMinutes = 60) {
    return request<Rankings>(`/rankings?windowMinutes=${windowMinutes}`)
  },
  createProgram(draft: ProgramDraft) {
    return request<Program>('/programs', { method: 'POST', body: JSON.stringify(draft) })
  },
  createCategory(name: string) {
    return request<Category>('/categories', { method: 'POST', body: JSON.stringify({ name }) })
  },
  async uploadAsset(file: File, kind: UploadKind): Promise<UploadResult> {
    if (import.meta.env.DEV) {
      const form = new FormData()
      form.set('file', file)
      form.set('kind', kind)
      return request<UploadResult>('/uploads', { method: 'POST', body: form })
    }
    const extension = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) : 'bin'
    const result = await upload(`planba/${kind}/${crypto.randomUUID()}.${extension}`, file, {
      access: 'public',
      handleUploadUrl: `${API}/blob-upload`,
      contentType: file.type,
      clientPayload: JSON.stringify({ kind }),
      multipart: file.size > 100 * 1024 * 1024,
    })
    return { url: result.url, fileName: file.name, contentType: file.type }
  },
  vote(programId: string, mediaAssetId?: string) {
    return request<{ programId: string; totalVotes: number; createdAt: string }>(
      `/programs/${encodeURIComponent(programId)}/votes`,
      { method: 'POST', body: JSON.stringify({ mediaAssetId }) },
    )
  },
  me() {
    return request<{ user: AuthUser | null }>('/auth/me')
  },
  register(producerName: string, password: string) {
    return request<{ user: AuthUser }>('/auth/register', { method: 'POST', body: JSON.stringify({ producerName, password }) })
  },
  login(producerName: string, password: string) {
    return request<{ user: AuthUser }>('/auth/login', { method: 'POST', body: JSON.stringify({ producerName, password }) })
  },
  logout() {
    return request<void>('/auth/logout', { method: 'POST', body: JSON.stringify({}) })
  },
  health() {
    return request<{ ok: boolean }>('/health')
  },
}

export function allowedUploadTypes(kind: UploadKind, mediaKind?: MediaKind): string {
  if (kind === 'thumbnail') return 'image/jpeg,image/png,image/webp,image/avif'
  if (mediaKind === 'image') return 'image/jpeg,image/png,image/webp,image/avif'
  if (mediaKind === 'audio') return 'audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/aac,audio/webm'
  if (mediaKind === 'video') return 'video/mp4,video/webm,video/quicktime'
  return 'image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/aac,audio/webm'
}
