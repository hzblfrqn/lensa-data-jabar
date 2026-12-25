import Link from "next/link";

const endpoints = [
  {
    method: "GET",
    path: "/api/v1/regions",
    description: "Mengambil daftar seluruh 27 Kabupaten/Kota di Jawa Barat.",
    example: "/api/v1/regions",
    response: `[
  { "kode": 3201, "nama": "KABUPATEN BOGOR" },
  { "kode": 3273, "nama": "KOTA BANDUNG" }
]`,
  },
  {
    method: "GET",
    path: "/api/v1/regions/{kode}",
    description:
      "Mengambil data historis seluruh indikator beserta kalkulasi tren multi-tahun untuk satu wilayah.",
    example: "/api/v1/regions/3201",
    response: `{
  "kode": 3201,
  "nama": "KABUPATEN BOGOR",
  "indicators": [
    {
      "code": "poverty",
      "name": "Persentase Penduduk Miskin",
      "category": "Kemiskinan",
      "unit": "Persen",
      "trend": {
        "latest_year": 2025,
        "latest_value": 6.26,
        "yoy_change": -0.79,
        "period_start": 2021,
        "period_change": -1.87,
        "direction": "turun"
      },
      "data": [{ "year": 2024, "value": 7.05 }, { "year": 2025, "value": 6.26 }]
    }
  ]
}`,
  },
  {
    method: "GET",
    path: "/api/v1/regions/{kode}/insight",
    description:
      "Mengambil rangkuman analitik berbasis AI untuk satu wilayah (di-cache di database untuk respons cepat).",
    example: "/api/v1/regions/3201/insight",
    response: `{
  "kode": 3201,
  "summary": "Kondisi Kabupaten Bogor menunjukkan perkembangan positif...",
  "cached": true,
  "updated_at": "2026-12-24T19:53:05Z"
}`,
  },
  {
    method: "GET",
    path: "/api/v1/compare?codes={kode1},{kode2}",
    description:
      "Membandingkan 2 hingga 3 wilayah sekaligus dalam satu request. Pisahkan kode wilayah dengan koma.",
    example: "/api/v1/compare?codes=3201,3273",
    response: `[
  { "kode": 3201, "nama": "KABUPATEN BOGOR", "indicators": [...] },
  { "kode": 3273, "nama": "KOTA BANDUNG", "indicators": [...] }
]`,
  },
];

export default function DocsPage() {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-4xl px-6 py-10">
        <Link
          href="/"
          className="inline-flex items-center text-sm font-medium text-blue-600 hover:underline"
        >
          ← Kembali ke Daftar Wilayah
        </Link>

        <header className="mt-4 mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Dokumentasi Public API
          </h1>
          <p className="mt-2 text-slate-600">
            Akses data indikator daerah Jawa Barat secara terbuka dalam format
            JSON. Tidak memerlukan API key untuk akses publik.
          </p>
        </header>

        {/* Info Base URL & Rate Limit */}
        <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Base URL
            </div>
            <code className="mt-1 block break-all text-sm font-medium text-blue-700">
              {baseUrl}
            </code>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Rate Limit
            </div>
            <div className="mt-1 text-sm font-medium text-slate-800">
              60 request / menit per IP
            </div>
          </div>
        </section>

        {/* Daftar Endpoint */}
        <div className="space-y-6">
          {endpoints.map((ep) => (
            <section
              key={ep.path}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-md bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  {ep.method}
                </span>
                <code className="text-sm font-semibold text-slate-900">
                  {ep.path}
                </code>
              </div>

              <p className="mt-2 text-sm text-slate-600">{ep.description}</p>

              <div className="mt-4">
                <div className="text-xs font-semibold text-slate-400">
                  Contoh Request
                </div>
                <pre className="mt-1 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
                  <code>curl {baseUrl}{ep.example}</code>
                </pre>
              </div>

              <div className="mt-4">
                <div className="text-xs font-semibold text-slate-400">
                  Contoh Response (200 OK)
                </div>
                <pre className="mt-1 overflow-x-auto rounded-lg bg-slate-100 p-3 text-xs text-slate-800">
                  <code>{ep.response}</code>
                </pre>
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}