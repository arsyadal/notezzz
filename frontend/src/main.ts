import './style.css'
import type { Note } from './types'
import { getAllNotes, getNote, saveNote, deleteNote as localDelete, searchNotes, clearAllNotes } from './db'
import { createEditor, setEditorContent } from './editor'
import { renderNoteList } from './sidebar'
import * as api from './lib/api'
import { connectWS, disconnectWS } from './lib/ws'
import { marked } from 'marked'

let notes: Note[] = []
let selectedId: string | null = null
let searchQuery = ''
let currentNote: Note | null = null
let editing = false

function generateId(): string {
  return crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)
}

// DOM refs
const authPage = document.getElementById('auth-page')!
const appEl = document.getElementById('app')!
const offlineBar = document.getElementById('offline-bar')!
const searchInput = document.getElementById('search-input') as HTMLInputElement
const titleInput = document.getElementById('editor-title') as HTMLInputElement
const btnNew = document.getElementById('btn-new') as HTMLButtonElement
const btnPreview = document.getElementById('btn-preview') as HTMLButtonElement
const btnDelete = document.getElementById('btn-delete') as HTMLButtonElement
const previewWrap = document.getElementById('preview-wrap')!
const btnLogout = document.getElementById('btn-logout') as HTMLButtonElement
const userEmail = document.getElementById('user-email')!
const editorWrap = document.getElementById('editor-content')!
const emptyState = document.getElementById('empty-state')!
const tabLogin = document.getElementById('tab-login')!
const tabRegister = document.getElementById('tab-register')!
const authForm = document.getElementById('auth-form') as HTMLFormElement
const authEmail = document.getElementById('auth-email') as HTMLInputElement
const authPassword = document.getElementById('auth-password') as HTMLInputElement
const authBtn = document.getElementById('auth-btn') as HTMLButtonElement
const authError = document.getElementById('auth-error')!

let authMode: 'login' | 'register' = 'login'
let previewMode = false

