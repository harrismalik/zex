"use client";

import { useCallback, useEffect, useState } from "react";

interface CallRecord {
  timestamp: string;
  recipient: string;
  status: "queued" | "completed" | "failed" | "simulated";
  callSid: string | null;
  message: string;
  blockId: string;
}

const STATUS_COLOUR: Record<CallRecord["status"], string> = {
  queued:    "var(--recovering)",
  completed: "var(--success)",
  failed:    "var(--breach)",
  simulated: "var(--foreground-muted)",
};

const STATUS_BG: Record<CallRecord["status"], string> = {
  queued:    "rgba(245,158,11,0.1)",
  completed: "rgba(34,197,94,0.1)",
  failed:    "var(--breach-bg)",
  simulated: "var(--surface-overlay)",
};

function hhmm(ts: string) {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

export function TwilioLogsPanel() {
  const [logs,       setLogs]       = useState<CallRecord[]>([]);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);

  const fetchLogs = useCallback(async () => {
    try {
      const r = await fetch("/api/twilio/logs");
      const d = await r.json() as { logs: CallRecord[] };
      setLogs(d.logs);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    fetchLogs();
    const id = setInterval(fetchLogs, 3000);
    return () => clearInterval(id);
  }, [fetchLogs]);

  const toggle = (i: number) => setExpandedIdx((p) => (p === i ? null : i));

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: "var(--border)" }}
      >
        <div>
          <h2 className="text-sm font-medium" style={{ color: "var(--foreground)" }}>
            Twilio Voice Alerts
          </h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>
            Automated calls triggered on breach detection
          </p>
        </div>
        {logs.length > 0 && (
          <span
            className="text-xs font-mono px-2 py-0.5 rounded"
            style={{
              backgroundColor: "var(--surface-raised)",
              color: "var(--foreground-muted)",
              border: "1px solid var(--border)",
            }}
          >
            {logs.length} {logs.length === 1 ? "call" : "calls"}
          </span>
        )}
      </div>

      <div className="p-4">
        {logs.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              No calls yet.
            </p>
            <p className="text-xs mt-1" style={{ color: "var(--foreground-subtle)" }}>
              Voice alerts fire automatically when a temperature breach is detected.
            </p>
          </div>
        ) : (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                {["Time", "Recipient", "Status", "Preview", ""].map((h) => (
                  <th
                    key={h}
                    className="px-3 py-2 text-left text-[10px] font-medium uppercase tracking-widest"
                    style={{ color: "var(--foreground-muted)" }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {logs.map((log, i) => (
                <>
                  <tr
                    key={`${log.blockId}-${i}`}
                    className="cursor-pointer transition-colors"
                    style={{ borderBottom: "1px solid var(--border)" }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.backgroundColor = "var(--surface-raised)")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.backgroundColor = "transparent")
                    }
                    onClick={() => toggle(i)}
                  >
                    <td className="px-3 py-2.5 text-xs font-mono" style={{ color: "var(--foreground)" }}>
                      {hhmm(log.timestamp)}
                    </td>
                    <td className="px-3 py-2.5 text-xs font-mono" style={{ color: "var(--foreground)" }}>
                      {log.recipient}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-medium uppercase"
                        style={{
                          backgroundColor: STATUS_BG[log.status],
                          color: STATUS_COLOUR[log.status],
                          border: `1px solid ${STATUS_COLOUR[log.status]}40`,
                        }}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td
                      className="px-3 py-2.5 text-xs max-w-[240px] truncate"
                      style={{ color: "var(--foreground-muted)" }}
                    >
                      {log.message.slice(0, 72)}…
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span
                        className="text-xs transition-transform inline-block"
                        style={{
                          color: "var(--foreground-muted)",
                          transform: expandedIdx === i ? "rotate(180deg)" : "none",
                        }}
                      >
                        ▾
                      </span>
                    </td>
                  </tr>

                  {expandedIdx === i && (
                    <tr key={`${log.blockId}-${i}-exp`}>
                      <td colSpan={5} className="p-0">
                        <CallDetail record={log} />
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function CallDetail({ record }: { record: CallRecord }) {
  return (
    <div
      className="px-4 py-3 space-y-3 expand-enter text-xs"
      style={{
        backgroundColor: "var(--surface-raised)",
        borderBottom: "1px solid var(--border)",
      }}
    >
      {/* Message */}
      <div>
        <FieldLabel>Voice Message</FieldLabel>
        <p
          className="mt-1 leading-relaxed rounded px-3 py-2"
          style={{
            backgroundColor: "var(--surface-overlay)",
            color: "var(--foreground)",
            border: "1px solid var(--border)",
          }}
        >
          {record.message}
        </p>
      </div>

      {/* Meta grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-2">
        <div>
          <FieldLabel>IOTA Block ID</FieldLabel>
          <p className="font-mono text-[10px] break-all select-all mt-0.5" style={{ color: "var(--foreground-muted)" }}>
            {record.blockId}
          </p>
        </div>
        <div>
          <FieldLabel>Twilio Call SID</FieldLabel>
          <p className="font-mono text-[10px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
            {record.callSid ?? "N/A (simulated)"}
          </p>
        </div>
        <div>
          <FieldLabel>Triggered At</FieldLabel>
          <p className="font-mono text-[10px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
            {new Date(record.timestamp).toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="text-[10px] font-medium uppercase tracking-widest"
      style={{ color: "var(--foreground-muted)" }}
    >
      {children}
    </p>
  );
}
