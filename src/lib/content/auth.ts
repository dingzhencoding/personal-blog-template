import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { NextRequest } from "next/server";
import { databaseConfigured, getSetting, putSetting } from "./db";

export const SESSION_COOKIE = "personal_blog_admin";
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const PASSWORD_SETTING = "admin_password_hash";
const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>;

function configuredSecret(): string | null {
  const secret = process.env.BLOG_SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

function envPassword(): string | null {
  return process.env.BLOG_ADMIN_PASSWORD || null;
}

export async function adminConfigured(): Promise<boolean> {
  if (!configuredSecret()) return false;
  if (envPassword()) return true;
  try {
    return Boolean((await getSetting<{ hash?: string }>(PASSWORD_SETTING))?.hash);
  } catch { return false; }
}

function equalSecret(a: string, b: string): boolean {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}

async function verifyStoredPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  if (expected.length !== 32) return false;
  const actual = await scryptAsync(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

/** Prefers the hash changed in /write; falls back to the environment password. */
export async function verifyAdminPassword(password: string): Promise<boolean> {
  try {
    const stored = await getSetting<{ hash?: string }>(PASSWORD_SETTING);
    if (stored?.hash) return verifyStoredPassword(password, stored.hash);
  } catch { /* database unreachable: the environment password still works */ }
  const fallback = envPassword();
  return Boolean(fallback) && equalSecret(password, fallback!);
}

export async function storeAdminPassword(password: string): Promise<void> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 32);
  await putSetting(PASSWORD_SETTING, { hash: `scrypt$${salt.toString("hex")}$${key.toString("hex")}` });
}

async function activePasswordTag(): Promise<string> {
  try {
    const stored = await getSetting<{ hash?: string }>(PASSWORD_SETTING);
    if (stored?.hash) {
      return createHash("sha256").update(`db:${stored.hash}`).digest("hex").slice(0, 16);
    }
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (code !== "ER_NO_SUCH_TABLE" && databaseConfigured()) throw error;
  }
  const fallback = envPassword();
  if (!fallback) throw new Error("Admin password is not configured.");
  return createHash("sha256").update(`env:${fallback}`).digest("hex").slice(0, 16);
}

function signature(expires: string, passwordTag: string): string {
  return createHmac("sha256", configuredSecret()!).update(`${expires}.${passwordTag}`).digest("hex");
}

export async function createSession(): Promise<string> {
  const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  const tag = await activePasswordTag();
  return `${expires}.${signature(expires, tag)}`;
}

export async function isAdmin(request: NextRequest): Promise<boolean> {
  if (!configuredSecret()) return false;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  const [expires, supplied] = token.split(".");
  if (!expires || !supplied || !/^\d+$/.test(expires) || Number(expires) < Date.now() / 1000) return false;
  try {
    const tag = await activePasswordTag();
    return equalSecret(supplied, signature(expires, tag));
  } catch {
    return false;
  }
}

export function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.BLOG_COOKIE_SECURE !== "false" && process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_SECONDS,
  };
}

export function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!origin || !host) return false;
  try { return new URL(origin).host === host; } catch { return false; }
}
