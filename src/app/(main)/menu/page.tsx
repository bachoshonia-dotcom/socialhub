"use client";
import { logout } from "@/lib/utils";
import Link from "next/link";
import { useTheme } from "next-themes";
import { FileText, LogOut, Moon, ShieldCheck, Sun, Trash2 } from "lucide-react";
import { DeleteAccountDialog } from "@/components/settings/delete-account-dialog";
import { UserAvatar } from "@/components/shared/user-avatar";
import { MENU_ITEMS } from "@/components/layout/menu-items";
import { useMe } from "@/hooks/use-me";

export default function MenuPage() {
  const { me } = useMe();
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <main className="mx-auto max-w-[680px] space-y-3 p-4">
      <h1 className="text-2xl font-bold">Menu</h1>
      <Link href={`/profile/${me?.id ?? ""}`} className="card flex items-center gap-3 p-3">
        <UserAvatar user={me} className="h-10 w-10" />
        <div><p className="font-semibold">{me?.name}</p><p className="text-sm text-muted-foreground">See your profile</p></div>
      </Link>
      <div className="grid grid-cols-2 gap-2">
        {MENU_ITEMS.map((i) => (
          <Link key={i.href} href={i.href} className="card flex flex-col gap-2 p-3 hover:bg-secondary">
            <i.icon className={`h-6 w-6 ${i.color}`} />
            <span className="font-semibold">{i.label}</span>
          </Link>
        ))}
      </div>
      {me?.isAdmin && (
        <Link href="/admin" className="card flex w-full items-center gap-3 p-3 font-semibold">
          <ShieldCheck className="h-5 w-5 text-brand" /> Admin panel
        </Link>
      )}
      <button onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} className="card flex w-full items-center gap-3 p-3 font-semibold">
        {resolvedTheme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />} {resolvedTheme === "dark" ? "Light mode" : "Dark mode"}
      </button>
      <button onClick={() => logout()} className="card flex w-full items-center gap-3 p-3 font-semibold">
        <LogOut className="h-5 w-5" /> Log out
      </button>

      <section id="account" aria-labelledby="account-heading" className="space-y-2 pt-4">
        <h2 id="account-heading" className="px-1 text-sm font-semibold text-muted-foreground">Privacy &amp; account</h2>
        <div className="grid grid-cols-2 gap-2">
          <Link href="/privacy" className="card flex items-center gap-3 p-3 text-sm font-semibold"><FileText className="h-5 w-5" /> Privacy policy</Link>
          <Link href="/terms" className="card flex items-center gap-3 p-3 text-sm font-semibold"><FileText className="h-5 w-5" /> Terms</Link>
        </div>
        <DeleteAccountDialog hasPassword={me?.hasPassword ?? true}>
          {(open) => (
            <button onClick={open} className="card flex w-full items-center gap-3 p-3 font-semibold text-destructive">
              <Trash2 className="h-5 w-5" /> Delete account
            </button>
          )}
        </DeleteAccountDialog>
      </section>
    </main>
  );
}
