import { Navbar } from "@/components/layout/navbar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { ChatDock } from "@/components/chat/chat-dock";
import { PullToRefresh } from "@/components/motion/pull-to-refresh";
import { LazyOverlays } from "@/components/layout/lazy-overlays";
import { RealtimeProvider } from "@/components/realtime/realtime-provider";
import { CallManager } from "@/components/calls/call-manager";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <RealtimeProvider />
      <Navbar />
      <PullToRefresh>
        <div className="pb-28 md:pb-0">{children}</div>
      </PullToRefresh>
      <MobileNav />
      <ChatDock />
      <LazyOverlays />
      <CallManager />
    </>
  );
}
