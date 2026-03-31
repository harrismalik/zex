"use client";

import { useCallback, useEffect, useState } from "react";

interface ResolvedDid {
  did: string;
  documentJson: Record<string, unknown>;
  methods: Array<{ id: string; type: string }>;
}

export function DidResolverPanel() {
  const [didInput,    setDidInput]    = useState("");
  const [result,      setResult]      = useState<ResolvedDid | null>(null);
  const [error,       setError]       = useState<string | null>(null);
  const [loading,     setLoading]     = useState(false);
  const [carrierDid,  setCarrierDid]  = useState<string | null>(null);
  const [copyLabel,   setCopyLabel]   = useState("Copy");

  /* Poll for active carrier DID */
  const fetchCarrierDid = useCallback(async () => {
    try {
      const r = await fetch("/api/did/carrier");
      const d = await r.json() as { did: string | null };
      if (d.did) setCarrierDid(d.did);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    fetchCarrierDid();
    const id = setInterval(fetchCarrierDid, 3000);
    return () => clearInterval(id);
  }, [fetchCarrierDid]);

  const resolve = async (override?: string) => {
    const target = override ?? didInput.trim();
    if (!target) return;
    if (override) setDidInput(override);
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const r = await fetch(`/api/did/resolve/${encodeURIComponent(target)}`);
      const d = await r.json();
      if (!r.ok) setError((d as { error: string }).error);
      else        setResult(d as ResolvedDid);
    } catch {
      setError("Failed to resolve DID");
    } finally {
      setLoading(false);
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyLabel("Copied");
      setTimeout(() => setCopyLabel("Copy"), 2000);
    } catch { /* ignore */ }
  };

  return (
    <div
      className="rounded-xl border overflow-hidden flex flex-col"
      style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: "var(--border)" }}
      >
        <div>
          <h2 className="text-sm font-medium" style={{ color: "var(--foreground)" }}>
            DID Resolver
          </h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>
            Verify carrier identities and credentials
          </p>
        </div>
      </div>

      <div className="p-4 space-y-3 flex-1">

        {/* Active carrier DID */}
        {carrierDid && (
          <div
            className="rounded-lg p-3 space-y-2"
            style={{
              backgroundColor: "var(--surface-raised)",
              border: "1px solid var(--border)",
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="dot-live" />
                <span
                  className="text-[10px] font-medium uppercase tracking-widest"
                  style={{ color: "var(--foreground-muted)" }}
                >
                  Active Carrier DID
                </span>
              </div>
              <div className="flex gap-1.5">
                <PillBtn onClick={() => copy(carrierDid)}>{copyLabel}</PillBtn>
                <PillBtn accent onClick={() => resolve(carrierDid)}>Resolve</PillBtn>
              </div>
            </div>
            <p
              className="font-mono text-[10px] break-all select-all leading-relaxed"
              style={{ color: "var(--foreground-muted)" }}
            >
              {carrierDid}
            </p>
          </div>
        )}

        {/* Manual input */}
        <div className="flex gap-2">
          <input
            placeholder="did:jwk:eyJrdHki…"
            value={didInput}
            onChange={(e) => setDidInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && resolve()}
            className="flex-1 min-w-0 rounded-lg px-3 py-2 text-xs font-mono outline-none transition-colors"
            style={{
              backgroundColor: "var(--surface-raised)",
              color: "var(--foreground)",
              border: "1px solid var(--border)",
            }}
          />
          <button
            disabled={loading || !didInput.trim()}
            onClick={() => resolve()}
            className="px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: "var(--primary)",
              color: "var(--primary-fg)",
            }}
          >
            {loading ? "…" : "Resolve"}
          </button>
        </div>

        {error && (
          <p className="text-xs" style={{ color: "var(--breach)" }}>
            {error}
          </p>
        )}

        {/* Result */}
        {result && (
          <div
            className="rounded-lg overflow-hidden"
            style={{ border: "1px solid var(--border)" }}
          >
            {/* Verified header */}
            <div
              className="flex items-center gap-2 px-3 py-2.5 border-b"
              style={{
                backgroundColor: "var(--surface-raised)",
                borderColor: "var(--border)",
              }}
            >
              <span
                className="text-[10px] font-medium uppercase tracking-widest px-2 py-0.5 rounded"
                style={{
                  backgroundColor: "rgba(34,197,94,0.1)",
                  color: "var(--success)",
                  border: "1px solid rgba(34,197,94,0.2)",
                }}
              >
                Verified
              </span>
              <span className="text-[10px] font-mono truncate" style={{ color: "var(--foreground-muted)" }}>
                did:jwk
              </span>
            </div>

            <div className="p-3 space-y-3">
              {/* DID */}
              <div>
                <SectionLabel>DID</SectionLabel>
                <p className="font-mono text-[10px] break-all select-all mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                  {result.did}
                </p>
              </div>

              {/* Verification methods */}
              <div>
                <SectionLabel>Verification Methods</SectionLabel>
                <div className="mt-1 space-y-1">
                  {result.methods.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded font-mono text-[10px]"
                      style={{
                        backgroundColor: "var(--surface-raised)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <span
                        className="px-1.5 py-0.5 rounded text-[9px]"
                        style={{
                          backgroundColor: "var(--surface-overlay)",
                          color: "var(--foreground-muted)",
                          border: "1px solid var(--border)",
                        }}
                      >
                        {m.type}
                      </span>
                      <span style={{ color: "var(--foreground-muted)" }}>
                        {m.id.split("#")[1] ?? m.id}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Full document */}
              <div>
                <SectionLabel>DID Document</SectionLabel>
                <pre
                  className="font-mono text-[10px] leading-relaxed break-all whitespace-pre-wrap mt-1 rounded p-2.5 overflow-y-auto max-h-44 select-all"
                  style={{
                    backgroundColor: "var(--surface-raised)",
                    color: "var(--foreground-muted)",
                    border: "1px solid var(--border)",
                  }}
                >
                  {JSON.stringify(result.documentJson, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        )}

        {/* Empty state — no SVG, no icon */}
        {!carrierDid && !result && !error && (
          <div className="py-10 text-center">
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              No carrier DID yet.
            </p>
            <p className="text-xs mt-1" style={{ color: "var(--foreground-subtle)" }}>
              A DID is created automatically when the first breach is detected.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function PillBtn({
  children,
  onClick,
  accent,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  accent?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className="px-2.5 py-1 rounded text-[10px] font-medium transition-colors cursor-pointer"
      style={{
        backgroundColor: accent ? "var(--primary)" : "var(--surface-overlay)",
        color: accent ? "var(--primary-fg)" : "var(--foreground-muted)",
        border: `1px solid ${accent ? "var(--primary)" : "var(--border)"}`,
      }}
    >
      {children}
    </button>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="text-[10px] font-medium uppercase tracking-widest"
      style={{ color: "var(--foreground-muted)" }}
    >
      {children}
    </p>
  );
}
