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
        {/* Navigasi Kembali */}
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-[#0B2545]"
        >
          ← Kembali ke Peta &amp; Indeks Wilayah
        </Link>

        {/* Header Wilayah */}
        <section className="mt-5 flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E0] pb-6">
          <div>
            <p className="font-mono text-xs text-slate-500">
              KODE BPS {region.kode} · PROVINSI JAWA BARAT
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-[#0B2545] sm:text-3xl">
              {region.nama}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {region.indicators.length} indikator statistik utama berbasis data
              BPS
            </p>
          </div>

          <Link
            href={`/compare?a=${region.kode}`}
            className="rounded-lg bg-[#0B2545] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#143761]"
          >
            Bandingkan Wilayah Ini
          </Link>
        </section>

        {/* Ringkasan Analitik */}
        <div className="mt-8">
          <AiInsightCard kode={region.kode} />
        </div>

        {/* Grid Grafik Indikator */}
        <section className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">
          {region.indicators.map((indicator) => (
            <IndicatorChart key={indicator.code} indicator={indicator} />
          ))}
        </section>

        {/* Kredit Sumber Data */}
        <p className="mt-6 text-right text-xs text-slate-500">
          Sumber data statistik:{" "}
          <a
            href="https://jabar.bps.go.id/id"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#0B2545] underline decoration-slate-300 underline-offset-2 transition-colors hover:text-[#B8821D]"
          >
            Badan Pusat Statistik Provinsi Jawa Barat
          </a>
        </p>
      </main>
    </div>
  );
}
