import { NextResponse } from "next/server";
import { getSimulatorEngine, SCENARIOS } from "@/simulator";
import type { ScenarioType } from "@/simulator";
import { initWatcher } from "@/lib/watcher";

export const dynamic = "force-dynamic";

const VALID_SCENARIOS: ScenarioType[] = ["normal", "gradual_breach", "sudden_spike"];

export async function POST(request: Request) {
  const body = await request.json() as { scenario?: string };
  const scenario = body.scenario;

  if (!scenario || !VALID_SCENARIOS.includes(scenario as ScenarioType)) {
    return NextResponse.json(
      {
        error: `Invalid scenario. Must be one of: ${VALID_SCENARIOS.join(", ")}`,
      },
      { status: 400 }
    );
  }

  initWatcher();
  const engine = getSimulatorEngine();
  engine.start(scenario as ScenarioType);

  return NextResponse.json({
    message: `Scenario "${scenario}" started`,
    config: SCENARIOS[scenario as ScenarioType],
    status: engine.getStatus(),
  });
}
