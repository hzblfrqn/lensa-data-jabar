import Navbar from "@/components/Navbar";

const ENDPOINTS = [
  {
    method: "GET",
    path: "/health",
    description: "Memeriksa status kesehatan server API dan koneksi database.",
    exampleResponse: `{"status": "ok"}`,
  },
  {
    method: "GET",
    path: "/api/v1/regions",
    description:
      "Mengambil daftar 27 Kabupaten/Kota Jawa Barat beserta kode BPS dan data populasi terbaru.",
    exampleResponse: `[
  {
    "kode": 3201,
    "nama": "KABUPATEN BOGOR",
    "population": 5721.62,
    "pop_year": 2025
  }
]`,
  },
  {
    method: "GET",
    path: "/api/v1/regions/{kode}",
    description:
      "Mengambil seluruh seri data historis indikator BPS dan perhitungan tren untuk satu wilayah.",
    exampleResponse: `{
  "kode": 3201,
  "nama": "KABUPATEN BOGOR",
  "indicators": [...]
}`,
  },
  {
    method: "GET",
    path: "/api/v1/regions/{kode}/insight",
    description:
      "Menghasilkan atau mengambil ringkasan analitik AI (Gemini) yang di-cache untuk wilayah terkait.",
    exampleResponse: `{
  "kode": 3201,
  "summary": "Ringkasan analitik wilayah...",
  "cached": true,
  "updated_at": "2026-12-30T10:00:00Z"
}`,
  },
  {
    method: "GET",
    path: "/api/v1/compare/insight?codes=3201,3273",
    description:
      "Menghasilkan analisis perbandingan singkat (maksimal 2 kalimat) berbasis AI untuk 2–3 wilayah.",
    exampleResponse: `{
  "codes": [3201, 3273],
  "summary": "Ringkasan perbandingan singkat kedua wilayah...",
  "cached": false,
  "updated_at": "2026-12-30T10:00:00Z"
}`,
  },
];

export default function DocsPage() {
  const baseUrl =
    process.env.NEXT_PUBLIC_API_URL || "https://lensa-data-jabar-api-1.vercel.app";

  return (
    <div className="bg-jabar-canvas min-h-screen text-[#0B2545]">
      <Navbar />

      <main className="mx-auto max-w-4xl px-6 py-10">
        <div className="border-b border-[#E4E4E0] pb-6">
          <p className="font-mono text-xs text-slate-500 uppercase">
            REST API · JSON
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-[#0B2545] sm:text-3xl">
            Dokumentasi Public API
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Akses langsung data terstruktur dari{" "}
            <a
              href="https://jabar.bps.go.id/id"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#0B2545] underline decoration-slate-300 underline-offset-2 transition-colors hover:text-[#B8821D]"
            >
              Badan Pusat Statistik Provinsi Jawa Barat
            </a>{" "}
            dalam format JSON tanpa autentikasi.
          </p>
        </div>

        {/* Base URL Card */}
        <section className="glass-panel mt-6 rounded-2xl p-6">
          <p className="font-mono text-[11px] font-medium tracking-wider text-slate-500 uppercase">
            Base URL
          </p>
          <div className="mt-2 overflow-x-auto rounded-lg border border-[#E4E4E0] bg-[#F7F6F2] px-4 py-3 font-mono text-sm font-medium text-[#0B2545]">
            {baseUrl}
          </div>
        </section>

        {/* Daftar Endpoint */}
        <section className="mt-8 space-y-5">
          {ENDPOINTS.map((ep) => (
            <div key={ep.path} className="glass-panel rounded-2xl p-6">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-md bg-[#F3EFE4] px-2 py-0.5 font-mono text-xs font-semibold text-[#9A6B12]">
                  {ep.method}
                </span>
                <code className="font-mono text-sm font-semibold text-[#0B2545]">
                  {ep.path}
                </code>
              </div>

              <p className="mt-2.5 text-sm text-slate-600">{ep.description}</p>

              <div className="mt-4 overflow-x-auto rounded-xl bg-[#0B2545] p-4 font-mono text-xs text-slate-100">
                <p className="mb-2 text-[11px] text-[#E5B85B]">
                  # Contoh Request
                </p>
                <pre>{`curl ${baseUrl}${ep.path.replace("{kode}", "3201")}`}</pre>

                <p className="mt-4 mb-2 text-[11px] text-[#E5B85B]">
                  # Contoh Response
                </p>
                <pre>{ep.exampleResponse}</pre>
              </div>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}