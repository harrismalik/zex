# ZEx Cargo Impunity

Cold chain monitoring with cryptographic accountability. When a temperature threshold is breached, the incident is written to the IOTA Tangle and a Twilio voice call goes out — with the carrier's DID signature embedded in both.

Built for the MasterZ × IOTA Hackathon 2026, track: Supply Chain & Logistics.

---

## The Problem

When a $500k vaccine shipment arrives spoiled, everyone points fingers and nobody has proof. Temperature logs live on proprietary devices that can be reset. Digital records can be edited. By the time cargo is opened at destination, reconstructing what happened — and who was responsible — is basically impossible.

ZEx Cargo Impunity fixes the accountability gap by anchoring every breach event to the IOTA Tangle with the carrier's Decentralized Identifier (DID) cryptographically bound to it. The record can't be edited after the fact. The carrier can't disclaim it. Any insurer or regulator can verify it independently, no vendor API key required.

---

## How It Works

Three independent layers, each doing one job:

**IOTA Tangle** — every sensor reading and breach event gets written as a tagged block. Feeless, confirmed in ~5 seconds, publicly auditable. No per-transaction cost means you can log thousands of readings without the economics falling apart.

**IOTA Identity (DID + Verifiable Credentials)** — before a shipment starts, the carrier gets a `did:jwk` identity generated and a Verifiable Credential issued binding that DID to the shipment. When a breach fires, the alert payload written to the Tangle includes the carrier DID and the credential signature. You can't lose a DID, reassign it, or claim you didn't know about it.

**Twilio** — the Cloud Watcher listens for breach events from the simulator and, once the `CRITICAL_ALERT` block is confirmed on the Tangle, fires an automated voice call with the Transaction ID and Carrier DID in the message.

The end result: a legally-defensible chain from sensor reading → on-chain proof → notified party, with cryptographic identity binding at every step.

---

## Stack

- **Next.js 14** (App Router) — frontend + API routes
- **@iota/iota-sdk** v1.11.0 — Tangle block writes and polling
- **@iota/identity-wasm** v1.9.2 — DID creation, VC issuance, DID resolution
- **Twilio** v5 — voice call alerts
- **Recharts** — live temperature chart on the dashboard
- **Tailwind CSS + shadcn/ui** — UI components
- **TypeScript** throughout

No smart contracts. IOTA uses tagged data blocks on the Tangle rather than EVM contracts — `CRITICAL_ALERT` and `HEARTBEAT` tagged blocks are the on-chain record.

---

## Running Locally

```bash
npm install
cp .env.example .env.local
# fill in your Twilio credentials and phone numbers — IOTA connects automatically
npm run dev
```

Open `http://localhost:3000`. Select a scenario from the dashboard and watch it run.

No hardware needed — the IoT simulator is a TypeScript/Node.js service built into the app that emulates sensor readings, GPS coordinates, and door events. The simulator exposes the same REST interface real hardware would use, so swapping in a physical sensor later requires no changes to the rest of the stack.

### Environment Variables

```bash
# IOTA — SDK auto-connects to testnet, no node URL needed
# Optionally set a private key to reuse a wallet across restarts
# IOTA_PRIVATE_KEY=your-mnemonic-or-private-key
NEXT_PUBLIC_IOTA_EXPLORER=https://explorer.iota.org

# Twilio (leave blank to run in simulated mode)
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_FROM_NUMBER=+1XXXXXXXXXX
DRIVER_PHONE=+1XXXXXXXXXX
MANAGER_PHONE=+1XXXXXXXXXX

# Simulator
SIMULATOR_HEARTBEAT_INTERVAL_MS=60000
```

If Twilio credentials aren't configured, breach alerts run in simulated mode — the call log still updates on the dashboard, it just doesn't place a real call.

---

## Demo Scenarios

Three pre-built scenarios ship with the simulator:

**Normal Operation** — temperature holds between 2°C and 6°C, heartbeat blocks write to the Tangle every 60 seconds. Good for showing the baseline monitoring state.

**Gradual Breach** *(primary demo)* — starts at 4°C, drifts +0.4°C per tick toward the 8°C vaccine storage limit. At threshold crossing, a `CRITICAL_ALERT` block is written and the Twilio call fires. The whole thing — scenario start to voice call received — runs in under 90 seconds.

**Sudden Refrigeration Failure** — jumps to 14°C on tick 3, simulating a compressor failure. Alert fires immediately and the Twilio call goes out as a `CRITICAL` level breach.

---

## Project Structure

```
src/
  app/
    api/
      simulator/     # readings, scenario switching, status
      tangle/        # event polling, tx lookup
      did/           # carrier DID creation, DID resolution
      twilio/        # call logs
    page.tsx         # main dashboard
  components/
    tangle-events.tsx
    did-resolver.tsx
    twilio-logs.tsx
  lib/
    iota/            # Tangle client, block types
    identity/        # DID creation, VC issuance, resolution
    twilio/          # alert trigger
    watcher/         # Cloud Watcher (listens for breach events, writes to Tangle + triggers Twilio)
  simulator/
    engine.ts        # ScenarioEngine + SensorEmitter + ThresholdWatcher
    config.ts        # thresholds, GPS routes, tick intervals
    types.ts
```

---

## API Routes

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/simulator/readings` | Last 100 sensor readings |
| GET | `/api/simulator/readings/latest` | Most recent single reading |
| POST | `/api/simulator/scenario` | Switch active scenario |
| GET | `/api/simulator/status` | Current simulator state |
| GET | `/api/tangle/events` | Recent IOTA blocks tagged `CRITICAL_ALERT` or `HEARTBEAT` |
| GET | `/api/tangle/tx/[id]` | Full block by transaction ID |
| GET | `/api/did/resolve/[did]` | Resolve a DID and return the credential chain |
| GET | `/api/twilio/logs` | Recent call logs |
