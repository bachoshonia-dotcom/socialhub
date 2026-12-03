import Constants from "expo-constants";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

/** Base URL of the Next.js backend (EXPO_PUBLIC_API_URL, baked in at build time). */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || (Constants.expoConfig?.extra?.apiUrl as string | undefined) || "http://localhost:3000").replace(/\/$/, "");

const TOKEN_KEY = "sh_session";
let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

// SecureStore = Keychain (iOS) / Keystore (Android). The web build (used for previews only) falls back to localStorage.
const store = {
  get: () => (Platform.OS === "web" ? Promise.resolve(globalThis.localStorage?.getItem(TOKEN_KEY) ?? null) : SecureStore.getItemAsync(TOKEN_KEY)),
  set: (v: string) => (Platform.OS === "web" ? Promise.resolve(globalThis.localStorage?.setItem(TOKEN_KEY, v)) : SecureStore.setItemAsync(TOKEN_KEY, v)),
  del: () => (Platform.OS === "web" ? Promise.resolve(globalThis.localStorage?.removeItem(TOKEN_KEY)) : SecureStore.deleteItemAsync(TOKEN_KEY)),
};

export async function loadToken() {
  token = await store.get().catch(() => null);
  return token;
}
export async function setToken(t: string | null) {
  token = t;
  if (t) await store.set(t);
  else await store.del().catch(() => {});
}
export const getToken = () => token;
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn; };

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Absolute URL for media: local-disk uploads come back as "/uploads/x.jpg". */
export const media = (u: string | null | undefined) => (!u ? undefined : u.startsWith("/") ? API_URL + u : u);

export function authHeaders(extra: Record<string, string> = {}) {
  return { "X-Client": "mobile", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra };
}

export async function api<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: authHeaders(body !== undefined ? { "Content-Type": "application/json" } : {}),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Can't reach SocialHub. Check your connection.");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) onUnauthorized?.(); // revoked / banned / expired
  if (!res.ok) throw new ApiError(res.status, data?.error || "Something went wrong");
  return data as T;
}

/** SWR fetcher. */
export const fetcher = (path: string) => api(path);

type Signed = { direct: true; url: string; fields: Record<string, string | number> } | { direct: false };

/** Appends a local file (camera / gallery uri) to a FormData — RN takes { uri, name, type }, web needs a Blob. */
async function appendFile(form: FormData, field: string, uri: string, name: string, type: string) {
  if (Platform.OS === "web") form.append(field, await (await fetch(uri)).blob(), name);
  else form.append(field, { uri, name, type } as unknown as Blob);
}

/**
 * Upload local files (camera / gallery uris) → hosted URLs.
 * Production: each file goes straight to Cloudinary with a signature from /api/upload/sign
 * (large photos/videos never pass through the API, which on Vercel caps bodies at ~4.5 MB).
 * Without Cloudinary (local dev) the files are posted to /api/upload instead.
 */
export async function upload(files: { uri: string; mimeType?: string | null; fileName?: string | null }[]): Promise<string[]> {
  const items = files.map((f, i) => {
    const type = f.mimeType || "image/jpeg";
    const kind = type.startsWith("video/") ? "video" : type.startsWith("audio/") ? "audio" : "image";
    return { uri: f.uri, type, kind, name: f.fileName || `media-${Date.now()}-${i}.${type.split("/")[1] ?? "jpg"}` };
  });
  if (!items.length) return [];

  const urls: string[] = [];
  for (const item of items) {
    const signed = await api<Signed>("/api/upload/sign", "POST", { kind: item.kind });
    if (!signed.direct) return uploadViaApi(items);
    const form = new FormData();
    await appendFile(form, "file", item.uri, item.name, item.type);
    for (const [k, v] of Object.entries(signed.fields)) form.append(k, String(v));
    const res = await fetch(signed.url, { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.secure_url) throw new ApiError(res.status, data?.error?.message || "Upload failed");
    urls.push(data.secure_url);
  }
  return urls;
}

async function uploadViaApi(items: { uri: string; type: string; name: string }[]) {
  const form = new FormData();
  for (const it of items) await appendFile(form, "files", it.uri, it.name, it.type);
  const res = await fetch(API_URL + "/api/upload", { method: "POST", headers: authHeaders(), body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data?.error || "Upload failed");
  return data.urls as string[];
}

export function timeAgo(date: string) {
  const s = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
