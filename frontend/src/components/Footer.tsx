import Link from "next/link";
import Image from "next/image";

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-[#16365E] bg-[#0B2545] text-slate-300">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Kolom 1: Identitas */}
          <div className="md:col-span-5">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-white p-1">
                <Image
                  src="/logo-icon.png"
                  alt="Logo Lensa Data Jabar"
                  width={24}
                  height={24}
                  className="object-contain"
                />
              </div>
              <span className="text-[15px] font-semibold tracking-[-0.015em] text-white">
                Lensa Data Jabar
              </span>
            </Link>
            <p className="mt-3.5 max-w-sm text-sm leading-relaxed text-slate-400">
              Eksplorasi dan perbandingan indikator statistik 27 Kabupaten/Kota
              Provinsi Jawa Barat berbasis data terbuka resmi.
            </p>
          </div>

          {/* Kolom 2: Navigasi */}
          <div className="md:col-span-3">
            <h3 className="font-mono text-[11px] font-medium tracking-wider text-slate-400 uppercase">
              Navigasi
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm">
              <li>
                <Link
                  href="/"
                  className="text-slate-300 transition-colors hover:text-white"
                >
                  Beranda
                </Link>
              </li>
              <li>
                <Link
                  href="/compare"
                  className="text-slate-300 transition-colors hover:text-white"
                >
                  Bandingkan Wilayah
                </Link>
              </li>
              <li>
                <Link
                  href="/docs"
                  className="text-slate-300 transition-colors hover:text-white"
                >
                  Dokumentasi API
                </Link>
              </li>
            </ul>
          </div>

          {/* Kolom 3: Sumber & Pengembang */}
          <div className="md:col-span-4">
            <h3 className="font-mono text-[11px] font-medium tracking-wider text-slate-400 uppercase">
              Informasi
            </h3>
            <dl className="mt-3.5 space-y-2.5 text-sm">
              <div>
                <dt className="inline text-slate-400">Sumber Data: </dt>
                <dd className="inline">
                  <a
                    href="https://jabar.bps.go.id/id"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-100 underline decoration-slate-500 underline-offset-4 transition-colors hover:border-white hover:text-white hover:decoration-[#D99B26]"
                  >
                    Badan Pusat Statistik Provinsi Jawa Barat
                  </a>
                </dd>
              </div>
              <div>
                <dt className="inline text-slate-400">Pengembang: </dt>
                <dd className="inline text-slate-100">Arjuna Hizbul</dd>
              </div>
              <div>
                <dt className="inline text-slate-400">GitHub: </dt>
                <dd className="inline">
                  <a
                    href="https://github.com/hzblfrqn"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-100 underline decoration-slate-500 underline-offset-4 transition-colors hover:text-white hover:decoration-[#D99B26]"
                  >
                    github.com/hzblfrqn
                  </a>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Baris Bawah */}
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>
            &copy; {new Date().getFullYear()} Lensa Data Jabar — Arjuna Hizbul. Data bersumber dari
            Badan Pusat Statistik Provinsi Jawa Barat.
          </p>
          <span className="font-mono text-[11px] text-slate-400">v2.0</span>
        </div>
      </div>
    </footer>
  );
}
