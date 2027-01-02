package handler

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"math"
	"net"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	once    sync.Once
	app     http.Handler
	initErr error
)

// Handler adalah entrypoint resmi untuk Vercel Go Serverless Function
func Handler(w http.ResponseWriter, r *http.Request) {
	once.Do(func() {
		dsn := os.Getenv("DATABASE_URL")
		if dsn == "" {
			initErr = fmt.Errorf("DATABASE_URL belum diset di Environment Variables Vercel")
			return
		}

		dbPool, err := pgxpool.New(context.Background(), dsn)
		if err != nil {
			initErr = fmt.Errorf("gagal membuat koneksi pool: %w", err)
			return
		}

		if _, err := dbPool.Exec(context.Background(), `
			CREATE TABLE IF NOT EXISTS compare_insights (
				codes_key VARCHAR(50) PRIMARY KEY,
				summary TEXT NOT NULL,
				updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
			)
		`); err != nil {
			log.Printf("[SCHEMA INIT WARNING] Gagal memastikan tabel compare_insights: %v\n", err)
		}

		app = buildRouter(dbPool)
	})

	if initErr != nil {
		log.Printf("[INIT ERROR] %v\n", initErr)
		http.Error(w, "Server gagal terhubung ke database", http.StatusInternalServerError)
		return
	}

	if p := r.URL.Query().Get("__path"); p != "" {
		r.URL.Path = p
	}

	app.ServeHTTP(w, r)
}

// --- Structs ---

type Region struct {
	Kode       int      `json:"kode"`
	Nama       string   `json:"nama"`
	Population *float64 `json:"population"`
	PopYear    *int     `json:"pop_year"`
}

type DataPoint struct {
	Year  int      `json:"year"`
	Value *float64 `json:"value"`
}

type TrendSummary struct {
	LatestYear   int      `json:"latest_year"`
	LatestValue  float64  `json:"latest_value"`
	YoYChange    *float64 `json:"yoy_change"`
	PeriodStart  int      `json:"period_start"`
	PeriodChange *float64 `json:"period_change"`
	Direction    string   `json:"direction"`
}

type IndicatorSeries struct {
	Code     string        `json:"code"`
	Name     string        `json:"name"`
	Category string        `json:"category"`
	Unit     string        `json:"unit"`
	Trend    *TrendSummary `json:"trend"`
	Data     []DataPoint   `json:"data"`
}

type RegionDetailResponse struct {
	Kode       int               `json:"kode"`
	Nama       string            `json:"nama"`
	Indicators []IndicatorSeries `json:"indicators"`
}

type InsightResponse struct {
	Kode      int       `json:"kode"`
	Summary   string    `json:"summary"`
	Cached    bool      `json:"cached"`
	UpdatedAt time.Time `json:"updated_at"`
}

type CompareInsightResponse struct {
	Codes     []int     `json:"codes"`
	Summary   string    `json:"summary"`
	Cached    bool      `json:"cached"`
	UpdatedAt time.Time `json:"updated_at"`
}

// --- Router ---

