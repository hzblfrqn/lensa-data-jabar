"use client";

import { useEffect, useState } from "react";
import { RegionInsight } from "@/types/region";

interface Props {
  kode: number;
}

const regionInsightCache = new Map<number, RegionInsight>();

export default function AiInsightCard({ kode }: Props) {
  const cached = regionInsightCache.get(kode) ?? null;
  const [insight, setInsight] = useState<RegionInsight | null>(cached);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState(false);

  useEffect(() => {
    const existing = regionInsightCache.get(kode);
    if (existing) {
      setInsight(existing);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const apiUrl =
      process.env.NEXT_PUBLIC_API_URL ||
      "https://lensa-data-jabar-api-1.vercel.app";
    fetch(`${apiUrl}/api/v1/regions/${kode}/insight`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error("Gagal memuat insight");
        return res.json();
      })
      .then((data: RegionInsight) => {
        regionInsightCache.set(kode, data);
        setInsight(data);
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setError(true);
        setLoading(false);
      });

    return () => controller.abort();
  }, [kode]);

  return (
    <section className="rounded-xl border border-[#E4E4E0] border-l-2 border-l-[#B8821D] bg-white px-6 py-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-mono text-[11px] font-medium tracking-wider text-[#0B2545] uppercase">
          Ringkasan Analitik Wilayah
        </h2>

        {insight && (
          <span className="font-mono text-[11px] text-slate-400">
            {insight.cached ? "Cached" : "Terbaru"}
          </span>
        )}
      </div>

      {loading && (
        <div className="animate-pulse space-y-2.5">
          <div className="h-3.5 w-full rounded bg-slate-100" />
          <div className="h-3.5 w-11/12 rounded bg-slate-100" />
          <div className="h-3.5 w-4/5 rounded bg-slate-100" />
        </div>
      )}

      {error && (
        <p className="text-sm text-rose-600">
          Ringkasan analitik belum dapat dimuat saat ini.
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
