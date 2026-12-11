export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
export async function GET() {
  return NextResponse.json({
    ok: true,
    data: { status: "ok", version: "0.1.0", time: new Date().toISOString() },
  });
}
