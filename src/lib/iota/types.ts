export interface CriticalAlertBlock {
  tag: "CRITICAL_ALERT";
  shipmentId: string;
  deviceId: string;
  temperature: number;
  gps: { lat: number; lng: number };
  timestamp: string;
  carrierDid: string;
  credentialSignature: string;
  alertLevel: "WARNING" | "CRITICAL";
  thresholdBreached: number;
}

export interface HeartbeatBlock {
  tag: "HEARTBEAT";
  shipmentId: string;
  deviceId: string;
  avgTemperature: number;
  minTemperature: number;
  maxTemperature: number;
  readingCount: number;
  periodStartUtc: string;
  periodEndUtc: string;
  carrierDid: string;
}

export interface TangleWriteResult {
  blockId: string;
  explorerUrl: string;
}