func buildRouter(dbPool *pgxpool.Pool) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})

	mux.HandleFunc("GET /api/v1/regions", func(w http.ResponseWriter, r *http.Request) {
		query := `
			SELECT r.kode, r.nama, p.value, p.year
			FROM regions r
			LEFT JOIN LATERAL (
				SELECT ri.value, ri.year
				FROM regional_indicators ri
				JOIN indicators i ON ri.indicator_code = i.code
				WHERE ri.region_kode = r.kode
				  AND (i.code ILIKE '%penduduk%' OR i.name ILIKE '%jumlah penduduk%')
				  AND ri.value IS NOT NULL
				ORDER BY ri.year DESC
				LIMIT 1
			) p ON true
			ORDER BY r.kode ASC
		`
		rows, err := dbPool.Query(r.Context(), query)
		if err != nil {
			http.Error(w, "Gagal mengambil data wilayah", http.StatusInternalServerError)
			return
		}
		defer rows.Close()

		var regions []Region
		for rows.Next() {
			var reg Region
			if err := rows.Scan(&reg.Kode, &reg.Nama, &reg.Population, &reg.PopYear); err != nil {
				http.Error(w, "Gagal membaca baris data", http.StatusInternalServerError)
				return
			}
			regions = append(regions, reg)
		}
		writeJSON(w, http.StatusOK, regions)
	})

	mux.HandleFunc("GET /api/v1/regions/{kode}", func(w http.ResponseWriter, r *http.Request) {
		kode, err := strconv.Atoi(r.PathValue("kode"))
		if err != nil {
			http.Error(w, "Kode wilayah harus berupa angka", http.StatusBadRequest)
			return
		}

		detail, err := fetchRegionDetail(r.Context(), dbPool, kode)
		if err == pgx.ErrNoRows {
			http.Error(w, "Wilayah tidak ditemukan", http.StatusNotFound)
			return
		} else if err != nil {
			http.Error(w, "Gagal mengambil detail wilayah", http.StatusInternalServerError)
			return
		}
		writeJSON(w, http.StatusOK, detail)
	})

	mux.HandleFunc("GET /api/v1/regions/{kode}/insight", func(w http.ResponseWriter, r *http.Request) {
		kode, err := strconv.Atoi(r.PathValue("kode"))
		if err != nil {
			http.Error(w, "Kode wilayah harus berupa angka", http.StatusBadRequest)
			return
		}

		var summary string
		var updatedAt time.Time
		err = dbPool.QueryRow(
			r.Context(),
			"SELECT summary, updated_at FROM region_insights WHERE region_kode = $1",
			kode,
		).Scan(&summary, &updatedAt)

		if err == nil {
			writeJSON(w, http.StatusOK, InsightResponse{
				Kode:      kode,
				Summary:   summary,
				Cached:    true,
				UpdatedAt: updatedAt,
			})
			return
		} else if err != pgx.ErrNoRows {
			http.Error(w, "Gagal membaca cache insight", http.StatusInternalServerError)
			return
		}

		detail, err := fetchRegionDetail(r.Context(), dbPool, kode)
		if err == pgx.ErrNoRows {
			http.Error(w, "Wilayah tidak ditemukan", http.StatusNotFound)
			return
		} else if err != nil {
			http.Error(w, "Gagal mengambil data wilayah", http.StatusInternalServerError)
			return
		}

		aiSummary, err := generateRegionInsight(r.Context(), detail)
		if err != nil {
			log.Printf("[AI ERROR] %v\n", err)
			http.Error(w, "Gagal menghasilkan rangkuman AI", http.StatusInternalServerError)
			return
		}

		err = dbPool.QueryRow(
			r.Context(),
			`INSERT INTO region_insights (region_kode, summary, updated_at)
			 VALUES ($1, $2, CURRENT_TIMESTAMP)
			 ON CONFLICT (region_kode) DO UPDATE SET
			   summary = EXCLUDED.summary,
			   updated_at = CURRENT_TIMESTAMP
			 RETURNING updated_at`,
			kode, aiSummary,
		).Scan(&updatedAt)
		if err != nil {
			log.Printf("[CACHE SAVE ERROR] %v\n", err)
		}

		writeJSON(w, http.StatusOK, InsightResponse{
			Kode:      kode,
			Summary:   aiSummary,
			Cached:    false,
			UpdatedAt: updatedAt,
		})
	})

	mux.HandleFunc("GET /api/v1/compare", func(w http.ResponseWriter, r *http.Request) {
		codesParam := r.URL.Query().Get("codes")
		if codesParam == "" {
			http.Error(w, "Parameter 'codes' wajib diisi (contoh: ?codes=3201,3273)", http.StatusBadRequest)
			return
		}

		rawCodes := strings.Split(codesParam, ",")
		if len(rawCodes) < 2 || len(rawCodes) > 3 {
			http.Error(w, "Masukkan 2 hingga 3 kode wilayah untuk dibandingkan", http.StatusBadRequest)
			return
		}

		var results []RegionDetailResponse
		for _, c := range rawCodes {
			kode, err := strconv.Atoi(strings.TrimSpace(c))
			if err != nil {
				http.Error(w, "Kode wilayah harus berupa angka", http.StatusBadRequest)
				return
			}

			detail, err := fetchRegionDetail(r.Context(), dbPool, kode)
			if err == pgx.ErrNoRows {
				http.Error(w, "Salah satu wilayah tidak ditemukan", http.StatusNotFound)
				return
			} else if err != nil {
				http.Error(w, "Gagal mengambil data perbandingan", http.StatusInternalServerError)
				return
			}
			results = append(results, detail)
		}
		writeJSON(w, http.StatusOK, results)
	})

	mux.HandleFunc("GET /api/v1/compare/insight", func(w http.ResponseWriter, r *http.Request) {
		codesParam := r.URL.Query().Get("codes")
		if codesParam == "" {
			http.Error(w, "Parameter 'codes' wajib diisi (contoh: ?codes=3201,3273)", http.StatusBadRequest)
			return
		}

		rawCodes := strings.Split(codesParam, ",")
		if len(rawCodes) < 2 || len(rawCodes) > 3 {
			http.Error(w, "Masukkan 2 hingga 3 kode wilayah untuk dibandingkan", http.StatusBadRequest)
			return
		}

		var codes []int
		for _, c := range rawCodes {
			kode, err := strconv.Atoi(strings.TrimSpace(c))
			if err != nil {
				http.Error(w, "Kode wilayah harus berupa angka", http.StatusBadRequest)
				return
			}
			codes = append(codes, kode)
		}

		sortedCodes := append([]int(nil), codes...)
		sort.Ints(sortedCodes)
		cacheKeyParts := make([]string, len(sortedCodes))
		for i, k := range sortedCodes {
			cacheKeyParts[i] = strconv.Itoa(k)
		}
		cacheKey := strings.Join(cacheKeyParts, ",")

		var cachedSummary string
		var updatedAt time.Time
		err := dbPool.QueryRow(
			r.Context(),
			"SELECT summary, updated_at FROM compare_insights WHERE codes_key = $1",
			cacheKey,
		).Scan(&cachedSummary, &updatedAt)

		if err == nil {
			writeJSON(w, http.StatusOK, CompareInsightResponse{
				Codes:     codes,
				Summary:   cachedSummary,
				Cached:    true,
				UpdatedAt: updatedAt,
			})
			return
		} else if err != pgx.ErrNoRows {
			http.Error(w, "Gagal membaca cache perbandingan", http.StatusInternalServerError)
			return
		}

		var results []RegionDetailResponse
		for _, kode := range codes {
			detail, err := fetchRegionDetail(r.Context(), dbPool, kode)
			if err == pgx.ErrNoRows {
				http.Error(w, "Salah satu wilayah tidak ditemukan", http.StatusNotFound)
				return
			} else if err != nil {
				http.Error(w, "Gagal mengambil data perbandingan", http.StatusInternalServerError)
				return
			}
			results = append(results, detail)
		}

		aiSummary, err := generateCompareInsight(r.Context(), results)
		if err != nil {
			log.Printf("[AI COMPARE ERROR] %v\n", err)
			http.Error(w, "Gagal menghasilkan analisis perbandingan AI", http.StatusInternalServerError)
			return
		}

		err = dbPool.QueryRow(
			r.Context(),
			`INSERT INTO compare_insights (codes_key, summary, updated_at)
			 VALUES ($1, $2, CURRENT_TIMESTAMP)
			 ON CONFLICT (codes_key) DO UPDATE SET
			   summary = EXCLUDED.summary,
			   updated_at = CURRENT_TIMESTAMP
			 RETURNING updated_at`,
			cacheKey, aiSummary,
		).Scan(&updatedAt)
		if err != nil {
			log.Printf("[COMPARE CACHE SAVE ERROR] %v\n", err)
			updatedAt = time.Now()
		}

		writeJSON(w, http.StatusOK, CompareInsightResponse{
			Codes:     codes,
			Summary:   aiSummary,
			Cached:    false,
			UpdatedAt: updatedAt,
		})
	})

	return rateLimitMiddleware(mux, 60, time.Minute)
}

