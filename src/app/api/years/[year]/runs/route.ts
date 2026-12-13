import { NextRequest, NextResponse } from "next/server";
import { listAttempts } from "@/lib/attempt-store";
import { readYearConfig } from "@/lib/year";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  try {
    await readYearConfig(year);
    const requestedLimit = Number(request.nextUrl.searchParams.get("limit") ?? 25);
    const limit = Number.isInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 100) : 25;
    return NextResponse.json({ attempts: await listAttempts(year, limit) });
  } catch {
    return NextResponse.json({ error: "Year not found or attempt history is unavailable." }, { status: 404 });
  }
}
