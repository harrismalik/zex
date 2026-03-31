"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { TangleEventsPanel } from "@/components/tangle-events";
import { DidResolverPanel } from "@/components/did-resolver";
import { TwilioLogsPanel } from "@/components/twilio-logs";
import { ZexLogo } from "@/components/ZexLogo";

type ScenarioType = "normal" | "gradual_breach" | "sudden_spike";

interface SensorReading {
  deviceId: string;
  shipmentId: string;
  temperature: number;
  humidity: number;
  gps: { lat: number; lng: number };
  doorOpen: boolean;
  timestamp: string;
  status: "NORMAL" | "BREACH" | "RECOVERING";
}

interface SimulatorStatus {
  running: boolean;
  activeScenario: ScenarioType | null;
  tickCount: number;
  lastReading: SensorReading | null;
  startedAt: string | null;
}

const SCENARIOS: { id: ScenarioType; label: string; hint: string }[] = [
  { id: "normal",         label: "Normal Transit",  hint: "Stable 2–6 °C" },
  { id: "gradual_breach", label: "Gradual Breach",  hint: "+0.4 °C / tick" },
  { id: "sudden_spike",   label: "Sudden Spike",    hint: "14 °C at tick 3" },
];

const BREACH_THRESHOLD = 8;

function hhmm(ts: string) {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

function elapsed(startedAt: string) {
  const s = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function Dashboard() {
  const [status,   setStatus]   = useState<SimulatorStatus | null>(null);
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [loading,  setLoading]  = useState<ScenarioType | null>(null);
  const [stopping, setStopping] = useState(false);
  const [timer,    setTimer]    = useState("0:00");

  const pollRef    = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const r = await fetch("/api/simulator/status");
      setStatus(await r.json() as SimulatorStatus);
    } catch { /* ignore */ }
  }, []);

  const fetchReadings = useCallback(async () => {
    try {
      const r = await fetch("/api/simulator/readings?count=50");
      const d = await r.json() as { readings: SensorReading[] };
      setReadings(d.readings);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    fetchStatus();
    pollRef.current = setInterval(() => { fetchStatus(); fetchReadings(); }, 2000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [fetchStatus, fetchReadings]);

  useEffect(() => {
    if (elapsedRef.current) clearInterval(elapsedRef.current);
    if (status?.running && status.startedAt) {
      const tick = () => setTimer(elapsed(status.startedAt!));
      tick();
      elapsedRef.current = setInterval(tick, 1000);
    } else {
      setTimer("0:00");
    }
    return () => { if (elapsedRef.current) clearInterval(elapsedRef.current); };
  }, [status?.running, status?.startedAt]);

  const startScenario = async (scenario: ScenarioType) => {
    setLoading(scenario);
    setReadings([]);
    try {
      const r = await fetch("/api/simulator/scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario }),
      });
      const d = await r.json() as { status: SimulatorStatus };
      setStatus(d.status);
    } finally { setLoading(null); }
  };

  const stopScenario = async () => {
    setStopping(true);
    try {
      const r = await fetch("/api/simulator/stop", { method: "POST" });
      const d = await r.json() as { status: SimulatorStatus };
      setStatus(d.status);
    } finally { setStopping(false); }
  };

  const latest    = readings[readings.length - 1] ?? null;
  const isRunning = status?.running ?? false;
  const isBreach  = latest?.status === "BREACH";
  const isRecover = latest?.status === "RECOVERING";

  const chartData = readings.map((r) => ({
    time:        hhmm(r.timestamp),
    temperature: r.temperature,
    status:      r.status,
  }));

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: "var(--background)" }}>

      {/* ── Nav bar ───────────────────────────────────────── */}
      <nav
        className="sticky top-0 z-50 flex items-center justify-between px-6 h-12 border-b"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex items-center gap-3">
          <ZexLogo height={20} />
          <span
            className="text-xs font-mono px-2 py-0.5 rounded"
            style={{
              backgroundColor: "var(--surface-raised)",
              color: "var(--foreground-muted)",
              border: "1px solid var(--border)",
            }}
          >
            IOTA Testnet
          </span>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono" style={{ color: "var(--foreground-muted)" }}>
          {isRunning && (
            <>
              <span>{timer}</span>
              <span style={{ color: "var(--border-strong)" }}>·</span>
              <span>Tick {status?.tickCount}</span>
              <span style={{ color: "var(--border-strong)" }}>·</span>
            </>
          )}
          <StatusPill running={isRunning} breach={isBreach} recovering={isRecover} />
        </div>
      </nav>

      {/* ── Page body ─────────────────────────────────────── */}
      <div className="flex-1 mx-auto w-full max-w-7xl px-6 py-6 space-y-5">

        {/* Scenario selector */}
        <Section label="Scenario">
          <div className="flex flex-wrap items-center gap-2">
            {SCENARIOS.map((s) => {
              const active = isRunning && status?.activeScenario === s.id;
              return (
                <button
                  key={s.id}
                  disabled={loading !== null}
                  onClick={() => startScenario(s.id)}
                  className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-sm transition-colors cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: active ? "var(--primary)" : "var(--surface-raised)",
                    color: active ? "var(--primary-fg)" : "var(--foreground)",
                    border: `1px solid ${active ? "var(--primary)" : "var(--border)"}`,
                  }}
                >
                  {loading === s.id ? (
                    <span style={{ color: "var(--foreground-muted)" }}>Starting…</span>
                  ) : (
                    <>
                      <span className="font-medium">{s.label}</span>
                      <span
                        className="text-xs font-mono"
                        style={{ color: active ? "rgba(255,255,255,0.65)" : "var(--foreground-muted)" }}
                      >
                        {s.hint}
                      </span>
                    </>
                  )}
                </button>
              );
            })}

            {isRunning && (
              <button
                disabled={stopping}
                onClick={stopScenario}
                className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 ml-auto"
                style={{
                  backgroundColor: "var(--breach-bg)",
                  color: "var(--breach)",
                  border: "1px solid rgba(239,68,68,0.25)",
                }}
              >
                {stopping ? "Stopping…" : "Stop"}
              </button>
            )}
          </div>
        </Section>

        {/* Live stats row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard
            label="Temperature"
            value={latest ? `${latest.temperature.toFixed(1)} °C` : "—"}
            alert={isBreach}
          />
          <StatCard
            label="Humidity"
            value={latest ? `${latest.humidity.toFixed(1)} %` : "—"}
          />
          <StatCard
            label="Status"
            value={latest?.status ?? "—"}
            statusColour={isBreach ? "breach" : isRecover ? "recover" : "normal"}
          />
          <StatCard
            label="GPS"
            value={latest ? `${latest.gps.lat.toFixed(4)}, ${latest.gps.lng.toFixed(4)}` : "—"}
            mono
            small
          />
        </div>

        {/* Temperature chart */}
        <Section label="Temperature Monitor" aside={`Breach threshold: ${BREACH_THRESHOLD} °C`}>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="time"
                  tick={{ fill: "var(--foreground-muted)", fontSize: 10 }}
                  tickLine={false} axisLine={false}
                />
                <YAxis
                  domain={[0, 18]}
                  tick={{ fill: "var(--foreground-muted)", fontSize: 10 }}
                  tickLine={false} axisLine={false}
                  unit=" °C" width={52}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--surface-raised)",
                    border: "1px solid var(--border-strong)",
                    borderRadius: 8,
                    color: "var(--foreground)",
                    fontSize: 12,
                    padding: "6px 10px",
                  }}
                  formatter={(v: number) => [`${v.toFixed(1)} °C`, "Temp"]}
                  labelStyle={{ color: "var(--foreground-muted)", fontSize: 10 }}
                />
                <ReferenceLine
                  y={BREACH_THRESHOLD}
                  stroke="var(--breach)"
                  strokeDasharray="5 3"
                  strokeWidth={1}
                  label={{
                    value: `${BREACH_THRESHOLD} °C`,
                    fill: "var(--breach)",
                    fontSize: 10,
                    position: "insideTopRight",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="temperature"
                  stroke={isBreach ? "var(--breach)" : "var(--primary)"}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, fill: isBreach ? "var(--breach)" : "var(--primary)" }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[280px] flex items-center justify-center">
              <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                Select a scenario to start monitoring
              </p>
            </div>
          )}
        </Section>

        {/* IOTA + DID */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <TangleEventsPanel />
          <DidResolverPanel />
        </div>

        {/* Twilio */}
        <TwilioLogsPanel />

        {/* Footer */}
        <footer
          className="text-xs font-mono pt-4 pb-6 flex items-center justify-between border-t"
          style={{ color: "var(--foreground-subtle)", borderColor: "var(--border)" }}
        >
          <span className="flex items-center gap-2">
            <ZexLogo height={14} />
            <span>· IOTA Tangle · DID · Twilio</span>
          </span>
          <span>MasterZ × IOTA Hackathon 2026</span>
        </footer>
      </div>
    </div>
  );
}

