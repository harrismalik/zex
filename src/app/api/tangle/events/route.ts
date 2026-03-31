import { NextResponse } from "next/server";
import { getStoredBlocks } from "@/lib/iota";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tagFilter = searchParams.get("tag"); // "CRITICAL_ALERT" | "HEARTBEAT" | null (all)

  let blocks = getStoredBlocks();

  if (tagFilter === "CRITICAL_ALERT" || tagFilter === "HEARTBEAT") {
    blocks = blocks.filter((b) => b.tag === tagFilter);
  }

  // Sort newest first
  blocks.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const events = blocks.map((b) => ({
    blockId: b.blockId,
    tag: b.tag,
    payload: JSON.parse(b.data) as Record<string, unknown>,
    timestamp: b.timestamp,
  }));

  return NextResponse.json({ events, count: events.length });
}
