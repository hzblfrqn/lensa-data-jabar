"use client";

import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

function NavLinks() {
  const pathname = usePathname();

  const isHome = pathname === "/" || pathname.startsWith("/regions");
  const isDocs = pathname === "/docs";
  const isCompare = pathname === "/compare";

  return (
    <nav className="flex items-center gap-1 sm:gap-2">
      <Link
        href="/"
        className={`hidden rounded-lg px-3 py-1.5 text-sm transition-colors sm:inline-block ${
          isHome
            ? "font-medium text-[#0B2545] underline decoration-[#B8821D] decoration-2 underline-offset-8"
            : "text-slate-600 hover:text-[#0B2545]"
        }`}
      >
        Peta &amp; Wilayah
      </Link>
      <Link
        href="/docs"
        className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
          isDocs
            ? "font-medium text-[#0B2545] underline decoration-[#B8821D] decoration-2 underline-offset-8"
            : "text-slate-600 hover:text-[#0B2545]"
        }`}
      >
        API
      </Link>
      <Link
        href="/compare"
        className={`ml-1 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
          isCompare
            ? "bg-[#B8821D] text-white"
            : "bg-[#0B2545] text-white hover:bg-[#143761]"
        }`}
      >
        Bandingkan Wilayah
      </Link>
    </nav>
  );
}

function NavLinksFallback() {
  return (
    <nav className="flex items-center gap-1 sm:gap-2">
      <Link
        href="/"
        className="hidden rounded-lg px-3 py-1.5 text-sm text-slate-600 transition-colors hover:text-[#0B2545] sm:inline-block"
      >
        Peta &amp; Wilayah
      </Link>
      <Link
        href="/docs"
        className="rounded-lg px-3 py-1.5 text-sm text-slate-600 transition-colors hover:text-[#0B2545]"
      >
        API
      </Link>
      <Link
        href="/compare"
        className="ml-1 rounded-lg bg-[#0B2545] px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#143761]"
      >
        Bandingkan Wilayah
      </Link>
    </nav>
  );
}

export default function Navbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E4E0] bg-[#F7F6F2]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Image
            src="/logo-icon.png"
            alt="Logo Lensa Data Jabar"
            width={30}
            height={30}
            className="object-contain"
          />
          <span className="text-[15px] font-semibold tracking-[-0.015em] text-[#0B2545]">
            Lensa Data Jabar
          </span>
        </Link>

        <Suspense fallback={<NavLinksFallback />}>
          <NavLinks />
        </Suspense>
      </div>
    </header>
  );
}
