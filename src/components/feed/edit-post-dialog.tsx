"use client";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUIStore } from "@/stores/ui-store";
import { FEELINGS } from "@/lib/constants";
import { api } from "@/lib/utils";
import { PrivacySelect } from "./privacy";
import type { Privacy } from "@/types";

export function EditPostDialog() {
  const post = useUIStore((s) => s.editingPost);
  const setPost = useUIStore((s) => s.setEditingPost);
  const bumpFeed = useUIStore((s) => s.bumpFeed);
  const [content, setContent] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [feeling, setFeeling] = useState("");
  const [location, setLocation] = useState("");
  const [privacy, setPrivacy] = useState<Privacy>("public");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (post) { setContent(post.content); setImages(post.images); setFeeling(post.feeling ?? ""); setLocation(post.location ?? ""); setPrivacy(post.privacy); setSaving(false); }
  }, [post]);

  async function save() {
    if (!post) return;
    setSaving(true);
    try {
      await api(`/api/posts/${post.id}`, "PATCH", { content, ...(post.video ? {} : { mediaUrls: images }), feeling: feeling || null, location: location || null, ...(post.groupId || post.pageId ? {} : { privacy }) });
      toast.success("Post updated");
      bumpFeed();
      setPost(null);
    } catch (e) {
      toast.error((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <Dialog open={!!post} onOpenChange={(o) => !o && setPost(null)}>
      <DialogContent>
        <DialogHeader><DialogTitle>Edit post</DialogTitle></DialogHeader>
        <div className="space-y-3 overflow-y-auto p-4">
          {!post?.groupId && !post?.pageId && <PrivacySelect value={privacy} onChange={setPrivacy} />}
          <textarea value={content} onChange={(e) => setContent(e.target.value)} className="min-h-[120px] w-full resize-none bg-transparent text-lg outline-none" />
          {images.length > 0 && (
            <div className="grid grid-cols-3 gap-1">
              {images.map((src, i) => (
                <div key={src} className="relative">
                  <img src={src} alt="" className="aspect-square w-full rounded-lg object-cover" />
                  <button onClick={() => setImages(images.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-card/90 p-1"><X className="h-3 w-3" /></button>
                </div>
              ))}
            </div>
          )}
          <select value={feeling} onChange={(e) => setFeeling(e.target.value)} className="h-10 w-full rounded-lg border bg-card px-3 text-sm">
            <option value="">No feeling</option>
            {FEELINGS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <Input placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} />
        </div>
        <div className="p-4 pt-0"><Button className="w-full" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button></div>
      </DialogContent>
    </Dialog>
  );
}
