import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

function emptyProgress(year) {
  return { year, stars: 0, updatedAt: null };
}

function validateProgress(value, year) {
  if (!value || value.year !== year || !Number.isInteger(value.stars) || value.stars < 0 || value.stars > 50) {
    throw new Error(`The ${year} star progress file has an invalid shape.`);
  }
  return { year, stars: value.stars, updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : null };
}

export async function readStarProgress(filePath, year) {
  try {
    const stored = JSON.parse(await fs.readFile(filePath, "utf8"));
    return validateProgress(stored, year);
  } catch (error) {
    if (error?.code === "ENOENT") return emptyProgress(year);
    throw error;
  }
}

export async function recordAdventStar(filePath, year, day, part) {
  if (!Number.isInteger(year) || year < 2015 || !Number.isInteger(day) || day < 1 || day > 25 || (part !== 1 && part !== 2)) {
    throw new Error("A valid Advent year, day (1–25), and part (1 or 2) are required.");
  }
  const current = await readStarProgress(filePath, year);
  const requestedStar = (day - 1) * 2 + part;
  if (requestedStar <= current.stars) return { progress: current, alreadyRecorded: true };
  if (requestedStar !== current.stars + 1) {
    const nextStar = current.stars + 1;
    const nextDay = Math.ceil(nextStar / 2);
    const nextPart = nextStar % 2 === 1 ? 1 : 2;
    throw new Error(`Stars must be recorded in order. The next star is Day ${nextDay}, Part ${nextPart}.`);
  }

  const progress = {
    year,
    stars: requestedStar,
    updatedAt: new Date().toISOString(),
  };
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporary, `${JSON.stringify(progress, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
    await fs.rename(temporary, filePath);
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => undefined);
    throw error;
  }
  return { progress, alreadyRecorded: false };
}

export function totalStarCount(progress) {
  return progress.stars;
}
