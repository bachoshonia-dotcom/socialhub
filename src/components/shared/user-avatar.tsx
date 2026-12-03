"use client";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cld } from "@/lib/image";
import { cn } from "@/lib/utils";
import { useIsOnline } from "@/hooks/use-presence";

type Props = {
  user?: { id?: string; name?: string | null; avatarUrl?: string | null; lastActiveAt?: string | Date | null } | null;
  className?: string;
  wrapperClassName?: string;
  showOnline?: boolean;
  ring?: "none" | "story" | "seen";
  link?: boolean;
};

export function UserAvatar({ user, className, wrapperClassName, showOnline, ring = "none", link }: Props) {
  const online = useIsOnline(showOnline ? user : null);
  const initials = (user?.name ?? "?").split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();
  const avatar = (
    <span className={cn("relative inline-flex shrink-0", wrapperClassName, ring !== "none" && "rounded-full p-[3px]", ring === "story" && "bg-story-ring", ring === "seen" && "bg-muted-foreground/30")}>
      <Avatar className={cn(className, ring !== "none" && "border-2 border-card")}>
        {user?.avatarUrl && <AvatarImage src={cld(user.avatarUrl, 160)} alt={user.name ?? ""} loading="lazy" decoding="async" />}
        <AvatarFallback>{initials}</AvatarFallback>
      </Avatar>
      {showOnline && online && (
        <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card bg-emerald-500" />
      )}
    </span>
  );
  if (link && user?.id) return <Link href={`/profile/${user.id}`} className="shrink-0">{avatar}</Link>;
  return avatar;
}
