"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { geoIdentity, geoPath } from "d3-geo";
import type { Region } from "@/types/region";

interface JabarMapProps {
  regions: Region[];
}

interface HoveredInfo {
  nama: string;
  population: number | null | undefined;
  popYear: number | null | undefined;
  x: number;
  y: number;
}

// Cache GeoJSON di memori modul agar kembali ke beranda tidak fetch/parse ulang
let cachedGeoData: any = null;
const prefetchedRoutes = new Set<number>();

export default function JabarMap({ regions }: JabarMapProps) {
  const router = useRouter();
  const [geoData, setGeoData] = useState<any>(cachedGeoData);
  const [hovered, setHovered] = useState<HoveredInfo | null>(null);
  const [activeKode, setActiveKode] = useState<number | null>(null);

  useEffect(() => {
    if (cachedGeoData) return;
    fetch("/jabar.geojson")
      .then((res) => res.json())
      .then((data) => {
        cachedGeoData = data;
        setGeoData(data);
      })
      .catch((err) => console.error("Gagal memuat peta:", err));
  }, []);

  const regionMap = useMemo(() => {
    const map = new Map<number, Region>();
    regions.forEach((r) => map.set(r.kode, r));
    return map;
  }, [regions]);

  const popRange = useMemo(() => {
    const vals = regions
      .map((r) => r.population)
      .filter((v): v is number => typeof v === "number" && v > 0);
    if (vals.length === 0) return { min: 0, max: 1 };
    return { min: Math.min(...vals), max: Math.max(...vals) };
  }, [regions]);

  const getChoroplethFill = (population: number | null | undefined) => {
    if (population === null || population === undefined) return "#E2E8F0";
    const span = Math.max(1, popRange.max - popRange.min);
    const ratio = (population - popRange.min) / span;
    if (ratio >= 0.72) return "#12355B";
    if (ratio >= 0.48) return "#2C5D8F";
    if (ratio >= 0.28) return "#5C89B5";
    if (ratio >= 0.12) return "#95B7D6";
    return "#CBDDEC";
  };

  const pathGenerator = useMemo(() => {
    if (!geoData) return null;
    const projection = geoIdentity()
      .reflectY(true)
      .fitExtent(
        [
          [16, 16],
          [624, 424],
        ],
        geoData
      );
    return geoPath().projection(projection);
  }, [geoData]);

  const formatPopulasi = (val: number | null | undefined) => {
    if (val === null || val === undefined) return "Data tidak tersedia";
    if (val >= 1000) {
      return (
        new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(
          val / 1000
        ) + " juta jiwa"
      );
    }
    return (
      new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(val) +
      " ribu jiwa"
    );
  };

  if (!geoData || !pathGenerator) {
    return (
      <div className="flex h-[360px] w-full items-center justify-center rounded-2xl text-sm text-slate-500">
        Memuat peta Jawa Barat...
      </div>
    );
  }

  return (
    <div
      className="relative w-full select-none"
      onMouseLeave={() => {
        setHovered(null);
        setActiveKode(null);
      }}
    >
      <svg
        viewBox="0 0 640 440"
        className="h-auto w-full drop-shadow-sm"
        role="img"
        aria-label="Peta Interaktif Provinsi Jawa Barat"
      >
        <g>
          {geoData.features.map((feature: any, idx: number) => {
            const kode = Number(feature.properties?.ID_KAB);
            const region = regionMap.get(kode);
            const nama = region?.nama || feature.properties?.KABKOT || "Wilayah";
            const d = pathGenerator(feature) || "";
            const isHovered = activeKode === kode;

            return (
              <path
                key={kode || idx}
                d={d}
                onMouseEnter={(e) => {
                  const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                  setActiveKode(kode);
                  if (kode && !prefetchedRoutes.has(kode)) {
                    prefetchedRoutes.add(kode);
                    router.prefetch(`/regions/${kode}`);
                  }
                  setHovered({
                    nama,
                    population: region?.population,
                    popYear: region?.pop_year,
                    x: rect ? e.clientX - rect.left : 0,
                    y: rect ? e.clientY - rect.top : 0,
                  });
                }}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                  if (!rect) return;
                  setHovered((prev) =>
                    prev
                      ? { ...prev, x: e.clientX - rect.left, y: e.clientY - rect.top }
                      : null
                  );
                }}
                onClick={() => {
                  if (kode) router.push(`/regions/${kode}`);
                }}
                className="cursor-pointer transition-colors duration-150"
                fill={isHovered ? "#C48B22" : getChoroplethFill(region?.population)}
                stroke={isHovered ? "#0B2545" : "#FFFFFF"}
                strokeWidth={isHovered ? 1.75 : 0.9}
              />
            );
          })}
        </g>
      </svg>

      {/* Legenda Choropleth */}
      <div className="mt-2 flex items-center justify-end gap-2 text-[11px] text-slate-500">
        <span>Rendah</span>
        <div className="flex items-center gap-0.5">
          <span className="h-2 w-5 rounded-l-xs bg-[#CBDDEC]" />
          <span className="h-2 w-5 bg-[#95B7D6]" />
          <span className="h-2 w-5 bg-[#5C89B5]" />
          <span className="h-2 w-5 bg-[#2C5D8F]" />
          <span className="h-2 w-5 rounded-r-xs bg-[#12355B]" />
        </div>
        <span>Tinggi</span>
      </div>

      {/* Tooltip Populasi */}
      {hovered && (
        <div
          className="pointer-events-none absolute z-20 min-w-[190px] rounded-lg border border-[#1E3F66] bg-[#0B2545] px-3.5 py-2.5 text-left text-white shadow-lg"
          style={{
            left: `${Math.min(hovered.x + 14, 410)}px`,
            top: `${Math.max(hovered.y - 68, 8)}px`,
          }}
        >
          <p className="text-xs font-semibold tracking-tight text-white">
            {hovered.nama}
          </p>
          <p className="mt-0.5 text-xs text-slate-300 tabular-nums">
            Populasi{hovered.popYear ? ` (${hovered.popYear})` : ""}:{" "}
            <span className="font-semibold text-[#F0B94B]">
              {formatPopulasi(hovered.population)}
            </span>
          </p>
        </div>
      )}
    </div>
  );
}