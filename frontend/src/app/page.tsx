import HomeClient from "@/components/HomeClient";
import type { Region } from "@/types/region";

export const instant = false;

async function getRegions(): Promise<Region[]> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const res = await fetch(`${apiUrl}/api/v1/regions`, {
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error("Gagal mengambil daftar wilayah");
  }

  return res.json();
}

export default async function HomePage() {
  const regions = await getRegions();
  return <HomeClient regions={regions} />;
}