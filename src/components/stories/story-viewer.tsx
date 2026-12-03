"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, m, type PanInfo } from "framer-motion";
import { useSWRConfig } from "swr";
import { ChevronLeft, ChevronRight, Eye, Heart, Pause, Play, SendHorizonal, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Burst } from "@/components/motion/burst";
import { useMe } from "@/hooks/use-me";
import { useUIStore } from "@/stores/ui-store";
import { filterCss } from "@/lib/constants";
import { api, cn, timeAgo } from "@/lib/utils";
import { SafeImg } from "@/components/shared/safe-img";

const DURATION = 5000;

export function StoryViewer() {
  const viewer = useUIStore((s) => s.storyViewer);
  const close = useUIStore((s) => s.closeStories);
  const { mutate } = useSWRConfig();
  const { me } = useMe();
  const [gi, setGi] = useState(0);
  const [si, setSi] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [reply, setReply] = useState("");
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [burstFor, setBurstFor] = useState<string | null>(null);
  const [dir, setDir] = useState(1); // slide direction between people
  const holdTimer = useRef<ReturnType<typeof setTimeout>>();
  const held = useRef(false);

  useEffect(() => { if (viewer) { setGi(viewer.index); setSi(0); setProgress(0); } }, [viewer]);

  const group = viewer?.groups[gi];
  const story = group?.stories[si];
  const isMine = group?.user.id === me?.id;

  const finish = useCallback(() => { close(); mutate("/api/stories"); }, [close, mutate]);
  const next = useCallback(() => {
    if (!viewer || !group) return;
    setProgress(0);
    if (si < group.stories.length - 1) setSi(si + 1);
    else if (gi < viewer.groups.length - 1) { setDir(1); setGi(gi + 1); setSi(0); }
    else finish();
  }, [viewer, group, si, gi, finish]);
  const prev = () => {
    setProgress(0);
    if (si > 0) setSi(si - 1);
    else if (gi > 0) { setDir(-1); setGi(gi - 1); setSi(0); }
  };
  // swipe between people (Instagram): left → next person, right → previous person
  const jumpGroup = (d: 1 | -1) => {
    if (!viewer) return;
    const to = gi + d;
    if (to < 0) return;
    if (to >= viewer.groups.length) return finish();
    setDir(d); setProgress(0); setGi(to); setSi(0);
  };
  function onDragEnd(_: unknown, info: PanInfo) {
    const { offset, velocity } = info;
    if (offset.y > 120 || velocity.y > 800) return finish(); // swipe down closes
    if (Math.abs(offset.x) > Math.abs(offset.y) && (Math.abs(offset.x) > 70 || Math.abs(velocity.x) > 500)) jumpGroup(offset.x < 0 ? 1 : -1);
  }
  // press-and-hold pauses (like Instagram); a short tap navigates
  const interactive = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.("button, input, form, a");
  function onPressStart(e: React.PointerEvent) {
    if (interactive(e.target)) return;
    held.current = false;
    holdTimer.current = setTimeout(() => { held.current = true; setPaused(true); }, 220);
  }
  function onPressEnd() {
    clearTimeout(holdTimer.current);
    if (held.current) setPaused(false);
  }
  function onTapZone(e: React.MouseEvent<HTMLDivElement>) {
    if (held.current || interactive(e.target)) { held.current = false; return; }
    const r = e.currentTarget.getBoundingClientRect();
    if (e.clientX - r.left < r.width / 3) prev(); else next();
  }

  // mark viewed
  useEffect(() => { if (story && !isMine) api(`/api/stories/${story.id}`, "POST", { action: "view" }).catch(() => {}); }, [story, isMine]);

  // progress timer
  useEffect(() => {
    if (!story || paused) return;
    const step = 50;
    const t = setInterval(() => setProgress((p) => p + (step / DURATION) * 100), step);
    return () => clearInterval(t);
  }, [story, paused]);
  useEffect(() => { if (progress >= 100) next(); }, [progress, next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!viewer || (e.target as HTMLElement).tagName === "INPUT") return;
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!viewer || !group || !story) return null;
  const liked = likedMap[story.id] ?? story.liked;

  async function like() {
    if (!story) return;
    setLikedMap({ ...likedMap, [story.id]: !liked });
    if (!liked) setBurstFor(`${story.id}:${Date.now()}`);
    await api(`/api/stories/${story.id}`, "POST", { action: "like" }).catch(() => {});
  }
  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!reply.trim() || !story) return;
    await api(`/api/stories/${story.id}`, "POST", { action: "reply", message: reply });
    setReply("");
    setPaused(false);
    toast.success(`Reply sent to ${group?.user.name}`);
  }
  async function remove() {
    if (!story || !confirm("Delete this story?")) return;
    await api(`/api/stories/${story.id}`, "DELETE");
    toast.success("Story deleted");
    finish();
  }

  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-neutral-950/95 backdrop-blur-xl"
    >
      {/* blurred backdrop of the current story (desktop) */}
      {story.mediaUrl && <SafeImg src={story.mediaUrl} alt="" aria-hidden className="absolute inset-0 hidden h-full w-full scale-110 object-cover opacity-30 blur-3xl sm:block" />}
      <button onClick={() => jumpGroup(-1)} aria-label="Previous person" className="absolute left-4 z-20 hidden rounded-full bg-white/10 p-3 text-white backdrop-blur transition hover:scale-105 hover:bg-white/20 disabled:opacity-30 sm:block" disabled={gi === 0}><ChevronLeft /></button>
      <button onClick={() => jumpGroup(1)} aria-label="Next person" className="absolute right-4 z-20 hidden rounded-full bg-white/10 p-3 text-white backdrop-blur transition hover:scale-105 hover:bg-white/20 sm:block"><ChevronRight /></button>

      <AnimatePresence initial={false} custom={dir} mode="popLayout">
      <m.div
        key={gi}
        custom={dir}
        variants={{
          enter: (d: number) => ({ x: d > 0 ? "100%" : "-100%", opacity: 0.4, scale: 0.92 }),
          center: { x: 0, opacity: 1, scale: 1 },
          exit: (d: number) => ({ x: d > 0 ? "-100%" : "100%", opacity: 0.4, scale: 0.92 }),
        }}
        initial="enter"
        animate="center"
        exit="exit"
        transition={{ type: "spring", stiffness: 320, damping: 34 }}
        drag
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
        dragElastic={{ left: 0.6, right: 0.6, top: 0, bottom: 0.8 }}
        onDragEnd={onDragEnd}
        onPointerDown={onPressStart}
        onPointerUp={onPressEnd}
        onPointerCancel={onPressEnd}
        className="relative h-full w-full touch-none select-none overflow-hidden bg-black sm:h-[92vh] sm:w-auto sm:aspect-[9/16] sm:rounded-3xl sm:shadow-2xl"
      >
        {story.mediaUrl ? (
          <div className="h-full w-full bg-gradient-to-br from-slate-800 to-slate-950"><SafeImg src={story.mediaUrl} alt="" draggable={false} style={{ filter: filterCss(story.filter) }} className="h-full w-full object-cover" /></div>
        ) : (
          <div className="h-full w-full" style={{ background: story.bgColor }} />
        )}
        {story.text && (
          <div className={cn("absolute inset-x-6 text-center font-display text-2xl font-bold drop-shadow-lg", story.mediaUrl ? "bottom-28" : "top-1/2 -translate-y-1/2 text-3xl")} style={{ color: story.textColor }}>
            {story.text}
          </div>
        )}

        {/* tap: left third = back, rest = forward; hold = pause */}
        <div className="absolute inset-x-0 bottom-20 top-16" onClick={onTapZone} aria-hidden />

        <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/60 to-transparent p-3 pb-8">
          <div className="flex gap-1">
            {group.stories.map((s, i) => (
              <div key={s.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
                <div className="h-full rounded-full bg-white" style={{ width: `${i < si ? 100 : i === si ? Math.min(progress, 100) : 0}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 text-white">
            <UserAvatar user={group.user} ring="story" className="h-10 w-10" />
            <span className="text-sm font-semibold">{group.user.name}</span>
            <span className="text-sm text-white/70">{timeAgo(story.createdAt)}</span>
            <span className="flex-1" />
            <button onClick={() => setPaused(!paused)} aria-label={paused ? "Play" : "Pause"} className="rounded-full p-1.5 transition hover:bg-white/15">{paused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}</button>
            {isMine && <button onClick={remove} aria-label="Delete story" className="rounded-full p-1.5 transition hover:bg-white/15"><Trash2 className="h-5 w-5" /></button>}
            <button onClick={finish} aria-label="Close" className="rounded-full p-1.5 transition hover:bg-white/15"><X className="h-6 w-6" /></button>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-3 pt-10">
          {isMine ? (
            <p className="flex items-center gap-2 text-sm font-semibold text-white"><Eye className="h-5 w-5" /> {story.viewCount ?? 0} viewers</p>
          ) : (
            <form onSubmit={sendReply} className="flex items-center gap-2">
              <input
                value={reply}
                onFocus={() => setPaused(true)}
                onBlur={() => !reply && setPaused(false)}
                onChange={(e) => setReply(e.target.value)}
                placeholder={`Reply to ${group.user.name?.split(" ")[0] ?? ""}…`}
                className="h-11 flex-1 rounded-full border border-white/50 bg-white/10 px-4 text-white outline-none backdrop-blur transition placeholder:text-white/80 focus:border-white"
              />
              {reply ? (
                <button className="p-2 text-white" aria-label="Send reply"><SendHorizonal className="h-6 w-6" /></button>
              ) : (
                <m.button type="button" onClick={like} aria-label="Like story" whileTap={{ scale: 1.35 }} className="relative p-2">
                  <m.span key={String(liked)} initial={liked ? { scale: 0.3 } : false} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 12 }} className="flex">
                    <Heart className={cn("h-7 w-7 text-white", liked && "fill-rose-500 text-rose-500")} />
                  </m.span>
                  {liked && burstFor?.startsWith(story.id) && <Burst key={burstFor} radius={30} />}
                </m.button>
              )}
              {!reply && ["👍", "😆", "😮"].map((e) => (
                <m.button key={e} type="button" whileHover={{ scale: 1.3, y: -3 }} whileTap={{ scale: 0.9 }} onClick={async () => { await api(`/api/stories/${story.id}`, "POST", { action: "reply", message: e }); toast.success("Reaction sent"); }} className="text-2xl">{e}</m.button>
              ))}
            </form>
          )}
        </div>
      </m.div>
      </AnimatePresence>
    </m.div>
  );
}
