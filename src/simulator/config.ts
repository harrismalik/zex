import type { ScenarioConfig, ScenarioType } from "./types";

// Dubai → Abu Dhabi highway route waypoints
const DUBAI_ABU_DHABI_ROUTE: Array<{ lat: number; lng: number }> = [
  { lat: 25.2048, lng: 55.2708 }, // Dubai
  { lat: 25.1700, lng: 55.2500 },
  { lat: 25.1200, lng: 55.2000 },
  { lat: 25.0500, lng: 55.1500 },
  { lat: 24.9800, lng: 55.1000 },
  { lat: 24.9000, lng: 55.0500 },
  { lat: 24.8200, lng: 54.9800 },
  { lat: 24.7500, lng: 54.9000 },
  { lat: 24.6800, lng: 54.8200 },
  { lat: 24.6000, lng: 54.7500 },
  { lat: 24.5200, lng: 54.6800 },
  { lat: 24.4539, lng: 54.3773 }, // Abu Dhabi
];

const DEFAULT_TICK_MS = 5000; // 5s for demo speed

export const SCENARIOS: Record<ScenarioType, ScenarioConfig> = {
  normal: {
    name: "normal",
    startTemperature: 4.0,
    driftPerTick: 0,
    breachThreshold: 8.0,
    tickIntervalMs: DEFAULT_TICK_MS,
    gpsRoute: DUBAI_ABU_DHABI_ROUTE,
    doorOpenProbability: 0.02,
  },
  gradual_breach: {
    name: "gradual_breach",
    startTemperature: 4.0,
    driftPerTick: 0.4,
    breachThreshold: 8.0,
    tickIntervalMs: DEFAULT_TICK_MS,
    gpsRoute: DUBAI_ABU_DHABI_ROUTE,
    doorOpenProbability: 0.05,
  },
  sudden_spike: {
    name: "sudden_spike",
    startTemperature: 4.0,
    driftPerTick: 0,
    breachThreshold: 8.0,
    tickIntervalMs: DEFAULT_TICK_MS,
    gpsRoute: DUBAI_ABU_DHABI_ROUTE,
    doorOpenProbability: 0.1,
  },
};

export const DEVICE_ID = "ZEX-SENSOR-001";
export const SHIPMENT_ID = "SHIP-2026-0042";
