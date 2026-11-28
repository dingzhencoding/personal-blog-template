import { deleteSetting, getSetting, putSetting } from "./db";

/** Public download URL; the file itself lives in the media table. */
export const resumePdfHref = "/api/resume/";
const RESUME_SETTING = "resume";

export interface ResumeRecord {
  mediaId: string;
  name: string;
  size: number;
  updatedAt: string;
}

export interface ResumeSource {
  /** Public URL of the PDF, when a resume has been uploaded. */
  pdf: string | null;
  pdfUpdated: string;
}

export async function getResumeRecord(): Promise<ResumeRecord | null> {
  return getSetting<ResumeRecord>(RESUME_SETTING);
}

export async function saveResumeRecord(record: ResumeRecord): Promise<void> {
  await putSetting(RESUME_SETTING, record);
}

export async function clearResumeRecord(): Promise<void> {
  await deleteSetting(RESUME_SETTING);
}

export async function loadResume(): Promise<ResumeSource> {
  try {
    const record = await getResumeRecord();
    if (!record) return { pdf: null, pdfUpdated: "" };
    const date = new Date(record.updatedAt);
    const pdfUpdated = Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-CA", {
      year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Shanghai",
    }).format(date);
    return { pdf: `${resumePdfHref}?updated=${encodeURIComponent(record.updatedAt)}`, pdfUpdated };
  } catch {
    return { pdf: null, pdfUpdated: "" };
  }
}
