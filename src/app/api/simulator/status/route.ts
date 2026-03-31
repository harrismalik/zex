import { NextResponse } from "next/server";
import { getSimulatorEngine } from "@/simulator";

export const dynamic = "force-dynamic";

export function GET() {
  const engine = getSimulatorEngine();
  return NextResponse.json(engine.getStatus());
}
