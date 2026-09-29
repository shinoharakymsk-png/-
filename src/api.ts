import type { AppMode, Meta, Program, ProgramDraft, Rankings } from './types'

const API = '/api'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  const payload = (await response.json()) as unknown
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
  vote(programId: string, mediaAssetId?: string) {
    return request<{ programId: string; totalVotes: number; createdAt: string }>(
      `/programs/${encodeURIComponent(programId)}/votes`,
      { method: 'POST', body: JSON.stringify({ mediaAssetId }) },
    )
  },
  health() {
    return request<{ ok: boolean }>('/health')
  },
}
