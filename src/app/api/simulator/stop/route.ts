import { NextResponse } from "next/server";
import { getSimulatorEngine } from "@/simulator";

export const dynamic = "force-dynamic";

export async function POST() {
  const engine = getSimulatorEngine();
  engine.stop();

  return NextResponse.json({
    message: "Simulator stopped",
    status: engine.getStatus(),
  });
}