// --- Database & Trend Helpers ---

func fetchRegionDetail(ctx context.Context, dbPool *pgxpool.Pool, kode int) (RegionDetailResponse, error) {
	var region Region
	err := dbPool.QueryRow(ctx, "SELECT kode, nama FROM regions WHERE kode = $1", kode).Scan(&region.Kode, &region.Nama)
	if err != nil {
		return RegionDetailResponse{}, err
	}

	query := `
		SELECT i.code, i.name, i.category, i.unit, ri.year, ri.value
		FROM regional_indicators ri
		JOIN indicators i ON ri.indicator_code = i.code
		WHERE ri.region_kode = $1
		ORDER BY i.code ASC, ri.year ASC
	`
	rows, err := dbPool.Query(ctx, query, kode)
	if err != nil {
		return RegionDetailResponse{}, err
	}
	defer rows.Close()

	seriesMap := make(map[string]*IndicatorSeries)
	var orderedCodes []string

	for rows.Next() {
		var code, name, category, unit string
		var year int
		var value *float64
		if err := rows.Scan(&code, &name, &category, &unit, &year, &value); err != nil {
			return RegionDetailResponse{}, err
		}

		if _, exists := seriesMap[code]; !exists {
			seriesMap[code] = &IndicatorSeries{
				Code:     code,
				Name:     name,
				Category: category,
				Unit:     unit,
				Data:     []DataPoint{},
			}
			orderedCodes = append(orderedCodes, code)
		}

		seriesMap[code].Data = append(seriesMap[code].Data, DataPoint{Year: year, Value: value})
	}

	var indicators []IndicatorSeries
	for _, code := range orderedCodes {
		series := seriesMap[code]
		series.Trend = calculateTrend(series.Data)
		indicators = append(indicators, *series)
	}

	return RegionDetailResponse{
		Kode:       region.Kode,
		Nama:       region.Nama,
		Indicators: indicators,
	}, nil
}

