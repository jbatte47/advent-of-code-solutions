import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { AttemptRecord, AttemptSummary } from "@/lib/attempts";
import { isAttemptId } from "@/lib/attempts";
import { yearDirectory } from "@/lib/year";

const attemptsDirectory = (year: string) => path.join(yearDirectory(year), "runs");

export async function saveAttempt(attempt: AttemptRecord, inputSnapshot: Buffer): Promise<void> {
  const directory = attemptsDirectory(String(attempt.year));
  await fs.mkdir(directory, { recursive: true });
  const destination = path.join(directory, attempt.id);
  const temporary = path.join(directory, `.${attempt.id}.tmp-${randomUUID()}`);
  const { stdout, stderr, datasetContent: _datasetContent, ...metadata } = attempt;
  const summary: AttemptSummary = {
    ...metadata,
    stdoutBytes: new TextEncoder().encode(stdout).byteLength,
    stderrBytes: new TextEncoder().encode(stderr).byteLength,
  };

  await fs.mkdir(temporary);
  try {
    const writes = await Promise.allSettled([
      fs.writeFile(path.join(temporary, "metadata.json"), `${JSON.stringify(summary)}\n`, { encoding: "utf8", flag: "wx" }),
      fs.writeFile(path.join(temporary, "input.bin"), inputSnapshot, { flag: "wx" }),
      fs.writeFile(path.join(temporary, "stdout.txt"), stdout, { encoding: "utf8", flag: "wx" }),
      fs.writeFile(path.join(temporary, "stderr.txt"), stderr, { encoding: "utf8", flag: "wx" }),
    ]);
    const failedWrite = writes.find((write) => write.status === "rejected");
    if (failedWrite?.status === "rejected") throw failedWrite.reason;
    await fs.rename(temporary, destination);
  } catch (error) {
    await fs.rm(temporary, { recursive: true, force: true });
    throw error;
  }
}

export async function listAttempts(year: string, limit = Number.POSITIVE_INFINITY): Promise<AttemptSummary[]> {
  const directory = attemptsDirectory(year);
  await fs.mkdir(directory, { recursive: true });
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const ids = entries
    .filter((entry) => entry.isDirectory() && isAttemptId(entry.name));

  const records = await Promise.all(ids.map(async (entry) => {
    try {
      const summary = JSON.parse(await fs.readFile(path.join(directory, entry.name, "metadata.json"), "utf8")) as AttemptSummary;
      if (summary.id !== entry.name || summary.year !== Number(year)) return null;
      return summary;
    } catch (error) {
      console.error(`Unable to read Advent of Code attempt ${entry.name} for ${year}.`, error);
      return null;
    }
  }));

  return records
    .filter((record): record is AttemptSummary => record !== null)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, limit);
}

export async function readAttempt(year: string, id: string): Promise<AttemptRecord | null> {
  if (!isAttemptId(id)) return null;
  try {
    const directory = path.join(attemptsDirectory(year), id);
    const [metadataText, inputSnapshot, stdout, stderr] = await Promise.all([
      fs.readFile(path.join(directory, "metadata.json"), "utf8"),
      fs.readFile(path.join(directory, "input.bin")),
      fs.readFile(path.join(directory, "stdout.txt"), "utf8"),
      fs.readFile(path.join(directory, "stderr.txt"), "utf8"),
    ]);
    const metadata = JSON.parse(metadataText) as AttemptSummary;
    if (metadata.id !== id || metadata.year !== Number(year)) return null;
    return { ...metadata, datasetContent: inputSnapshot.toString("utf8"), stdout, stderr };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
