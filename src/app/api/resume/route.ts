import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAdmin, sameOrigin } from "@/lib/content/auth";
import { deleteMedia, getMedia, insertMedia } from "@/lib/content/db";
import { apiError } from "@/lib/content/responses";
import { clearResumeRecord, getResumeRecord, saveResumeRecord } from "@/lib/content/resume";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PDF_BYTES = 20 * 1024 * 1024;

export async function GET(request: NextRequest) {
  try {
    const record = await getResumeRecord();
    const media = record ? await getMedia(record.mediaId) : null;
    if (!record || !media) return new NextResponse(null, { status: 404 });
    const download = request.nextUrl.searchParams.get("download") === "1";
    return new NextResponse(new Uint8Array(media.bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(media.size_bytes),
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="resume.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) { return apiError(error); }
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "请求来源无效。" }, { status: 403 });
  if (!(await isAdmin(request))) return NextResponse.json({ error: "请先登录。" }, { status: 401 });
  const length = Number(request.headers.get("content-length") || 0);
  if (length > MAX_PDF_BYTES + 200_000) return NextResponse.json({ error: "PDF 不能超过 20 MB。" }, { status: 413 });
  let file: File | null = null;
  try {
    const form = await request.formData();
    const value = form.get("file");
    if (value instanceof File) file = value;
  } catch { return NextResponse.json({ error: "上传数据无效。" }, { status: 400 }); }
  if (!file || file.size === 0 || file.size > MAX_PDF_BYTES) return NextResponse.json({ error: "请选择不超过 20 MB 的 PDF。" }, { status: 400 });
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0, 5).toString("ascii") !== "%PDF-") {
    return NextResponse.json({ error: "仅支持 PDF 文件。" }, { status: 400 });
  }
  try {
    const previous = await getResumeRecord();
    const mediaId = randomUUID();
    await insertMedia(mediaId, file.name.slice(0, 255), "application/pdf", bytes);
    const record = { mediaId, name: file.name.slice(0, 255), size: bytes.length, updatedAt: new Date().toISOString() };
    await saveResumeRecord(record);
    if (previous && previous.mediaId !== mediaId) await deleteMedia(previous.mediaId);
    return NextResponse.json({ resume: record }, { status: 201 });
  } catch (error) { return apiError(error); }
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "请求来源无效。" }, { status: 403 });
  if (!(await isAdmin(request))) return NextResponse.json({ error: "请先登录。" }, { status: 401 });
  try {
    const record = await getResumeRecord();
    await clearResumeRecord();
    if (record) await deleteMedia(record.mediaId);
    return NextResponse.json({ deleted: true });
  } catch (error) { return apiError(error); }
}
