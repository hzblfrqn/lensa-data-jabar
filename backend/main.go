package main

import (
	"context"
	"encoding/json"
	"log"
	"math"
	"net/http"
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

func main() {
	// Muat file .env jika ada (di production nanti env var diset langsung oleh platform)
	_ = godotenv.Load()

	dsn := "postgres://admin:password123@127.0.0.1:5433/lensa_jabar"
	dbPool, err := pgxpool.New(context.Background(), dsn)
	if err != nil {
		log.Fatalf("Gagal membuat koneksi pool ke database: %v\n", err)
	}
	defer dbPool.Close()

	if err := dbPool.Ping(context.Background()); err != nil {
		log.Fatalf("Database tidak merespons: %v\n", err)
	}
	log.Println("Berhasil terhubung ke PostgreSQL!")

	mux := http.NewServeMux()

	// Endpoint 1: Daftar semua wilayah
	mux.HandleFunc("GET /api/regions", func(w http.ResponseWriter, r *http.Request) {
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
	mux.HandleFunc("GET /api/regions/{kode}", func(w http.ResponseWriter, r *http.Request) {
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
	mux.HandleFunc("GET /api/regions/{kode}/insight", func(w http.ResponseWriter, r *http.Request) {
		kode, err := strconv.Atoi(r.PathValue("kode"))
		if err != nil {
			http.Error(w, "Kode wilayah harus berupa angka", http.StatusBadRequest)
			return
		}

		// 1. Cek cache di tabel region_insights terlebih dahulu
		var summary string
		var updatedAt time.Time
		err = dbPool.QueryRow(
			r.Context(),
			"SELECT summary, updated_at FROM region_insights WHERE region_kode = $1",
			kode,
		).Scan(&summary, &updatedAt)

		if err == nil {
			// Cache HIT: langsung kembalikan dari database (instan & Rp 0)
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

		// 2. Cache MISS: ambil data tren wilayah dari database
		detail, err := fetchRegionDetail(r.Context(), dbPool, kode)
		if err == pgx.ErrNoRows {
			http.Error(w, "Wilayah tidak ditemukan", http.StatusNotFound)
			return
		} else if err != nil {
			http.Error(w, "Gagal mengambil data wilayah", http.StatusInternalServerError)
			return
		}

		// 3. Panggil Gemini API untuk membuat narasi
		aiSummary, err := generateRegionInsight(r.Context(), detail)
		if err != nil {
			log.Printf("[AI ERROR] %v\n", err)
			http.Error(w, "Gagal menghasilkan rangkuman AI", http.StatusInternalServerError)
			return
		}

		// 4. Simpan ke tabel region_insights agar request berikutnya langsung Cache HIT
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

	// Endpoint 4: Bandingkan 2-3 wilayah sekaligus (?codes=3201,3273)
	mux.HandleFunc("GET /api/compare", func(w http.ResponseWriter, r *http.Request) {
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

	log.Println("Server Go berjalan di http://localhost:8080")
	if err := http.ListenAndServe(":8080", mux); err != nil {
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
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}