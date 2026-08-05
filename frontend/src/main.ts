import './style.css'
import type { Note } from './types'
import { getAllNotes, getNote, saveNote, deleteNote as localDelete, searchNotes, clearAllNotes } from './db'
import { createEditor, setEditorContent } from './editor'
import { renderNoteList } from './sidebar'
import * as api from './lib/api'
import { connectWS, disconnectWS } from './lib/ws'
import { getClerk, loginWithGoogle, loginWithGitHub, logoutClerk } from './lib/clerk'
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
const btnSettings = document.getElementById('btn-settings') as HTMLButtonElement
const btnSettingsClose = document.getElementById('btn-settings-close') as HTMLButtonElement
const settingsModal = document.getElementById('settings-modal')!
const userEmail = document.getElementById('user-email')!
const editorWrap = document.getElementById('editor-content')!
const emptyState = document.getElementById('empty-state')!
const btnGoogleLogin = document.getElementById('btn-google-login') as HTMLButtonElement
const btnGithubLogin = document.getElementById('btn-github-login') as HTMLButtonElement

const themeBtns = document.querySelectorAll('.theme-btn') as NodeListOf<HTMLButtonElement>
const btnExportJson = document.getElementById('btn-export-json') as HTMLButtonElement
const btnExportMd = document.getElementById('btn-export-md') as HTMLButtonElement
const btnExportActive = document.getElementById('btn-export-active') as HTMLButtonElement
const statTotalNotes = document.getElementById('stat-total-notes')!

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

async function showApp() {
  authPage.style.display = 'none'
  appEl.style.display = 'flex'
  
  const clerk = await getClerk()
  if (clerk?.user) {
    userEmail.textContent = clerk.user.primaryEmailAddress?.emailAddress || ''
  } else {
    const user = JSON.parse(localStorage.getItem('notezzz_user') || '{}')
    userEmail.textContent = user.email || ''
  }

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

btnGithubLogin?.addEventListener('click', () => {
  loginWithGitHub()
})

btnGoogleLogin?.addEventListener('click', () => {
  loginWithGoogle()
})

btnLogout.addEventListener('click', async () => {
  await logoutClerk()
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

// --- Theme & Settings Modal ---
function applyTheme(theme: 'dark' | 'light' | 'system') {
  localStorage.setItem('notezzz_theme', theme)
  let effectiveTheme = theme
  if (theme === 'system') {
    effectiveTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  if (effectiveTheme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light')
  } else {
    document.documentElement.removeAttribute('data-theme')
  }
  themeBtns.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === theme)
  })
}

function initTheme() {
  const savedTheme = (localStorage.getItem('notezzz_theme') as 'dark' | 'light' | 'system') || 'dark'
  applyTheme(savedTheme)
}

themeBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const theme = btn.dataset.theme as 'dark' | 'light' | 'system'
    if (theme) applyTheme(theme)
  })
})

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  const savedTheme = localStorage.getItem('notezzz_theme')
  if (savedTheme === 'system') applyTheme('system')
})

async function openSettings() {
  const allNotes = await getAllNotes()
  const activeCount = allNotes.filter(n => !n.deleted).length
  statTotalNotes.textContent = activeCount.toString()
  settingsModal.style.display = 'flex'
}

function closeSettings() {
  settingsModal.style.display = 'none'
}

btnSettings.addEventListener('click', openSettings)
btnSettingsClose.addEventListener('click', closeSettings)
settingsModal.addEventListener('click', (e) => {
  if (e.target === settingsModal) closeSettings()
})

// --- Export Functions ---
function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

btnExportJson.addEventListener('click', async () => {
  const allNotes = await getAllNotes()
  const activeNotes = allNotes.filter(n => !n.deleted)
  const dateStr = new Date().toISOString().slice(0, 10)
  downloadFile(JSON.stringify(activeNotes, null, 2), `notezzz-backup-${dateStr}.json`, 'application/json')
})

btnExportMd.addEventListener('click', async () => {
  const allNotes = await getAllNotes()
  const activeNotes = allNotes.filter(n => !n.deleted)
  const dateStr = new Date().toISOString().slice(0, 10)
  const content = activeNotes.map(n => `# ${n.title || 'Tanpa Judul'}\n\n${n.content}`).join('\n\n---\n\n')
  downloadFile(content, `notezzz-all-notes-${dateStr}.md`, 'text/markdown')
})

btnExportActive.addEventListener('click', () => {
  if (!currentNote) return alert('Pilih catatan yang ingin diekspor terlebih dahulu')
  const filename = (currentNote.title || 'catatan').replace(/[^a-z0-9_-]/gi, '_').toLowerCase()
  downloadFile(currentNote.content, `${filename}.md`, 'text/markdown')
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
async function initApp() {
  initTheme()
  hideEditor()

  const clerk = await getClerk()
  if (clerk?.user) {
    await syncFromServer()
    await loadNotes()
    await showApp()
  } else if (api.isLoggedIn()) {
    await syncFromServer()
    await loadNotes()
    await showApp()
  } else {
    showAuth()
  }
}

initApp()
