# Lensa Data Jabar

**Lensa Data Jabar** adalah platform analitik data sosioekonomi regional untuk 27 Kabupaten dan Kota di Provinsi Jawa Barat. Aplikasi ini menyajikan data resmi Badan Pusat Statistik (BPS) secara interaktif melalui peta wilayah, grafik tren historis, perbandingan antar daerah, serta ringkasan analitik berbasis AI.

- **Live Web App:** [https://lensa-data-jabar-1.vercel.app](https://lensa-data-jabar-1.vercel.app)
- **Public REST API:** [https://lensa-data-jabar-api-1.vercel.app](https://lensa-data-jabar-api-1.vercel.app)
- **Dokumentasi API:** [https://lensa-data-jabar-1.vercel.app/docs](https://lensa-data-jabar-1.vercel.app/docs)

---

## Fitur Utama

- **Peta Interaktif Jawa Barat:** Visualisasi 27 Kabupaten/Kota berbasis GeoJSON (`d3-geo`) dengan *glassmorphic tooltip* populasi terbaru saat *hover* dan navigasi langsung ke detail wilayah.
- **Dashboard Indikator BPS:** Menampilkan tren historis dan perhitungan perubahan *Year-over-Year (YoY)* untuk indikator demografi, persentase penduduk miskin, tingkat pengangguran terbuka (TPT), dan pengeluaran per kapita disesuaikan.
- **AI Analytical Insight (Google Gemini):** Menghasilkan ringkasan analitik otomatis untuk setiap wilayah, dilengkapi *database caching* dan *rate-limiting* agar respons cepat dan hemat kuota.
- **Bandingkan Wilayah (`/compare`):** Perbandingan tren indikator antar Kabupaten/Kota secara berdampingan dalam grafik garis ganda.
- **Public REST API (`/docs`):** Endpoint JSON terbuka tanpa autentikasi untuk mengakses data terstruktur Jawa Barat.
- **Desain Flat + Neumorphic / Glassmorphic:** Antarmuka modern dengan palet warna Navy (`#0B2545`) & Emas (`#D99B26`), termasuk *easter egg* transisi logo Kujang & Lensa menjadi ASCII Art saat *hover*.

---

## Arsitektur & Tech Stack

| Layer | Teknologi |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router, Turbopack), TypeScript, Tailwind CSS, `d3-geo` |
| **Backend** | Go (Vercel Serverless Functions), Google Gemini API |
| **Database** | Neon PostgreSQL (Serverless) |
| **ETL Pipeline** | Python (`psycopg2`) untuk ingest & normalisasi dataset CSV BPS |
| **Deployment** | Vercel (Frontend & Serverless Go API) |

---

## Struktur Proyek

```text
lensa-data-jabar/
├── etl/                 # Script Python ETL untuk ingest data CSV BPS ke PostgreSQL
├── backend/             # REST API Go (Vercel Serverless Function di api/index.go)
└── frontend/            # Aplikasi Web Next.js 16 + TypeScript + Tailwind CSS
    ├── public/          # Aset logo.png & jabar.geojson (27 Kab/Kota)
    └── src/
        ├── app/         # Halaman /, /regions/[kode], /compare, /docs
        ├── components/  # JabarMap, AsciiLogo, Navbar, AiInsightCard, IndicatorChart, CompareView
        └── types/       # Definisi TypeScript (region.ts)