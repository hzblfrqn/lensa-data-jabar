"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

export default function Navbar() {
  const pathname = usePathname();

  const isDocs = pathname === "/docs";
  const isCompare = pathname === "/compare";

  return (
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
            className={`rounded-xl px-4 py-2 text-sm font-medium transition-all hover:-translate-y-0.5 ${
              isDocs
                ? "neo-inset font-semibold text-[#D99B26]"
                : "neo-card text-[#0B2545]"
            }`}
          >
            Dokumentasi API
          </Link>
          <Link
            href="/compare"
            className={`rounded-xl px-4 py-2 text-sm font-medium transition-all hover:-translate-y-0.5 ${
              isCompare
                ? "bg-[#D99B26] text-white shadow-md"
                : "bg-[#0B2545] text-white shadow-md hover:bg-[#133863]"
            }`}
          >
            Bandingkan Wilayah
          </Link>
        </nav>
      </div>
    </header>
  );
}