package handler

import (
	"log"
	"net/http"

	"notezzz/internal/middleware"
	"notezzz/internal/sync"

	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

type WSHandler struct {
	hub    *sync.Hub
	secret string
}

func NewWSHandler(hub *sync.Hub, secret string) *WSHandler {
	return &WSHandler{hub: hub, secret: secret}
}

func (h *WSHandler) Handle(w http.ResponseWriter, r *http.Request) {
	tokenStr := r.URL.Query().Get("token")
	if tokenStr == "" {
		http.Error(w, "token required", http.StatusUnauthorized)
		return
	}

	userID, _ := middleware.ParseTokenUserID(tokenStr, h.secret)
	if userID == "" {
		http.Error(w, "invalid token", http.StatusUnauthorized)
		return
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("WS upgrade error: %v", err)
		return
	}

	h.hub.Join(userID, conn)
	defer h.hub.Leave(userID, conn)

	for {
		_, _, err := conn.ReadMessage()
		if err != nil {
			break
		}
	}
}

// Used by REST handlers to extract user ID — reuses middleware
func getWSUserID(r *http.Request) string {
	return middleware.GetUserID(r)
}
