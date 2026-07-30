import type { Note } from './types'

export function renderNoteList(notes: Note[], selectedId: string | null, onSelect: (id: string) => void) {
  const container = document.getElementById('note-list')!
  container.innerHTML = ''

  if (notes.length === 0) {
    container.innerHTML = '<div class="empty-state" style="padding:20px;text-align:center;color:#555;font-size:13px">Catatan kosong</div>'
    return
  }

  for (const note of notes) {
    const div = document.createElement('div')
    div.className = `note-item${note.id === selectedId ? ' active' : ''}`

    const titleDiv = document.createElement('div')
    titleDiv.className = 'note-item-title'
    titleDiv.textContent = note.title || 'Tanpa judul'

    const preview = note.content.replace(/[#*`\[\]()>_-]/g, '').trim().slice(0, 60)
    const previewDiv = document.createElement('div')
    previewDiv.className = 'note-item-preview'
    previewDiv.textContent = preview || 'Kosong'

    const time = new Date(note.updated_at)
    const timeDiv = document.createElement('div')
    timeDiv.className = 'note-item-time'
    timeDiv.textContent = time.toLocaleDateString('id-ID', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

    div.appendChild(titleDiv)
    div.appendChild(previewDiv)
    div.appendChild(timeDiv)

    div.addEventListener('click', () => onSelect(note.id))
    container.appendChild(div)
  }
}
