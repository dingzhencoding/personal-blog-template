import { NextResponse } from "next/server";
import { listEntries } from "@/lib/content/db";
import { apiError } from "@/lib/content/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Same shape as the old prebuilt public/search-index.json. */
export async function GET() {
  try {
    const entries = await listEntries("article");
    return NextResponse.json({ entries }, { headers: { "Cache-Control": "public, max-age=60" } });
  } catch (error) { return apiError(error); }
}
