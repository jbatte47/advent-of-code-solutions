import { NextResponse } from "next/server";
import { readAdventContext } from "@/lib/advent-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ context: await readAdventContext() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Unable to read Advent context.", error);
    return NextResponse.json({ error: "Unable to read Advent context." }, { status: 500 });
  }
}
