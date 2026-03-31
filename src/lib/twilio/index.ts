/**
 * Twilio alert integration — triggers voice calls on CRITICAL_ALERT detection.
 *
 * Voice message includes: shipmentId, temperature, timestamp, transactionId, carrierDid.
 * Falls back to logging when Twilio credentials are not configured.
 */

import type { CriticalAlertBlock } from "@/lib/iota";

export interface AlertCallRecord {
  timestamp: string;
  recipient: string;
  status: "queued" | "completed" | "failed" | "simulated";
  callSid: string | null;
  message: string;
  blockId: string;
}

// Persist call log across route bundles
const globalForTwilio = globalThis as typeof globalThis & {
  __twilioCallLog?: AlertCallRecord[];
};
if (!globalForTwilio.__twilioCallLog) {
  globalForTwilio.__twilioCallLog = [];
}
const callLog: AlertCallRecord[] = globalForTwilio.__twilioCallLog;

function isTwilioConfigured(): boolean {
  return !!(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_NUMBER &&
    !process.env.TWILIO_ACCOUNT_SID.startsWith("AC" + "x".repeat(30))
  );
}

function buildVoiceMessage(alert: CriticalAlertBlock, blockId: string): string {
  return (
    `WARNING: Refrigeration unit for shipment ${alert.shipmentId} ` +
    `has exceeded ${alert.thresholdBreached} degrees Celsius. ` +
    `Temperature recorded at ${alert.temperature} degrees. ` +
    `Incident logged at ${alert.timestamp}. ` +
    `Transaction ID: ${blockId.slice(0, 12)}. ` +
    `Signed against Carrier DID: ${alert.carrierDid.slice(0, 30)}. ` +
    `Immediate action required.`
  );
}

/**
 * Trigger a breach alert voice call via Twilio.
 * If Twilio is not configured, logs the alert and records it as simulated.
 */
export async function triggerBreachAlert(
  alert: CriticalAlertBlock,
  blockId: string
): Promise<AlertCallRecord> {
  const message = buildVoiceMessage(alert, blockId);
  const recipient = process.env.DRIVER_PHONE ?? "+10000000000";

  if (!isTwilioConfigured()) {
    console.log(`[Twilio] (simulated) Would call ${recipient}: ${message.slice(0, 80)}...`);
    const record: AlertCallRecord = {
      timestamp: new Date().toISOString(),
      recipient,
      status: "simulated",
      callSid: null,
      message,
      blockId,
    };
    callLog.push(record);
    return record;
  }

  try {
    const twilio = await import("twilio");
    const client = twilio.default(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );

    const call = await client.calls.create({
      to: recipient,
      from: process.env.TWILIO_FROM_NUMBER!,
      twiml: `<Response><Say voice="Polly.Matthew">${message}</Say></Response>`,
    });

    console.log(`[Twilio] Call placed: SID=${call.sid} to=${recipient}`);
    const record: AlertCallRecord = {
      timestamp: new Date().toISOString(),
      recipient,
      status: "queued",
      callSid: call.sid,
      message,
      blockId,
    };
    callLog.push(record);
    return record;
  } catch (err) {
    console.error("[Twilio] Call failed:", err);
    const record: AlertCallRecord = {
      timestamp: new Date().toISOString(),
      recipient,
      status: "failed",
      callSid: null,
      message,
      blockId,
    };
    callLog.push(record);
    return record;
  }
}

/**
 * Get all recorded alert calls.
 */
export function getCallLog(): AlertCallRecord[] {
  return [...callLog].reverse(); // newest first
}
