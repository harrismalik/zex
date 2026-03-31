export interface SensorReading {
  deviceId: string;
  shipmentId: string;
  temperature: number;
  humidity: number;
  gps: {
    lat: number;
    lng: number;
  };
  doorOpen: boolean;
  timestamp: string;
  status: "NORMAL" | "BREACH" | "RECOVERING";
}

export type ScenarioType = "normal" | "gradual_breach" | "sudden_spike";

export interface ScenarioConfig {
  name: ScenarioType;
  startTemperature: number;
  driftPerTick: number;
  breachThreshold: number;
  tickIntervalMs: number;
  gpsRoute: Array<{ lat: number; lng: number }>;
  doorOpenProbability: number;
}

export interface SimulatorStatus {
  running: boolean;
  activeScenario: ScenarioType | null;
  tickCount: number;
  lastReading: SensorReading | null;
  startedAt: string | null;
}

export interface BreachEvent {
  reading: SensorReading;
  thresholdBreached: number;
  alertLevel: "WARNING" | "CRITICAL";
}
