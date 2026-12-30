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
    return isGood ? "text-emerald-700" : "text-rose-700";
  };

  return (
    <div className="glass-panel rounded-2xl p-6">
      <div className="mb-5 flex items-start justify-between gap-4 border-b border-[#EFEFED] pb-4">
        <div>
          <span className="font-mono text-[10px] font-medium tracking-wider text-slate-500 uppercase">
            {indicator.category}
          </span>
          <h2 className="mt-0.5 text-base font-semibold tracking-[-0.01em] text-[#0B2545]">
            {indicator.name}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Satuan: {indicator.unit}
          </p>
        </div>

        {latest && latest.value !== null && (
          <div className="shrink-0 text-right tabular-nums">
            <div className="text-2xl font-semibold tracking-tight text-[#0B2545]">
              {latest.value.toLocaleString("id-ID", {
                maximumFractionDigits: 2,
              })}
            </div>
            <div className="text-xs text-slate-500">
              {latest.year}
              {diff !== null && (
                <span className={`ml-1.5 font-medium ${getDiffColor(diff)}`}>
                  {diff > 0 ? "+" : ""}
                  {diff.toFixed(2)}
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
              formatter={(val) =>
                typeof val === "number"
                  ? [
                      `${val.toLocaleString("id-ID")} ${indicator.unit}`,
                      indicator.name,
                    ]
                  : ["Data tidak tersedia", indicator.name]
              }
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke="#0B2545"
              strokeWidth={2.25}
              dot={{ r: 2.5, fill: "#0B2545", strokeWidth: 0 }}
              activeDot={{ r: 4.5, fill: "#B8821D", stroke: "#FFFFFF", strokeWidth: 2 }}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
