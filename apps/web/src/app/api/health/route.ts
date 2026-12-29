import { NextResponse } from "next/server";
import os from "node:os";

export function GET() {
  const instance = process.env.INSTANCE_NAME?.trim() || os.hostname();
  return NextResponse.json(
    {
      status: "ok",
      instance,
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-Served-By": instance,
      },
    },
  );
}
