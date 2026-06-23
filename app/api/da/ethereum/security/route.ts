import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/api";

// Proxy to Python backend: GET /api/da/ethereum/security?type=<panel>
export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get("type") || "";
  const backendUrl = getBackendUrl();

  try {
    const res = await fetch(
      `${backendUrl}/api/da/ethereum/security?type=${encodeURIComponent(type)}`,
      {
        headers: { accept: "application/json" },
        cache: "no-store",
      }
    );

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (e) {
    console.error("eth-da/security proxy error", e);
    return NextResponse.json(
      { error: "backend unreachable", detail: String(e) },
      { status: 502 }
    );
  }
}
