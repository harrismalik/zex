import { NextResponse } from "next/server";
import { getCarrierDid } from "@/lib/identity";

export const dynamic = "force-dynamic";

export function GET() {
  const did = getCarrierDid();
  return NextResponse.json({ did });
}
