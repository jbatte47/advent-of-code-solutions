import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { readStarProgress, recordAdventStar, totalStarCount } from "../../shared/star-progress.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const runtimeDirectory = path.join(projectRoot, ".wizzleby", "runtime");
const contextPath = path.join(runtimeDirectory, "advent-context.json");
const expressionPath = path.join(runtimeDirectory, "presentation.json");
const attemptIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const textResult = (value) => ({
  content: [{ type: "text", text: JSON.stringify(value, null, 2) }],
});

async function writeJsonAtomically(destination, value) {
  await fs.mkdir(path.dirname(destination), { recursive: true });
  const temporary = `${destination}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
    await fs.rename(temporary, destination);
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => undefined);
    throw error;
  }
}

async function configuredYears() {
  const entries = await fs.readdir(projectRoot, { withFileTypes: true });
  const years = await Promise.all(entries
    .filter((entry) => entry.isDirectory() && /^\d{4}$/.test(entry.name))
    .map(async (entry) => {
      try {
        const config = JSON.parse(await fs.readFile(path.join(projectRoot, entry.name, `advent-${entry.name}.json`), "utf8"));
        if (config.year !== Number(entry.name) || typeof config.language !== "string" || typeof config.entrypoint !== "string") return null;
        return { year: config.year, language: config.language };
      } catch {
        return null;
      }
    }));
  return years.filter(Boolean).sort((left, right) => left.year - right.year);
}

async function loadStoredContext() {
  try {
    const value = JSON.parse(await fs.readFile(contextPath, "utf8"));
    if (!Number.isInteger(value.year) || value.year < 2015 || !Number.isInteger(value.day) || value.day < 1 || value.day > 25 || ![1, 2].includes(value.part)) {
      throw new Error("The saved Advent context has invalid fields. Use update_advent_context to set a valid year, day, and part.");
    }
    return value;
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

async function currentContext({ allowUnconfiguredYear = false } = {}) {
  const [saved, years] = await Promise.all([loadStoredContext(), configuredYears()]);
  if (years.length === 0) throw new Error("No configured Advent years were found. Add a year folder with advent-{year}.json first.");
  const active = saved ?? { year: years.at(-1).year, day: 1, part: 1 };
  if (!allowUnconfiguredYear && !years.some((year) => year.year === active.year)) {
    throw new Error(`Year ${active.year} is not configured. Call update_advent_context with one of: ${years.map((year) => year.year).join(", ")}.`);
  }
  return { active, years };
}

async function readAttemptSummaries(year) {
  const directory = path.join(projectRoot, String(year), "runs");
  let entries;
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
  const summaries = await Promise.all(entries
    .filter((entry) => entry.isDirectory() && attemptIdPattern.test(entry.name))
    .map(async (entry) => {
      try {
        const record = JSON.parse(await fs.readFile(path.join(directory, entry.name, "metadata.json"), "utf8"));
        return record.id === entry.name && record.year === year ? record : null;
      } catch (error) {
        console.error(`Unable to read attempt metadata for ${year}/${entry.name}:`, error);
        return null;
      }
    }));
  return summaries.filter(Boolean).sort((left, right) => right.startedAt.localeCompare(left.startedAt));
}

async function readFullAttempt(year, summary) {
  const directory = path.join(projectRoot, String(year), "runs", summary.id);
  const [input, stdout, stderr] = await Promise.all([
    fs.readFile(path.join(directory, "input.bin")),
    fs.readFile(path.join(directory, "stdout.txt"), "utf8"),
    fs.readFile(path.join(directory, "stderr.txt"), "utf8"),
  ]);
  return {
    ...summary,
    inputSnapshot: input.toString("utf8"),
    stdout,
    stderr,
  };
}

const server = new McpServer({ name: "wizzleby-workbench", version: "1.0.0" });

server.registerTool(
  "get_advent_context",
  {
    title: "Get Advent context",
    description: "Read Wizzleby's saved active year, day, and part, the year's earned star progress, plus the ten newest attempt summaries and up to three full attempt records. Full records include the exact input snapshot, command, exit state, stdout, and stderr. Call this at the start of puzzle work or after returning from the workbench; use the evidence to decide the next step.",
    inputSchema: z.object({}).strict(),
  },
  async () => {
    try {
      const { active, years } = await currentContext();
      const [summaries, stars] = await Promise.all([
        readAttemptSummaries(active.year),
        readStarProgress(path.join(projectRoot, String(active.year), "stars.json"), active.year),
      ]);
      const details = await Promise.all(summaries.slice(0, 3).map(async (summary) => {
        try {
          return await readFullAttempt(active.year, summary);
        } catch (error) {
          return { ...summary, detailUnavailable: error instanceof Error ? error.message : "Attempt details could not be read." };
        }
      }));
      return textResult({
        active,
        configuredYears: years,
        starProgress: stars.stars,
        totalStars: totalStarCount(stars),
        recentAttempts: summaries.slice(0, 10),
        latestFullAttempts: details,
      });
    } catch (error) {
      return { ...textResult({ error: error instanceof Error ? error.message : "Unable to load Advent context." }), isError: true };
    }
  },
);

const updateContextSchema = z.object({
  year: z.number().int().min(2015).max(9999).optional().describe("Configured Advent year to make active."),
  day: z.number().int().min(1).max(25).optional().describe("Puzzle day to make active."),
  part: z.number().int().refine((value) => value === 1 || value === 2, "Part must be 1 or 2.").optional().describe("Puzzle part to make active."),
}).strict().refine((value) => Object.keys(value).length > 0, "Set at least one of year, day, or part.");

server.registerTool(
  "update_advent_context",
  {
    title: "Update Advent context",
    description: "Persist the active Advent year, day, and/or part after confirmed progress. Only update when the developer earns a star or explicitly confirms completion; a run attempt or zero exit code alone is not proof. Omitted fields keep their current values, except changing to a different year resets omitted day and part to 1. The state is local to this repository and shared by configured agents.",
    inputSchema: updateContextSchema,
  },
  async (changes) => {
    try {
      const { active, years } = await currentContext({ allowUnconfiguredYear: changes.year !== undefined });
      const targetYear = changes.year ?? active.year;
      if (!years.some((year) => year.year === targetYear)) {
        throw new Error(`Year ${targetYear} is not configured. Available years: ${years.map((year) => year.year).join(", ")}.`);
      }
      const changedYear = targetYear !== active.year;
      const updated = {
        year: targetYear,
        day: changes.day ?? (changedYear ? 1 : active.day),
        part: changes.part ?? (changedYear ? 1 : active.part),
        updatedAt: new Date().toISOString(),
      };
      await writeJsonAtomically(contextPath, updated);
      return textResult({ previous: active, current: updated, saved: true });
    } catch (error) {
      return { ...textResult({ error: error instanceof Error ? error.message : "Unable to update Advent context." }), isError: true };
    }
  },
);

server.registerTool(
  "record_advent_star",
  {
    title: "Record an earned Advent star",
    description: "Record that the developer earned the next Advent of Code star in sequence. Call only after the developer confirms Advent awarded it; do not infer it from a successful run. Stars are stored as a single count in the checked-in <year>/stars.json file. Recording an already-earned star is idempotent; skipping ahead is rejected. This does not move the active year/day/part context. Year defaults to the active context; day and part are required.",
    inputSchema: z.object({
      year: z.number().int().min(2015).max(9999).optional().describe("Configured Advent year; defaults to the active context year."),
      day: z.number().int().min(1).max(25).describe("Day whose star was earned."),
      part: z.number().int().refine((value) => value === 1 || value === 2, "Part must be 1 or 2.").describe("Part whose star was earned."),
    }).strict(),
  },
  async ({ year: requestedYear, day, part }) => {
    try {
      const years = await configuredYears();
      const year = requestedYear ?? (await currentContext()).active.year;
      if (!years.some((entry) => entry.year === year)) {
        throw new Error(`Year ${year} is not configured. Available years: ${years.map((entry) => entry.year).join(", ")}.`);
      }
      const { progress, alreadyRecorded } = await recordAdventStar(path.join(projectRoot, String(year), "stars.json"), year, day, part);
      const count = Math.max(0, Math.min(2, progress.stars - (day - 1) * 2));
      return textResult({ year, day, part, dayStars: count, totalStars: totalStarCount(progress), alreadyRecorded, progress });
    } catch (error) {
      return { ...textResult({ error: error instanceof Error ? error.message : "Unable to record the Advent star." }), isError: true };
    }
  },
);

server.registerTool(
  "set_expression",
  {
    title: "Set Wizzleby's expression",
    description: "Record a small semantic expression cue for the local Wizzleby companion. Use sparingly and only when it fits the current moment; this records intent in workspace-local runtime state for a renderer to consume and does not control timing or animation.",
    inputSchema: z.object({
      expression: z.enum(["welcoming", "contemplative", "inquisitive", "conspiratorial", "scrutinizing", "celebratory", "reassuring", "withholding"]).describe("Semantic expression intent."),
      intensity: z.enum(["subtle", "pronounced"]).default("subtle").describe("Strength of the expression cue; use subtle by default."),
    }).strict(),
  },
  async ({ expression, intensity }) => {
    const state = { expression, intensity, updatedAt: new Date().toISOString() };
    try {
      await writeJsonAtomically(expressionPath, state);
      return textResult({ ...state, saved: true, rendererConnected: false });
    } catch (error) {
      return { ...textResult({ error: error instanceof Error ? error.message : "Unable to save expression state." }), isError: true };
    }
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
