"use client";
import { logout } from "@/lib/utils";
import Link from "next/link";
import { useTheme } from "next-themes";
import { Bookmark, LogOut, Moon, Settings, Sun, HelpCircle, ShieldCheck } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useMe } from "@/hooks/use-me";

export function ProfileDropdown() {
  const { me } = useMe();
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded-full outline-none ring-brand focus-visible:ring-2" aria-label="Account">
        <UserAvatar user={me} className="h-10 w-10" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-2">
        <div className="card mb-2 p-1 shadow-md">
          <DropdownMenuItem asChild>
            <Link href={`/profile/${me?.id ?? ""}`} className="!py-2">
              <UserAvatar user={me} className="h-10 w-10" />
              <span className="text-base font-semibold">{me?.name}</span>
            </Link>
          </DropdownMenuItem>
        </div>
        <DropdownMenuItem asChild><Link href={`/profile/${me?.id ?? ""}?edit=1`}><Icon><Settings /></Icon>Edit profile</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/saved"><Icon><Bookmark /></Icon>Saved items</Link></DropdownMenuItem>
        {me?.isAdmin && <DropdownMenuItem asChild><Link href="/admin"><Icon><ShieldCheck /></Icon>Admin panel</Link></DropdownMenuItem>}
        <DropdownMenuItem onSelect={(e) => { e.preventDefault(); setTheme(dark ? "light" : "dark"); }}>
          <Icon>{dark ? <Sun /> : <Moon />}</Icon>
          <span className="flex-1">Dark mode</span>
          <span className={`relative h-6 w-11 rounded-full transition ${dark ? "bg-brand" : "bg-muted-foreground/30"}`}>
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${dark ? "left-[22px]" : "left-0.5"}`} />
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/menu#account"><Icon><HelpCircle /></Icon>Privacy &amp; account</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => logout()}><Icon><LogOut /></Icon>Log out</DropdownMenuItem>
        <p className="px-2 pt-2 text-xs text-muted-foreground">Privacy · Terms · Advertising · SocialHub © {new Date().getFullYear()}</p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Icon({ children }: { children: React.ReactNode }) {
  return <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary">{children}</span>;
}
