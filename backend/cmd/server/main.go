package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"notezzz/internal/handler"
	"notezzz/internal/middleware"
	"notezzz/internal/store"
	"notezzz/internal/sync"

	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
)

func main() {
	port := getEnv("PORT", "8080")
	jwtSecret := getEnv("JWT_SECRET", "notezzz-dev-secret-change-in-production")
	dbPath := getEnv("DATABASE_PATH", "data/notezzz.db")

	os.MkdirAll("data", 0755)

	db := store.NewDB(dbPath)
	noteStore := store.NewNoteStore(db)
	userStore := store.NewUserStore(db)
	hub := sync.NewHub()

	authHandler := handler.NewAuthHandler(userStore, jwtSecret)
	noteHandler := handler.NewNoteHandler(noteStore, hub)
	wsHandler := handler.NewWSHandler(hub, jwtSecret)

	r := chi.NewRouter()
	r.Use(chimw.Logger)
	r.Use(chimw.Recoverer)
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   []string{"*"},
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Authorization", "Content-Type"},
		AllowCredentials: true,
	}))

	r.Route("/api/auth", func(r chi.Router) {
		r.Post("/register", authHandler.Register)
		r.Post("/login", authHandler.Login)
	})

	r.Route("/api/notes", func(r chi.Router) {
		r.Use(middleware.JWTAuth(userStore, jwtSecret))
		r.Get("/", noteHandler.List)
		r.Post("/", noteHandler.Create)
		r.Put("/{id}", noteHandler.Update)
		r.Delete("/{id}", noteHandler.Delete)
	})

	r.Get("/ws", wsHandler.Handle)

	go func() {
		for {
			time.Sleep(1 * time.Hour)
			if n, err := noteStore.PurgeOld(30); err != nil {
				log.Printf("Purge error: %v", err)
			} else if n > 0 {
				log.Printf("Purged %d old notes", n)
			}
		}
	}()

	addr := ":" + port
	log.Printf("Notezzz server starting on %s", addr)
	log.Fatal(http.ListenAndServe(addr, r))
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
