"use client";
import { useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { Image as ImageIcon, Loader2, Type, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useUpload } from "@/hooks/use-upload";
import { useUIStore } from "@/stores/ui-store";
import { STORY_BACKGROUNDS, STORY_FILTERS } from "@/lib/constants";
import { api, cn } from "@/lib/utils";

const TEXT_COLORS = ["#ffffff", "#111827", "#FACC15", "#EF4444", "#22C55E", "#3B82F6"];

export function StoryCreator() {
  const open = useUIStore((s) => s.storyCreatorOpen);
  const setOpen = useUIStore((s) => s.setStoryCreatorOpen);
  const { mutate } = useSWRConfig();
  const { upload, uploading } = useUpload();
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"choose" | "photo" | "text">("choose");
  const [image, setImage] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [filter, setFilter] = useState("none");
  const [bgColor, setBg] = useState(STORY_BACKGROUNDS[0]);
  const [textColor, setTextColor] = useState("#ffffff");
  const [sharing, setSharing] = useState(false);

  const reset = () => { setMode("choose"); setImage(null); setText(""); setFilter("none"); setBg(STORY_BACKGROUNDS[0]); setTextColor("#ffffff"); setSharing(false); };
  const close = () => { setOpen(false); reset(); };

  async function share() {
    setSharing(true);
    try {
      await api("/api/stories", "POST", { mediaUrl: mode === "photo" ? image : null, text, filter, bgColor, textColor });
      toast.success("Your story was shared");
      mutate("/api/stories");
      close();
    } catch (e) {
      toast.error((e as Error).message);
      setSharing(false);
    }
  }

  if (!open) return null;
  const filterCss = STORY_FILTERS.find((f) => f.id === filter)?.css;

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-background md:flex-row">
      <aside className="flex w-full flex-col border-r bg-card md:w-[360px]">
        <div className="flex items-center justify-between border-b p-4">
          <h2 className="text-2xl font-bold">Your story</h2>
          <button onClick={close} className="rounded-full bg-secondary p-2"><X className="h-5 w-5" /></button>
        </div>
        {mode !== "choose" && (
          <div className="flex-1 space-y-5 overflow-y-auto p-4">
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={150} placeholder="Start typing" className="h-28 w-full resize-none rounded-xl border bg-card p-3 outline-none focus:ring-2 focus:ring-brand" />
            <div>
              <p className="mb-2 text-sm font-semibold">Text colour</p>
              <div className="flex gap-2">{TEXT_COLORS.map((c) => <button key={c} onClick={() => setTextColor(c)} className={cn("h-8 w-8 rounded-full border-2", textColor === c ? "border-brand ring-2 ring-brand" : "border-border")} style={{ background: c }} />)}</div>
            </div>
            {mode === "text" && (
              <div>
                <p className="mb-2 text-sm font-semibold">Backgrounds</p>
                <div className="flex flex-wrap gap-2">{STORY_BACKGROUNDS.map((c) => <button key={c} onClick={() => setBg(c)} className={cn("h-9 w-9 rounded-full", bgColor === c && "ring-2 ring-brand ring-offset-2")} style={{ background: c }} />)}</div>
              </div>
            )}
            {mode === "photo" && image && (
              <div>
                <p className="mb-2 text-sm font-semibold">Filters</p>
                <div className="grid grid-cols-4 gap-2">
                  {STORY_FILTERS.map((f) => (
                    <button key={f.id} onClick={() => setFilter(f.id)} className={cn("overflow-hidden rounded-lg border-2 text-xs", filter === f.id ? "border-brand" : "border-transparent")}>
                      <img src={image} alt="" style={{ filter: f.css }} className="aspect-square w-full object-cover" />
                      <span className="block py-1">{f.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {mode !== "choose" && (
          <div className="flex gap-2 border-t p-4">
            <Button variant="secondary" className="flex-1" onClick={reset}>Discard</Button>
            <Button className="flex-1" onClick={share} disabled={sharing || uploading || (mode === "photo" ? !image : !text.trim())}>{sharing ? "Sharing…" : "Share to story"}</Button>
          </div>
        )}
      </aside>

      <main className="flex flex-1 items-center justify-center overflow-hidden p-4">
        {mode === "choose" ? (
          <div className="flex flex-col gap-4 sm:flex-row">
            <button onClick={() => fileRef.current?.click()} className="flex h-[300px] w-[220px] flex-col items-center justify-center gap-3 rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 text-white shadow-lg transition hover:brightness-110">
              <span className="rounded-full bg-white p-3 text-brand shadow">{uploading ? <Loader2 className="h-6 w-6 animate-spin" /> : <ImageIcon className="h-6 w-6" />}</span>
              <span className="font-semibold">Create a photo story</span>
            </button>
            <button onClick={() => setMode("text")} className="flex h-[300px] w-[220px] flex-col items-center justify-center gap-3 rounded-2xl bg-gradient-to-br from-pink-500 to-orange-400 text-white shadow-lg transition hover:brightness-110">
              <span className="rounded-full bg-white p-3 text-pink-500 shadow"><Type className="h-6 w-6" /></span>
              <span className="font-semibold">Create a text story</span>
            </button>
          </div>
        ) : (
          <div className="card w-full max-w-3xl p-4">
            <p className="mb-3 font-semibold">Preview</p>
            <div className="flex justify-center rounded-xl bg-neutral-900 p-4">
              <div className="relative aspect-[9/16] h-[60vh] max-h-[560px] overflow-hidden rounded-xl" style={{ background: mode === "text" ? bgColor : "#000" }}>
                {mode === "photo" && image && <img src={image} alt="" style={{ filter: filterCss }} className="h-full w-full object-cover" />}
                <div className={cn("absolute inset-x-4 text-center text-2xl font-bold drop-shadow-lg", mode === "photo" ? "bottom-16" : "top-1/2 -translate-y-1/2")} style={{ color: textColor }}>
                  {text || (mode === "text" ? "Start typing" : "")}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const [url] = await upload(e.target.files ?? []);
          if (url) { setImage(url); setMode("photo"); }
          e.target.value = "";
        }}
      />
    </div>
  );
}