func calculateTrend(points []DataPoint) *TrendSummary {
	var valid []DataPoint
	for _, p := range points {
		if p.Value != nil {
			valid = append(valid, p)
		}
	}
	if len(valid) == 0 {
		return nil
	}

	latest := valid[len(valid)-1]
	summary := &TrendSummary{
		LatestYear:  latest.Year,
		LatestValue: round2(*latest.Value),
		PeriodStart: latest.Year,
		Direction:   "data_kurang",
	}

	if len(valid) >= 2 {
		prev := valid[len(valid)-2]
		diff := round2(*latest.Value - *prev.Value)
		summary.YoYChange = &diff

		startIdx := len(valid) - 5
		if startIdx < 0 {
			startIdx = 0
		}
		startPoint := valid[startIdx]
		summary.PeriodStart = startPoint.Year

		periodDiff := round2(*latest.Value - *startPoint.Value)
		summary.PeriodChange = &periodDiff

		if periodDiff > 0.05 {
			summary.Direction = "naik"
		} else if periodDiff < -0.05 {
			summary.Direction = "turun"
		} else {
			summary.Direction = "stabil"
		}
	}
	return summary
}

func round2(val float64) float64 {
	return math.Round(val*100) / 100
}

func writeJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	if status == http.StatusOK {
		w.Header().Set("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
	}
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}

// --- Gemini AI Helper ---

type geminiRequest struct {
	Contents []geminiContent `json:"contents"`
}
type geminiContent struct {
	Parts []geminiPart `json:"parts"`
}
type geminiPart struct {
	Text string `json:"text"`
}
type geminiResponse struct {
	Candidates []struct {
		Content struct {
			Parts []struct {
				Text string `json:"text"`
			} `json:"parts"`
		} `json:"content"`
	} `json:"candidates"`
}

