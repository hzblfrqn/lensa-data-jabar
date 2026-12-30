import Navbar from "@/components/Navbar";
import CompareView from "@/components/CompareView";
import type { Region } from "@/types/region";

export const instant = false;

async function getRegions(): Promise<Region[]> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const res = await fetch(`${apiUrl}/api/v1/regions`, {
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error("Gagal mengambil daftar wilayah");
  }

  return res.json();
}

export default async function ComparePage() {
  const regions = await getRegions();

  return (
    <div className="bg-jabar-canvas min-h-screen text-[#0B2545]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8 border-b border-[#E4E4E0] pb-6">
          <p className="font-mono text-xs text-slate-500 uppercase">
            Perbandingan Lintas Wilayah
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-[#0B2545] sm:text-3xl">
            Bandingkan Wilayah
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Bandingkan tren demografi, kemiskinan, pengangguran, dan ekonomi
            antar Kabupaten/Kota di Jawa Barat secara berdampingan.
          </p>
        </div>

        <CompareView regions={regions} />
      </main>
    </div>
  );
}