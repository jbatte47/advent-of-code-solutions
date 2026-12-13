import { promises as fs } from "node:fs";
import path from "node:path";

export type YearConfig = {
  year: number;
  language: string;
  entrypoint: string;
  skills: string[];
  tests?: {
    targetPattern: string;
    command: string;
  };
};

export type Dataset = {
  filename: string;
  label: string;
  day: number;
  part: number;
  bytes: number;
};

const root = process.cwd();
const datasetPattern = /^d(\d{1,2})-p([12])\.txt$/;

export function isYear(value: string): boolean {
  return /^\d{4}$/.test(value);
}

export function yearDirectory(year: string): string {
  if (!isYear(year)) throw new Error("Invalid year");
  return path.join(root, year);
}

export async function readYearConfig(year: string): Promise<YearConfig> {
  const configPath = path.join(yearDirectory(year), `advent-${year}.json`);
  const config = JSON.parse(await fs.readFile(configPath, "utf8")) as YearConfig;
  if (config.year !== Number(year) || !config.language || !config.entrypoint) {
    throw new Error("Invalid year configuration");
  }
  if (config.tests !== undefined && (!config.tests || typeof config.tests !== "object" || Array.isArray(config.tests) ||
    typeof config.tests.targetPattern !== "string" || !config.tests.targetPattern.trim() ||
    typeof config.tests.command !== "string" || !config.tests.command.trim() ||
    !/\{day2?\}/.test(config.tests.targetPattern)
  )) {
    throw new Error("Invalid test configuration. Provide a test target pattern with {day} or {day2}, and a command.");
  }
  return config;
}

export function datasetDirectory(year: string): string {
  return path.join(yearDirectory(year), "data");
}

export function isDatasetFilename(filename: string, day?: number, part?: number): boolean {
  const match = datasetPattern.exec(filename);
  return Boolean(match && Number(match[1]) >= 1 && Number(match[1]) <= 25 && (day === undefined || Number(match[1]) === day) && (part === undefined || Number(match[2]) === part));
}

export function datasetLabel(filename: string): string {
  const match = datasetPattern.exec(filename);
  return match ? `Day ${Number(match[1])} · Part ${match[2]}` : filename;
}

export async function listDatasets(year: string): Promise<Dataset[]> {
  const dir = datasetDirectory(year);
  await fs.mkdir(dir, { recursive: true });
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const datasets = await Promise.all(entries.filter((entry) => entry.isFile() && datasetPattern.test(entry.name)).map(async (entry) => {
    const match = datasetPattern.exec(entry.name)!;
    const stats = await fs.stat(path.join(dir, entry.name));
    return { filename: entry.name, label: datasetLabel(entry.name), day: Number(match[1]), part: Number(match[2]), bytes: stats.size };
  }));
  return datasets.sort((a, b) => a.day - b.day || a.part - b.part);
}

export async function listYears(): Promise<Array<{ year: number; language: string }>> {
  const entries = await fs.readdir(root, { withFileTypes: true });
  const years = await Promise.all(entries.filter((entry) => entry.isDirectory() && isYear(entry.name)).map(async (entry) => {
    try {
      const config = await readYearConfig(entry.name);
      return { year: config.year, language: config.language };
    } catch {
      return null;
    }
  }));
  return years.filter((year): year is { year: number; language: string } => year !== null).sort((a, b) => a.year - b.year);
}
