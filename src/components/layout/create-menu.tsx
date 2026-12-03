"use client";
import { useRouter } from "next/navigation";
import { Plus, PenSquare, BookOpen, Users, Calendar, Flag, Store } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useUIStore } from "@/stores/ui-store";
import { NavIconButton } from "./nav-icon-button";

export function CreateMenu() {
  const router = useRouter();
  const openComposer = useUIStore((s) => s.openComposer);
  const openStory = useUIStore((s) => s.setStoryCreatorOpen);
  const items = [
    { icon: PenSquare, label: "Post", desc: "Share a post on News Feed", action: () => openComposer() },
    { icon: BookOpen, label: "Story", desc: "Share a photo or write something", action: () => openStory(true) },
    { icon: Users, label: "Group", desc: "Connect with people who share your interests", action: () => router.push("/groups?create=1") },
    { icon: Calendar, label: "Event", desc: "Bring people together with a public or private event", action: () => router.push("/events?create=1") },
    { icon: Flag, label: "Page", desc: "Connect and share with customers or fans", action: () => router.push("/pages?create=1") },
    { icon: Store, label: "Marketplace listing", desc: "Sell items to people in your community", action: () => router.push("/marketplace?create=1") },
  ];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <NavIconButton label="Create"><Plus /></NavIconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-2">
        <h3 className="px-2 pb-2 text-2xl font-bold">Create</h3>
        {items.map((i) => (
          <DropdownMenuItem key={i.label} onSelect={i.action} className="items-start">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary"><i.icon /></span>
            <span><span className="block font-semibold">{i.label}</span><span className="text-xs text-muted-foreground">{i.desc}</span></span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
