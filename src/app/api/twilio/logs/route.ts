import { NextResponse } from "next/server";
import { getCallLog } from "@/lib/twilio";

export const dynamic = "force-dynamic";

export function GET() {
  const logs = getCallLog();
  return NextResponse.json({ logs, count: logs.length });
}
