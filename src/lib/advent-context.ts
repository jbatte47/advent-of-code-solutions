import { promises as fs } from "node:fs";
import path from "node:path";

export type AdventContext = {
  year: number;
  day: number;
  part: 1 | 2;
  updatedAt?: string;
};

const contextPath = path.join(process.cwd(), ".wizzleby", "runtime", "advent-context.json");

export async function readAdventContext(): Promise<AdventContext | null> {
  try {
    const value = JSON.parse(await fs.readFile(contextPath, "utf8")) as AdventContext;
    if (!Number.isInteger(value.year) || value.year < 2015 || !Number.isInteger(value.day) || value.day < 1 || value.day > 25 || (value.part !== 1 && value.part !== 2)) {
      throw new Error("Saved Advent context has invalid fields.");
    }
    return value;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

