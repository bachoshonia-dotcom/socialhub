"use client";
import { useState } from "react";
import { toast } from "sonner";
import { MAX_FILES, VIDEO_TYPES, checkMediaFile } from "@/lib/media-limits";

type Signed = { direct: true; url: string; fields: Record<string, string | number> } | { direct: false };

/** Signed direct upload to Cloudinary (no server body-size limit). */
async function uploadDirect(file: File, signed: Extract<Signed, { direct: true }>) {
  const form = new FormData();
  form.append("file", file);
  for (const [k, v] of Object.entries(signed.fields)) form.append(k, String(v));
  const res = await fetch(signed.url, { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) throw new Error(data?.error?.message || "Upload failed");
  return data.secure_url as string;
}

async function sign(kind: "image" | "video"): Promise<Signed> {
  const res = await fetch("/api/upload/sign", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind }) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Upload failed");
  return data;
}

/**
 * Uploads files and returns their URLs. In production files go straight from the browser to
 * Cloudinary; without Cloudinary (local dev) they're posted to /api/upload.
 */
export function useUpload() {
  const [uploading, setUploading] = useState(false);
  async function upload(files: File[] | FileList): Promise<string[]> {
    const list = Array.from(files);
    if (!list.length) return [];
    setUploading(true);
    try {
      if (list.length > MAX_FILES) throw new Error(`Up to ${MAX_FILES} files at a time`);
      for (const f of list) {
        const problem = checkMediaFile(f);
        if (problem) throw new Error(problem);
      }

      const first = await sign(list[0].type in VIDEO_TYPES ? "video" : "image");
      if (first.direct) {
        return await Promise.all(
          list.map(async (f, i) => {
            const kind = f.type in VIDEO_TYPES ? "video" : "image";
            const signed = i === 0 ? first : await sign(kind);
            if (!signed.direct) throw new Error("Upload failed");
            return uploadDirect(f, signed);
          }),
        );
      }

      const form = new FormData();
      list.forEach((f) => form.append("files", f));
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      return data.urls as string[];
    } catch (e) {
      toast.error((e as Error).message);
      return [];
    } finally {
      setUploading(false);
    }
  }
  return { upload, uploading };
}
