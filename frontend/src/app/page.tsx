import HomeClient from "@/components/HomeClient";
import { getRegions } from "@/lib/api";

export default async function HomePage() {
  const regions = await getRegions();
  return <HomeClient regions={regions} />;
}
