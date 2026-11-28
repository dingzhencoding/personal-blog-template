import { randomUUID } from "node:crypto";
import type { EntryInput } from "./db";

const mediaUrlPattern = /^\/api\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/?$/i;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function validImageUrl(url: string): boolean {
  if (mediaUrlPattern.test(url)) return true;
  return /^\/images\//.test(url) && !url.includes("..") && !url.includes("\\") && !/[?#]/.test(url);
}

function parseImageList(value: unknown, field: string): string[] {
  if (!Array.isArray(value)) return [];
  if (value.length > 12 || !value.every((item) => typeof item === "string" && validImageUrl(item))) {
    throw new Error(`${field}最多 12 张，且必须是已上传的图片。`);
  }
  return value;
}

export function parseEntryInput(raw: unknown): EntryInput {
  if (!raw || typeof raw !== "object") throw new Error("缺少内容数据");
  const value = raw as Record<string, unknown>;
  const type = value.type;
  const status = value.status;
  const title = typeof value.title === "string" ? value.title.trim() : "";
  const summary = typeof value.summary === "string" ? value.summary.trim() : "";
  const bodyMd = typeof value.bodyMd === "string" ? value.bodyMd.trim() : "";
  const slug = typeof value.slug === "string" && value.slug.trim()
    ? value.slug.trim().toLowerCase()
    : `${type === "moment" ? "moment" : "post"}-${randomUUID().slice(0, 8)}`;
  const tags = Array.isArray(value.tags) ? value.tags : [];
  const imageUrls = parseImageList(value.imageUrls, "图片");
  let coverImageUrl: string | null = null;
  if (value.coverImageUrl != null && value.coverImageUrl !== "") {
    if (typeof value.coverImageUrl !== "string" || !validImageUrl(value.coverImageUrl)) throw new Error("封面图片无效");
    coverImageUrl = value.coverImageUrl;
  }
  const publishedAtRaw = typeof value.publishedAt === "string" ? value.publishedAt.trim() : "";
  const publishedAtDate = publishedAtRaw ? new Date(publishedAtRaw) : null;

  if (type !== "article" && type !== "moment") throw new Error("内容类型无效");
  if (status !== "draft" && status !== "published") throw new Error("发布状态无效");
  if (!title || title.length > 180) throw new Error("标题需为 1–180 字");
  if (summary.length > 600) throw new Error("摘要不能超过 600 字");
  if (!bodyMd || bodyMd.length > 500_000) throw new Error("正文需为 1–500000 字");
  if (slug.length > 120 || !slugPattern.test(slug)) throw new Error("链接标识只能包含小写字母、数字和连字符");
  if (tags.length > 12 || !tags.every(tag => typeof tag === "string" && tag.trim().length > 0 && tag.length <= 30)) throw new Error("标签最多 12 个，每个不超过 30 字");
  if (coverImageUrl !== null && (typeof coverImageUrl !== "string" || !validImageUrl(coverImageUrl))) throw new Error("封面图片无效");
  if (publishedAtDate && Number.isNaN(publishedAtDate.getTime())) throw new Error("发布日期无效");

  return {
    type,
    status,
    slug,
    title,
    summary,
    bodyMd,
    tags: tags.map(tag => (tag as string).trim()),
    coverImageUrl,
    imageUrls,
    publishedAt: publishedAtDate?.toISOString() ?? null,
  };
}
