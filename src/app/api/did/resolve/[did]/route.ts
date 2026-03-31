import { NextResponse } from "next/server";
import { resolveDid } from "@/lib/identity";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { did: string } }
) {
  const { did } = params;

  if (!did) {
    return NextResponse.json({ error: "DID parameter required" }, { status: 400 });
  }

  // The DID comes URL-encoded in the path segment — decode it
  const didString = decodeURIComponent(did);

  try {
    const resolved = await resolveDid(didString);
    return NextResponse.json(resolved);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
