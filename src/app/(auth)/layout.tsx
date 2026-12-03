import { Logo } from "@/components/shared/logo";

/** Auth screens: soft gradient mesh + floating preview bubbles on the left, glass form card on the right. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10">
      {/* gradient mesh */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-brand/25 blur-3xl" />
        <div className="absolute -right-24 top-1/4 h-[24rem] w-[24rem] rounded-full bg-violet-400/25 blur-3xl" />
        <div className="absolute -bottom-40 left-1/3 h-[26rem] w-[26rem] rounded-full bg-pink-300/25 blur-3xl" />
      </div>

      <div className="relative grid w-full max-w-5xl items-center gap-10 md:grid-cols-2">
        <div className="text-center md:text-left">
          <div className="mb-4 flex items-center justify-center gap-3 md:justify-start">
            <Logo className="h-14 w-14 bg-brand-gradient text-3xl shadow-glow" />
            <h1 className="text-gradient font-display text-5xl font-extrabold tracking-tight">socialhub</h1>
          </div>
          <p className="font-display text-xl font-medium leading-snug text-foreground/80 md:text-[28px]">
            Connect with friends and the world around you — <span className="text-gradient font-bold">in real time.</span>
          </p>
          {/* floating preview chips */}
          <div aria-hidden className="relative mt-10 hidden h-40 md:block">
            <div className="glass absolute left-0 top-0 flex animate-float items-center gap-3 rounded-2xl border px-4 py-3 shadow-lift">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/15 text-xl">❤️</span>
              <span className="text-sm"><b>Nino</b> loved your photo</span>
            </div>
            <div className="glass absolute left-44 top-16 flex animate-float items-center gap-3 rounded-2xl border px-4 py-3 shadow-lift [animation-delay:1.2s]">
              <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-brand/15 text-xl">💬<span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card bg-emerald-500" /></span>
              <span className="text-sm"><b>Luka</b> is typing…</span>
            </div>
            <div className="glass absolute left-10 top-28 flex animate-float items-center gap-3 rounded-2xl border px-4 py-3 shadow-lift [animation-delay:2.4s]">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/15 text-xl">🤝</span>
              <span className="text-sm"><b>Mariam</b> accepted your request</span>
            </div>
          </div>
        </div>
        <div className="mx-auto w-full max-w-md">{children}</div>
      </div>
    </main>
  );
}
