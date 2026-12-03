import { Users, UsersRound, History, Bookmark, Calendar, Store, Flag, MonitorPlay, MessageCircle, Gamepad2, Bell } from "lucide-react";

export const MENU_ITEMS = [
  { href: "/friends", icon: Users, label: "Friends", color: "text-sky-500" },
  { href: "/groups", icon: UsersRound, label: "Groups", color: "text-brand" },
  { href: "/memories", icon: History, label: "Memories", color: "text-indigo-500" },
  { href: "/saved", icon: Bookmark, label: "Saved", color: "text-fuchsia-500" },
  { href: "/events", icon: Calendar, label: "Events", color: "text-red-500" },
  { href: "/marketplace", icon: Store, label: "Marketplace", color: "text-teal-500" },
  { href: "/pages", icon: Flag, label: "Pages", color: "text-orange-500" },
  { href: "/watch", icon: MonitorPlay, label: "Watch", color: "text-brand" },
  { href: "/messages", icon: MessageCircle, label: "Messenger", color: "text-violet-500" },
  { href: "/gaming", icon: Gamepad2, label: "Gaming", color: "text-emerald-500" },
  { href: "/notifications", icon: Bell, label: "Notifications", color: "text-amber-500" },
];
