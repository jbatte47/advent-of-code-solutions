import { NextResponse } from "next/server";
import { listYears } from "@/lib/year";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ years: await listYears() });
}
