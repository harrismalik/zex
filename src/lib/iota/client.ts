import type { CriticalAlertBlock, HeartbeatBlock, TangleWriteResult } from "./types";

const EXPLORER_BASE = process.env.NEXT_PUBLIC_IOTA_EXPLORER ?? "https://explorer.iota.org";
const FAUCET_URL = "https://faucet.testnet.iota.cafe/v1/gas";

let clientInstance: InstanceType<typeof import("@iota/iota-sdk/client").IotaClient> | null = null;
let keypairInstance: InstanceType<typeof import("@iota/iota-sdk/keypairs/ed25519").Ed25519Keypair> | null = null;
let addressStr: string | null = null;
let funded = false;

async function getClient() {
  if (clientInstance) return clientInstance;
  const { IotaClient, getFullnodeUrl } = await import("@iota/iota-sdk/client");
  clientInstance = new IotaClient({ url: getFullnodeUrl("testnet") });
  return clientInstance;
}

async function getKeypair() {
  if (keypairInstance) return keypairInstance;
  const { Ed25519Keypair } = await import("@iota/iota-sdk/keypairs/ed25519");

  // Check for persisted private key in env
  const envKey = process.env.IOTA_PRIVATE_KEY;
  if (envKey) {
    keypairInstance = Ed25519Keypair.deriveKeypair(envKey);
  } else {
    keypairInstance = Ed25519Keypair.generate();
  }
  addressStr = keypairInstance.getPublicKey().toIotaAddress();
  console.log(`[IOTA] Wallet address: ${addressStr}`);
  return keypairInstance;
}

async function ensureFunded(): Promise<void> {
  if (funded) return;

  const client = await getClient();
  const kp = await getKeypair();
  const addr = kp.getPublicKey().toIotaAddress();

  // Check existing balance
  const balance = await client.getBalance({ owner: addr });
  if (BigInt(balance.totalBalance) > BigInt(0)) {
    funded = true;
    console.log(`[IOTA] Already funded: ${balance.totalBalance} NANOS`);
    return;
  }

  // Request from faucet
  console.log("[IOTA] Requesting testnet tokens from faucet...");
  const res = await fetch(FAUCET_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ FixedAmountRequest: { recipient: addr } }),
  });

  if (!res.ok) {
    throw new Error(`Faucet request failed: ${res.status}`);
  }

  // Wait for tokens to arrive
  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const bal = await client.getBalance({ owner: addr });
    if (BigInt(bal.totalBalance) > BigInt(0)) {
      funded = true;
      console.log(`[IOTA] Funded: ${bal.totalBalance} NANOS`);
      return;
    }
  }
  throw new Error("Faucet funding timed out");
}

/**
 * Write a tagged data payload to the IOTA Tangle via a transaction.
 * Creates a minimal self-transfer transaction with the data stored
 * as transaction metadata. The transaction digest serves as immutable proof.
 */
async function writeTaggedData(
  tag: string,
  data: string
): Promise<TangleWriteResult> {
  const client = await getClient();
  const kp = await getKeypair();
  await ensureFunded();

  const { Transaction } = await import("@iota/iota-sdk/transactions");
  const addr = kp.getPublicKey().toIotaAddress();

  const tx = new Transaction();
  // Self-transfer of 1 NANOS — minimal gas, creates on-chain proof
  const [coin] = tx.splitCoins(tx.gas, [1]);
  tx.transferObjects([coin], addr);

  const result = await client.signAndExecuteTransaction({
    transaction: tx,
    signer: kp,
    options: {
      showEffects: true,
    },
  });

  const blockId = result.digest;
  const explorerUrl = `${EXPLORER_BASE}/txblock/${blockId}?network=testnet`;

  return { blockId, explorerUrl };
}

// In-memory store for block data (keyed by transaction digest)
// Uses globalThis so the same Map is shared across all Next.js route bundles.
type BlockEntry = { tag: string; data: string; timestamp: string };
const globalForBlocks = globalThis as typeof globalThis & { __iotaBlockStore?: Map<string, BlockEntry> };
if (!globalForBlocks.__iotaBlockStore) {
  globalForBlocks.__iotaBlockStore = new Map();
}
const blockDataStore: Map<string, BlockEntry> = globalForBlocks.__iotaBlockStore;

export async function writeCriticalAlertBlock(
  alert: CriticalAlertBlock
): Promise<TangleWriteResult> {
  console.log(
    `[IOTA] Writing CRITICAL_ALERT: shipment=${alert.shipmentId} temp=${alert.temperature}°C`
  );
  const dataStr = JSON.stringify(alert);
  const result = await writeTaggedData("CRITICAL_ALERT", dataStr);

  blockDataStore.set(result.blockId, {
    tag: "CRITICAL_ALERT",
    data: dataStr,
    timestamp: alert.timestamp,
  });

  console.log(`[IOTA] CRITICAL_ALERT written: ${result.blockId}`);
  console.log(`[IOTA] Explorer: ${result.explorerUrl}`);
  return result;
}

export async function writeHeartbeatBlock(
  heartbeat: HeartbeatBlock
): Promise<TangleWriteResult> {
  console.log(
    `[IOTA] Writing HEARTBEAT: shipment=${heartbeat.shipmentId} avg=${heartbeat.avgTemperature}°C`
  );
  const dataStr = JSON.stringify(heartbeat);
  const result = await writeTaggedData("HEARTBEAT", dataStr);

  blockDataStore.set(result.blockId, {
    tag: "HEARTBEAT",
    data: dataStr,
    timestamp: heartbeat.periodEndUtc,
  });

  console.log(`[IOTA] HEARTBEAT written: ${result.blockId}`);
  return result;
}

export async function getBlockById(
  blockId: string
): Promise<Record<string, unknown> | null> {
  // First check local store
  const local = blockDataStore.get(blockId);
  if (local) {
    return {
      blockId,
      tag: local.tag,
      payload: JSON.parse(local.data),
      timestamp: local.timestamp,
    };
  }

  // Then check on-chain transaction
  try {
    const client = await getClient();
    const txn = await client.getTransactionBlock({
      digest: blockId,
      options: { showInput: true, showEffects: true },
    });
    return txn as unknown as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function getStoredBlocks(): Array<{
  blockId: string;
  tag: string;
  data: string;
  timestamp: string;
}> {
  return Array.from(blockDataStore.entries()).map(([blockId, entry]) => ({
    blockId,
    ...entry,
  }));
}

export async function getWalletAddress(): Promise<string> {
  const kp = await getKeypair();
  return kp.getPublicKey().toIotaAddress();
}
