/**
 * Cloud Watcher — connects simulator breach events to IOTA Tangle writes + Twilio alerts.
 *
 * When the simulator emits a 'breach' event, the watcher:
 * 1. Ensures a carrier DID exists (creates one if needed)
 * 2. Writes a CRITICAL_ALERT block to the IOTA Tangle
 * 3. Triggers a Twilio voice call with the transaction ID and carrier DID
 */

import { getSimulatorEngine } from "@/simulator";
import { writeCriticalAlertBlock, writeHeartbeatBlock } from "@/lib/iota";
import { createCarrierDid, getCarrierDid, issueShipmentCredential } from "@/lib/identity";
import { triggerBreachAlert } from "@/lib/twilio";
import type { BreachEvent, SensorReading } from "@/simulator/types";
import type { CriticalAlertBlock, HeartbeatBlock } from "@/lib/iota";

let watcherInitialized = false;
let credentialJwt: string | null = null;

// Track heartbeat state
let heartbeatReadings: SensorReading[] = [];
let lastHeartbeatTime: number = 0;
const HEARTBEAT_INTERVAL_MS = parseInt(
  process.env.SIMULATOR_HEARTBEAT_INTERVAL_MS ?? "60000",
  10
);

async function ensureCarrierDid(): Promise<string> {
  let did = getCarrierDid();
  if (!did) {
    const carrier = await createCarrierDid();
    did = carrier.did;
    const cred = await issueShipmentCredential("SHIP-2026-0042", {
      maxTempC: 8,
      minTempC: 2,
    });
    credentialJwt = cred.jwt;
    console.log("[Watcher] Carrier DID and credential ready");
  }
  return did;
}

async function handleBreach(event: BreachEvent): Promise<void> {
  try {
    const carrierDid = await ensureCarrierDid();

    const alertBlock: CriticalAlertBlock = {
      tag: "CRITICAL_ALERT",
      shipmentId: event.reading.shipmentId,
      deviceId: event.reading.deviceId,
      temperature: event.reading.temperature,
      gps: event.reading.gps,
      timestamp: event.reading.timestamp,
      carrierDid,
      credentialSignature: credentialJwt ?? "unsigned",
      alertLevel: event.alertLevel,
      thresholdBreached: event.thresholdBreached,
    };

    const result = await writeCriticalAlertBlock(alertBlock);
    console.log(`[Watcher] CRITICAL_ALERT written: ${result.blockId}`);

    // Trigger Twilio voice call
    const callRecord = await triggerBreachAlert(alertBlock, result.blockId);
    console.log(`[Watcher] Alert call: status=${callRecord.status}`);
  } catch (err) {
    console.error("[Watcher] Failed to write CRITICAL_ALERT:", err);
  }
}

async function handleReading(reading: SensorReading): Promise<void> {
  heartbeatReadings.push(reading);

  const now = Date.now();
  if (now - lastHeartbeatTime >= HEARTBEAT_INTERVAL_MS && heartbeatReadings.length > 0) {
    lastHeartbeatTime = now;

    try {
      const carrierDid = await ensureCarrierDid();
      const temps = heartbeatReadings.map((r) => r.temperature);

      const heartbeat: HeartbeatBlock = {
        tag: "HEARTBEAT",
        shipmentId: reading.shipmentId,
        deviceId: reading.deviceId,
        avgTemperature: parseFloat(
          (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1)
        ),
        minTemperature: Math.min(...temps),
        maxTemperature: Math.max(...temps),
        readingCount: heartbeatReadings.length,
        periodStartUtc: heartbeatReadings[0].timestamp,
        periodEndUtc: heartbeatReadings[heartbeatReadings.length - 1].timestamp,
        carrierDid,
      };

      const result = await writeHeartbeatBlock(heartbeat);
      console.log(`[Watcher] HEARTBEAT written: ${result.blockId}`);
      heartbeatReadings = [];
    } catch (err) {
      console.error("[Watcher] Failed to write HEARTBEAT:", err);
    }
  }
}

/**
 * Initialize the Cloud Watcher. Safe to call multiple times — only attaches once.
 */
export function initWatcher(): void {
  if (watcherInitialized) return;
  watcherInitialized = true;

  const engine = getSimulatorEngine();

  engine.on("breach", (event: BreachEvent) => {
    void handleBreach(event);
  });

  engine.on("reading", (reading: SensorReading) => {
    void handleReading(reading);
  });

  engine.on("started", () => {
    heartbeatReadings = [];
    lastHeartbeatTime = Date.now();
  });

  console.log("[Watcher] Cloud Watcher initialized — listening for breach events");
}
