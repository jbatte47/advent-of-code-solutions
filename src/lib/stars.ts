import path from "node:path";
import { readStarProgress, recordAdventStar, totalStarCount } from "../../shared/star-progress.mjs";
import type { StarPart, StarProgress } from "../../shared/star-progress.mjs";
import { yearDirectory } from "@/lib/year";

export type { StarPart, StarProgress };

export function starProgressPath(year: string): string {
  return path.join(yearDirectory(year), "stars.json");
}

export function getStarProgress(year: string): Promise<StarProgress> {
  return readStarProgress(starProgressPath(year), Number(year));
}

export function earnStar(year: string, day: number, part: StarPart) {
  return recordAdventStar(starProgressPath(year), Number(year), day, part);
}

export { totalStarCount };
