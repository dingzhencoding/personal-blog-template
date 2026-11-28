import { NextRequest, NextResponse } from "next/server";
import { isAdmin, sameOrigin, storeAdminPassword, verifyAdminPassword } from "@/lib/content/auth";
import { apiError } from "@/lib/content/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "请求来源无效。" }, { status: 403 });
  if (!isAdmin(request)) return NextResponse.json({ error: "请先登录。" }, { status: 401 });
  let currentPassword = "";
  let newPassword = "";
  try {
    const body = await request.json() as { currentPassword?: unknown; newPassword?: unknown };
    currentPassword = typeof body.currentPassword === "string" ? body.currentPassword.slice(0, 256) : "";
    newPassword = typeof body.newPassword === "string" ? body.newPassword.slice(0, 256) : "";
  } catch { return NextResponse.json({ error: "请求格式无效。" }, { status: 400 }); }
  if (newPassword.length < 8 || newPassword.length > 200) {
    return NextResponse.json({ error: "新密码需为 8–200 位。" }, { status: 400 });
  }
  try {
    if (!(await verifyAdminPassword(currentPassword))) {
      return NextResponse.json({ error: "当前密码不正确。" }, { status: 400 });
    }
    await storeAdminPassword(newPassword);
    return NextResponse.json({ updated: true });
  } catch (error) { return apiError(error); }
}