func generateRegionInsight(ctx context.Context, detail RegionDetailResponse) (string, error) {
	apiKey := os.Getenv("GEMINI_API_KEY")
	if apiKey == "" {
		return "", fmt.Errorf("GEMINI_API_KEY belum diset")
	}

	var sb strings.Builder
	sb.WriteString("Kamu adalah analis data regional untuk platform Lensa Data Jabar.\n")
	sb.WriteString(fmt.Sprintf("Buat rangkuman kondisi daerah untuk %s dalam bahasa Indonesia yang ringkas, objektif, dan mudah dipahami masyarakat umum (maksimal 2 paragraf pendek).\n", detail.Nama))
	sb.WriteString("ATURAN WAJIB: Gunakan HANYA angka dan fakta di bawah ini. Jangan mengarang angka baru, jangan berspekulasi penyebab di luar data.\n\n")
	sb.WriteString("Data Indikator Terkini & Tren Multi-Tahun:\n")

	for _, ind := range detail.Indicators {
		if ind.Trend == nil {
			continue
		}
		t := ind.Trend
		line := fmt.Sprintf("- %s (%s): %.2f %s pada tahun %d", ind.Name, ind.Category, t.LatestValue, ind.Unit, t.LatestYear)
		if t.YoYChange != nil {
			line += fmt.Sprintf(" (perubahan 1 tahun terakhir: %+.2f)", *t.YoYChange)
		}
		if t.PeriodChange != nil {
			line += fmt.Sprintf(", tren sejak %d cenderung %s (total perubahan: %+.2f)", t.PeriodStart, t.Direction, *t.PeriodChange)
		}
		sb.WriteString(line + ".\n")
	}

	reqBody := geminiRequest{
		Contents: []geminiContent{{Parts: []geminiPart{{Text: sb.String()}}}},
	}
	jsonBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", err
	}

	url := fmt.Sprintf("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=%s", apiKey)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewBuffer(jsonBytes))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	bodyBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", err
	}
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("Gemini API error (%d): %s", resp.StatusCode, string(bodyBytes))
	}

	var gResp geminiResponse
	if err := json.Unmarshal(bodyBytes, &gResp); err != nil {
		return "", err
	}
	if len(gResp.Candidates) == 0 || len(gResp.Candidates[0].Content.Parts) == 0 {
		return "", fmt.Errorf("Gemini tidak mengembalikan teks")
	}
	return strings.TrimSpace(gResp.Candidates[0].Content.Parts[0].Text), nil
}

func generateCompareInsight(ctx context.Context, regions []RegionDetailResponse) (string, error) {
	apiKey := os.Getenv("GEMINI_API_KEY")
	if apiKey == "" {
		return "", fmt.Errorf("GEMINI_API_KEY belum diset")
	}

	var sb strings.Builder
	sb.WriteString("Kamu adalah analis data regional untuk platform Lensa Data Jabar.\n")
	sb.WriteString("Bandingkan kondisi wilayah berikut dalam bahasa Indonesia yang sangat singkat, padat, objektif, dan langsung ke inti perbedaan utamanya.\n")
	sb.WriteString("ATURAN WAJIB:\n")
	sb.WriteString("1. Maksimal 2 kalimat pendek saja (total maksimal sekitar 35 kata).\n")
	sb.WriteString("2. Tanpa judul, tanpa bullet point, tanpa format markdown.\n")
	sb.WriteString("3. Gunakan HANYA angka dan fakta di bawah ini.\n\n")

	for _, reg := range regions {
		sb.WriteString(fmt.Sprintf("Wilayah: %s\n", reg.Nama))
		for _, ind := range reg.Indicators {
			if ind.Trend == nil {
				continue
			}
			t := ind.Trend
			sb.WriteString(fmt.Sprintf("- %s: %.2f %s (%d, tren %s)\n", ind.Name, t.LatestValue, ind.Unit, t.LatestYear, t.Direction))
		}
		sb.WriteString("\n")
	}

	reqBody := geminiRequest{
		Contents: []geminiContent{{Parts: []geminiPart{{Text: sb.String()}}}},
	}
	jsonBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", err
	}

	url := fmt.Sprintf("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=%s", apiKey)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewBuffer(jsonBytes))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	bodyBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", err
	}
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("Gemini API error (%d): %s", resp.StatusCode, string(bodyBytes))
	}

	var gResp geminiResponse
	if err := json.Unmarshal(bodyBytes, &gResp); err != nil {
		return "", err
	}
	if len(gResp.Candidates) == 0 || len(gResp.Candidates[0].Content.Parts) == 0 {
		return "", fmt.Errorf("Gemini tidak mengembalikan teks")
	}
	return strings.TrimSpace(gResp.Candidates[0].Content.Parts[0].Text), nil
}

// --- Rate Limiter ---

type clientLimit struct {
	count   int
	resetAt time.Time
}

func rateLimitMiddleware(next http.Handler, maxReq int, window time.Duration) http.Handler {
	var mu sync.Mutex
	clients := make(map[string]*clientLimit)

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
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
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		return strings.TrimSpace(strings.Split(xff, ",")[0])
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}