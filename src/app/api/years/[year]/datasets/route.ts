import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { datasetDirectory, isDatasetFilename, listDatasets, readYearConfig } from "@/lib/year";

export const runtime = "nodejs";
const maxBytes = 1_000_000;

export async function GET(request: NextRequest, { params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  try {
    await readYearConfig(year);
    const filename = request.nextUrl.searchParams.get("filename");
    if (filename) {
      if (!isDatasetFilename(filename)) return NextResponse.json({ error: "Invalid dataset filename." }, { status: 400 });
      const content = await fs.readFile(path.join(datasetDirectory(year), filename), "utf8");
      return NextResponse.json({ dataset: { filename, content } });
    }
    return NextResponse.json({ datasets: await listDatasets(year) });
  } catch (error) {
    const status = (error as NodeJS.ErrnoException).code === "ENOENT" ? 404 : 500;
    return NextResponse.json({ error: status === 404 ? "Year or dataset not found." : "Unable to read datasets." }, { status });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  let config;
  try {
    config = await readYearConfig(year);
  } catch {
    return NextResponse.json({ error: "Year not found or not configured." }, { status: 404 });
  }

  let body: { day?: number; part?: number; input?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON dataset request." }, { status: 400 });
  }

  const { day, part, input } = body;
  if (!Number.isInteger(day) || day! < 1 || day! > 25 || ![1, 2].includes(part!) || typeof input !== "string" || input.length === 0) {
    return NextResponse.json({ error: "Provide a day, part, and non-empty puzzle input." }, { status: 400 });
  }

  const inputBytes = Buffer.from(input, "utf8");
  if (inputBytes.byteLength > maxBytes) return NextResponse.json({ error: "Puzzle input must be smaller than 1 MB." }, { status: 413 });

  const filename = `d${day}-p${part}.txt`;
  const directory = datasetDirectory(year);
  const destination = path.join(directory, filename);
  const temporary = path.join(directory, `.${filename}.${randomUUID()}.tmp`);
  try {
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(temporary, inputBytes, { flag: "wx" });
    await fs.rename(temporary, destination);
    const dataset = (await listDatasets(year)).find((item) => item.filename === filename);
    return NextResponse.json({ dataset }, { status: 201 });
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => undefined);
    console.error(`Unable to save puzzle input ${year}/${filename}.`, error);
    return NextResponse.json({ error: "Unable to save puzzle input." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  try {
    await readYearConfig(year);
    const body = await request.json() as { filename?: string };
    if (typeof body.filename !== "string" || !isDatasetFilename(body.filename)) {
      return NextResponse.json({ error: "Invalid dataset filename." }, { status: 400 });
    }
    await fs.unlink(path.join(datasetDirectory(year), body.filename));
    return NextResponse.json({ removed: body.filename });
  } catch (error) {
    const status = (error as NodeJS.ErrnoException).code === "ENOENT" ? 404 : 500;
    return NextResponse.json({ error: status === 404 ? "Dataset not found." : "Unable to remove dataset." }, { status });
  }
}
