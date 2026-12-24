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

export default function CompareView({ regions }: Props) {
    const [kodeA, setKodeA] = useState<number>(3201); // Default: Kabupaten Bogor
    const [kodeB, setKodeB] = useState<number>(3273); // Default: Kota Bandung
    const [data, setData] = useState<RegionDetail[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (kodeA === kodeB) {
            setError("Pilih dua wilayah yang berbeda untuk dibandingkan.");
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);

        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
        fetch(`${apiUrl}/api/v1/compare?codes=${kodeA},${kodeB}`)
            .then((res) => {
                if (!res.ok) throw new Error("Gagal mengambil data perbandingan");
                return res.json();
            })
            .then((result: RegionDetail[]) => {
                setData(result);
                setLoading(false);
            })
            .catch(() => {
                setError("Gagal memuat data perbandingan dari server.");
                setLoading(false);
            });
    }, [kodeA, kodeB]);

    const regionA = data[0];
    const regionB = data[1];

    return (
        <div>
            {/* Panel Pemilih Wilayah */}
            <div className="mb-8 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2">
                <div>
                    <label className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-600" />
                        Wilayah 1
                    </label>
                    <select
                        value={kodeA}
                        onChange={(e) => setKodeA(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
                    >
                        {regions.map((r) => (
                            <option key={r.kode} value={r.kode}>
                                {r.nama}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <span className="inline-block h-2.5 w-2.5 rounded-full bg-orange-500" />
                        Wilayah 2
                    </label>
                    <select
                        value={kodeB}
                        onChange={(e) => setKodeB(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-orange-500 focus:outline-none"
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

            {loading && !error && (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {[1, 2, 3, 4].map((n) => (
                        <div
                            key={n}
                            className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white p-6"
                        >
                            <div className="h-5 w-1/2 rounded bg-slate-200" />
                            <div className="mt-4 h-56 w-full rounded bg-slate-100" />
                        </div>
                    ))}
                </div>
            )}

            {/* Grid Grafik Perbandingan */}
            {!loading && !error && regionA && regionB && (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {regionA.indicators.map((indA) => {
                        const indB = regionB.indicators.find((i) => i.code === indA.code);
                        if (!indB) return null;

                        // Gabungkan semua tahun dari Wilayah A & B agar sumbu X sinkron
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
                            <div
                                key={indA.code}
                                className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
                            >
                                <div className="mb-4">
                                    <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                                        {indA.category}
                                    </span>
                                    <h2 className="mt-1 text-lg font-semibold text-slate-900">
                                        {indA.name}
                                    </h2>
                                    <p className="text-xs text-slate-500">Satuan: {indA.unit}</p>

                                    {/* Perbandingan Angka Terbaru */}
                                    <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs">
                                        <div>
                                            <div className="truncate font-medium text-blue-700">
                                                {regionA.nama}
                                            </div>
                                            <div className="mt-0.5 text-base font-bold text-slate-900">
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

                                        <div className="border-l border-slate-200 pl-3">
                                            <div className="truncate font-medium text-orange-600">
                                                {regionB.nama}
                                            </div>
                                            <div className="mt-0.5 text-base font-bold text-slate-900">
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
                                            margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                                        >
                                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                            <XAxis
                                                dataKey="year"
                                                tick={{ fontSize: 12 }}
                                                stroke="#64748b"
                                            />
                                            <YAxis
                                                tick={{ fontSize: 12 }}
                                                stroke="#64748b"
                                                width={55}
                                            />
                                            <Tooltip
                                                formatter={(val, name) =>
                                                    typeof val === "number"
                                                        ? [`${val.toLocaleString("id-ID")} ${indA.unit}`, name]
                                                        : ["Data tidak tersedia", name]
                                                }
                                            />
                                            <Legend wrapperStyle={{ fontSize: "12px" }} />
                                            <Line
                                                type="monotone"
                                                dataKey="valA"
                                                name={regionA.nama}
                                                stroke="#2563eb"
                                                strokeWidth={2.5}
                                                dot={{ r: 2.5 }}
                                                connectNulls={false}
                                            />
                                            <Line
                                                type="monotone"
                                                dataKey="valB"
                                                name={regionB.nama}
                                                stroke="#f97316"
                                                strokeWidth={2.5}
                                                dot={{ r: 2.5 }}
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
        </div>
    );
}