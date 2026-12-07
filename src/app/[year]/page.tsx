import { notFound } from "next/navigation";
import YearWorkbench from "@/components/year-workbench";
import { listAttempts } from "@/lib/attempt-store";
import { readAdventContext } from "@/lib/advent-context";
import { getStarProgress } from "@/lib/stars";
import { listDatasets, listYears, readYearConfig } from "@/lib/year";

export const dynamic = "force-dynamic";

export default async function YearPage({ params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  try {
    const [config, datasets, years, attempts, stars, adventContext] = await Promise.all([readYearConfig(year), listDatasets(year), listYears(), listAttempts(year, 25), getStarProgress(year), readAdventContext()]);
    return <YearWorkbench config={config} initialDatasets={datasets} initialAttempts={attempts} initialStars={stars.stars} initialContext={adventContext} years={years} />;
  } catch {
    notFound();
  }
}
