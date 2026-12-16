"use client";

// JWT HS256 via WebCrypto — sesi login "diingat" 7 hari di localStorage.

import { JWT_SECRET, SESSION_TTL_SECONDS } from "./config";

const enc = new TextEncoder();

export interface SessionPayload {
  sub: string;
  username: string;
  role: string;
  iat: number;
  exp: number;
}

function bytesToB64url(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlToStr(s: string): string {
  let t = s.replace(/-/g, "+").replace(/_/g, "/");
  while (t.length % 4) t += "=";
  return atob(t);
}

function jsonToB64url(o: unknown): string {
  return bytesToB64url(enc.encode(JSON.stringify(o)));
}

async function hmacSign(msg: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(JWT_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return bytesToB64url(new Uint8Array(sig));
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function createSessionToken(user: {
  id: string;
  username: string;
  role: string;
}): Promise<string> {
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    sub: user.id,
    username: user.username,
    role: user.role,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };
  const h = jsonToB64url(header);
  const p = jsonToB64url(payload);
  const sig = await hmacSign(`${h}.${p}`);
  return `${h}.${p}.${sig}`;
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [h, p, sig] = parts;
    const expected = await hmacSign(`${h}.${p}`);
    if (!safeEqual(sig, expected)) return null;
    const payload = JSON.parse(b64urlToStr(p)) as SessionPayload;
    if (typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) return null;
    if (!payload.sub || !payload.username) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function hashPassword(pw: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(pw));
  return Array.from(new Uint8Array(digest))
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}
