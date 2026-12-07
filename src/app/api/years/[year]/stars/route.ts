import { NextRequest, NextResponse } from "next/server";
import { earnStar, getStarProgress, totalStarCount } from "@/lib/stars";
import { readYearConfig } from "@/lib/year";

export const runtime = "nodejs";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  try {
    await readYearConfig(year);
    const progress = await getStarProgress(year);
    return NextResponse.json({ progress, totalStars: totalStarCount(progress) });
  } catch (error) {
    const status = (error as NodeJS.ErrnoException).code === "ENOENT" ? 404 : 500;
    return NextResponse.json({ error: status === 404 ? "Year not found or not configured." : "Unable to read star progress." }, { status });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  try {
    await readYearConfig(year);
  } catch {
    return NextResponse.json({ error: "Year not found or not configured." }, { status: 404 });
  }

  let body: { day?: number; part?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a star progress request." }, { status: 400 });
  }
  const { day, part } = body;
  if (!Number.isInteger(day) || day! < 1 || day! > 25 || (part !== 1 && part !== 2)) {
    return NextResponse.json({ error: "Provide a day from 1 to 25 and a part of 1 or 2." }, { status: 400 });
  }

  try {
    const { progress, alreadyRecorded } = await earnStar(year, day!, part);
    return NextResponse.json({ progress, totalStars: totalStarCount(progress), alreadyRecorded });
  } catch (error) {
    console.error(`Unable to record the ${year} Day ${day} Part ${part} star.`, error);
    const message = error instanceof Error ? error.message : "Unable to save star progress.";
    const status = message.startsWith("Stars must be recorded in order.") ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
