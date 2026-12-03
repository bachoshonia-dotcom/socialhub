"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { AnimatePresence, m } from "framer-motion";
import { format } from "date-fns";
import { Briefcase, Cake, Camera, GraduationCap, Heart, Home, MapPin, MessageCircle, MoreHorizontal, Pencil, Plus, Rss, ShieldBan, Clock, UserX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ImagePicker } from "@/components/shared/image-picker";
import { Feed } from "@/components/feed/feed";
import { CreatePostBox } from "@/components/feed/create-post-box";
import { FriendButton, type FriendStatus } from "@/components/profile/friend-button";
import { EditProfileDialog } from "@/components/profile/edit-profile-dialog";
import { MediaGrid } from "@/components/profile/media-grid";
import { FriendsGrid } from "@/components/profile/friends-grid";
import { useMe } from "@/hooks/use-me";
import { useChatStore } from "@/stores/chat-store";
import { useUIStore } from "@/stores/ui-store";
import { useIsOnline } from "@/hooks/use-presence";
import { api, cn, friendAction, type FriendAction } from "@/lib/utils";
import type { UserLite } from "@/types";
import { SafeImg } from "@/components/shared/safe-img";

type Profile = {
  id: string; name: string; firstName: string | null; avatarUrl: string | null; coverUrl: string | null; bio: string | null; city: string | null;
  hometown: string | null; job: string | null; education: string | null; relationship: string | null; birthday: string | null; createdAt: string;
  lastActiveAt: string; friendship: FriendStatus; following: boolean; blocked: boolean; friendCount: number; mutualCount: number;
  friendsPreview: UserLite[]; photos: { src: string; postId: string }[]; _count: { followers: number; following: number };
};

const TABS = ["posts", "about", "friends", "photos", "videos"] as const;

