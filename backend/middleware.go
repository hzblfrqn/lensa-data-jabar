package main

import (
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

type clientLimit struct {
	count   int
	resetAt time.Time
}

// RateLimiter membatasi jumlah request per IP dalam jendela waktu tertentu
func rateLimitMiddleware(next http.Handler, maxReq int, window time.Duration) http.Handler {
	var mu sync.Mutex
	clients := make(map[string]*clientLimit)

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Lewati rate limit untuk health check
		if r.URL.Path == "/health" {
			next.ServeHTTP(w, r)
			return
		}

		ip := getClientIP(r)

		mu.Lock()
		c, exists := clients[ip]
		now := time.Now()
		if !exists || now.After(c.resetAt) {
			clients[ip] = &clientLimit{count: 1, resetAt: now.Add(window)}
			mu.Unlock()
			next.ServeHTTP(w, r)
			return
		}

		if c.count >= maxReq {
			mu.Unlock()
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Access-Control-Allow-Origin", "*")
			w.WriteHeader(http.StatusTooManyRequests)
			w.Write([]byte(`{"error":"Terlalu banyak permintaan. Coba lagi dalam 1 menit."}`))
			return
		}

		c.count++
		mu.Unlock()
		next.ServeHTTP(w, r)
	})
}

func getClientIP(r *http.Request) string {
	// Di Render/reverse proxy, IP asli user dikirim lewat header X-Forwarded-For
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		parts := strings.Split(xff, ",")
		return strings.TrimSpace(parts[0])
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}