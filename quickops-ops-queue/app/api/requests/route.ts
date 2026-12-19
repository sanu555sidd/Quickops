import { NextResponse } from "next/server";
import { addRequest, getData } from "../../../lib/store";
import { validateNewRequest } from "../../../lib/validate";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ requests: getData().requests });
  } catch {
    return NextResponse.json({ error: "Failed to load requests" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
  }
  const result = validateNewRequest(body);
  if (!result.ok) {
    return NextResponse.json({ error: "Validation failed", details: result.errors }, { status: 422 });
  }
  try {
    return NextResponse.json({ request: addRequest(result.value) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to save request" }, { status: 500 });
  }
}
