import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { commandWords, runSubprocess } from "@/lib/subprocess";
import { readYearConfig, yearDirectory } from "@/lib/year";
import { resolveDayTestTarget } from "@/lib/year-tests";

export const runtime = "nodejs";
export const maxDuration = 130;

function parseDay(value: string | null): number | null {
  if (!value || !/^\d{1,2}$/.test(value)) return null;
  const day = Number(value);
  return Number.isInteger(day) && day >= 1 && day <= 25 ? day : null;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  try {
    await readYearConfig(year);
  } catch {
    return NextResponse.json({ error: "Year not found or not configured." }, { status: 404 });
  }
  const day = parseDay(request.nextUrl.searchParams.get("day"));
  if (!day) return NextResponse.json({ error: "Provide a day from 1 to 25." }, { status: 400 });

  try {
    const testTarget = await resolveDayTestTarget(year, day);
    return NextResponse.json({ day, ...testTarget });
  } catch (error) {
    console.error(`Unable to inspect tests for ${year} Day ${day}.`, error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to inspect this day's tests." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  try {
    await readYearConfig(year);
  } catch {
    return NextResponse.json({ error: "Year not found or not configured." }, { status: 404 });
  }

  let body: { day?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a test run request." }, { status: 400 });
  }
  const { day } = body;
  if (!Number.isInteger(day) || day! < 1 || day! > 25) {
    return NextResponse.json({ error: "Provide a day from 1 to 25." }, { status: 400 });
  }

  try {
    const testTarget = await resolveDayTestTarget(year, day!);
    if (!testTarget.available || !testTarget.target) {
      return NextResponse.json({ error: testTarget.message }, { status: 409 });
    }
    const [executable, ...args] = testTarget.command;
    const started = new Date();
    const processResult = await runSubprocess(executable, args, yearDirectory(year));
    const completed = new Date();
    const status = processResult.spawnError ? "spawn_error" : processResult.timedOut ? "timed_out" : processResult.exitCode === 0 ? "completed" : "failed";
    return NextResponse.json({
      test: {
        id: randomUUID(),
        year: Number(year),
        day: day!,
        target: testTarget.target,
        command: testTarget.command,
        startedAt: started.toISOString(),
        completedAt: completed.toISOString(),
        durationMs: completed.getTime() - started.getTime(),
        status,
        exitCode: processResult.exitCode,
        signal: processResult.signal,
        timedOut: processResult.timedOut,
        spawnError: processResult.spawnError,
        stdout: processResult.stdout,
        stderr: processResult.stderr,
      },
    }, { status: 200 });
  } catch (error) {
    console.error(`Unable to run tests for ${year} Day ${day}.`, error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to run this day's tests." }, { status: 500 });
  }
}
