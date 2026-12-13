import { NextResponse } from "next/server";
import { readAttempt } from "@/lib/attempt-store";
import { readYearConfig } from "@/lib/year";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ year: string; id: string }> }) {
  const { year, id } = await params;
  try {
    await readYearConfig(year);
  } catch {
    return NextResponse.json({ error: "Year not found or not configured." }, { status: 404 });
  }

  try {
    const attempt = await readAttempt(year, id);
    if (!attempt) return NextResponse.json({ error: "Run not found." }, { status: 404 });
    return NextResponse.json({ attempt });
  } catch (error) {
    console.error(`Unable to read run ${year}/${id}.`, error);
    return NextResponse.json({ error: "Unable to read this run." }, { status: 500 });
  }
}
