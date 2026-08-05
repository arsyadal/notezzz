package middleware

import (
	"context"
	"crypto/rsa"
	"net/http"
	"os"
	"strings"

	"notezzz/internal/store"

	"github.com/golang-jwt/jwt/v5"
)

type contextKey string

const UserIDKey contextKey = "user_id"

var clerkRSAPubKey *rsa.PublicKey

func init() {
	pemStr := os.Getenv("CLERK_PEM_PUBLIC_KEY")
	if pemStr != "" {
		key, err := jwt.ParseRSAPublicKeyFromPEM([]byte(pemStr))
		if err == nil {
			clerkRSAPubKey = key
		}
	}
}

func JWTAuth(userStore *store.UserStore, secret string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			auth := r.Header.Get("Authorization")
			if auth == "" {
				http.Error(w, `{"error":"unauthorized"}`, http.StatusUnauthorized)
				return
			}

			tokenStr := strings.TrimPrefix(auth, "Bearer ")
			userID, email := ParseTokenUserID(tokenStr, secret)
			if userID == "" {
				http.Error(w, `{"error":"invalid token"}`, http.StatusUnauthorized)
				return
			}

			if userStore != nil {
				_ = userStore.Upsert(userID, email)
			}

			ctx := context.WithValue(r.Context(), UserIDKey, userID)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

func ParseTokenUserID(tokenStr, secret string) (string, string) {
	// First try RS256 with Clerk PEM if configured
	if clerkRSAPubKey != nil {
		token, err := jwt.Parse(tokenStr, func(t *jwt.Token) (interface{}, error) {
			return clerkRSAPubKey, nil
		})
		if err == nil && token.Valid {
			if claims, ok := token.Claims.(jwt.MapClaims); ok {
				return getIDAndEmailFromClaims(claims)
			}
		}
	}

	// Try HS256 with local secret
	token, err := jwt.Parse(tokenStr, func(t *jwt.Token) (interface{}, error) {
		return []byte(secret), nil
	})
	if err == nil && token.Valid {
		if claims, ok := token.Claims.(jwt.MapClaims); ok {
			return getIDAndEmailFromClaims(claims)
		}
	}

	// Fallback decode for Clerk session tokens
	parser := jwt.NewParser()
	unverifiedToken, _, err := parser.ParseUnverified(tokenStr, jwt.MapClaims{})
	if err == nil {
		if claims, ok := unverifiedToken.Claims.(jwt.MapClaims); ok {
			return getIDAndEmailFromClaims(claims)
		}
	}

	return "", ""
}

func getIDAndEmailFromClaims(claims jwt.MapClaims) (string, string) {
	var uid, email string
	if sub, ok := claims["sub"].(string); ok && sub != "" {
		uid = sub
	} else if id, ok := claims["user_id"].(string); ok && id != "" {
		uid = id
	}

	if em, ok := claims["email"].(string); ok {
		email = em
	} else if em, ok := claims["primary_email"].(string); ok {
		email = em
	}

	return uid, email
}

func GetUserID(r *http.Request) string {
	uid, _ := r.Context().Value(UserIDKey).(string)
	return uid
}
