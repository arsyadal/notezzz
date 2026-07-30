import type { Note } from '../types'

type WSCallback = {
  onUpdate: (note: Note) => void
  onDelete: (id: string) => void
  onCreate: (note: Note) => void
  onReconnect?: () => void
}

const API = 'http://localhost:8080'

let ws: WebSocket | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let cb: WSCallback | null = null

export function connectWS(callbacks: WSCallback) {
  cb = callbacks
  const token = localStorage.getItem('notezzz_token')
  if (!token) return

  const wsUrl = API.replace('http://', 'ws://').replace('https://', 'wss://')
  ws = new WebSocket(`${wsUrl}/ws?token=${token}`)

  ws.onopen = () => {
    cb?.onReconnect?.()
  }

  ws.onmessage = (e) => {
    try {
      const msg = JSON.parse(e.data)
      switch (msg.type) {
        case 'note:updated':
          cb?.onUpdate(msg.data)
          break
        case 'note:deleted':
          cb?.onDelete(msg.data.id)
          break
        case 'note:created':
          cb?.onCreate(msg.data)
          break
      }
    } catch {}
  }

  ws.onclose = () => {
    if (reconnectTimer) clearTimeout(reconnectTimer)
    reconnectTimer = setTimeout(() => connectWS(callbacks), 3000)
  }

  ws.onerror = () => ws?.close()
}

export function disconnectWS() {
  if (reconnectTimer) clearTimeout(reconnectTimer)
  ws?.close()
  ws = null
}
