package sync

import (
	"encoding/json"
	"log"
	"sync"

	"github.com/gorilla/websocket"
)

type Hub struct {
	mu    sync.RWMutex
	rooms map[string]map[*websocket.Conn]bool
}

func NewHub() *Hub {
	return &Hub{
		rooms: make(map[string]map[*websocket.Conn]bool),
	}
}

func (h *Hub) Join(userID string, conn *websocket.Conn) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.rooms[userID] == nil {
		h.rooms[userID] = make(map[*websocket.Conn]bool)
	}
	h.rooms[userID][conn] = true
	log.Printf("WS join: user=%s, total=%d", userID, len(h.rooms[userID]))
}

func (h *Hub) Leave(userID string, conn *websocket.Conn) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if conns, ok := h.rooms[userID]; ok {
		delete(conns, conn)
		if len(conns) == 0 {
			delete(h.rooms, userID)
		}
	}
	log.Printf("WS leave: user=%s", userID)
}

func (h *Hub) Broadcast(userID string, event string, data interface{}) {
	h.mu.RLock()
	defer h.mu.RUnlock()

	conns, ok := h.rooms[userID]
	if !ok {
		return
	}

	msg, _ := json.Marshal(map[string]interface{}{
		"type": event,
		"data": data,
	})

	for conn := range conns {
		err := conn.WriteMessage(websocket.TextMessage, msg)
		if err != nil {
			log.Printf("WS write error: %v", err)
			conn.Close()
			delete(conns, conn)
		}
	}
}
