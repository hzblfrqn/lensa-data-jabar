package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
)

// Struct untuk format request & response Gemini REST API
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

// Memanggil Gemini API dengan konteks angka tren yang sudah dihitung Go
func generateRegionInsight(ctx context.Context, detail RegionDetailResponse) (string, error) {
	apiKey := os.Getenv("GEMINI_API_KEY")
	if apiKey == "" {
		return "", fmt.Errorf("GEMINI_API_KEY belum diset di file .env")
	}

	// 1. Rangkai fakta angka terstruktur (Structured Retrieval) menjadi prompt
	var sb strings.Builder
	sb.WriteString(fmt.Sprintf("Kamu adalah analis data regional untuk platform Lensa Data Jabar.\n"))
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

	// 2. Siapkan body JSON untuk Gemini API
	reqBody := geminiRequest{
		Contents: []geminiContent{
			{Parts: []geminiPart{{Text: sb.String()}}},
		},
	}

	jsonBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", err
	}

	// 3. Kirim HTTP POST ke Gemini 3.5 Flash-Lite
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

// Memanggil Gemini API untuk menghasilkan analisis perbandingan singkat (maksimal 2 kalimat pendek)
func generateCompareInsight(ctx context.Context, regions []RegionDetailResponse) (string, error) {
	apiKey := os.Getenv("GEMINI_API_KEY")
	if apiKey == "" {
		return "", fmt.Errorf("GEMINI_API_KEY belum diset di file .env")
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
		Contents: []geminiContent{
			{Parts: []geminiPart{{Text: sb.String()}}},
		},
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