export default function ProfilePage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const sp = useSearchParams();
  const tab = (sp.get("tab") as (typeof TABS)[number]) || "posts";
  const { me, mutate: mutateMe } = useMe();
  const { data: p, mutate, error } = useSWR<Profile>(`/api/users/${params.id}`);
  const [editOpen, setEditOpen] = useState(false);
  const openChat = useChatStore((s) => s.openChat);
  const openStoryCreator = useUIStore((s) => s.setStoryCreatorOpen);
  const bumpFeed = useUIStore((s) => s.bumpFeed);
  const isMe = me?.id === params.id;

  useEffect(() => { if (sp.get("edit") && isMe) setEditOpen(true); }, [sp, isMe]);

  if (error) return <main className="mx-auto max-w-xl p-4"><EmptyState illustration="error" title="This content isn't available right now" description={(error as Error).message} /></main>;
  if (!p) return <ProfileSkeleton />;

  async function relAction(action: FriendAction, msg: string) {
    await friendAction(action, params.id);
    toast.success(msg);
    mutate();
  }
  async function message() {
    const { id } = await api<{ id: string }>("/api/conversations", "POST", { userId: params.id });
    if (window.innerWidth < 768) router.push(`/messages/${id}`);
    else openChat(id);
  }
  async function quickUpdate(field: "avatarUrl" | "coverUrl", url: string) {
    await api("/api/me", "PATCH", { [field]: url });
    toast.success("Photo updated");
    mutate();
    mutateMe();
  }

  const setTab = (t: string) => router.replace(`/profile/${params.id}${t === "posts" ? "" : `?tab=${t}`}`, { scroll: false });

  return (
    <main>
      {/* Header */}
      <section className="relative bg-card shadow-soft">
        <div className="mx-auto max-w-[1100px]">
          <m.div
            initial={{ opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="group relative h-[230px] overflow-hidden bg-brand-gradient sm:h-[400px] md:rounded-b-[2rem]"
          >
            <CoverPattern />
            {p.coverUrl && <SafeImg src={p.coverUrl} alt="" priority maxWidth={1440} sizes="(max-width: 1100px) 100vw, 1100px" className="relative h-full w-full object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-[1.03]" />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/0 to-black/10" />
            {isMe && <ImagePicker label="Edit cover photo" className="glass absolute right-3 top-3 rounded-full shadow-lift sm:bottom-4 sm:right-4 sm:top-auto" onUploaded={(u) => quickUpdate("coverUrl", u)} />}
          </m.div>

          <div className="flex flex-col items-center gap-4 px-4 pb-5 md:flex-row md:items-end md:px-8">
            <m.div
              initial={{ opacity: 0, y: 24, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 22, delay: 0.1 }}
              className="relative -mt-24 md:-mt-14"
            >
              {/* gradient border around the photo */}
              <div className="rounded-full bg-story-ring p-1 shadow-lift">
                <div className="rounded-full bg-card p-1">
                  <UserAvatar user={p} className="h-36 w-36 text-5xl sm:h-44 sm:w-44" />
                </div>
              </div>
              {isMe && <ImagePicker className="absolute bottom-3 right-3 rounded-full border-4 border-card p-2 shadow-md" onUploaded={(u) => quickUpdate("avatarUrl", u)} />}
              {!isMe && <OnlineDot user={p} />}
            </m.div>
            <m.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.18 }}
              className="flex-1 text-center md:pb-3 md:text-left"
            >
              <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{p.name}</h1>
              {p.bio && <p className="mx-auto mt-1 max-w-md text-[15px] text-muted-foreground md:mx-0">{p.bio}</p>}
              <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm md:justify-start">
                <Stat value={p.friendCount} label="friends" />
                {p.mutualCount > 0 && <Stat value={p.mutualCount} label="mutual" />}
                <Stat value={p._count.followers} label="followers" />
                <Stat value={p._count.following} label="following" />
              </div>
              <div className="mt-3 flex justify-center -space-x-2 md:justify-start">
                {p.friendsPreview.slice(0, 8).map((f) => (
                  <Link key={f.id} href={`/profile/${f.id}`} className="transition-transform hover:z-10 hover:-translate-y-1 hover:scale-110">
                    <UserAvatar user={f} className="h-8 w-8 border-2 border-card text-[10px]" />
                  </Link>
                ))}
              </div>
            </m.div>
            <div className="flex flex-wrap justify-center gap-2 md:pb-3">
              {isMe ? (
                <>
                  <Button variant="gradient" onClick={() => openStoryCreator(true)}><Plus />Add to story</Button>
                  <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil />Edit profile</Button>
                </>
              ) : p.blocked ? (
                <Button variant="secondary" onClick={() => relAction("unblock", "Unblocked")}>Unblock</Button>
              ) : (
                <>
                  <FriendButton key={p.friendship} userId={p.id} status={p.friendship} onChange={() => mutate()} />
                  <Button variant="secondary" onClick={message}><MessageCircle />Message</Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="secondary" size="icon" aria-label="More"><MoreHorizontal /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {p.following
                        ? <DropdownMenuItem onSelect={() => relAction("unfollow", "Unfollowed")}><Rss />Unfollow</DropdownMenuItem>
                        : <DropdownMenuItem onSelect={() => relAction("follow", "Following")}><Rss />Follow</DropdownMenuItem>}
                      <DropdownMenuItem className="text-destructive" onSelect={() => { if (confirm(`Block ${p.name}? They won't be able to see your profile or contact you.`)) relAction("block", "Blocked"); }}>
                        <ShieldBan />Block
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              )}
            </div>
          </div>
          {/* tabs: the pill slides between tabs (shared layout animation) */}
          <nav className="mx-3 flex gap-1 overflow-x-auto border-t border-border/60 py-2 scrollbar-none md:mx-8" role="tablist">
            {TABS.map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={cn(
                  "relative whitespace-nowrap rounded-full px-5 py-2.5 text-[15px] font-semibold capitalize transition-colors",
                  tab === t ? "text-brand" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                {tab === t && (
                  <m.span layoutId="profile-tab" className="absolute inset-0 rounded-full bg-brand/10" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
                )}
                <span className="relative">{t}</span>
              </button>
            ))}
          </nav>
        </div>
      </section>

      {/* Body */}
      <AnimatePresence mode="wait">
      <m.div
        key={tab}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="mx-auto max-w-[1100px] px-0 py-4 sm:px-4"
      >
        {p.blocked ? (
          <EmptyState illustration="locked" title={`You blocked ${p.name}`} description="Unblock to see their posts again." />
        ) : tab === "posts" ? (
          <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
            <div className="space-y-4 lg:sticky lg:top-[72px] lg:self-start">
              <IntroCard p={p} isMe={isMe} onEdit={() => setEditOpen(true)} />
              <div className="card p-4">
                <div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-bold">Photos</h2><button onClick={() => setTab("photos")} className="rounded-full px-3 py-1 text-sm font-semibold text-brand transition hover:bg-brand/10">See all photos</button></div>
                {p.photos.length ? (
                  <div className="grid grid-cols-3 gap-1.5 overflow-hidden rounded-2xl">
                    {p.photos.map((ph, i) => <Link key={i} href={`/post/${ph.postId}`}><SafeImg src={ph.src} alt="" maxWidth={320} sizes="120px" className="aspect-square w-full object-cover transition duration-300 hover:scale-105 hover:brightness-95" /></Link>)}
                  </div>
                ) : <p className="text-sm text-muted-foreground">No photos yet</p>}
              </div>
              <div className="card p-4">
                <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Friends</h2><button onClick={() => setTab("friends")} className="rounded-full px-3 py-1 text-sm font-semibold text-brand transition hover:bg-brand/10">See all friends</button></div>
                <p className="mb-3 text-muted-foreground">{p.friendCount} friends</p>
                <div className="grid grid-cols-3 gap-3">
                  {p.friendsPreview.map((f) => (
                    <Link key={f.id} href={`/profile/${f.id}`} className="group text-sm font-semibold">
                      <SafeImg src={f.avatarUrl ?? ""} alt="" maxWidth={320} sizes="120px" className="mb-1 aspect-square w-full rounded-2xl bg-secondary object-cover transition duration-300 group-hover:scale-[1.03]" />{f.name}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
            <div className="space-y-4">
              {isMe && <CreatePostBox />}
              <Feed key={params.id} query={`userId=${params.id}`} emptyTitle="No posts yet" />
            </div>
          </div>
        ) : tab === "about" ? (
          <AboutCard p={p} />
        ) : tab === "friends" ? (
          <FriendsGrid userId={p.id} />
        ) : (
          <MediaGrid userId={p.id} type={tab} />
        )}
      </m.div>
      </AnimatePresence>
      {isMe && <EditProfileDialog open={editOpen} onOpenChange={(o) => { setEditOpen(o); if (!o && sp.get("edit")) router.replace(`/profile/${params.id}`); }} onSaved={() => { mutate(); bumpFeed(); }} />}
    </main>
  );
}

function details(p: Profile) {
  return [
    p.job && { icon: Briefcase, text: <>Works at <b>{p.job}</b></> },
    p.education && { icon: GraduationCap, text: <>Studied at <b>{p.education}</b></> },
    p.city && { icon: Home, text: <>Lives in <b>{p.city}</b></> },
    p.hometown && { icon: MapPin, text: <>From <b>{p.hometown}</b></> },
    p.relationship && { icon: Heart, text: <>{p.relationship}</> },
    p.birthday && { icon: Cake, text: <>Born on <b>{format(new Date(p.birthday), "MMMM d")}</b></> },
    { icon: Clock, text: <>Joined {format(new Date(p.createdAt), "MMMM yyyy")}</> },
  ].filter(Boolean) as { icon: typeof Home; text: React.ReactNode }[];
}

function IntroCard({ p, isMe, onEdit }: { p: Profile; isMe: boolean; onEdit: () => void }) {
  return (
    <div className="card space-y-3 p-4">
      <h2 className="text-xl font-bold">Intro</h2>
      {p.bio && <p className="rounded-2xl bg-secondary/60 p-3 text-center text-[15px]">{p.bio}</p>}
      {isMe && <Button variant="secondary" className="w-full" onClick={onEdit}>{p.bio ? "Edit bio" : "Add bio"}</Button>}
      {details(p).map((d, i) => (
        <p key={i} className="flex items-center gap-3 text-[15px]"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand"><d.icon className="h-[18px] w-[18px]" /></span>{d.text}</p>
      ))}
      {isMe && <Button variant="secondary" className="w-full" onClick={onEdit}>Edit details</Button>}
    </div>
  );
}

function AboutCard({ p }: { p: Profile }) {
  return (
    <div className="card mx-auto max-w-3xl p-6">
      <h2 className="mb-4 text-xl font-bold">About</h2>
      {p.bio && <p className="mb-4 rounded-xl bg-secondary p-4">{p.bio}</p>}
      <div className="space-y-4">
        {details(p).map((d, i) => (
          <p key={i} className="flex items-center gap-4 text-[15px]"><span className="rounded-full bg-secondary p-2.5"><d.icon className="h-5 w-5" /></span>{d.text}</p>
        ))}
      </div>
      <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><Camera className="h-4 w-4" /> {p.photos.length} recent photos · {p._count.following} following</p>
    </div>
  );
}

function OnlineDot({ user }: { user: { id: string; lastActiveAt?: string | null } }) {
  const online = useIsOnline(user);
  return online ? <span className="absolute bottom-5 right-5 h-6 w-6 rounded-full border-4 border-card bg-emerald-500 shadow" title="Active now" /> : null;
}

function Stat({ value, label }: { value: number; label: string }) {
  return <span className="text-muted-foreground"><b className="font-display text-base font-bold text-foreground">{value}</b> {label}</span>;
}

/** Decorative cover when the user has no cover photo: soft orbs over the brand gradient. */
function CoverPattern() {
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden>
      <div className="absolute -left-20 -top-24 h-80 w-80 rounded-full bg-white/20 blur-3xl" />
      <div className="absolute -right-10 top-10 h-72 w-72 rounded-full bg-fuchsia-400/40 blur-3xl" />
      <div className="absolute bottom-0 left-1/3 h-56 w-56 rounded-full bg-sky-300/40 blur-3xl" />
      <svg className="absolute inset-0 h-full w-full opacity-[0.12]" xmlns="http://www.w3.org/2000/svg">
        <defs><pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="white" /></pattern></defs>
        <rect width="100%" height="100%" fill="url(#dots)" />
      </svg>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <main aria-busy>
      <section className="bg-card shadow-soft">
        <div className="mx-auto max-w-[1100px]">
          <Skeleton className="h-[230px] rounded-none sm:h-[400px] md:rounded-b-[2rem]" />
          <div className="flex flex-col items-center gap-4 px-4 pb-5 md:flex-row md:items-end md:px-8">
            <div className="-mt-24 rounded-full bg-card p-2 md:-mt-14"><Skeleton className="h-36 w-36 rounded-full sm:h-44 sm:w-44" /></div>
            <div className="flex flex-1 flex-col items-center gap-2 md:items-start md:pb-3">
              <Skeleton className="h-8 w-56 rounded-full" /><Skeleton className="h-4 w-72 rounded-full" /><Skeleton className="h-4 w-40 rounded-full" />
            </div>
            <div className="flex gap-2 md:pb-3"><Skeleton className="h-10 w-32 rounded-full" /><Skeleton className="h-10 w-28 rounded-full" /></div>
          </div>
          <div className="mx-3 flex gap-2 border-t py-2 md:mx-8">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 w-20 rounded-full" />)}</div>
        </div>
      </section>
      <div className="mx-auto grid max-w-[1100px] gap-4 py-4 sm:px-4 lg:grid-cols-[2fr_3fr]">
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    </main>
  );
}
