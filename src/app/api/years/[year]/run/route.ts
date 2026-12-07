import { createHash, randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import type { AttemptRecord, AttemptStatus } from "@/lib/attempts";
import { saveAttempt } from "@/lib/attempt-store";
import { datasetDirectory, isDatasetFilename, readYearConfig } from "@/lib/year";

export const runtime = "nodejs";
export const maxDuration = 130;

function commandWords(command: string): string[] {
  const words = command.match(/(?:[^\s"']+|"[^\"]*"|'[^']*')+/g) ?? [];
  return words.map((word) => word.replace(/^(?:"([\s\S]*)"|'([\s\S]*)')$/, (_match, doubleQuoted, singleQuoted) => doubleQuoted ?? singleQuoted));
}

type ProcessResult = {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  signal: string | null;
  timedOut: boolean;
  spawnError?: string;
};

function runProcess(executable: string, args: string[], cwd: string): Promise<ProcessResult> {
  return new Promise((resolve) => {
    let child: ChildProcess;
    try {
      child = spawn(executable, args, {
        cwd,
        shell: false,
        windowsHide: true,
        env: { ...process.env, FORCE_COLOR: "0" },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to start the solution process.";
      resolve({ stdout: "", stderr: `[Harness] ${message}\n`, exitCode: null, signal: null, timedOut: false, spawnError: message });
      return;
    }

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let spawnError: string | undefined;
    let settled = false;
    let forceKill: NodeJS.Timeout | undefined;
    const finish = (exitCode: number | null, signal: NodeJS.Signals | null = null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (forceKill) clearTimeout(forceKill);
      resolve({ stdout, stderr, exitCode, signal, timedOut, spawnError });
    };
    const timeout = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      forceKill = setTimeout(() => child.kill("SIGKILL"), 2_000);
      forceKill.unref();
      stderr += "\n[Harness] Process exceeded the 120 second time limit.\n";
    }, 120_000);
    timeout.unref();

    child.stdout?.on("data", (chunk: Buffer) => { stdout += chunk.toString("utf8"); });
    child.stderr?.on("data", (chunk: Buffer) => { stderr += chunk.toString("utf8"); });
    child.on("error", (error) => {
      spawnError = error.message;
      stderr += `[Harness] ${error.message}\n`;
      finish(null);
    });
    child.on("close", (code, signal) => finish(code, signal));
  });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  let config;
  try {
    config = await readYearConfig(year);
  } catch {
    return NextResponse.json({ error: "Year not found or not configured." }, { status: 404 });
  }

  let body: { day?: number; part?: number; dataset?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON run request." }, { status: 400 });
  }
  const { day, part, dataset } = body;
  const validPuzzle = Number.isInteger(day) && day! >= 1 && day! <= 25 && [1, 2].includes(part!);
  const validDataset = validPuzzle && typeof dataset === "string" && isDatasetFilename(dataset, day!) && (dataset === `d${day}-p1.txt` || part === 2 && isDatasetFilename(dataset, day!, 2));
  if (!validDataset) {
    return NextResponse.json({ error: "Choose a valid day, part, and dataset for that day. Part 2 may reuse its Part 1 input." }, { status: 400 });
  }

  try {
    const words = commandWords(config.entrypoint);
    if (words.length === 0) return NextResponse.json({ error: "The configured entry point is empty." }, { status: 500 });

    const workingDirectory = path.join(process.cwd(), year);
    const inputPath = path.join(datasetDirectory(year), dataset);
    const input = await fs.readFile(inputPath);
    const started = new Date();
    const args = [...words.slice(1), "--day", String(day), "--part", String(part), "--input", inputPath];
    const result = await runProcess(words[0], args, workingDirectory);
    const completed = new Date();
    const status: AttemptStatus = result.spawnError ? "spawn_error" : result.timedOut ? "timed_out" : result.exitCode === 0 ? "completed" : "failed";
    const attempt: AttemptRecord = {
      id: randomUUID(),
      year: config.year,
      day: day!,
      part: part!,
      dataset,
      datasetContent: input.toString("utf8"),
      datasetBytes: input.byteLength,
      datasetSha256: createHash("sha256").update(input).digest("hex"),
      command: config.entrypoint,
      executable: words[0],
      args: [...words.slice(1), "--day", String(day), "--part", String(part), "--input", path.posix.join(year, "data", dataset)],
      workingDirectory: year,
      startedAt: started.toISOString(),
      completedAt: completed.toISOString(),
      durationMs: completed.getTime() - started.getTime(),
      status,
      exitCode: result.exitCode,
      signal: result.signal,
      timedOut: result.timedOut,
      spawnError: result.spawnError,
      stdout: result.stdout,
      stderr: result.stderr,
    };

    try {
      await saveAttempt(attempt, input);
    } catch (error) {
      console.error(`Unable to persist Advent of Code attempt ${attempt.id}.`, error);
      return NextResponse.json({ error: "The run finished, but its attempt record could not be saved.", attempt }, { status: 500 });
    }

    return NextResponse.json(attempt, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to run or record the solution." }, { status: 500 });
  }
}
