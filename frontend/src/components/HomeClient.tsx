"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Region } from "@/types/region";
import Navbar from "@/components/Navbar";
import AsciiLogo from "@/components/AsciiLogo";
import JabarMap from "@/components/JabarMap";

interface HomeClientProps {
  regions: Region[];
}

type RegionFilter = "all" | "kabupaten" | "kota";
type SortMode = "code" | "name" | "population";

function formatPopCompact(val: number | null | undefined) {
  if (val === null || val === undefined) return "—";
  if (val >= 1000) {
    return (
      new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(val / 1000) + " jt"
    );
  }
  return (
    new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(val) +
    " rb"
  );
}

export default function HomeClient({ regions }: HomeClientProps) {
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState<RegionFilter>("all");
  const [sortBy, setSortBy] = useState<SortMode>("code");

  const { totalPopJuta, kabCount, kotaCount, latestYear } = useMemo(() => {
    let sum = 0;
    let kab = 0;
    let kota = 0;
    let year: number | null = null;

    regions.forEach((r) => {
      if (r.nama.toUpperCase().startsWith("KOTA ")) {
        kota++;
      } else {
        kab++;
      }
      if (typeof r.population === "number") {
        sum += r.population;
      }
      if (r.pop_year && (!year || r.pop_year > year)) {
        year = r.pop_year;
      }
    });

    return {
      totalPopJuta: new Intl.NumberFormat("id-ID", {
        maximumFractionDigits: 1,
      }).format(sum / 1000),
      kabCount: kab,
      kotaCount: kota,
      latestYear: year,
    };
  }, [regions]);

  const filteredRegions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = regions.filter((r) => {
      const isKota = r.nama.toUpperCase().startsWith("KOTA ");
      if (filterType === "kota" && !isKota) return false;
      if (filterType === "kabupaten" && isKota) return false;
      if (!q) return true;
      return r.nama.toLowerCase().includes(q) || String(r.kode).includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === "code") {
        return a.kode - b.kode;
      }
      if (sortBy === "population") {
        return (b.population ?? 0) - (a.population ?? 0);
      }
      return a.nama.localeCompare(b.nama, "id");
    });
  }, [regions, query, filterType, sortBy]);

  return (
    <div className="bg-jabar-canvas min-h-screen text-[#0B2545]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-6 py-10 lg:py-14">
        {/* Hero Section */}
        <section className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          {/* Kolom Kiri */}
          <div className="flex flex-col items-center text-center lg:col-span-5 lg:items-start lg:text-left">
            <div className="flex w-full max-w-md justify-center">
              <AsciiLogo />
            </div>

            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-slate-600">
              Eksplorasi indikator demografi, kemiskinan, ketenagakerjaan, dan
              ekonomi di 27 Kabupaten/Kota Jawa Barat berbasis data resmi BPS.
            </p>

            {/* Search Input */}
            <div className="mt-6 w-full max-w-md">
              <div className="neo-inset flex items-center rounded-xl px-3.5 py-2.5 transition-colors focus-within:border-[#0B2545]">
                <svg
                  className="mr-2.5 h-4 w-4 shrink-0 text-slate-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                    d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 103.5 10.5a7.5 7.5 0 0013.15 6.15z"
                  />
                </svg>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari kabupaten, kota, atau kode BPS..."
                  className="w-full bg-transparent text-sm text-[#0B2545] placeholder-slate-400 focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="ml-2 text-xs font-medium text-slate-400 transition-colors hover:text-[#0B2545]"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>

            {/* Ringkasan Angka Editorial */}
            <dl className="mt-7 grid w-full max-w-md grid-cols-3 divide-x divide-[#E4E4E0] border-t border-[#E4E4E0] pt-5 text-left">
              <div className="pr-4">
                <dt className="font-mono text-[10px] tracking-wider text-slate-500 uppercase">
                  Populasi {latestYear ?? ""}
                </dt>
                <dd className="mt-1 text-lg font-semibold tracking-tight text-[#0B2545] tabular-nums">
                  {totalPopJuta}{" "}
                  <span className="text-xs font-normal text-slate-500">jt</span>
                </dd>
              </div>
              <div className="px-4">
                <dt className="font-mono text-[10px] tracking-wider text-slate-500 uppercase">
                  Wilayah
                </dt>
                <dd className="mt-1 text-lg font-semibold tracking-tight text-[#0B2545] tabular-nums">
                  {regions.length}{" "}
                  <span className="text-xs font-normal text-slate-500">
                    kab/kota
                  </span>
                </dd>
              </div>
              <div className="pl-4">
                <dt className="font-mono text-[10px] tracking-wider text-slate-500 uppercase">
                  Indikator
                </dt>
                <dd className="mt-1 text-lg font-semibold tracking-tight text-[#0B2545] tabular-nums">
                  4{" "}
                  <span className="text-xs font-normal text-slate-500">
                    seri BPS
                  </span>
                </dd>
              </div>
            </dl>
          </div>

          {/* Kolom Kanan: Peta Interaktif */}
          <div className="lg:col-span-7">
            <div className="glass-panel rounded-2xl p-5 sm:p-6">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EFEFED] pb-3">
                <h2 className="font-mono text-[11px] font-medium tracking-wider text-[#0B2545] uppercase">
                  Peta Sebaran Populasi Jawa Barat
                </h2>
                <span className="text-xs text-slate-400">
                  Pilih wilayah untuk detail
                </span>
              </div>

              <JabarMap regions={regions} />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEFED] pt-3 text-[11px] text-slate-400">
                <span>Klik wilayah pada peta untuk membuka profil lengkap</span>
                <span>
                  Sumber:{" "}
                  <a
                    href="https://jabar.bps.go.id/id"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-600 underline decoration-slate-300 underline-offset-2 transition-colors hover:text-[#0B2545]"
                  >
                    Badan Pusat Statistik Provinsi Jawa Barat
                  </a>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Indeks Wilayah */}
        <section className="mt-16 border-t border-[#E4E4E0] pt-12">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#0B2545]">
                Indeks Wilayah
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Menampilkan {filteredRegions.length} dari {regions.length}{" "}
                kabupaten dan kota di Jawa Barat.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Filter Kategori */}
              <div className="inline-flex rounded-lg border border-[#E4E4E0] bg-white p-0.5 text-xs">
                {(
                  [
                    { id: "all", label: `Semua (${regions.length})` },
                    { id: "kabupaten", label: `Kabupaten (${kabCount})` },
                    { id: "kota", label: `Kota (${kotaCount})` },
                  ] as const
                ).map((tab) => {
                  const active = filterType === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterType(tab.id)}
                      className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                        active
                          ? "bg-[#0B2545] text-white"
                          : "text-slate-600 hover:text-[#0B2545]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Urutkan */}
              <div className="inline-flex rounded-lg border border-[#E4E4E0] bg-white p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setSortBy("code")}
                  className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                    sortBy === "code"
                      ? "bg-[#F3F2EE] text-[#0B2545]"
                      : "text-slate-500 hover:text-[#0B2545]"
                  }`}
                >
                  Kode
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy("name")}
                  className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                    sortBy === "name"
                      ? "bg-[#F3F2EE] text-[#0B2545]"
                      : "text-slate-500 hover:text-[#0B2545]"
                  }`}
                >
                  A–Z
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy("population")}
                  className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                    sortBy === "population"
                      ? "bg-[#F3F2EE] text-[#0B2545]"
                      : "text-slate-500 hover:text-[#0B2545]"
                  }`}
                >
                  Populasi
                </button>
              </div>
            </div>
          </div>

          {filteredRegions.length === 0 ? (
            <div className="glass-panel rounded-xl p-10 text-center text-sm text-slate-500">
              Wilayah &ldquo;{query}&rdquo; tidak ditemukan.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredRegions.map((region) => {
                const isKota = region.nama.toUpperCase().startsWith("KOTA ");

                return (
                  <Link
                    key={region.kode}
                    href={`/regions/${region.kode}`}
                    className="neo-card group flex flex-col justify-between rounded-xl px-5 py-4 hover:-translate-y-0.5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={`font-medium ${
                          isKota ? "text-[#9A6B12]" : "text-slate-500"
                        }`}
                      >
                        {isKota ? "Kota" : "Kabupaten"}
                      </span>
                      <span className="font-mono text-slate-400">
                        {region.kode}
                      </span>
                    </div>

                    <div className="mt-2 flex items-baseline justify-between gap-3">
                      <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[#0B2545] transition-colors group-hover:text-[#B8821D]">
                        {region.nama}
                      </h3>
                      <span className="shrink-0 text-xs text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#B8821D]">
                        →
                      </span>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between border-t border-[#F1F1ED] pt-2.5 text-xs">
                      <span className="text-slate-400">
                        Populasi {region.pop_year ?? ""}
                      </span>
                      <span className="font-medium text-[#0B2545] tabular-nums">
                        {formatPopCompact(region.population)}{" "}
                        <span className="font-normal text-slate-400">jiwa</span>
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
