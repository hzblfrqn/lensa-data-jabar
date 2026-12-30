"use client";

import Image from "next/image";

const ASCII_LOGO = `
          /\\
         /  \\__
        |  o o o\\
         \\__     \\
      .---. \\     |
     / .-. \\ |    |
    | | / \\ ||   /
     \\ \`-' / |  /
    / \`---'  | /
   /         |/\\
  /             \\
   LENSA DATA JABAR
`;

export default function AsciiLogo() {
  return (
    <div className="group relative flex h-44 w-44 cursor-pointer items-center justify-center select-none">
      {/* Logo Asli */}
      <div className="transition-all duration-300 ease-out group-hover:scale-95 group-hover:opacity-0">
        <Image
          src="/logo.png"
          alt="Lensa Data Jabar"
          width={176}
          height={176}
          className="object-contain drop-shadow-sm"
          priority
        />
      </div>

      {/* ASCII Art saat Hover */}
      <pre
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-[10px] leading-[1.1] font-bold text-[#0B2545] opacity-0 transition-all duration-300 ease-out group-hover:scale-100 group-hover:opacity-100"
      >
        {ASCII_LOGO}
      </pre>
    </div>
  );
}