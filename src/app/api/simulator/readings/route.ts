import { NextResponse } from "next/server";
import { getSimulatorEngine } from "@/simulator";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const count = parseInt(searchParams.get("count") ?? "100", 10);
  const engine = getSimulatorEngine();
  const readings = engine.getReadings(Math.min(count, 200));
  return NextResponse.json({ readings, count: readings.length });
}
