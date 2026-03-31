"use client";

import { useCallback, useEffect, useState } from "react";

interface TangleEvent {
  blockId: string;
  tag: "CRITICAL_ALERT" | "HEARTBEAT";
  payload: {
    shipmentId: string;
    temperature?: number;
    avgTemperature?: number;
    minTemperature?: number;
    maxTemperature?: number;
    readingCount?: number;
    timestamp?: string;
    periodStartUtc?: string;
    periodEndUtc?: string;
    carrierDid?: string;
    credentialSignature?: string;
    alertLevel?: string;
    thresholdBreached?: number;
    deviceId?: string;
    gps?: { lat: number; lng: number };
  };
  timestamp: string;
}

type FilterTag = "ALL" | "CRITICAL_ALERT" | "HEARTBEAT";

const EXPLORER = process.env.NEXT_PUBLIC_IOTA_EXPLORER ?? "https://explorer.iota.org";

function hhmm(ts: string) {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

export function TangleEventsPanel() {
  const [events,     setEvents]     = useState<TangleEvent[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filter,     setFilter]     = useState<FilterTag>("ALL");

  const fetchEvents = useCallback(async () => {
    try {
      const url = filter === "ALL" ? "/api/tangle/events" : `/api/tangle/events?tag=${filter}`;
      const r = await fetch(url);
      const d = await r.json() as { events: TangleEvent[] };
      setEvents(d.events);
    } catch { /* ignore */ }
  }, [filter]);

  useEffect(() => {
    fetchEvents();
    const id = setInterval(fetchEvents, 3000);
    return () => clearInterval(id);
  }, [fetchEvents]);

  const toggle = (id: string) => setExpandedId((p) => (p === id ? null : id));

  const FILTERS: { label: string; value: FilterTag }[] = [
    { label: "All",        value: "ALL" },
    { label: "Alerts",     value: "CRITICAL_ALERT" },
    { label: "Heartbeats", value: "HEARTBEAT" },
  ];

  return (
    <Panel
      title="IOTA Transaction History"
      subtitle="Immutable audit trail on the Tangle"
      aside={
        <div className="flex gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className="px-2.5 py-1 rounded text-xs transition-colors cursor-pointer"
              style={{
                backgroundColor: filter === f.value ? "var(--surface-overlay)" : "transparent",
                color: filter === f.value ? "var(--foreground)" : "var(--foreground-muted)",
                border: "1px solid " + (filter === f.value ? "var(--border-strong)" : "transparent"),
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      }
    >
      {events.length === 0 ? (
        <Empty>No transactions yet — start a scenario to generate events.</Empty>
      ) : (
        <div className="overflow-y-auto max-h-[380px]">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                {["Type", "Shipment", "Temp", "Time", ""].map((h) => (
                  <Th key={h}>{h}</Th>
                ))}
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                <>
                  <tr
                    key={ev.blockId}
                    className="cursor-pointer transition-colors"
                    style={{ borderBottom: "1px solid var(--border)" }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.backgroundColor = "var(--surface-raised)")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.backgroundColor = "transparent")
                    }
                    onClick={() => toggle(ev.blockId)}
                  >
                    <Td>
                      <Tag type={ev.tag} />
                    </Td>
                    <Td mono>{ev.payload.shipmentId}</Td>
                    <Td mono>
                      {ev.payload.temperature != null
                        ? `${ev.payload.temperature} °C`
                        : ev.payload.avgTemperature != null
                          ? `${ev.payload.avgTemperature} °C avg`
                          : "—"}
                    </Td>
                    <Td>{hhmm(ev.timestamp)}</Td>
                    <td className="px-3 py-2.5 text-right">
                      <span
                        className="text-xs transition-transform inline-block"
                        style={{
                          color: "var(--foreground-muted)",
                          transform: expandedId === ev.blockId ? "rotate(180deg)" : "none",
                        }}
                      >
                        ▾
                      </span>
                    </td>
                  </tr>

                  {expandedId === ev.blockId && (
                    <tr key={`${ev.blockId}-exp`}>
                      <td colSpan={5} className="p-0">
                        <TxDetail event={ev} />
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function TxDetail({ event }: { event: TangleEvent }) {
  const p = event.payload;
  const explorerUrl = `${EXPLORER}/txblock/${event.blockId}?network=testnet`;

  return (
    <div
      className="px-4 py-3 space-y-3 expand-enter text-xs"
      style={{
        backgroundColor: "var(--surface-raised)",
        borderBottom: "1px solid var(--border)",
      }}
    >
      {/* TX ID row */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Label>Transaction ID</Label>
          <p className="font-mono text-[11px] break-all select-all mt-0.5" style={{ color: "var(--foreground)" }}>
            {event.blockId}
          </p>
        </div>
        <a
          href={explorerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer"
          style={{
            backgroundColor: "var(--surface-overlay)",
            color: "var(--foreground)",
            border: "1px solid var(--border)",
          }}
        >
          Explorer ↗
        </a>
      </div>

      {/* Detail grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5">
        {p.deviceId && <Field label="Device" value={p.deviceId} />}
        {p.alertLevel && (
          <Field
            label="Alert Level"
            value={p.alertLevel}
            colour={p.alertLevel === "CRITICAL" ? "var(--breach)" : "var(--recovering)"}
          />
        )}
        {p.thresholdBreached != null && (
          <Field label="Threshold" value={`${p.thresholdBreached} °C`} />
        )}
        {p.gps && (
          <Field label="GPS" value={`${p.gps.lat.toFixed(4)}, ${p.gps.lng.toFixed(4)}`} />
        )}
        {p.minTemperature != null && (
          <Field label="Temp Range" value={`${p.minTemperature} – ${p.maxTemperature} °C`} />
        )}
        {p.readingCount != null && (
          <Field label="Readings" value={String(p.readingCount)} />
        )}
        {p.periodStartUtc && p.periodEndUtc && (
          <Field
            label="Period"
            value={`${hhmm(p.periodStartUtc)} – ${hhmm(p.periodEndUtc)}`}
          />
        )}
      </div>

      {/* Carrier DID */}
      {p.carrierDid && (
        <div>
          <Label>Carrier DID</Label>
          <pre
            className="font-mono text-[10px] break-all whitespace-pre-wrap mt-0.5 rounded px-2.5 py-2 select-all"
            style={{
              backgroundColor: "var(--surface-overlay)",
              color: "var(--foreground-muted)",
              border: "1px solid var(--border)",
            }}
          >
            {p.carrierDid}
          </pre>
        </div>
      )}

      {/* Credential JWT */}
      {p.credentialSignature && p.credentialSignature !== "unsigned" && (
        <div>
          <Label>Credential Signature (JWT)</Label>
          <pre
            className="font-mono text-[10px] break-all whitespace-pre-wrap mt-0.5 rounded px-2.5 py-2 max-h-20 overflow-y-auto select-all"
            style={{
              backgroundColor: "var(--surface-overlay)",
              color: "var(--foreground-muted)",
              border: "1px solid var(--border)",
            }}
          >
            {p.credentialSignature}
          </pre>
        </div>
      )}
    </div>
  );
}

/* ── Shared primitives ──────────────────────────────────── */

function Panel({
  title,
  subtitle,
  aside,
  children,
}: {
  title: string;
  subtitle?: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      className="rounded-xl border overflow-hidden flex flex-col"
      style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
    >
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: "var(--border)" }}
      >
        <div>
          <h2 className="text-sm font-medium" style={{ color: "var(--foreground)" }}>
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>
              {subtitle}
            </p>
          )}
        </div>
        {aside}
      </div>
      <div className="p-4 flex-1">{children}</div>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="py-10 text-center">
      <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
        {children}
      </p>
    </div>
  );
}

function Tag({ type }: { type: "CRITICAL_ALERT" | "HEARTBEAT" }) {
  const isAlert = type === "CRITICAL_ALERT";
  return (
    <span
      className="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-medium"
      style={{
        backgroundColor: isAlert ? "var(--breach-bg)" : "var(--surface-overlay)",
        color: isAlert ? "var(--breach)" : "var(--foreground-muted)",
        border: `1px solid ${isAlert ? "rgba(239,68,68,0.25)" : "var(--border)"}`,
      }}
    >
      {isAlert ? "ALERT" : "HEARTBEAT"}
    </span>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return (
    <th
      className="px-3 py-2 text-left text-[10px] font-medium uppercase tracking-widest"
      style={{ color: "var(--foreground-muted)" }}
    >
      {children}
    </th>
  );
}

function Td({ children, mono }: { children: React.ReactNode; mono?: boolean }) {
  return (
    <td
      className={`px-3 py-2.5 text-xs ${mono ? "font-mono" : ""}`}
      style={{ color: "var(--foreground)" }}
    >
      {children}
    </td>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="text-[10px] font-medium uppercase tracking-widest"
      style={{ color: "var(--foreground-muted)" }}
    >
      {children}
    </p>
  );
}

function Field({
  label,
  value,
  colour,
}: {
  label: string;
  value: string;
  colour?: string;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <p
        className="font-mono text-[11px] mt-0.5"
        style={{ color: colour ?? "var(--foreground)" }}
      >
        {value}
      </p>
    </div>
  );
}
