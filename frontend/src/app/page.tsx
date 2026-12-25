import Link from "next/link";
import { Region } from "@/types/region";

export const instant = false;

async function getRegions(): Promise<Region[]> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
  const res = await fetch(`${apiUrl}/api/v1/regions`, {
    cache: "no-store", // Selalu ambil data terbaru dari API Go
  });

  if (!res.ok) {
    throw new Error("Gagal mengambil daftar wilayah dari server Go");
  }

  return res.json();
}

export default async function HomePage() {
  const regions = await getRegions();

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-5xl px-6 py-12">
        <header className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              Lensa Data Jabar
            </h1>
            <p className="mt-2 text-slate-600">
              Pilih Kabupaten atau Kota di Jawa Barat untuk melihat indikator
              demografi, kemiskinan, ketenagakerjaan, dan ekonomi.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              href="/docs"
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              Dokumentasi API
            </Link>
            <Link
              href="/compare"
              className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Bandingkan Wilayah
            </Link>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {regions.map((region) => (
            <Link
              key={region.kode}
              href={`/regions/${region.kode}`}
              className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-500 hover:shadow-md"
            >
              <div className="text-xs font-medium text-slate-400">
                Kode: {region.kode}
              </div>
              <div className="mt-1 font-semibold text-slate-800 group-hover:text-blue-600">
                {region.nama}
              </div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}