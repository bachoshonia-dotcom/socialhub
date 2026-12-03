"use client";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { ArrowLeft, Globe, Image as ImageIcon, Loader2, MapPin, Smile, Tag, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useMe } from "@/hooks/use-me";
import { useUpload } from "@/hooks/use-upload";
import { useUIStore } from "@/stores/ui-store";
import { FEELINGS } from "@/lib/constants";
import { api, cn } from "@/lib/utils";
import { PrivacySelect } from "./privacy";
import type { Privacy, FriendUser } from "@/types";

type Panel = "main" | "feeling" | "checkin" | "tag";
const isVideo = (url: string) => /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(url) || url.includes("/video/upload/");

export function ComposerDialog() {
  const options = useUIStore((s) => s.composer);
  const close = useUIStore((s) => s.closeComposer);
  const bumpFeed = useUIStore((s) => s.bumpFeed);
  const { me } = useMe();
  const { upload, uploading } = useUpload();
  const fileRef = useRef<HTMLInputElement>(null);

  const [content, setContent] = useState("");
  const [media, setMedia] = useState<string[]>([]);
  const [feeling, setFeeling] = useState<string | null>(null);
  const [location, setLocation] = useState("");
  const [privacy, setPrivacy] = useState<Privacy>("public");
  const [tagged, setTagged] = useState<FriendUser[]>([]);
  const [panel, setPanel] = useState<Panel>("main");
  const [posting, setPosting] = useState(false);
  const [friendQuery, setFriendQuery] = useState("");
  const { data: friends } = useSWR<FriendUser[]>(options && panel === "tag" ? "/api/friends/list" : null);

  useEffect(() => {
    if (!options) return;
    setContent(""); setMedia([]); setFeeling(null); setLocation(""); setTagged([]); setPrivacy("public"); setPosting(false);
    setPanel(options.focus === "feeling" ? "feeling" : options.focus === "checkin" ? "checkin" : options.focus === "tag" ? "tag" : "main");
    if (options.focus === "media") setTimeout(() => fileRef.current?.click(), 200);
  }, [options]);

  async function submit() {
    setPosting(true);
    // a post is either a set of photos or a single video
    const video = media.find(isVideo);
    try {
      await api("/api/posts", "POST", {
        content, mediaUrls: video ? [video] : media, feeling, location: location.trim() || null, privacy,
        taggedIds: tagged.map((t) => t.id), groupId: options?.groupId, pageId: options?.pageId,
      });
      toast.success("Your post is now published");
      options?.onCreated?.();
      bumpFeed();
      close();
    } catch (e) {
      toast.error((e as Error).message);
      setPosting(false);
    }
  }

  const canPost = (content.trim() || media.length) && !uploading && !posting;

  return (
    <Dialog open={!!options} onOpenChange={(o) => !o && close()}>
      <DialogContent hideClose={panel !== "main"} className="max-w-[520px]">
        {panel === "main" && (
          <>
            <DialogHeader><DialogTitle>Create post</DialogTitle></DialogHeader>
            <div className="flex-1 overflow-y-auto p-4 scrollbar-thin">
              <div className="flex items-center gap-2">
                <UserAvatar user={me} className="h-10 w-10" />
                <div>
                  <p className="text-[15px] font-semibold">
                    {me?.name}
                    {feeling && <span className="font-normal"> is feeling <b>{feeling}</b></span>}
                    {tagged.length > 0 && <span className="font-normal"> with <b>{tagged.map((t) => t.name).join(", ")}</b></span>}
                    {location && <span className="font-normal"> at <b>{location}</b></span>}
                  </p>
                  {options?.groupId || options?.pageId ? (
                    <span className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-xs font-semibold">
                      {options?.groupId ? <><Users className="h-3 w-3" /> Group members</> : <><Globe className="h-3 w-3" /> Public</>}
                    </span>
                  ) : (
                    <PrivacySelect value={privacy} onChange={setPrivacy} />
                  )}
                </div>
              </div>
              <textarea
                autoFocus
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={`What's on your mind, ${me?.firstName ?? ""}?`}
                className={cn("mt-3 w-full resize-none bg-transparent outline-none placeholder:text-muted-foreground", media.length ? "min-h-[60px] text-base" : "min-h-[120px] text-2xl")}
              />
              {(media.length > 0 || uploading) && (
                <div className="relative mt-2 grid grid-cols-2 gap-1 rounded-xl border p-2">
                  {media.map((m, i) => (
                    <div key={m} className={cn("relative overflow-hidden rounded-lg bg-secondary", media.length === 1 && "col-span-2")}>
                      {isVideo(m) ? <video src={m} className="max-h-64 w-full" controls /> : <img src={m} alt="" className="max-h-64 w-full object-cover" />}
                      <button onClick={() => setMedia(media.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-card/90 p-1 shadow"><X className="h-4 w-4" /></button>
                    </div>
                  ))}
                  {uploading && <div className="flex h-32 items-center justify-center rounded-lg bg-secondary"><Loader2 className="h-6 w-6 animate-spin" /></div>}
                </div>
              )}
            </div>
            <div className="space-y-3 p-4 pt-0">
              <div className="flex items-center justify-between rounded-xl border p-2 pl-4">
                <span className="text-sm font-semibold">Add to your post</span>
                <div className="flex gap-1">
                  <ToolButton title="Photo/video" onClick={() => fileRef.current?.click()}><ImageIcon className="text-emerald-500" /></ToolButton>
                  <ToolButton title="Tag people" onClick={() => setPanel("tag")}><Tag className="text-brand" /></ToolButton>
                  <ToolButton title="Feeling/activity" onClick={() => setPanel("feeling")}><Smile className="text-amber-500" /></ToolButton>
                  <ToolButton title="Check in" onClick={() => setPanel("checkin")}><MapPin className="text-red-500" /></ToolButton>
                </div>
              </div>
              <Button className="w-full" onClick={submit} disabled={!canPost}>{posting ? "Posting…" : "Post"}</Button>
            </div>
          </>
        )}

        {panel !== "main" && (
          <div className="flex items-center gap-2 border-b p-3">
            <button onClick={() => setPanel("main")} className="rounded-full bg-secondary p-2"><ArrowLeft className="h-5 w-5" /></button>
            <DialogTitle className="flex-1 pr-10 text-center text-lg">
              {panel === "feeling" ? "How are you feeling?" : panel === "checkin" ? "Search for location" : "Tag people"}
            </DialogTitle>
          </div>
        )}

        {panel === "feeling" && (
          <div className="grid grid-cols-2 gap-1 p-3">
            {FEELINGS.map((f) => (
              <button key={f} onClick={() => { setFeeling(feeling === f ? null : f); setPanel("main"); }} className={cn("rounded-lg p-3 text-left font-medium capitalize hover:bg-secondary", feeling === f && "bg-brand-light dark:bg-brand/15")}>
                {f}
              </button>
            ))}
          </div>
        )}

        {panel === "checkin" && (
          <form className="space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); setPanel("main"); }}>
            <Input autoFocus placeholder="Where are you?" value={location} onChange={(e) => setLocation(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              {["Tbilisi, Georgia", "Batumi, Georgia", "Kutaisi, Georgia", "Mestia, Svaneti", "Stepantsminda", "Home"].map((l) => (
                <button type="button" key={l} onClick={() => { setLocation(l); setPanel("main"); }} className="rounded-full bg-secondary px-3 py-1.5 text-sm hover:bg-accent"><MapPin className="mr-1 inline h-3 w-3" />{l}</button>
              ))}
            </div>
            <Button className="w-full">Done</Button>
          </form>
        )}

        {panel === "tag" && (
          <div className="flex max-h-[60vh] flex-col p-3">
            <Input autoFocus placeholder="Search friends" value={friendQuery} onChange={(e) => setFriendQuery(e.target.value)} />
            {tagged.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {tagged.map((t) => <button key={t.id} onClick={() => setTagged(tagged.filter((x) => x.id !== t.id))} className="rounded-md bg-brand-light px-2 py-1 text-sm font-semibold text-brand dark:bg-brand/15">{t.name} ✕</button>)}
              </div>
            )}
            <div className="mt-2 flex-1 overflow-y-auto">
              {friends?.filter((f) => f.name?.toLowerCase().includes(friendQuery.toLowerCase())).map((f) => {
                const on = tagged.some((t) => t.id === f.id);
                return (
                  <button key={f.id} onClick={() => setTagged(on ? tagged.filter((t) => t.id !== f.id) : [...tagged, f])} className={cn("flex w-full items-center gap-3 rounded-lg p-2 hover:bg-secondary", on && "bg-brand-light dark:bg-brand/15")}>
                    <UserAvatar user={f} className="h-9 w-9" /> <span className="font-medium">{f.name}</span>
                  </button>
                );
              })}
            </div>
            <Button className="mt-2" onClick={() => setPanel("main")}>Done</Button>
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/*,video/*"
          multiple
          hidden
          onChange={async (e) => {
            const urls = await upload(e.target.files ?? []);
            setMedia((m) => [...m, ...urls]);
            e.target.value = "";
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function ToolButton({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className="rounded-full p-2 hover:bg-secondary [&_svg]:h-6 [&_svg]:w-6" {...props}>{children}</button>;
}
