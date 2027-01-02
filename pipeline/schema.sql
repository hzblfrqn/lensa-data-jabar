-- 1. Tabel Master Wilayah (27 Kota/Kabupaten)
CREATE TABLE IF NOT EXISTS regions (
    kode INT PRIMARY KEY,
    nama VARCHAR(100) NOT NULL
);

-- 2. Tabel Master Indikator (Metadata)
CREATE TABLE IF NOT EXISTS indicators (
    code VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    unit VARCHAR(50) NOT NULL
);

-- 3. Tabel Fakta Data Tahunan
CREATE TABLE IF NOT EXISTS regional_indicators (
    id SERIAL PRIMARY KEY,
    region_kode INT NOT NULL REFERENCES regions(kode) ON DELETE CASCADE,
    indicator_code VARCHAR(50) NOT NULL REFERENCES indicators(code) ON DELETE CASCADE,
    year INT NOT NULL,
    value DOUBLE PRECISION,
    --mencegah data duplikat
    UNIQUE (region_kode, indicator_code, year)
);

-- 4. Tabel Cache Ringkasan AI per Wilayah
CREATE TABLE IF NOT EXISTS region_insights (
    region_kode INT PRIMARY KEY REFERENCES regions(kode) ON DELETE CASCADE,
    summary TEXT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Tabel Cache Ringkasan AI Perbandingan Wilayah
CREATE TABLE IF NOT EXISTS compare_insights (
    codes_key VARCHAR(50) PRIMARY KEY,
    summary TEXT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Tabel Cache Rangkuman AI per Wilayah
CREATE TABLE IF NOT EXISTS region_insights (
    region_kode INT PRIMARY KEY REFERENCES regions(kode) ON DELETE CASCADE,
    summary TEXT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);