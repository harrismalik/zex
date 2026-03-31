import { NextResponse } from "next/server";
import { getSimulatorEngine } from "@/simulator";

export const dynamic = "force-dynamic";

export function GET() {
  const engine = getSimulatorEngine();
  const reading = engine.getLatestReading();
  if (!reading) {
    return NextResponse.json(
      { error: "No readings available. Start a scenario first." },
      { status: 404 }
    );
  }
  return NextResponse.json(reading);
}
