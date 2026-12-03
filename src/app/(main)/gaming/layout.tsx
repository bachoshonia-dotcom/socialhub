import type { Metadata } from "next";

export const metadata: Metadata = { title: "Gaming" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
