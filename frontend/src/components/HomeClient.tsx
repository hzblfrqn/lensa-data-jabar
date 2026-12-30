"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { Region } from "@/types/region";
import AsciiLogo from "@/components/AsciiLogo";
import JabarMap from "@/components/JabarMap";

interface HomeClientProps {
  regions: Region[];
}

export default function HomeClient({ regions }: HomeClientProps) {
  const [query, setQuery] = useState("");

  const filteredRegions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return regions;
    return regions.filter(
      (r) =>
        r.nama.toLowerCase().includes(q) || String(r.kode).includes(q)
    );
  }, [regions, query]);

  return (
    <div className="bg-jabar-canvas min-h-screen text-[#0B2545]">
      {/* Navbar Glassmorphic */}
      <header className="glass-panel sticky top-0 z-30 border-b border-white/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/logo.png"
              alt="Logo Lensa Data Jabar"
              width={32}
              height={32}
              className="object-contain"
            />
            <span className="text-base font-bold tracking-tight text-[#0B2545]">
              Lensa Data Jabar
            </span>
          </Link>

          <nav className="flex items-center gap-3">
            <Link
              href="/docs"
              className="neo-card rounded-xl px-4 py-2 text-sm font-medium text-[#0B2545] transition-transform hover:-translate-y-0.5"
            >
              Dokumentasi API
            </Link>
            <Link
              href="/compare"
              className="rounded-xl bg-[#0B2545] px-4 py-2 text-sm font-medium text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-[#133863]"
            >
              Bandingkan Wilayah
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        {/* Hero Section: Kiri (Logo, Deskripsi, Search) & Kanan (Peta Jabar) */}
        <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Kolom Kiri */}
          <div className="flex flex-col items-center text-center lg:col-span-5 lg:items-start lg:text-left">
            <AsciiLogo />

            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-600">
              Eksplorasi indikator demografi, kemiskinan, ketenagakerjaan, dan
              ekonomi di 27 Kabupaten/Kota Provinsi Jawa Barat berbasis data
              resmi BPS dengan ringkasan analitik AI.
            </p>

            {/* Search Bar Neumorphic */}
            <div className="mt-6 w-full max-w-md">
              <div className="neo-inset flex items-center rounded-2xl px-4 py-3">
                <svg
                  className="mr-3 h-5 w-5 text-slate-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 103.5 10.5a7.5 7.5 0 0013.15 6.15z"
                  />
                </svg>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari kabupaten/kota atau kode BPS..."
                  className="w-full bg-transparent text-sm text-[#0B2545] placeholder-slate-400 focus:outline-none"
                />
                {query && (
                  <button
                    onClick={() => setQuery("")}
                    className="ml-2 text-xs font-medium text-slate-400 hover:text-[#0B2545]"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Peta Interaktif */}
          <div className="lg:col-span-7">
            <div className="glass-panel rounded-3xl p-5">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Peta Interaktif Jawa Barat
                </span>
                <span className="text-xs text-slate-400">
                  Arahkan kursor untuk populasi • Klik untuk detail
                </span>
              </div>
              <JabarMap regions={regions} />
            </div>
          </div>
        </section>

        {/* Daftar Manual Wilayah di Bawah */}
        <section className="mt-16">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#0B2545]">
              Daftar Wilayah ({filteredRegions.length})
            </h2>
          </div>

          {filteredRegions.length === 0 ? (
            <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-500">
              Wilayah &ldquo;{query}&rdquo; tidak ditemukan.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredRegions.map((region) => (
                <Link
                  key={region.kode}
                  href={`/regions/${region.kode}`}
                  className="neo-card group rounded-2xl p-5 transition-all duration-200 hover:-translate-y-1"
                >
                  <p className="text-xs font-medium text-slate-400">
                    Kode: {region.kode}
                  </p>
                  <h3 className="mt-1 text-base font-bold text-[#0B2545] transition-colors group-hover:text-[#D99B26]">
                    {region.nama}
                  </h3>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}