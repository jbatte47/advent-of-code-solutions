export type StarPart = 1 | 2;

export type StarProgress = {
  year: number;
  stars: number;
  updatedAt: string | null;
};

export function readStarProgress(filePath: string, year: number): Promise<StarProgress>;
export function recordAdventStar(filePath: string, year: number, day: number, part: StarPart): Promise<{ progress: StarProgress; alreadyRecorded: boolean }>;
export function totalStarCount(progress: StarProgress): number;
