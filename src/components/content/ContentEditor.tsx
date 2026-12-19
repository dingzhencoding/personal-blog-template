"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ContentEntry, EntryStatus, EntryType } from "@/lib/content/types";
import { MarkdownPre } from "./Markdown";
import "./ContentEditor.css";

type Tab = EntryType | "resume";

interface EditorForm { title: string; summary: string; slug: string; date: string; bodyMd: string; tagsText: string; imageUrls: string[] }

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 20 * 1024 * 1024;

interface SessionResult { authenticated: boolean; configured: boolean }
interface EntriesResult { entries: ContentEntry[] }
interface EntryResult { entry: ContentEntry }
interface UploadResult { id: string; url: string }
interface ResumeMeta { mediaId: string; name: string; size: number; updatedAt: string }

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", credentials: "same-origin", ...init });
  } catch {
    throw new Error("网络连接失败，请稍后重试。");
  }
  const result = await response.json().catch(() => null) as (T & { error?: string }) | null;
  if (!response.ok) throw new Error(result?.error || `请求失败（${response.status}）。`);
  if (!result) throw new Error("服务器返回了空响应。");
  return result;
}

function beijingParts(): Record<string, string> {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: "Asia/Shanghai",
  }).formatToParts(new Date());
  const result: Record<string, string> = {};
  for (const part of parts) result[part.type] = part.value;
  return result;
}

function today(): string {
  const p = beijingParts();
  return `${p.year}-${p.month}-${p.day}`;
}

function generateSlug(type: EntryType): string {
  const p = beijingParts();
  return `${type === "article" ? "post" : "life"}-${p.year}${p.month}${p.day}-${p.hour}${p.minute}${p.second}`;
}

function dateInputValue(value: string | null): string {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Shanghai",
  }).formatToParts(new Date(value));
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

function blankForm(): EditorForm {
  return { title: "", summary: "", slug: "", date: today(), bodyMd: "", tagsText: "", imageUrls: [] };
}

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : "操作失败，请稍后重试。";
}

function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Downscale and re-encode photos before upload; GIFs keep animation. */
async function prepareImage(file: File): Promise<{ bytes: Uint8Array; mime: string }> {
  if (file.type === "image/gif") {
    if (file.size > MAX_IMAGE_BYTES) throw new Error("GIF 动图不能超过 5MB。");
    return { bytes: new Uint8Array(await file.arrayBuffer()), mime: "image/gif" };
  }
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas unavailable");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const webp = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
    if (webp && webp.type === "image/webp") return { bytes: new Uint8Array(await webp.arrayBuffer()), mime: "image/webp" };
    const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (jpeg) return { bytes: new Uint8Array(await jpeg.arrayBuffer()), mime: "image/jpeg" };
  } catch { /* fall back to the original bytes below */ }
  if (file.size > MAX_IMAGE_BYTES) throw new Error("图片不能超过 5MB。");
  return { bytes: new Uint8Array(await file.arrayBuffer()), mime: file.type || "image/png" };
}

