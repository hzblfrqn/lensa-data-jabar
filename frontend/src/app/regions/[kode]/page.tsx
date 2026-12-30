import Link from "next/link";
import Navbar from "@/components/Navbar";
import AiInsightCard from "@/components/AiInsightCard";
import IndicatorChart from "@/components/IndicatorChart";
import type { RegionDetail } from "@/types/region";

export const instant = false;

async function getRegionDetail(kode: string): Promise<RegionDetail> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const res = await fetch(`${apiUrl}/api/v1/regions/${kode}`, {
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error("Gagal mengambil detail wilayah");
  }

  return res.json();
}

export default async function RegionDetailPage({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  const { kode } = await params;
  const region = await getRegionDetail(kode);

  return (
    <div className="bg-jabar-canvas min-h-screen text-[#0B2545]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-6 py-10">
        {/* Tombol Kembali */}
        <Link
          href="/"
          className="neo-card inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-[#0B2545] transition-transform hover:-translate-y-0.5"
        >
          ← Kembali ke Peta & Daftar Wilayah
        </Link>

        {/* Header Wilayah */}
        <section className="glass-panel mt-6 rounded-3xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="neo-inset inline-block rounded-lg px-3 py-1 text-xs font-semibold text-slate-600">
                Kode BPS: {region.kode}
              </span>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#0B2545] sm:text-3xl">
                {region.nama}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Provinsi Jawa Barat • {region.indicators.length} Indikator Utama BPS
              </p>
            </div>

            <Link
              href={`/compare?a=${region.kode}`}
              className="rounded-xl bg-[#0B2545] px-4 py-2.5 text-sm font-medium text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-[#133863]"
            >
              Bandingkan Wilayah Ini
            </Link>
          </div>
        </section>

        {/* Kartu Ringkasan AI */}
        <section className="mt-6">
          <AiInsightCard kode={region.kode} />
        </section>

        {/* Grid Grafik Indikator */}
        <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {region.indicators.map((indicator) => (
            <div key={indicator.code} className="glass-panel rounded-3xl p-6">
              <IndicatorChart indicator={indicator} />
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}