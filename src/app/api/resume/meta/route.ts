import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/content/auth";
import { apiError } from "@/lib/content/responses";
import { getResumeRecord } from "@/lib/content/resume";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!(await isAdmin(request))) return NextResponse.json({ error: "请先登录。" }, { status: 401 });
  try {
    return NextResponse.json({ resume: await getResumeRecord() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiError(error); }
}
