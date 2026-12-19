import { NextResponse } from "next/server";
import { runAndSave } from "../../../lib/store";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    return NextResponse.json({ summary: runAndSave() });
  } catch {
    return NextResponse.json({ error: "Assignment failed" }, { status: 500 });
  }
}
