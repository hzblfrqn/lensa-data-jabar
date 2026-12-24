package main

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"strconv"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Region struct {
	Kode int    `json:"kode"`
	Nama string `json:"nama"`
}

type DataPoint struct {
	Year  int      `json:"year"`
	Value *float64 `json:"value"` // Pointer (*float64) agar nilai NULL di SQL tetap jadi null di JSON, bukan 0
}

type IndicatorSeries struct {
	Code     string      `json:"code"`
	Name     string      `json:"name"`
	Category string      `json:"category"`
	Unit     string      `json:"unit"`
	Data     []DataPoint `json:"data"`
}

type RegionDetailResponse struct {
	Kode       int               `json:"kode"`
	Nama       string            `json:"nama"`
	Indicators []IndicatorSeries `json:"indicators"`
}

func main() {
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

	// Endpoint 2: Detail & data historis satu wilayah
	mux.HandleFunc("GET /api/regions/{kode}", func(w http.ResponseWriter, r *http.Request) {
		// 1. Ambil parameter {kode} dari URL dan ubah dari string ke int
		kodeStr := r.PathValue("kode")
		kode, err := strconv.Atoi(kodeStr)
		if err != nil {
			http.Error(w, "Kode wilayah harus berupa angka", http.StatusBadRequest)
			return
		}

		// 2. Cek apakah wilayahnya ada di tabel regions
		var region Region
		err = dbPool.QueryRow(r.Context(), "SELECT kode, nama FROM regions WHERE kode = $1", kode).Scan(&region.Kode, &region.Nama)
		if err == pgx.ErrNoRows {
			http.Error(w, "Wilayah tidak ditemukan", http.StatusNotFound)
			return
		} else if err != nil {
			http.Error(w, "Gagal mengambil detail wilayah", http.StatusInternalServerError)
			return
		}

		// 3. Ambil seluruh data indikator wilayah tersebut (JOIN tabel indicators & regional_indicators)
		query := `
			SELECT i.code, i.name, i.category, i.unit, ri.year, ri.value
			FROM regional_indicators ri
			JOIN indicators i ON ri.indicator_code = i.code
			WHERE ri.region_kode = $1
			ORDER BY i.code ASC, ri.year ASC
		`
		rows, err := dbPool.Query(r.Context(), query, kode)
		if err != nil {
			http.Error(w, "Gagal mengambil data indikator", http.StatusInternalServerError)
			return
		}
		defer rows.Close()

		// 4. Kelompokkan baris data berdasarkan kode indikator
		seriesMap := make(map[string]*IndicatorSeries)
		var orderedCodes []string

		for rows.Next() {
			var code, name, category, unit string
			var year int
			var value *float64

			if err := rows.Scan(&code, &name, &category, &unit, &year, &value); err != nil {
				http.Error(w, "Gagal membaca data indikator", http.StatusInternalServerError)
				return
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
			indicators = append(indicators, *seriesMap[code])
		}

		response := RegionDetailResponse{
			Kode:       region.Kode,
			Nama:       region.Nama,
			Indicators: indicators,
		}

		writeJSON(w, http.StatusOK, response)
	})

	log.Println("Server Go berjalan di http://localhost:8080")
	if err := http.ListenAndServe(":8080", mux); err != nil {
		log.Fatalf("Server berhenti: %v\n", err)
	}
}

// Helper agar tidak menulis ulang header JSON & CORS di setiap endpoint
func writeJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}