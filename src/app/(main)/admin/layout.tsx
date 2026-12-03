import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getUserId } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Server-side guard: non-admins get the regular 404 page (the panel doesn't advertise itself). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin(await getUserId()))) notFound();
  return children;
}
