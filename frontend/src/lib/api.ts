import type { Note } from '../types'

const API = 'http://localhost:8080'

function getToken(): string | null {
  return localStorage.getItem('notezzz_token')
}

async function req(path: string, opts: RequestInit = {}): Promise<any> {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.headers as Record<string, string>),
  }
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(`${API}${path}`, { ...opts, headers })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err.error)
  }
  return res.json()
}

export async function register(email: string, password: string) {
  const data = await req('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  localStorage.setItem('notezzz_token', data.token)
  localStorage.setItem('notezzz_user', JSON.stringify(data.user))
  return data
}

export async function login(email: string, password: string) {
  const data = await req('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  localStorage.setItem('notezzz_token', data.token)
  localStorage.setItem('notezzz_user', JSON.stringify(data.user))
  return data
}

export function logout() {
  localStorage.removeItem('notezzz_token')
  localStorage.removeItem('notezzz_user')
}

export function isLoggedIn(): boolean {
  return !!localStorage.getItem('notezzz_token')
}

export async function fetchNotes(page = 1, limit = 100): Promise<{ notes: Note[]; total: number }> {
  return req(`/api/notes?page=${page}&limit=${limit}`)
}

export async function createNote(note: Partial<Note>): Promise<Note> {
  return req('/api/notes', {
    method: 'POST',
    body: JSON.stringify(note),
  })
}

export async function updateNote(id: string, note: Partial<Note>): Promise<Note> {
  return req(`/api/notes/${id}`, {
    method: 'PUT',
    body: JSON.stringify(note),
  })
}

export async function deleteNote(id: string): Promise<void> {
  await req(`/api/notes/${id}`, { method: 'DELETE' })
}
