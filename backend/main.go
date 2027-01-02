package main

import (
	"context"
	"os"
	"encoding/json"
	"log"
	"math"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
)

type Region struct {
	Kode int    `json:"kode"`
	Nama string `json:"nama"`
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

func main() {
	_ = godotenv.Load()

	// Baca DATABASE_URL dari environment, fallback ke Docker lokal jika kosong
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = "postgres://admin:password123@127.0.0.1:5433/lensa_jabar"
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	dbPool, err := pgxpool.New(context.Background(), dsn)
	if err != nil {
		log.Fatalf("Gagal membuat koneksi pool ke database: %v\n", err)
	}
	defer dbPool.Close()

	if err := dbPool.Ping(context.Background()); err != nil {
		log.Fatalf("Database tidak merespons: %v\n", err)
	}
	log.Println("Berhasil terhubung ke PostgreSQL!")

	if _, err := dbPool.Exec(context.Background(), `
		CREATE TABLE IF NOT EXISTS compare_insights (
			codes_key VARCHAR(50) PRIMARY KEY,
			summary TEXT NOT NULL,
			updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
		)
	`); err != nil {
		log.Printf("[SCHEMA INIT WARNING] Gagal memastikan tabel compare_insights: %v\n", err)
	}

	mux := http.NewServeMux()

	// Health check untuk Render / monitoring
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})

	// Endpoint 1: Daftar semua wilayah
	mux.HandleFunc("GET /api/v1/regions", func(w http.ResponseWriter, r *http.Request) {
		rows, err := dbPool.Query(r.Context(), "SELECT kode, nama FROM regions ORDER BY kode ASC")
		if err != nil {
			http.Error(w, "Gagal mengambil data wilayah", http.StatusInternalServerError)
			return
		}
		defer rows.Close()

		var regions []Region
		for rows.Next() {
			var reg Region
			if err := rows.Scan(&reg.Kode, &reg.Nama); err != nil {
				http.Error(w, "Gagal membaca baris data", http.StatusInternalServerError)
				return
			}
			regions = append(regions, reg)
		}

		writeJSON(w, http.StatusOK, regions)
	})

	// Endpoint 2: Detail, tren multi-tahun, & data historis satu wilayah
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

	// Endpoint 3: Rangkuman AI dengan Caching di PostgreSQL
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

	// Endpoint 4: Bandingkan 2-3 wilayah sekaligus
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

	// Endpoint 5: Analisis AI singkat (maks 2 kalimat) untuk perbandingan wilayah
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

	// Pasang Rate Limiter: maks 60 request per menit per IP
	handler := rateLimitMiddleware(mux, 60, time.Minute)

	log.Printf("Server Go berjalan di http://localhost:%s\n", port)
	if err := http.ListenAndServe(":"+port, handler); err != nil {
		log.Fatalf("Server berhenti: %v\n", err)
	}
}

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

		seriesMap[code].Data = append(seriesMap[code].Data, DataPoint{
			Year:  year,
			Value: value,
		})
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