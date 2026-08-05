import type { Note } from '../types'
import { getClerkToken } from './clerk'

type WSCallback = {
  onUpdate: (note: Note) => void
  onDelete: (id: string) => void
  onCreate: (note: Note) => void
  onReconnect?: () => void
}

const WS_URL = `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}`

let ws: WebSocket | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let cb: WSCallback | null = null

export async function connectWS(callbacks: WSCallback) {
  cb = callbacks
  const token = await getClerkToken()
  if (!token) return

  ws = new WebSocket(`${WS_URL}/ws?token=${token}`)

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
