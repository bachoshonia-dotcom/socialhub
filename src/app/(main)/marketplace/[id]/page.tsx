"use client";
import { SafeImg } from "@/components/shared/safe-img";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { format } from "date-fns";
import { MapPin, MessageCircle, Store, Tag, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSpinner } from "@/components/shared/spinner";
import { useMe } from "@/hooks/use-me";
import { useChatStore } from "@/stores/chat-store";
import { api, formatPrice, sendMessage, timeAgo } from "@/lib/utils";
import type { Listing } from "@/types";

export default function ListingPage({ params }: { params: { id: string } }) {
  const { data: l, error } = useSWR<Listing>(`/api/listings/${params.id}`);
  const { me } = useMe();
  const router = useRouter();
  const openChat = useChatStore((s) => s.openChat);
  const [img, setImg] = useState(0);
  const [msg, setMsg] = useState("Hi, is this still available?");

  if (error) return <main className="mx-auto max-w-xl p-4"><EmptyState illustration="market" title="Listing not found" description="It may have been sold or removed." /></main>;
  if (!l) return <PageSpinner />;

  async function contact() {
    if (!l) return;
    const { conversationId: id } = await sendMessage({ recipientId: l.sellerId }, `🛒 ${l.title} (${formatPrice(l.price)})\n${msg}`, l.mediaUrls[0] ?? null);
    toast.success("Message sent to seller");
    if (window.innerWidth < 768) router.push(`/messages/${id}`);
    else openChat(id);
  }

  return (
    <main className="flex flex-col lg:h-[calc(100vh-3.5rem)] lg:flex-row">
      <div className="relative flex h-[50vh] items-center justify-center bg-black lg:h-auto lg:flex-1">
        <SafeImg src={l.mediaUrls[img] ?? ""} alt="" maxWidth={1440} className="max-h-full max-w-full object-contain" />
        {l.mediaUrls.length > 1 && (
          <>
            <button onClick={() => setImg((img - 1 + l.mediaUrls.length) % l.mediaUrls.length)} className="absolute left-3 rounded-full bg-white/20 p-2 text-white"><ChevronLeft /></button>
            <button onClick={() => setImg((img + 1) % l.mediaUrls.length)} className="absolute right-3 rounded-full bg-white/20 p-2 text-white"><ChevronRight /></button>
            <div className="absolute bottom-3 flex gap-1">{l.mediaUrls.map((_, i) => <span key={i} className={`h-2 w-2 rounded-full ${i === img ? "bg-white" : "bg-white/40"}`} />)}</div>
          </>
        )}
      </div>
      <aside className="w-full space-y-4 overflow-y-auto bg-card p-4 lg:w-[380px]">
        <Link href="/marketplace" className="text-sm text-brand hover:underline">← Marketplace</Link>
        <div>
          <h1 className="text-2xl font-bold">{l.title}</h1>
          <p className="text-xl font-semibold">{formatPrice(l.price)} {l.sold && <span className="ml-2 rounded bg-secondary px-2 py-0.5 text-sm">Sold</span>}</p>
          <p className="text-sm text-muted-foreground">Listed {timeAgo(l.createdAt)} ago{l.location && <> in <MapPin className="inline h-3 w-3" /> {l.location}</>}</p>
        </div>
        <div className="space-y-1">
          <h2 className="font-bold">Details</h2>
          <p className="flex items-center gap-2 text-sm"><Tag className="h-4 w-4" />Condition: <b>{l.condition}</b></p>
          <p className="flex items-center gap-2 text-sm"><Store className="h-4 w-4" />Category: <b>{l.category}</b></p>
          {l.description && <p className="whitespace-pre-wrap pt-2 text-[15px]">{l.description}</p>}
        </div>
        <div className="h-px bg-border" />
        <div>
          <h2 className="mb-2 font-bold">Seller information</h2>
          <Link href={`/profile/${l.seller.id}`} className="flex items-center gap-3">
            <UserAvatar user={l.seller} className="h-12 w-12" />
            <div><p className="font-semibold hover:underline">{l.seller.name}</p>{l.seller.createdAt && <p className="text-xs text-muted-foreground">Joined SocialHub in {format(new Date(l.seller.createdAt), "yyyy")}</p>}</div>
          </Link>
        </div>
        {me?.id !== l.sellerId && !l.sold && (
          <div className="card space-y-2 p-3">
            <p className="flex items-center gap-2 font-semibold"><MessageCircle className="h-5 w-5 text-brand" />Send seller a message</p>
            <Input value={msg} onChange={(e) => setMsg(e.target.value)} />
            <Button className="w-full" onClick={contact} disabled={!msg.trim()}>Send</Button>
          </div>
        )}
      </aside>
    </main>
  );
}
