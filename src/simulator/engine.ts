import { EventEmitter } from "events";
import { SCENARIOS, DEVICE_ID, SHIPMENT_ID } from "./config";
import type {
  SensorReading,
  ScenarioType,
  ScenarioConfig,
  SimulatorStatus,
  BreachEvent,
} from "./types";

export class SimulatorEngine extends EventEmitter {
  private config: ScenarioConfig | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private tickCount = 0;
  private currentTemperature = 4.0;
  private readings: SensorReading[] = [];
  private startedAt: string | null = null;
  private breached = false;
  private spikeTriggered = false;

  private static readonly MAX_READINGS = 200;
  private static readonly SUDDEN_SPIKE_TICK = 3;
  private static readonly SPIKE_TEMPERATURE = 14.0;

  start(scenario: ScenarioType): void {
    this.stop();
    this.config = { ...SCENARIOS[scenario] };
    this.tickCount = 0;
    this.currentTemperature = this.config.startTemperature;
    this.breached = false;
    this.spikeTriggered = false;
    this.readings = [];
    this.startedAt = new Date().toISOString();

    this.emit("started", { scenario });
    this.tick();
    this.timer = setInterval(() => this.tick(), this.config.tickIntervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.config) {
      this.emit("stopped", { scenario: this.config.name });
      this.config = null;
      this.startedAt = null;
    }
  }

  getStatus(): SimulatorStatus {
    return {
      running: this.timer !== null,
      activeScenario: this.config?.name ?? null,
      tickCount: this.tickCount,
      lastReading: this.readings[this.readings.length - 1] ?? null,
      startedAt: this.startedAt,
    };
  }

  getReadings(count = 100): SensorReading[] {
    return this.readings.slice(-count);
  }

  getLatestReading(): SensorReading | null {
    return this.readings[this.readings.length - 1] ?? null;
  }

  private tick(): void {
    if (!this.config) return;

    this.tickCount++;
    this.updateTemperature();

    const gpsIndex = Math.min(
      this.tickCount % this.config.gpsRoute.length,
      this.config.gpsRoute.length - 1
    );
    const gps = this.config.gpsRoute[gpsIndex];

    const status = this.deriveStatus();
    const reading: SensorReading = {
      deviceId: DEVICE_ID,
      shipmentId: SHIPMENT_ID,
      temperature: parseFloat(this.currentTemperature.toFixed(1)),
      humidity: this.generateHumidity(),
      gps,
      doorOpen: Math.random() < this.config.doorOpenProbability,
      timestamp: new Date().toISOString(),
      status,
    };

    this.readings.push(reading);
    if (this.readings.length > SimulatorEngine.MAX_READINGS) {
      this.readings.shift();
    }

    this.emit("reading", reading);
    this.checkThresholds(reading);
  }

  private updateTemperature(): void {
    if (!this.config) return;

    if (this.config.name === "sudden_spike") {
      if (this.tickCount >= SimulatorEngine.SUDDEN_SPIKE_TICK && !this.spikeTriggered) {
        this.currentTemperature = SimulatorEngine.SPIKE_TEMPERATURE;
        this.spikeTriggered = true;
        return;
      }
      if (!this.spikeTriggered) {
        // Normal variance before spike
        this.currentTemperature += (Math.random() - 0.5) * 0.3;
        return;
      }
    }

    if (this.config.name === "gradual_breach") {
      this.currentTemperature += this.config.driftPerTick;
    }

    // Add realistic noise (±0.3°C)
    this.currentTemperature += (Math.random() - 0.5) * 0.6;
  }

  private deriveStatus(): "NORMAL" | "BREACH" | "RECOVERING" {
    if (!this.config) return "NORMAL";
    if (this.currentTemperature >= this.config.breachThreshold) return "BREACH";
    if (this.breached && this.currentTemperature < this.config.breachThreshold) return "RECOVERING";
    return "NORMAL";
  }

  private generateHumidity(): number {
    // Humidity loosely correlated with temperature
    const base = 45 + (this.currentTemperature - 4) * 2;
    const noise = (Math.random() - 0.5) * 10;
    return parseFloat(Math.max(30, Math.min(95, base + noise)).toFixed(1));
  }

  private checkThresholds(reading: SensorReading): void {
    if (!this.config) return;

    if (reading.temperature >= this.config.breachThreshold && !this.breached) {
      this.breached = true;
      const event: BreachEvent = {
        reading,
        thresholdBreached: this.config.breachThreshold,
        alertLevel: reading.temperature >= this.config.breachThreshold + 4 ? "CRITICAL" : "WARNING",
      };

      // Upgrade to CRITICAL for sudden spike
      if (this.config.name === "sudden_spike") {
        event.alertLevel = "CRITICAL";
      }

      this.emit("breach", event);
    }

    if (this.breached && reading.temperature < this.config.breachThreshold) {
      this.emit("recovery", reading);
    }
  }
}

// Use globalThis to persist singleton across Next.js hot-reloads and route modules
const globalForSimulator = globalThis as typeof globalThis & {
  __simulatorEngine?: SimulatorEngine;
};

export function getSimulatorEngine(): SimulatorEngine {
  if (!globalForSimulator.__simulatorEngine) {
    globalForSimulator.__simulatorEngine = new SimulatorEngine();
  }
  return globalForSimulator.__simulatorEngine;
}
