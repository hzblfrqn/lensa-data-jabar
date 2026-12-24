import Link from "next/link";
import { Region } from "@/types/region";
import CompareView from "@/components/CompareView";

export const instant = false;

async function getRegions(): Promise<Region[]> {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
    const res = await fetch(`${apiUrl}/api/v1/regions`, { cache: "no-store" });
    if (!res.ok) throw new Error("Gagal mengambil daftar wilayah");
    return res.json();
}

export default async function ComparePage() {
    const regions = await getRegions();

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
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                        Bandingkan Wilayah
                    </h1>
                    <p className="mt-1 text-slate-600">
                        Bandingkan tren historis indikator antar Kabupaten/Kota di Jawa
                        Barat secara berdampingan.
                    </p>
                </header>

                <CompareView regions={regions} />
            </div>
        </main>
    );
}