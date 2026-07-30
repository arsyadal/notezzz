import { openDB } from 'idb'
import type { DBSchema } from 'idb'
import type { Note } from './types'

interface NotezzzDB extends DBSchema {
  notes: {
    key: string
    value: Note
    indexes: { 'by_updated': string }
  }
}

const dbPromise = openDB<NotezzzDB>('notezzz', 1, {
  upgrade(db) {
    const store = db.createObjectStore('notes', { keyPath: 'id' })
    store.createIndex('by_updated', 'updated_at')
  },
})

export async function getAllNotes(): Promise<Note[]> {
  const db = await dbPromise
  const notes = await db.getAllFromIndex('notes', 'by_updated')
  return notes.filter(n => !n.deleted).reverse()
}

export async function getNote(id: string): Promise<Note | undefined> {
  const db = await dbPromise
  return db.get('notes', id)
}

export async function saveNote(note: Note): Promise<void> {
  const db = await dbPromise
  note.updated_at = new Date().toISOString()
  await db.put('notes', note)
}

export async function deleteNote(id: string): Promise<void> {
  const db = await dbPromise
  const note = await db.get('notes', id)
  if (note) {
    note.deleted = 1
    note.updated_at = new Date().toISOString()
    await db.put('notes', note)
  }
}

export async function searchNotes(q: string): Promise<Note[]> {
  const all = await getAllNotes()
  const lower = q.toLowerCase()
  return all.filter(n =>
    n.title.toLowerCase().includes(lower) ||
    n.content.toLowerCase().includes(lower)
  )
}

export async function clearAllNotes(): Promise<void> {
  const db = await dbPromise
  await db.clear('notes')
}
