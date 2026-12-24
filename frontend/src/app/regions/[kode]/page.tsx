import Link from "next/link";
import { notFound } from "next/navigation";
import { RegionDetail } from "@/types/region";
import IndicatorChart from "@/components/IndicatorChart";
import AiInsightCard from "@/components/AiInsightCard";

export const instant = false;

async function getRegionDetail(kode: string): Promise<RegionDetail | null> {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
    const res = await fetch(`${apiUrl}/api/v1/regions/${kode}`, {
        cache: "no-store",
    });

    if (res.status === 404) {
        return null;
    }

    if (!res.ok) {
        throw new Error("Gagal mengambil detail wilayah dari server Go");
    }

    return res.json();
}

export default async function RegionPage({
    params,
}: {
    params: Promise<{ kode: string }>;
}) {
    const { kode } = await params;
    const region = await getRegionDetail(kode);

    if (!region) {
        notFound();
    }

    return (
        <main className="min-h-screen bg-slate-50 text-slate-900">
            <div className="mx-auto max-w-5xl px-6 py-10">
                <Link
                    href="/"
                    className="inline-flex items-center text-sm font-medium text-blue-600 hover:underline"
                >
                    ← Kembali ke Daftar Wilayah
                </Link>

                <header className="mt-4 mb-8">
                    <div className="text-xs font-medium text-slate-400">
                        Kode Wilayah: {region.kode}
                    </div>
                    <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                        {region.nama}
                    </h1>
                    <p className="mt-1 text-slate-600">
                        Ringkasan dan tren historis indikator utama daerah.
                    </p>
                </header>

                <AiInsightCard kode={region.kode} />

                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {region.indicators.map((indicator) => (
                        <IndicatorChart key={indicator.code} indicator={indicator} />
                    ))}
                </div>
            </div>
        </main>
    );
}