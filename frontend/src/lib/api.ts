import { cacheLife } from "next/cache";
import type { Region, RegionDetail } from "@/types/region";

const getApiUrl = () =>
  process.env.NEXT_PUBLIC_API_URL || "https://lensa-data-jabar-api-1.vercel.app";

export async function getRegions(): Promise<Region[]> {
  "use cache";
  cacheLife("hours");

  const res = await fetch(`${getApiUrl()}/api/v1/regions`);
  if (!res.ok) {
    throw new Error("Gagal mengambil daftar wilayah");
  }
  return res.json();
}

export async function getRegionDetail(kode: string): Promise<RegionDetail> {
  "use cache";
  cacheLife("hours");

  const res = await fetch(`${getApiUrl()}/api/v1/regions/${kode}`);
  if (!res.ok) {
    throw new Error("Gagal mengambil detail wilayah");
  }
  return res.json();
}
