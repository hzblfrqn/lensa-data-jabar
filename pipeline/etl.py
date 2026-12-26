import os
import pandas as pd
import psycopg2
from psycopg2.extras import execute_values

# Konfigurasi koneksi ke Docker PostgreSQL
DB_CONFIG = {
    "host": "localhost",
    "port": "5433",
    "dbname": "lensa_jabar",
    "user": "admin",
    "password": "password123",
}

# Daftar metadata 4 dataset yang akan diproses
DATASETS = [
    {
        "file": "bps_jumlah_penduduk_berdasarkan_kabupatenkota_data_20102025.csv",
        "code": "population",
        "name": "Jumlah Penduduk",
        "category": "Demografi",
        "unit": "Ribu Orang",
        "value_col": "jumlah_penduduk",
    },
    {
        "file": "bps_persentase_penduduk_miskin_brdsrkn_kabupatenkota_data_20102025.csv",
        "code": "poverty",
        "name": "Persentase Penduduk Miskin",
        "category": "Kemiskinan",
        "unit": "Persen",
        "value_col": "persentase_penduduk_miskin",
    },
    {
        "file": "bps_tingkat_pengangguran_terbuka_kabupatenkota_data_20072024.csv",
        "code": "unemployment",
        "name": "Tingkat Pengangguran Terbuka",
        "category": "Ketenagakerjaan",
        "unit": "Persen",
        "value_col": "tingkat_pengangguran_terbuka",
    },
    {
        "file": "bps_pengeluaran_per_kapita_disesuaikan_kabupatenkota_data_20102024.csv",
        "code": "expenditure",
        "name": "Pengeluaran Per Kapita Disesuaikan",
        "category": "Ekonomi",
        "unit": "Ribu Rupiah/Orang/Tahun",
        "value_col": "pengeluaran_per_kapita",
    },
]

RAW_DATA_DIR = os.path.join("..", "data", "raw")


def run_etl():
    db_url = os.getenv("DATABASE_URL")
    if db_url:
        conn = psycopg2.connect(db_url)
    else:
        conn = psycopg2.connect(
            host="127.0.0.1",
            port="5433",
            dbname="lensa_jabar",
            user="admin",
            password="password123",
    )
    cur = conn.cursor()

    try:
        all_regions = {}
        indicator_rows = []
        fact_rows = []

        for ds in DATASETS:
            filepath = os.path.join(RAW_DATA_DIR, ds["file"])
            print(f"[EXTRACT] Membaca {ds['file']}...")
            df = pd.read_csv(filepath)

            # Simpan metadata indikator
            indicator_rows.append((ds["code"], ds["name"], ds["category"], ds["unit"]))

            # Kumpulkan daftar wilayah unik (kode -> nama)
            for _, row in df[["kode_kabupaten_kota", "nama_kabupaten_kota"]].drop_duplicates().iterrows():
                all_regions[int(row["kode_kabupaten_kota"])] = str(row["nama_kabupaten_kota"]).strip()

            # TRANSFORM: Bersihkan nilai anomali
            val_col = ds["value_col"]
            for _, row in df.iterrows():
                kode = int(row["kode_kabupaten_kota"])
                tahun = int(row["tahun"])
                val = row[val_col]

                # Jika kosong (NaN) atau angka 0 yang tidak masuk akal (mis. Pangandaran 2010-2014), jadikan None (NULL)
                if pd.isna(val) or float(val) == 0.0:
                    clean_val = None
                else:
                    clean_val = float(val)

                fact_rows.append((kode, ds["code"], tahun, clean_val))

        # LOAD 1: Masukkan data wilayah (regions)
        print(f"[LOAD] Menyimpan {len(all_regions)} wilayah...")
        execute_values(
            cur,
            """
            INSERT INTO regions (kode, nama)
            VALUES %s
            ON CONFLICT (kode) DO UPDATE SET nama = EXCLUDED.nama;
            """,
            list(all_regions.items()),
        )

        # LOAD 2: Masukkan metadata indikator (indicators)
        print(f"[LOAD] Menyimpan {len(indicator_rows)} indikator...")
        execute_values(
            cur,
            """
            INSERT INTO indicators (code, name, category, unit)
            VALUES %s
            ON CONFLICT (code) DO UPDATE SET
                name = EXCLUDED.name,
                category = EXCLUDED.category,
                unit = EXCLUDED.unit;
            """,
            indicator_rows,
        )

        # LOAD 3: Masukkan seluruh data tahunan (regional_indicators)
        print(f"[LOAD] Menyimpan {len(fact_rows)} baris data indikator...")
        execute_values(
            cur,
            """
            INSERT INTO regional_indicators (region_kode, indicator_code, year, value)
            VALUES %s
            ON CONFLICT (region_kode, indicator_code, year) DO UPDATE SET
                value = EXCLUDED.value;
            """,
            fact_rows,
        )

        conn.commit()
        print("[SELESAI] Semua data berhasil masuk ke PostgreSQL!")

    except Exception as e:
        conn.rollback()
        print(f"[ERROR] Terjadi kesalahan: {e}")
    finally:
        cur.close()
        conn.close()


if __name__ == "__main__":
    run_etl()