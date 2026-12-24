"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { IndicatorSeries } from "@/types/region";

interface Props {
  indicator: IndicatorSeries;
}

export default function IndicatorChart({ indicator }: Props) {
  // Cari data valid terakhir (yang tidak null) untuk ditampilkan di header kartu
  const validPoints = indicator.data.filter((d) => d.value !== null);
  const latest = validPoints[validPoints.length - 1];
  const previous = validPoints[validPoints.length - 2];

  const diff =
    latest && previous && latest.value !== null && previous.value !== null
      ? latest.value - previous.value
      : null;

  const isLowerBetter =
    indicator.code === "poverty" || indicator.code === "unemployment";

  const getDiffColor = (val: number) => {
    if (val === 0) return "text-slate-500";
    const isGood = isLowerBetter ? val < 0 : val > 0;
    return isGood ? "text-emerald-600" : "text-rose-600";
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
            {indicator.category}
          </span>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">
            {indicator.name}
          </h2>
          <p className="text-xs text-slate-500">Satuan: {indicator.unit}</p>
        </div>

        {latest && latest.value !== null && (
          <div className="text-right">
            <div className="text-2xl font-bold text-slate-900">
              {latest.value.toLocaleString("id-ID", {
                maximumFractionDigits: 2,
              })}
            </div>
            <div className="text-xs text-slate-500">
              Tahun {latest.year}
              {diff !== null && (
                <span className={`ml-1.5 font-medium ${getDiffColor(diff)}`}>
                  ({diff > 0 ? "+" : ""}
                  {diff.toFixed(2)})
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={indicator.data}
            margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="year" tick={{ fontSize: 12 }} stroke="#64748b" />
            <YAxis tick={{ fontSize: 12 }} stroke="#64748b" width={55} />
            <Tooltip
              formatter={(val) =>
                typeof val === "number"
                  ? [`${val.toLocaleString("id-ID")} ${indicator.unit}`, indicator.name]
                  : ["Data tidak tersedia", indicator.name]
              }
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke="#2563eb"
              strokeWidth={2.5}
              dot={{ r: 3 }}
              activeDot={{ r: 5 }}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}