// Editor
const editor = createEditor(editorWrap, async (content) => {
  editing = true
  if (!currentNote) return
  currentNote.content = content
  if (!currentNote.title && content.trim()) {
    currentNote.title = content.trim().split('\n')[0].replace(/^#\s*/, '').slice(0, 60)
    titleInput.value = currentNote.title
  }
  await saveNote(currentNote)
  trySync(currentNote)
  if (previewMode) updatePreview(content)
  refreshList()
})

// --- Preview ---
function updatePreview(content: string) {
  previewWrap.innerHTML = marked.parse(content) as string
}

function togglePreview() {
  previewMode = !previewMode
  const cm = editorWrap.querySelector('.cm-editor') as HTMLElement
  if (previewMode) {
    cm.style.display = 'none'
    previewWrap.style.display = ''
    btnPreview.textContent = 'Edit'
    if (currentNote) updatePreview(currentNote.content)
  } else {
    cm.style.display = ''
    previewWrap.style.display = 'none'
    btnPreview.textContent = 'Preview'
  }
}

btnPreview.addEventListener('click', togglePreview)

// --- Auth ---
function showAuth() {
  authPage.style.display = ''
  appEl.style.display = 'none'
  disconnectWS()
}

function showApp() {
  authPage.style.display = 'none'
  appEl.style.display = 'flex'
  const user = JSON.parse(localStorage.getItem('notezzz_user') || '{}')
  userEmail.textContent = user.email || ''
  connectWS({
    onUpdate: (note) => handleWSUpdate(note),
    onDelete: (id) => handleWSDelete(id),
    onCreate: (note) => handleWSCreate(note),
    onReconnect: () => {
      flushPendingSync()
      syncFromServer()
    },
  })
}

function showLogin() {
  authMode = 'login'
  tabLogin.className = 'auth-tab active'
  tabRegister.className = 'auth-tab'
  authBtn.textContent = 'Masuk'
  authError.textContent = ''
}

function showRegister() {
  authMode = 'register'
  tabRegister.className = 'auth-tab active'
  tabLogin.className = 'auth-tab'
  authBtn.textContent = 'Daftar'
  authError.textContent = ''
}

tabLogin.addEventListener('click', showLogin)
tabRegister.addEventListener('click', showRegister)

authForm.addEventListener('submit', async (e) => {
  e.preventDefault()
  authBtn.disabled = true
  authBtn.textContent = 'Memproses...'
  authError.textContent = ''

  try {
    if (authMode === 'login') {
      await api.login(authEmail.value, authPassword.value)
    } else {
      await api.register(authEmail.value, authPassword.value)
    }
    authEmail.value = ''
    authPassword.value = ''
    await syncFromServer()
    showApp()
    loadNotes()
  } catch (err: any) {
    authError.textContent = err.message
  } finally {
    authBtn.disabled = false
    authBtn.textContent = authMode === 'login' ? 'Masuk' : 'Daftar'
  }
})

btnLogout.addEventListener('click', async () => {
  api.logout()
  await clearAllNotes()
  notes = []
  selectedId = null
  currentNote = null
  hideEditor()
  showAuth()
})

// --- WS handlers ---
function handleWSUpdate(note: Note) {
  saveNote(note).then(() => {
    if (selectedId === note.id && !editing) {
      getNote(note.id).then(n => {
        if (n) {
          currentNote = n
          titleInput.value = n.title
          setEditorContent(editor, n)
        }
      })
    }
    refreshList()
  })
}

function handleWSDelete(id: string) {
  localDelete(id).then(() => {
    if (selectedId === id) {
      currentNote = null
      selectedId = null
      hideEditor()
    }
    refreshList()
  })
}

function handleWSCreate(note: Note) {
  saveNote(note).then(() => refreshList())
}

// --- Sync ---
let syncQueue: Note[] = []
let syncTimer: ReturnType<typeof setTimeout> | null = null
let offlineQueue: Note[] = []
let offlineSynced = new Set<string>()

function trySync(note: Note) {
  if (!api.isLoggedIn()) return
  if (!navigator.onLine) {
    offlineQueue.push(note)
    return
  }
  syncQueue.push(note)
  if (syncTimer) clearTimeout(syncTimer)
  syncTimer = setTimeout(flushSync, 2000)
}

async function flushSync() {
  const queue = [...syncQueue]
  syncQueue = []
  for (const note of queue) {
    try {
      await api.updateNote(note.id, { title: note.title, content: note.content })
    } catch {
      syncQueue.push(note)
    }
  }
}

async function flushPendingSync() {
  const all = await getAllNotes()
  offlineQueue = all.filter(n => !offlineSynced.has(n.id))
  for (const note of offlineQueue) {
    try {
      if (note.deleted) {
        await api.deleteNote(note.id)
      } else {
        try {
          await api.createNote({ id: note.id, title: note.title, content: note.content })
        } catch {
          await api.updateNote(note.id, { title: note.title, content: note.content })
        }
      }
      offlineSynced.add(note.id)
    } catch {}
  }
  offlineQueue = []
}

async function syncFromServer() {
  if (!api.isLoggedIn()) return
  try {
    const { notes: serverNotes } = await api.fetchNotes()
    const localNotes = await getAllNotes()
    const localMap = new Map(localNotes.map(n => [n.id, n]))

    for (const sn of serverNotes) {
      const local = localMap.get(sn.id)
      if (!local || local.updated_at < sn.updated_at) {
        await saveNote(sn)
      }
    }
  } catch (err) {
    console.error('sync failed:', err)
  }
}

// --- Notes ---
function showEditor() {
  emptyState.style.display = 'none'
  editorWrap.style.display = ''
}

function hideEditor() {
  emptyState.style.display = ''
  editorWrap.style.display = 'none'
}

async function selectNote(id: string) {
  editing = false
  if (previewMode) togglePreview()
  selectedId = id
  currentNote = await getNote(id) || null
  if (currentNote) {
    showEditor()
    titleInput.value = currentNote.title
    setEditorContent(editor, currentNote)
    if (window.innerWidth <= 768) showMobileEditor()
  }
  refreshList()
}

async function createNote() {
  const now = new Date().toISOString()
  const note: Note = {
    id: generateId(),
    title: '',
    content: '',
    deleted: 0,
    created_at: now,
    updated_at: now,
  }
  await saveNote(note)
  if (api.isLoggedIn()) {
    try {
      await api.createNote({ id: note.id, title: note.title, content: note.content })
    } catch {}
  }
  editing = false
  await selectNote(note.id)
  if (window.innerWidth <= 768) showMobileEditor()
  titleInput.focus()
}

async function delNote() {
  if (!currentNote) return
  await localDelete(currentNote.id)
  if (api.isLoggedIn()) {
    try { await api.deleteNote(currentNote.id) } catch {}
  }
  currentNote = null
  selectedId = null
  hideEditor()
  await loadNotes()
}

async function loadNotes() {
  notes = searchQuery ? await searchNotes(searchQuery) : await getAllNotes()
  renderNoteList(notes, selectedId, selectNote)
}

function refreshList() {
  if (searchQuery) {
    searchNotes(searchQuery).then(n => { notes = n; renderNoteList(notes, selectedId, selectNote) })
  } else {
    getAllNotes().then(n => { notes = n; renderNoteList(notes, selectedId, selectNote) })
  }
}

// Events
titleInput.addEventListener('input', () => {
  if (!currentNote) return
  currentNote.title = titleInput.value
  saveNote(currentNote)
  trySync(currentNote)
  refreshList()
})

titleInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); editor.focus?.() }
})

btnNew.addEventListener('click', createNote)
btnDelete.addEventListener('click', delNote)

// Mobile nav
const sidebar = document.querySelector('.sidebar') as HTMLElement
const mobileBack = document.getElementById('mobile-back') as HTMLButtonElement

function showMobileList() {
  sidebar.classList.add('mobile-show-list')
  sidebar.classList.remove('mobile-hide-list')
  editorWrap.classList.add('mobile-hide-editor')
  editorWrap.classList.remove('mobile-show-editor')
}

function showMobileEditor() {
  sidebar.classList.remove('mobile-show-list')
  sidebar.classList.add('mobile-hide-list')
  editorWrap.classList.remove('mobile-hide-editor')
  editorWrap.classList.add('mobile-show-editor')
}

mobileBack.addEventListener('click', showMobileList)

searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value.trim()
  loadNotes()
})

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'n') { e.preventDefault(); createNote() }
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); searchInput.focus() }
  if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); if (currentNote) { saveNote(currentNote); trySync(currentNote) } }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'F') { e.preventDefault(); searchInput.focus(); searchInput.select() }
  if ((e.ctrlKey || e.metaKey) && e.key === 'p') { e.preventDefault(); if (currentNote) togglePreview() }
})

// Online / offline
window.addEventListener('offline', () => {
  offlineBar.style.display = ''
})

window.addEventListener('online', async () => {
  offlineBar.style.display = 'none'
  await flushPendingSync()
  await syncFromServer()
  loadNotes()
})

// PWA
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js')
}

// Init
hideEditor()

if (api.isLoggedIn()) {
  syncFromServer().then(() => {
    loadNotes()
    showApp()
  })
} else {
  showAuth()
}
