"use client";
import { useRef } from "react";
import { Camera, Loader2 } from "lucide-react";
import { useUpload } from "@/hooks/use-upload";
import { cn } from "@/lib/utils";

/** A small camera button that uploads a single image and returns its URL. */
export function ImagePicker({ onUploaded, className, label, accept = "image/*" }: { onUploaded: (url: string) => void; className?: string; label?: string; accept?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const { upload, uploading } = useUpload();
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className={cn("inline-flex items-center gap-2 rounded-lg bg-secondary px-3 py-2 text-sm font-semibold hover:bg-accent", className)}
      >
        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
        {label}
      </button>
      <input
        ref={ref}
        type="file"
        accept={accept}
        hidden
        onChange={async (e) => {
          const [url] = await upload(e.target.files ?? []);
          if (url) onUploaded(url);
          e.target.value = "";
        }}
      />
    </>
  );
}
