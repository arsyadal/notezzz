import { EditorView, basicSetup } from 'codemirror'
import { markdown } from '@codemirror/lang-markdown'
import { oneDark } from '@codemirror/theme-one-dark'
import type { Note } from './types'

export type SaveCallback = (content: string) => void

export function createEditor(parent: HTMLElement, onSave: SaveCallback): EditorView {
  let saveTimer: ReturnType<typeof setTimeout> | null = null

  const view = new EditorView({
    doc: '',
    extensions: [
      basicSetup,
      markdown(),
      oneDark,
      EditorView.updateListener.of(update => {
        if (update.docChanged) {
          if (saveTimer) clearTimeout(saveTimer)
          saveTimer = setTimeout(() => {
            onSave(view.state.doc.toString())
          }, 1500)
        }
      }),
    ],
    parent,
  })

  return view
}

export function setEditorContent(view: EditorView, note: Note) {
  view.dispatch({
    changes: {
      from: 0,
      to: view.state.doc.length,
      insert: note.content,
    },
  })
}

export function clearEditor(view: EditorView) {
  view.dispatch({
    changes: {
      from: 0,
      to: view.state.doc.length,
      insert: '',
    },
  })
}
