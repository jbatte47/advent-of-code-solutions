import { promises as fs } from "node:fs";
import path from "node:path";
import { commandWords } from "@/lib/subprocess";
import { readYearConfig, yearDirectory } from "@/lib/year";

export type DayTestTarget = {
  available: boolean;
  target: string | null;
  command: string[];
  message: string;
};

export async function resolveDayTestTarget(year: string, day: number): Promise<DayTestTarget> {
  if (!Number.isInteger(day) || day < 1 || day > 25) throw new Error("Choose a day from 1 to 25.");
  const config = await readYearConfig(year);
  if (!config.tests) {
    return { available: false, target: null, command: [], message: "No test command is configured for this year." };
  }

  const day2 = String(day).padStart(2, "0");
  const targetPattern = config.tests.targetPattern.replaceAll("{day2}", day2).replaceAll("{day}", String(day));
  const root = yearDirectory(year);
  const absoluteTarget = path.resolve(root, targetPattern);
  const relativeTarget = path.relative(root, absoluteTarget);
  if (!relativeTarget || relativeTarget === ".." || relativeTarget.startsWith(`..${path.sep}`) || path.isAbsolute(relativeTarget)) {
    throw new Error("The configured test target must stay inside its year folder.");
  }
  const target = relativeTarget.split(path.sep).join("/");
  const command = commandWords(config.tests.command).map((word) => word
    .replaceAll("{day2}", day2)
    .replaceAll("{day}", String(day))
    .replaceAll("{testFile}", target));
  if (command.length === 0) throw new Error("The configured test command is empty.");

  try {
    const stats = await fs.stat(absoluteTarget);
    if (stats.isFile()) return { available: true, target, command, message: "" };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  return { available: false, target, command, message: `No tests for Day ${day}.` };
}
