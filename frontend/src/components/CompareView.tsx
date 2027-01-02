"use client";

import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { Region, RegionDetail } from "@/types/region";

interface Props {
  regions: Region[];
}

const compareDataCache = new Map<string, RegionDetail[]>();
const compareInsightClientCache = new Map<string, string>();

export default function CompareView({ regions }: Props) {
  const [kodeA, setKodeA] = useState<number>(3201); // Default: Kabupaten Bogor
  const [kodeB, setKodeB] = useState<number>(3273); // Default: Kota Bandung
  const [data, setData] = useState<RegionDetail[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [insight, setInsight] = useState<string | null>(null);
  const [insightLoading, setInsightLoading] = useState<boolean>(true);
  const [insightError, setInsightError] = useState<boolean>(false);

  useEffect(() => {
    if (kodeA === kodeB) {
      setError("Pilih dua wilayah yang berbeda untuk dibandingkan.");
      setLoading(false);
      setInsight(null);
      setInsightLoading(false);
      return;
    }

    const controller = new AbortController();
    const apiUrl =
      process.env.NEXT_PUBLIC_API_URL ||
      "https://lensa-data-jabar-api-1.vercel.app";
    const pairKey = `${kodeA},${kodeB}`;
    const sortedKey = [kodeA, kodeB].sort((a, b) => a - b).join(",");

    setError(null);
    setInsightError(false);

    const cachedCompare = compareDataCache.get(pairKey);
    if (cachedCompare) {
      setData(cachedCompare);
      setLoading(false);
    } else {
      setLoading(true);
      fetch(`${apiUrl}/api/v1/compare?codes=${pairKey}`, {
        signal: controller.signal,
      })
        .then((res) => {
          if (!res.ok) throw new Error("Gagal mengambil data perbandingan");
          return res.json();
        })
        .then((result: RegionDetail[]) => {
          compareDataCache.set(pairKey, result);
          setData(result);
          setLoading(false);
        })
        .catch((err) => {
          if (err?.name === "AbortError") return;
          setError("Gagal memuat data perbandingan dari server.");
          setLoading(false);
        });
    }

    const cachedInsight = compareInsightClientCache.get(sortedKey);
    if (cachedInsight) {
      setInsight(cachedInsight);
      setInsightLoading(false);
    } else {
      setInsight(null);
      setInsightLoading(true);
      fetch(`${apiUrl}/api/v1/compare/insight?codes=${pairKey}`, {
        signal: controller.signal,
      })
        .then((res) => {
          if (!res.ok) throw new Error("Gagal mengambil analisis perbandingan");
          return res.json();
        })
        .then((result: { summary: string }) => {
          compareInsightClientCache.set(sortedKey, result.summary);
          setInsight(result.summary);
          setInsightLoading(false);
        })
        .catch((err) => {
          if (err?.name === "AbortError") return;
          setInsightError(true);
          setInsightLoading(false);
        });
    }

    return () => controller.abort();
  }, [kodeA, kodeB]);

  const regionA = data[0];
  const regionB = data[1];

  return (
    <div>
      {/* Panel Pemilih Wilayah */}
      <div className="glass-panel mb-8 grid grid-cols-1 gap-5 rounded-2xl p-5 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 flex items-center gap-2 font-mono text-[11px] font-medium tracking-wider text-slate-500 uppercase">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0B2545]" />
            Wilayah 1
          </label>
          <select
            value={kodeA}
            onChange={(e) => setKodeA(Number(e.target.value))}
            className="w-full rounded-lg border border-[#D6D6D0] bg-white px-3 py-2 text-sm font-medium text-[#0B2545] focus:border-[#0B2545] focus:outline-none"
          >
            {regions.map((r) => (
              <option key={r.kode} value={r.kode}>
                {r.nama}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-2 font-mono text-[11px] font-medium tracking-wider text-slate-500 uppercase">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#B8821D]" />
            Wilayah 2
          </label>
          <select
            value={kodeB}
            onChange={(e) => setKodeB(Number(e.target.value))}
            className="w-full rounded-lg border border-[#D6D6D0] bg-white px-3 py-2 text-sm font-medium text-[#0B2545] focus:border-[#B8821D] focus:outline-none"
          >
            {regions.map((r) => (
              <option key={r.kode} value={r.kode}>
                {r.nama}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Status Error / Loading */}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Ringkasan Analisis Perbandingan AI (Singkat, maks 2 kalimat) */}
      {!error && (
        <section className="mb-6 rounded-xl border border-[#E4E4E0] border-l-2 border-l-[#B8821D] bg-white px-6 py-4">
          <h2 className="font-mono text-[11px] font-medium tracking-wider text-[#0B2545] uppercase">
            Ringkasan Perbandingan AI
          </h2>

          {insightLoading && (
            <div className="mt-2.5 animate-pulse space-y-2">
              <div className="h-3.5 w-full rounded bg-slate-100" />
              <div className="h-3.5 w-3/4 rounded bg-slate-100" />
            </div>
          )}

          {!insightLoading && insightError && (
            <p className="mt-2 text-sm text-slate-500">
              Ringkasan perbandingan belum dapat dimuat saat ini.
            </p>
          )}

          {!insightLoading && insight && (
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {insight}
            </p>
          )}
        </section>
      )}

      {loading && !error && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="glass-panel h-80 animate-pulse rounded-2xl p-6"
            >
              <div className="h-4 w-1/2 rounded bg-slate-100" />
              <div className="mt-4 h-56 w-full rounded bg-slate-50" />
            </div>
          ))}
        </div>
      )}

      {/* Grid Grafik Perbandingan */}
      {!loading && !error && regionA && regionB && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {regionA.indicators.map((indA) => {
            const indB = regionB.indicators.find((i) => i.code === indA.code);
            if (!indB) return null;

            const yearSet = new Set<number>();
            indA.data.forEach((d) => yearSet.add(d.year));
            indB.data.forEach((d) => yearSet.add(d.year));

            const mapA = new Map(indA.data.map((d) => [d.year, d.value]));
            const mapB = new Map(indB.data.map((d) => [d.year, d.value]));

            const chartData = Array.from(yearSet)
              .sort((a, b) => a - b)
              .map((year) => ({
                year,
                valA: mapA.get(year) ?? null,
                valB: mapB.get(year) ?? null,
              }));

            return (
              <div key={indA.code} className="glass-panel rounded-2xl p-6">
                <div className="mb-4">
                  <span className="font-mono text-[10px] font-medium tracking-wider text-slate-500 uppercase">
                    {indA.category}
                  </span>
                  <h2 className="mt-0.5 text-base font-semibold tracking-[-0.01em] text-[#0B2545]">
                    {indA.name}
                  </h2>
                  <p className="text-xs text-slate-400">
                    Satuan: {indA.unit}
                  </p>

                  {/* Perbandingan Angka Terbaru */}
                  <div className="mt-4 grid grid-cols-2 divide-x divide-[#E4E4E0] border-y border-[#EFEFED] py-3 text-xs tabular-nums">
                    <div className="pr-3">
                      <div className="truncate font-medium text-[#0B2545]">
                        {regionA.nama}
                      </div>
                      <div className="mt-0.5 text-lg font-semibold text-[#0B2545]">
                        {indA.trend
                          ? indA.trend.latest_value.toLocaleString("id-ID")
                          : "-"}
                      </div>
                      {indA.trend && (
                        <div className="text-slate-400">
                          Tahun {indA.trend.latest_year}
                        </div>
                      )}
                    </div>

                    <div className="pl-4">
                      <div className="truncate font-medium text-[#9A6B12]">
                        {regionB.nama}
                      </div>
                      <div className="mt-0.5 text-lg font-semibold text-[#0B2545]">
                        {indB.trend
                          ? indB.trend.latest_value.toLocaleString("id-ID")
                          : "-"}
                      </div>
                      {indB.trend && (
                        <div className="text-slate-400">
                          Tahun {indB.trend.latest_year}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={chartData}
                      margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#EFEFED" />
                      <XAxis
                        dataKey="year"
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        axisLine={{ stroke: "#E4E4E0" }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        axisLine={false}
                        tickLine={false}
                        width={52}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: "10px",
                          border: "1px solid #E4E4E0",
                          boxShadow: "0 4px 12px rgba(11,37,69,0.08)",
                          fontSize: "12px",
                        }}
                        formatter={(val, name) =>
                          typeof val === "number"
                            ? [
                                `${val.toLocaleString("id-ID")} ${indA.unit}`,
                                name,
                              ]
                            : ["Data tidak tersedia", name]
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Line
                        type="monotone"
                        dataKey="valA"
                        name={regionA.nama}
                        stroke="#0B2545"
                        strokeWidth={2.25}
                        dot={{ r: 2.5, fill: "#0B2545", strokeWidth: 0 }}
                        connectNulls={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="valB"
                        name={regionB.nama}
                        stroke="#B8821D"
                        strokeWidth={2.25}
                        dot={{ r: 2.5, fill: "#B8821D", strokeWidth: 0 }}
                        connectNulls={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && !error && regionA && regionB && (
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
      )}
    </div>
  );
}
