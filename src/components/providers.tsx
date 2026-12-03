"use client";
import { ThemeProvider } from "next-themes";
import { SWRConfig } from "swr";
import { Toaster } from "sonner";
import { LazyMotion } from "framer-motion";
import { fetcher } from "@/lib/utils";

// Animation features load after first paint (strict: only the lightweight `m` components are allowed)
const loadMotionFeatures = () => import("@/lib/motion-features").then((mod) => mod.default);

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <LazyMotion features={loadMotionFeatures} strict>
        <SWRConfig value={{ fetcher, revalidateOnFocus: false }}>
          {children}
          <Toaster position="bottom-left" richColors closeButton />
        </SWRConfig>
      </LazyMotion>
    </ThemeProvider>
  );
}