export default function ContentEditor() {
  const [phase, setPhase] = useState<"loading" | "login" | "editor">("loading");
  const [configured, setConfigured] = useState(true);
  const [password, setPassword] = useState("");
  const [tab, setTab] = useState<Tab>("article");
  const [entries, setEntries] = useState<ContentEntry[]>([]);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [savedStatus, setSavedStatus] = useState<EntryStatus | null>(null);
  const [form, setForm] = useState<EditorForm>(blankForm);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [resume, setResume] = useState<ResumeMeta | null | undefined>(undefined);
  const [pwOpen, setPwOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);
  const pendingRef = useRef<{ id: number | null; slug: string }>({ id: null, slug: "" });

  const type: EntryType = tab === "resume" ? "article" : tab;

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const rawType = params.get("type");
    const queryTab: Tab = rawType === "moment" ? "moment" : rawType === "resume" ? "resume" : "article";
    const rawId = params.get("id");
    pendingRef.current = { id: rawId && /^\d+$/.test(rawId) ? Number(rawId) : null, slug: params.get("slug") ?? "" };
    setTab(queryTab);
    setForm(blankForm());

    async function start() {
      let authenticated = false;
      try {
        const session = await api<SessionResult>("/api/admin/session/");
        if (!active) return;
        setConfigured(session.configured);
        if (!session.authenticated) { setPhase("login"); return; }
        authenticated = true;
        if (queryTab === "resume") {
          await refreshResume();
        } else {
          const loaded = await loadEntries(queryTab);
          if (!active) return;
          const match = pendingRef.current.id !== null
            ? loaded.find((entry) => entry.id === pendingRef.current.id)
            : loaded.find((entry) => entry.slug === pendingRef.current.slug);
          if (match) applyEntry(match);
        }
        setPhase("editor");
      } catch (cause) {
        if (!active) return;
        setError(errorMessage(cause));
        setPhase(authenticated ? "editor" : "login");
      }
    }
    void start();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadEntries(nextType: EntryType): Promise<ContentEntry[]> {
    const result = await api<EntriesResult>(`/api/entries/?type=${nextType}&all=1`);
    setEntries(result.entries);
    return result.entries;
  }

  async function refreshResume(): Promise<void> {
    const result = await api<{ resume: ResumeMeta | null }>("/api/resume/meta/");
    setResume(result.resume);
  }

  function applyEntry(entry: ContentEntry): void {
    setCurrentId(entry.id);
    setSavedStatus(entry.status);
    setForm({
      title: entry.title,
      summary: entry.summary,
      slug: entry.slug,
      date: dateInputValue(entry.publishedAt) || today(),
      bodyMd: entry.bodyMd,
      tagsText: entry.tags.join("，"),
      imageUrls: entry.imageUrls,
    });
    setError(""); setNotice("");
  }

  function resetForm(): void {
    setCurrentId(null);
    setSavedStatus(null);
    setForm(blankForm());
  }

  function updateUrl(nextTab: Tab, id: number | null): void {
    const params = new URLSearchParams({ type: nextTab });
    if (id !== null) params.set("id", String(id));
    window.history.replaceState(null, "", `/write/?${params}`);
  }

  function chooseEntry(entry: ContentEntry): void {
    applyEntry(entry);
    updateUrl(entry.type, entry.id);
  }

  function newEntry(): void {
    resetForm();
    setError(""); setNotice("");
    updateUrl(tab, null);
  }

  function switchTab(next: Tab): void {
    if (next === tab || busy || uploading) return;
    setTab(next);
    resetForm();
    setError(""); setNotice("");
    updateUrl(next, null);
    if (next === "resume") {
      setResume(undefined);
      void refreshResume().catch((cause) => setError(errorMessage(cause)));
      return;
    }
    void loadEntries(next).catch((cause) => setError(errorMessage(cause)));
  }

  async function login(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy || !password) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await api<{ authenticated: boolean }>("/api/admin/session/", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }),
      });
      setPassword("");
      if (tab === "resume") {
        await refreshResume();
      } else {
        const loaded = await loadEntries(type);
        const match = pendingRef.current.id !== null
          ? loaded.find((entry) => entry.id === pendingRef.current.id)
          : loaded.find((entry) => entry.slug === pendingRef.current.slug);
        pendingRef.current = { id: null, slug: "" };
        if (match) applyEntry(match);
      }
      setPhase("editor");
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  function parsedTags(): string[] {
    return [...new Set(form.tagsText.split(/[,，\n]/).map((tag) => tag.trim()).filter(Boolean))];
  }

  async function save(status: EntryStatus): Promise<void> {
    if (busy || uploading || tab === "resume") return;
    const title = form.title.trim();
    if (!title) { setError("请先填写标题。"); return; }
    if (!form.bodyMd.trim()) { setError("请先填写正文。"); return; }
    const tags = parsedTags();
    if (tags.length > 12) { setError("标签最多填写 12 个。"); return; }
    if (type === "moment" && form.imageUrls.length > 12) { setError("每条生活记录最多 12 张图片。"); return; }
    const date = form.date || today();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { setError("发布日期格式不正确。"); return; }
    const slug = form.slug.trim() || generateSlug(type);
    if (!SLUG_PATTERN.test(slug) || slug.length > 120) { setError("链接标识只能用小写英文、数字和连字符，不超过 120 字符。"); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const payload = {
        type, slug, title,
        summary: form.summary.trim(),
        bodyMd: form.bodyMd,
        tags, status,
        coverImageUrl: null,
        imageUrls: type === "moment" ? form.imageUrls : [],
        publishedAt: `${date}T12:00:00+08:00`,
      };
      const result = await api<EntryResult>(currentId === null ? "/api/entries/" : `/api/entries/${currentId}/`, {
        method: currentId === null ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      applyEntry(result.entry);
      updateUrl(type, result.entry.id);
      await loadEntries(type);
      setNotice(status === "published" ? "已发布，网站立即生效。" : "草稿已保存（草稿不会出现在网站上）。");
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  async function removeEntry(): Promise<void> {
    if (currentId === null || busy || tab === "resume") return;
    if (!window.confirm(`确定删除《${form.title || form.slug}》吗？删除后无法恢复。`)) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await api<{ deleted: boolean }>(`/api/entries/${currentId}/`, { method: "DELETE" });
      resetForm();
      updateUrl(type, null);
      await loadEntries(type);
      setNotice("记录已删除。");
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  async function uploadImage(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (!file || uploading || busy || tab === "resume") return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
      setError("只支持 JPG / PNG / WebP / GIF 图片。");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    if (type === "moment" && form.imageUrls.length >= 12) {
      setError("每条生活记录最多 12 张图片。");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    const start = textareaRef.current?.selectionStart ?? form.bodyMd.length;
    const end = textareaRef.current?.selectionEnd ?? start;
    setUploading(true); setError(""); setNotice("");
    try {
      const { bytes, mime } = await prepareImage(file);
      if (bytes.length > MAX_IMAGE_BYTES) throw new Error("图片处理后仍超过 5MB，请换一张更小的图片。");
      const data = new FormData();
      data.append("file", new Blob([bytes as BlobPart], { type: mime }), file.name || "upload");
      const result = await api<UploadResult>("/api/media/", { method: "POST", body: data });
      if (type === "article") {
        const safeName = file.name.replace(/[\[\]\n\r]/g, " ") || "图片";
        const before = form.bodyMd.slice(0, start);
        const leading = before.length > 0 && !before.endsWith("\n") ? "\n\n" : "";
        const markdown = `${leading}![${safeName}](${result.url})`;
        setForm((prev) => ({ ...prev, bodyMd: `${prev.bodyMd.slice(0, start)}${markdown}${prev.bodyMd.slice(end)}` }));
        requestAnimationFrame(() => {
          textareaRef.current?.focus();
          textareaRef.current?.setSelectionRange(start + markdown.length, start + markdown.length);
        });
        setNotice("图片已上传并插入正文，保存记录后即可在网站显示。");
      } else {
        setForm((prev) => ({ ...prev, imageUrls: [...prev.imageUrls, result.url] }));
        setNotice("图片已上传并加入记录，保存后即可在网站显示。");
      }
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  }

  function removeMomentImage(url: string): void {
    setForm((prev) => ({ ...prev, imageUrls: prev.imageUrls.filter((item) => item !== url) }));
  }

  async function uploadResume(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (!file || busy) return;
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
      setError("请选择 PDF 文件。");
      if (pdfRef.current) pdfRef.current.value = "";
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setError("PDF 不能超过 20MB。");
      if (pdfRef.current) pdfRef.current.value = "";
      return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      const data = new FormData();
      data.append("file", file, file.name || "resume.pdf");
      const result = await api<{ resume: ResumeMeta }>("/api/resume/", { method: "POST", body: data });
      setResume(result.resume);
      setNotice(resume ? "简历 PDF 已替换，立即生效。" : "简历 PDF 已上传，立即生效。");
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); if (pdfRef.current) pdfRef.current.value = ""; }
  }

  async function deleteResume(): Promise<void> {
    if (busy || !resume) return;
    if (!window.confirm("确定删除简历 PDF 吗？删除后「下载 PDF」和在线预览将不可用。")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await api<{ deleted: boolean }>("/api/resume/", { method: "DELETE" });
      setResume(null);
      setNotice("简历 PDF 已删除。");
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  async function changePassword(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;
    if (newPw.length < 8) { setError("新密码至少 8 位，建议 12 位以上混合字母、数字和符号。"); return; }
    if (newPw !== confirmPw) { setError("两次输入的新密码不一致。"); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      await api<{ updated: boolean }>("/api/admin/password/", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
      });
      setPwOpen(false); setCurrentPw(""); setNewPw(""); setConfirmPw("");
      setNotice("管理密码已更新，下次登录请使用新密码。");
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  async function logout(): Promise<void> {
    setBusy(true); setError("");
    try {
      await api<{ authenticated: boolean }>("/api/admin/session/", { method: "DELETE" });
      setEntries([]); resetForm(); setPhase("login");
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  const label = tab === "article" ? "技术学习" : tab === "moment" ? "日常生活" : "简历";
  const backHref = tab === "article" ? "/moments/tech/" : tab === "moment" ? "/moments/life/" : "/resume/";

  if (phase === "loading") {
    return <main className="content-editor content-editor--center"><p role="status">正在打开内容管理…</p></main>;
  }

  if (phase === "login") return (
    <main className="content-editor content-editor--center">
      <div className="content-editor__login">
        <a className="content-editor__back" href={backHref}>← 返回{label}{tab === "resume" ? "" : "记录"}</a>
        <p className="content-editor__eyebrow">PRIVATE DESK / 作者空间</p>
        <h1>内容管理</h1>
        <p>输入管理员密码后，可以撰写和管理{label}{tab === "resume" ? "" : "记录"}。</p>
        {!configured && <div className="content-editor__alert" role="alert">管理员密码和会话密钥尚未配置，请先在服务器环境变量中设置。</div>}
        {error && <div className="content-editor__alert" role="alert">{error}</div>}
        <form onSubmit={login}>
          <label htmlFor="content-editor-password">管理密码</label>
          <input id="content-editor-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required disabled={!configured || busy} />
          <button type="submit" disabled={!configured || busy}>{busy ? "正在解锁…" : "解锁进入"}</button>
        </form>
      </div>
    </main>
  );

  return (
    <main className="content-editor">
      <div className="content-editor__shell">
        <header className="content-editor__header">
          <div>
            <a className="content-editor__back" href={backHref}>← 返回{label}{tab === "resume" ? "" : "记录"}</a>
            <p className="content-editor__eyebrow">PRIVATE DESK / 作者空间</p>
            <h1>{label} · {tab === "resume" ? "管理" : "记录"}</h1>
          </div>
          <div className="content-editor__header-actions">
            <button type="button" className={tab === "article" ? "is-active" : ""} onClick={() => switchTab("article")}>技术学习</button>
            <button type="button" className={tab === "moment" ? "is-active" : ""} onClick={() => switchTab("moment")}>日常生活</button>
            <button type="button" className={tab === "resume" ? "is-active" : ""} onClick={() => switchTab("resume")}>简历</button>
            <button type="button" onClick={() => { setPwOpen((open) => !open); setError(""); }} disabled={busy}>改密码</button>
            <button type="button" onClick={logout} disabled={busy}>退出</button>
          </div>
        </header>

        {pwOpen && (
          <form className="content-editor__pw-panel" onSubmit={changePassword}>
            <label>当前密码<input type="password" autoComplete="current-password" value={currentPw} onChange={(event) => setCurrentPw(event.target.value)} required disabled={busy} /></label>
            <label>新密码（至少 8 位）<input type="password" autoComplete="new-password" value={newPw} onChange={(event) => setNewPw(event.target.value)} minLength={8} required disabled={busy} /></label>
            <label>确认新密码<input type="password" autoComplete="new-password" value={confirmPw} onChange={(event) => setConfirmPw(event.target.value)} minLength={8} required disabled={busy} /></label>
            <div>
              <button type="submit" disabled={busy}>{busy ? "正在保存…" : "保存新密码"}</button>
              <button type="button" onClick={() => { setPwOpen(false); setCurrentPw(""); setNewPw(""); setConfirmPw(""); }} disabled={busy}>取消</button>
            </div>
          </form>
        )}

        {error && <div className="content-editor__alert" role="alert">{error}</div>}
        {notice && <div className="content-editor__notice" role="status">{notice}</div>}

        {tab === "resume" ? (
          <section className="content-editor__resume" aria-label="简历管理">
            <div className="content-editor__resume-status">
              <span>PDF 简历 resume.pdf：<strong>{resume === undefined ? "读取中…" : resume ? `已上传（${formatSize(resume.size)}）` : "未上传"}</strong></span>
              <p>简历页只展示 PDF：上传后在线预览、下载与新窗口查看立即生效，无需重新部署；未上传时显示「简历整理中」。</p>
            </div>

            <div className="content-editor__resume-card">
              <h2>PDF 简历</h2>
              <p>上传新 PDF 会直接替换现有文件，适合投递用的排版版本（不超过 20 MB）。</p>
              <div className="content-editor__resume-actions">
                <button type="button" onClick={() => pdfRef.current?.click()} disabled={busy}>{busy ? "正在处理…" : resume ? "替换 PDF" : "上传 PDF"}</button>
                <input ref={pdfRef} className="content-editor__file" type="file" accept="application/pdf,.pdf" onChange={uploadResume} />
                {resume && <button type="button" className="content-editor__delete" onClick={deleteResume} disabled={busy}>删除 PDF</button>}
                {resume && <a href="/api/resume/" target="_blank" rel="noopener noreferrer">查看当前线上 PDF ↗</a>}
                <a href="/resume/" target="_blank" rel="noopener noreferrer">查看线上简历页 ↗</a>
              </div>
              <p className="content-editor__resume-hint">PDF 存放在数据库里，上传或替换后立即生效，不需要等待任何构建。</p>
            </div>
          </section>
        ) : (
          <div className="content-editor__layout">
            <aside className="content-editor__sidebar" aria-label="记录列表">
              <div className="content-editor__sidebar-top"><h2>我的记录 <span>{entries.length}</span></h2><button type="button" onClick={newEntry}>＋ 新建</button></div>
              {entries.length === 0 ? <p className="content-editor__list-empty">还没有记录。写下第一篇吧。</p> : (
                <div className="content-editor__entry-list">
                  {entries.map((entry) => (
                    <button className={entry.id === currentId ? "is-current" : ""} type="button" key={entry.id} onClick={() => chooseEntry(entry)}>
                      <span className="content-editor__entry-status">{entry.status === "published" ? "已发布" : "草稿"}</span>
                      <strong>{entry.title}</strong>
                      <small>{dateInputValue(entry.publishedAt) || dateInputValue(entry.updatedAt)}</small>
                    </button>
                  ))}
                </div>
              )}
            </aside>

            <section className="content-editor__work" aria-label="编辑记录">
              <div className="content-editor__work-head">
                <div><p className="content-editor__eyebrow">{currentId === null ? "NEW ENTRY" : `ENTRY #${currentId}`}</p><h2>{currentId === null ? "新建记录" : "编辑记录"}</h2></div>
                {savedStatus && <span className={savedStatus === "published" ? "content-editor__status content-editor__status--published" : "content-editor__status"}>{savedStatus === "published" ? "已发布" : "草稿"}</span>}
              </div>

              <div className="content-editor__fields">
                <label>标题 <span>必填</span><input value={form.title} maxLength={180} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder={type === "article" ? "这次学到了什么？" : "今天想记下什么？"} /></label>
                <label>摘要 <span>最多 600 字</span><textarea className="content-editor__summary" value={form.summary} maxLength={600} onChange={(event) => setForm({ ...form, summary: event.target.value })} placeholder="用一两句话概括这篇记录" /></label>
                <div className="content-editor__field-row">
                  <label>链接标识 <span>留空自动生成 · 小写英文数字连字符</span><input value={form.slug} maxLength={120} onChange={(event) => setForm({ ...form, slug: event.target.value.toLowerCase() })} placeholder="my-first-post" spellCheck={false} /></label>
                  <label>标签 <span>用逗号分隔，最多 12 个</span><input value={form.tagsText} onChange={(event) => setForm({ ...form, tagsText: event.target.value })} placeholder="学习笔记，Next.js" /></label>
                  <label>发布日期 <span>北京时间</span><input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label>
                </div>

                <div className="content-editor__body-head"><label htmlFor="content-editor-body">正文 <span>Markdown · Mermaid</span></label><button type="button" onClick={() => fileRef.current?.click()} disabled={uploading || busy}>{uploading ? "正在上传图片…" : "＋ 上传图片"}</button><input ref={fileRef} className="content-editor__file" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={uploadImage} /></div>
                <div className="content-editor__panes">
                  <textarea ref={textareaRef} id="content-editor-body" className="content-editor__markdown" value={form.bodyMd} onChange={(event) => setForm({ ...form, bodyMd: event.target.value })} placeholder={type === "article" ? "# 开始写作\n\n用 Markdown 记录思路、代码和图片…" : "写下此刻的想法…"} spellCheck={false} />
                  <div className="content-editor__preview" aria-label="Markdown 实时预览"><p className="content-editor__preview-label">实时预览</p>{form.bodyMd.trim() ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ pre: MarkdownPre }}>{form.bodyMd}</ReactMarkdown>
                  ) : <p className="content-editor__preview-empty">正文预览会显示在这里。使用 ```mermaid 代码块可以插入图表。</p>}</div>
                </div>

                {type === "moment" && form.imageUrls.length > 0 && (
                  <div className="content-editor__images"><h3>图片 · {form.imageUrls.length}/12</h3><div className="content-editor__image-grid">{form.imageUrls.map((url) => (
                    <div key={url}><img src={url} alt="记录图片" /><button type="button" aria-label="移除这张图片" onClick={() => removeMomentImage(url)}>×</button></div>
                  ))}</div></div>
                )}
              </div>

              <div className="content-editor__footer">
                <div>{currentId !== null && <button className="content-editor__delete" type="button" onClick={removeEntry} disabled={busy || uploading}>删除记录</button>}</div>
                <div className="content-editor__save-actions"><button className="content-editor__draft" type="button" onClick={() => save("draft")} disabled={busy || uploading}>{busy ? "正在保存…" : "保存草稿"}</button><button className="content-editor__publish" type="button" onClick={() => save("published")} disabled={busy || uploading}>{busy ? "正在保存…" : savedStatus === "published" ? "更新发布" : "发布记录"}</button></div>
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
