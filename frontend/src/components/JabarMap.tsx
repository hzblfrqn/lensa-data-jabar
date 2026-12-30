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

export default function JabarMap({ regions }: JabarMapProps) {
  const router = useRouter();
  const [geoData, setGeoData] = useState<any>(null);
  const [hovered, setHovered] = useState<HoveredInfo | null>(null);
  const [activeKode, setActiveKode] = useState<number | null>(null);

  useEffect(() => {
    fetch("/jabar.geojson")
      .then((res) => res.json())
      .then((data) => setGeoData(data))
      .catch((err) => console.error("Gagal memuat peta:", err));
  }, []);

  const regionMap = useMemo(() => {
    const map = new Map<number, Region>();
    regions.forEach((r) => map.set(r.kode, r));
    return map;
  }, [regions]);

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
                className="cursor-pointer transition-colors duration-200"
                fill={isHovered ? "#D99B26" : "#5D87B1"}
                stroke="#EEF2F6"
                strokeWidth={isHovered ? 1.8 : 0.9}
              />
            );
          })}
        </g>
      </svg>

      {/* Glassmorphic Tooltip Populasi */}
      {hovered && (
        <div
          className="glass-panel pointer-events-none absolute z-20 min-w-[180px] rounded-xl px-3.5 py-2.5 text-left"
          style={{
            left: `${Math.min(hovered.x + 14, 420)}px`,
            top: `${Math.max(hovered.y - 68, 8)}px`,
          }}
        >
          <p className="text-xs font-bold tracking-wide text-[#0B2545] uppercase">
            {hovered.nama}
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            Populasi{hovered.popYear ? ` (${hovered.popYear})` : ""}:{" "}
            <span className="font-semibold text-[#0B2545]">
              {formatPopulasi(hovered.population)}
            </span>
          </p>
        </div>
      )}
    </div>
  );
}