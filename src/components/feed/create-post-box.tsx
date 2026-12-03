"use client";
import { Image as ImageIcon, Smile, Video } from "lucide-react";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useMe } from "@/hooks/use-me";
import { useUIStore, type ComposerOptions } from "@/stores/ui-store";

const ACTIONS = [
  { focus: "media", icon: Video, label: "Live video", short: "Video", tint: "text-rose-500 bg-rose-500/10" },
  { focus: "media", icon: ImageIcon, label: "Photo/video", short: "Photo", tint: "text-emerald-500 bg-emerald-500/10" },
  { focus: "feeling", icon: Smile, label: "Feeling/activity", short: "Feeling", tint: "text-amber-500 bg-amber-500/10" },
] as const;

export function CreatePostBox({ options = {}, placeholder }: { options?: ComposerOptions; placeholder?: string }) {
  const { me } = useMe();
  const open = useUIStore((s) => s.openComposer);
  return (
    <div className="card card-static p-4">
      <div className="flex items-center gap-3">
        <UserAvatar user={me} className="h-11 w-11" link />
        <button
          onClick={() => open(options)}
          className="h-11 flex-1 rounded-full border border-transparent bg-secondary px-5 text-left text-[15px] text-muted-foreground transition-all hover:border-border hover:bg-card hover:shadow-sm"
        >
          {placeholder ?? `What's on your mind, ${me?.firstName ?? me?.name?.split(" ")[0] ?? ""}?`}
        </button>
      </div>
      <div className="mt-3 flex gap-1.5">
        {ACTIONS.map((a) => (
          <button
            key={a.label}
            onClick={() => open({ ...options, focus: a.focus })}
            className="group flex flex-1 items-center justify-center gap-2 rounded-full py-2 text-sm font-semibold text-muted-foreground transition-all hover:bg-secondary active:scale-95"
          >
            <span className={`flex h-8 w-8 items-center justify-center rounded-full transition-transform group-hover:scale-110 ${a.tint}`}><a.icon className="h-[18px] w-[18px]" /></span>
            <span className="sm:hidden">{a.short}</span>
            <span className="hidden sm:inline">{a.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