/* ── Primitives ──────────────────────────────────────────── */

function Section({
  label,
  aside,
  children,
}: {
  label: string;
  aside?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
    >
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: "var(--border)" }}
      >
        <h2 className="text-sm font-medium" style={{ color: "var(--foreground)" }}>
          {label}
        </h2>
        {aside && (
          <span className="text-xs font-mono" style={{ color: "var(--foreground-muted)" }}>
            {aside}
          </span>
        )}
      </div>
      <div className="px-4 py-4">{children}</div>
    </div>
  );
}

function StatCard({
  label,
  value,
  alert,
  statusColour,
  mono,
  small,
}: {
  label: string;
  value: string;
  alert?: boolean;
  statusColour?: "breach" | "recover" | "normal";
  mono?: boolean;
  small?: boolean;
}) {
  const valueColour =
    statusColour === "breach"
      ? "var(--breach)"
      : statusColour === "recover"
        ? "var(--recovering)"
        : "var(--foreground)";

  return (
    <div
      className="rounded-xl border px-4 py-3"
      style={{
        backgroundColor: alert ? "var(--breach-bg)" : "var(--surface)",
        borderColor: alert ? "rgba(239,68,68,0.3)" : "var(--border)",
      }}
    >
      <p
        className="text-[10px] uppercase tracking-widest mb-1.5"
        style={{ color: "var(--foreground-muted)" }}
      >
        {label}
      </p>
      <p
        className={`font-mono font-semibold ${small ? "text-xs" : "text-xl"}`}
        style={{ color: valueColour }}
      >
        {value}
      </p>
    </div>
  );
}

function StatusPill({
  running,
  breach,
  recovering,
}: {
  running: boolean;
  breach: boolean;
  recovering: boolean;
}) {
  if (!running)
    return (
      <span
        className="px-2 py-0.5 rounded text-[10px] uppercase tracking-widest"
        style={{
          backgroundColor: "var(--surface-raised)",
          color: "var(--foreground-muted)",
          border: "1px solid var(--border)",
        }}
      >
        Standby
      </span>
    );

  const colour = breach ? "var(--breach)" : recovering ? "var(--recovering)" : "var(--success)";
  const label  = breach ? "Breach" : recovering ? "Recovering" : "Monitoring";

  return (
    <span
      className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] uppercase tracking-widest"
      style={{
        backgroundColor: breach ? "var(--breach-bg)" : "var(--surface-raised)",
        color: colour,
        border: `1px solid ${breach ? "rgba(239,68,68,0.25)" : "var(--border)"}`,
      }}
    >
      <span
        className={breach ? "dot-breach" : "dot-live"}
        style={{ backgroundColor: colour }}
      />
      {label}
    </span>
  );
}
