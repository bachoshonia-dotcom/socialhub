import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import { SITE_URL } from "@/lib/site";

/** Public legal pages (privacy policy, terms) — readable signed in or out, linked from the store listings. */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b bg-card/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 font-display text-lg font-extrabold">
            <Logo className="h-8 w-8 bg-brand-gradient text-lg" /> socialhub
          </Link>
          <nav className="flex gap-4 text-sm text-muted-foreground">
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
          </nav>
        </div>
      </header>
      <main className="legal mx-auto max-w-3xl px-4 py-10 text-[15px] leading-relaxed">{children}</main>
      <footer className="mx-auto max-w-3xl px-4 pb-10 text-xs text-muted-foreground">{new URL(SITE_URL).host}</footer>
    </div>
  );
}
