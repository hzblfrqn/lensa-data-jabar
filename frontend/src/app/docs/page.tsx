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
];

export default function DocsPage() {
  const baseUrl =
    process.env.NEXT_PUBLIC_API_URL || "https://lensa-data-jabar-api-1.vercel.app";

  return (
    <div className="bg-jabar-canvas min-h-screen text-[#0B2545]">
      <Navbar />

      <main className="mx-auto max-w-4xl px-6 py-10">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B2545] sm:text-3xl">
            Dokumentasi Public API
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Akses langsung data terstruktur BPS Jawa Barat dalam format JSON
            tanpa autentikasi.
          </p>
        </div>

        {/* Base URL Card */}
        <section className="glass-panel mt-6 rounded-3xl p-6">
          <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
            Base URL
          </p>
          <div className="neo-inset mt-2 overflow-x-auto rounded-xl px-4 py-3 font-mono text-sm font-semibold text-[#0B2545]">
            {baseUrl}
          </div>
        </section>

        {/* Daftar Endpoint */}
        <section className="mt-8 space-y-5">
          {ENDPOINTS.map((ep) => (
            <div key={ep.path} className="glass-panel rounded-3xl p-6">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-lg bg-[#D99B26]/15 px-2.5 py-1 font-mono text-xs font-bold text-[#9A6B12]">
                  {ep.method}
                </span>
                <code className="font-mono text-sm font-bold text-[#0B2545]">
                  {ep.path}
                </code>
              </div>

              <p className="mt-3 text-sm text-slate-600">{ep.description}</p>

              <div className="mt-4 overflow-x-auto rounded-2xl bg-[#0B2545] p-4 font-mono text-xs text-slate-100">
                <p className="mb-2 text-[11px] text-[#D99B26]">
                  # Contoh Request
                </p>
                <pre>{`curl ${baseUrl}${ep.path.replace("{kode}", "3201")}`}</pre>

                <p className="mt-4 mb-2 text-[11px] text-[#D99B26]">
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