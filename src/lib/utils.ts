import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatDistanceToNowStrict, format } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function timeAgo(date: string | Date) {
  const d = new Date(date);
  const diff = Date.now() - d.getTime();
  if (diff < 60_000) return "Just now";
  if (diff > 7 * 24 * 3600_000) return format(d, "MMM d, yyyy");
  return formatDistanceToNowStrict(d, { addSuffix: false })
    .replace(/ seconds?/, "s").replace(/ minutes?/, "m").replace(/ hours?/, "h").replace(/ days?/, "d");
}

export function formatPrice(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}



export const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error || "Request failed");
  return res.json();
};

export async function api<T = any>(url: string, method = "POST", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || "Something went wrong");
  return data as T;
}

export type FriendAction = "add" | "cancel" | "accept" | "decline" | "unfriend" | "block" | "unblock" | "follow" | "unfollow";
const FRIEND_ENDPOINTS: Record<FriendAction, [string, string]> = {
  add: ["/api/friends/request", "POST"],
  cancel: ["/api/friends/request", "DELETE"],
  accept: ["/api/friends/accept", "POST"],
  decline: ["/api/friends/decline", "POST"],
  unfriend: ["/api/friends/remove", "POST"],
  block: ["/api/friends/block", "POST"],
  unblock: ["/api/friends/block", "DELETE"],
  follow: ["/api/friends/follow", "POST"],
  unfollow: ["/api/friends/follow", "DELETE"],
};
export function friendAction(action: FriendAction, userId: string) {
  const [url, method] = FRIEND_ENDPOINTS[action];
  return api(url, method, { userId });
}

/** Sends a message to a conversation, or to a user (creates the direct chat if needed). */
export function sendMessage(
  to: { conversationId: string } | { recipientId: string },
  content: string,
  imageUrl?: string | null,
  clientId?: string,
  voice?: { audioUrl: string; audioDuration: number },
) {
  return api<{ id: string; conversationId: string }>("/api/messages", "POST", { ...to, content, imageUrl: imageUrl ?? null, clientId, ...voice });
}

export async function logout() {
  await fetch("/api/me/offline", { method: "POST" }).catch(() => {}); // friends see me go offline now
  await fetch("/api/auth/logout", { method: "POST" });
  // don't leak the previous user's open chat windows to the next person on this device
  try {
    localStorage.removeItem("socialhub-chats");
  } catch {}
  window.location.href = "/login";
}
