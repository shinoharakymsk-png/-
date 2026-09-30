import type { AuthUser, Category, Program, Rankings } from '../src/types.js'
import type { NewProgramInput, ProgramFilters } from './db.js'

if (process.env.VERCEL && !process.env.DATABASE_URL) throw new Error('Persistent storage is not configured. Set DATABASE_URL before serving the production API.')
const store = process.env.DATABASE_URL ? await import('./postgres.js') : await import('./db.js')
if ('initialize' in store && typeof store.initialize === 'function') await store.initialize()

export async function listPrograms(filters: ProgramFilters): Promise<Program[]> { return await store.listPrograms(filters) }
export async function getProgram(id: string): Promise<Program | undefined> { return await store.getProgram(id) }
export async function getCategories(): Promise<Category[]> { return await store.getCategories() }
export async function createCategory(id: string, name: string): Promise<Category> { return await store.createCategory(id, name) }
export async function getTags(): Promise<{ id: string; name: string }[]> { return await store.getTags() }
export async function getRankings(windowMinutes: number): Promise<Rankings> { return await store.getRankings(windowMinutes) }
export async function createProgram(input: NewProgramInput): Promise<Program> { return await store.createProgram(input) }
export async function castVote(programId: string, mediaAssetId?: string): Promise<{ totalVotes: number; createdAt: string } | undefined> { return await store.castVote(programId, mediaAssetId) }
export async function findUser(username: string): Promise<{ id: string; username: string; producerName: string; passwordHash: string } | undefined> { return await store.findUser(username) }
export async function createUser(user: { id: string; username: string; producerName: string; passwordHash: string }): Promise<AuthUser> { return await store.createUser(user) }
export async function createSession(tokenHash: string, userId: string, expiresAt: string): Promise<void> { await store.createSession(tokenHash, userId, expiresAt) }
export async function getSession(tokenHash: string): Promise<AuthUser | undefined> { return await store.getSession(tokenHash) }
export async function deleteSession(tokenHash: string): Promise<void> { await store.deleteSession(tokenHash) }
