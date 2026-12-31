import { getCatalog } from "@/lib/server";
import Storefront from "./storefront";
export const dynamic = "force-dynamic";
export default async function Home() {
  return <Storefront initial={await getCatalog()} />;
}
