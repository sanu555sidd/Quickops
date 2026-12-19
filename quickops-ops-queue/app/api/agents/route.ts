import { NextResponse } from "next/server";
import { getData } from "../../../lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ agents: getData().agents });
  } catch {
    return NextResponse.json({ error: "Failed to load agents" }, { status: 500 });
  }
}
