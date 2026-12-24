"use client";

import { useEffect, useState } from "react";
import { RegionInsight } from "@/types/region";

interface Props {
    kode: number;
}

export default function AiInsightCard({ kode }: Props) {
    const [insight, setInsight] = useState<RegionInsight | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
        fetch(`${apiUrl}/api/v1/regions/${kode}/insight`)
            .then((res) => {
                if (!res.ok) throw new Error("Gagal memuat insight");
                return res.json();
            })
            .then((data: RegionInsight) => {
                setInsight(data);
                setLoading(false);
            })
            .catch(() => {
                setError(true);
                setLoading(false);
            });
    }, [kode]);

    return (
        <section className="mb-8 rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50/80 to-white p-6 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white">
                        AI
                    </span>
                    <h2 className="text-base font-semibold text-slate-900">
                        Ringkasan Analitik Wilayah
                    </h2>
                </div>

                {insight && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">
                        {insight.cached ? "Dari Cache" : "Baru Dibuat"}
                    </span>
                )}
            </div>

            {loading && (
                <div className="space-y-2.5 animate-pulse">
                    <div className="h-4 w-full rounded bg-slate-200" />
                    <div className="h-4 w-11/12 rounded bg-slate-200" />
                    <div className="h-4 w-4/5 rounded bg-slate-200" />
                </div>
            )}

            {error && (
                <p className="text-sm text-rose-600">
                    Rangkuman AI belum dapat dimuat saat ini.
                </p>
            )}

            {insight && (
                <div className="space-y-3 text-sm leading-relaxed text-slate-700">
                    {insight.summary.split("\n\n").map((paragraph, idx) => (
                        <p key={idx}>{paragraph}</p>
                    ))}
                </div>
            )}
        </section>
    );
}