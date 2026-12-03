"use client";
import { SafeImg } from "@/components/shared/safe-img";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { format, isSameDay } from "date-fns";
import { Image as ImageIcon, Loader2, Minus, SendHorizonal, ThumbsUp, X, ArrowLeft, Info, Phone, Video, PhoneMissed, PhoneIncoming, PhoneOutgoing } from "lucide-react";
import { useMe } from "@/hooks/use-me";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Spinner } from "@/components/shared/spinner";
import { useUpload } from "@/hooks/use-upload";
import { toast } from "sonner";
import { useOnReconnect, useRealtime } from "@/hooks/use-realtime";
import { useIsOnline, useLastActive } from "@/hooks/use-presence";
import { api, sendMessage, cn, timeAgo } from "@/lib/utils";
import type { ConversationDetail, Message } from "@/types";
import { ConversationAvatar } from "./conversation-row";
import { EmojiPicker } from "./emoji-picker";
import { VoicePlayer, VoiceRecorder } from "./voice";
import { startCall } from "@/components/calls/call-manager";
import { useCallStore } from "@/stores/call-store";

type Typing = { userId: string; firstName: string; name?: string; avatarUrl: string | null; until: number };
type Props = { conversationId: string; compact?: boolean; onClose?: () => void; onMinimize?: () => void; backHref?: string };

export function MessageThread({ conversationId, compact, onClose, onMinimize, backHref }: Props) {
  const { me } = useMe();
  const meId = me?.id;
  const key = `/api/conversations/${conversationId}`;
  // realtime keeps this up to date; the slow refresh is only a safety net
  const { data, mutate, error } = useSWR<ConversationDetail>(key, { refreshInterval: 60_000 });

  const [text, setText] = useState("");
  const [pending, setPending] = useState<Message[]>([]);
  const [typing, setTyping] = useState<Record<string, Typing>>({});
  const [recording, setRecording] = useState(false);
  const callsEnabled = useCallStore((s) => s.enabled);
  const { upload, uploading } = useUpload();
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastTyping = useRef(0);
  // a typing ping still in flight can land just after the message it preceded — ignore it
  const lastMessageFrom = useRef<Record<string, number>>({});

  const append = (m: Message) =>
    mutate((cur) => (cur && !cur.messages.some((x) => x.id === m.id) ? { ...cur, messages: [...cur.messages, m] } : cur), { revalidate: false });

  useRealtime(`private-conversation-${conversationId}`, ["message", "typing", "read"], (event, d) => {
    if (event === "message") {
      const m = d as Message & { clientId?: string | null };
      append(m); // appears instantly, no refetch
      if (m.clientId) setPending((p) => p.filter((x) => x.id !== m.clientId));
      lastMessageFrom.current[m.senderId] = Date.now();
      setTyping(({ [m.senderId]: _gone, ...rest }) => rest);
    } else if (event === "typing") {
      const t = d as Omit<Typing, "until">;
      if (t.userId !== meId && Date.now() - (lastMessageFrom.current[t.userId] ?? 0) > 1500) setTyping((cur) => ({ ...cur, [t.userId]: { ...t, until: Date.now() + 4000 } }));
    } else if (event === "read" && (d as { userId: string }).userId !== meId) {
      mutate(); // recompute "Seen"
    }
  });
  useOnReconnect(() => mutate());

  // typing indicators expire 4s after the last keystroke event
  useEffect(() => {
    if (!Object.keys(typing).length) return;
    const t = setTimeout(() => setTyping((cur) => Object.fromEntries(Object.entries(cur).filter(([, v]) => v.until > Date.now()))), 1000);
    return () => clearTimeout(t);
  }, [typing]);

  // "Seen": mark as read when a message from someone else arrives while this chat is actually visible
  const last = data?.messages[data.messages.length - 1];
  const lastId = last?.id;
  const lastFromOther = !!last && last.senderId !== meId;
  useEffect(() => {
    if (!lastId || !lastFromOther) return;
    const markRead = () => {
      if (document.visibilityState === "visible") api(`/api/conversations/${conversationId}/read`).catch(() => {});
    };
    markRead();
    document.addEventListener("visibilitychange", markRead);
    return () => document.removeEventListener("visibilitychange", markRead);
  }, [lastId, lastFromOther, conversationId]);

  const typingList = Object.values(typing);
  useLayoutEffect(() => { bottomRef.current?.scrollIntoView({ block: "end" }); }, [lastId, pending.length, typingList.length]);

  async function sendVoice(file: File, seconds: number) {
    const [audioUrl] = await upload([file]);
    if (!audioUrl) return;
    try {
      const msg = await sendMessage({ conversationId }, "", null, undefined, { audioUrl, audioDuration: seconds });
      append(msg as unknown as Message);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function send(content: string, image?: string) {
    if (!content.trim() && !image) return;
    const clientId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const temp: Message = {
      id: clientId, content, imageUrl: image ?? null, isRead: false, senderId: meId ?? "", createdAt: new Date().toISOString(),
      sender: { id: meId ?? "", name: me?.name ?? "", avatarUrl: me?.avatarUrl ?? null },
    };
    setPending((p) => [...p, temp]);
    try {
      const msg = await sendMessage({ conversationId }, content, image, clientId);
      append(msg as unknown as Message);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setPending((p) => p.filter((m) => m.id !== clientId));
    }
  }

  function onType(v: string) {
    setText(v);
    if (Date.now() - lastTyping.current > 2000) {
      lastTyping.current = Date.now();
      api(`/api/conversations/${conversationId}/typing`).catch(() => {});
    }
  }

  // a floating window for a conversation that no longer exists (or isn't ours) closes itself
  useEffect(() => { if (error && compact) onClose?.(); }, [error, compact, onClose]);

  if (error) return <div className="p-4 text-sm text-muted-foreground">Conversation not found.</div>;

  const messages = [...(data?.messages ?? []), ...pending];
  const other = data?.participants[0];
  const myLast = [...messages].reverse().find((m) => m.senderId === meId);

  return (
    <div className="flex h-full flex-col bg-card">
      {/* header */}
      <div className={cn("flex items-center gap-2 border-b shadow-sm", compact ? "px-2 py-1.5" : "p-3")}>
        {backHref && <Link href={backHref} className="rounded-full p-2 hover:bg-secondary md:hidden"><ArrowLeft className="h-5 w-5" /></Link>}
        {data ? (
          <Link href={data.isGroup ? "#" : `/profile/${other?.id}`} className="flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1 hover:bg-secondary">
            <ConversationAvatar c={data} className={compact ? "h-8 w-8" : "h-10 w-10"} />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-semibold">{data.name}</span>
              <span className="block text-xs text-muted-foreground">
                {data.isGroup ? `${data.participants.length + 1} members` : <PresenceLabel user={other} />}
              </span>
            </span>
          </Link>
        ) : <div className="flex-1" />}
        {data && !data.isGroup && other && callsEnabled && (
          <>
            <button onClick={() => startCall(conversationId, false)} title="Start a voice call" aria-label="Start a voice call" className={cn("rounded-full text-brand hover:bg-secondary", compact ? "p-1.5" : "p-2")}>
              <Phone className="h-5 w-5" />
            </button>
            <button onClick={() => startCall(conversationId, true)} title="Start a video call" aria-label="Start a video call" className={cn("rounded-full text-brand hover:bg-secondary", compact ? "p-1.5" : "p-2")}>
              <Video className="h-5 w-5" />
            </button>
          </>
        )}
        {!compact && !data?.isGroup && other && <Link href={`/profile/${other.id}`} className="rounded-full p-2 text-brand hover:bg-secondary"><Info className="h-5 w-5" /></Link>}
        {onMinimize && <button onClick={onMinimize} className="rounded-full p-1.5 text-brand hover:bg-secondary"><Minus className="h-5 w-5" /></button>}
        {onClose && <button onClick={onClose} className="rounded-full p-1.5 text-brand hover:bg-secondary"><X className="h-5 w-5" /></button>}
      </div>

      {/* messages */}
      <div className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3 scrollbar-thin">
        {!data && <div className="flex justify-center py-6"><Spinner /></div>}
        {data && messages.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <ConversationAvatar c={data} className="h-16 w-16" />
            <p className="font-semibold">{data.name}</p>
            <p className="text-sm text-muted-foreground">Say hi 👋</p>
          </div>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const nextM = messages[i + 1];
          const mine = m.senderId === meId;
          const gap = !prev || new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() > 15 * 60_000;
          const lastOfGroup = !nextM || nextM.senderId !== m.senderId;
          const firstOfGroup = !prev || prev.senderId !== m.senderId || gap;
          const onlyEmoji = /^\p{Extended_Pictographic}{1,3}$/u.test(m.content.trim());
          return (
            <div key={m.id}>
              {gap && (
                <p className="py-3 text-center text-xs font-medium text-muted-foreground">
                  {isSameDay(new Date(m.createdAt), new Date()) ? format(new Date(m.createdAt), "HH:mm") : format(new Date(m.createdAt), "MMM d, HH:mm")}
                </p>
              )}
              {data?.isGroup && !mine && firstOfGroup && <p className="ml-10 text-xs text-muted-foreground">{m.sender.name?.split(" ")[0]}</p>}
              <div className={cn("flex items-end gap-2", mine ? "justify-end" : "justify-start")}>
                {!mine && <span className="w-7">{lastOfGroup && <UserAvatar user={m.sender} className="h-7 w-7" />}</span>}
                <div className={cn("flex max-w-[75%] flex-col gap-1", mine ? "items-end" : "items-start")} title={format(new Date(m.createdAt), "PPpp")}>
                  {m.imageUrl && <SafeImg src={m.imageUrl} alt="" maxWidth={480} className="max-h-60 rounded-2xl object-cover" />}
                  {m.audioUrl && <VoicePlayer src={m.audioUrl} duration={m.audioDuration} mine={mine} />}
                  {m.call ? (
                    <CallLogBubble m={m} meId={meId} onCallBack={callsEnabled && !data?.isGroup ? (video) => startCall(conversationId, video) : undefined} />
                  ) : m.content && (
                    onlyEmoji ? <span className="text-4xl">{m.content}</span> : (
                      <span className={cn("whitespace-pre-wrap break-words rounded-[18px] px-3 py-2 text-[15px]", mine ? "bg-brand text-white" : "bg-secondary", m.id.startsWith("tmp") && "opacity-60")}>
                        {/^https?:\/\/\S+$/.test(m.content) ? <a href={m.content} className="underline">{m.content}</a> : m.content}
                      </span>
                    )
                  )}
                </div>
              </div>
              {m.id === data?.seenMessageId && (
                <div className="mt-0.5 flex justify-end gap-0.5">{data.seenBy.map((u) => <UserAvatar key={u.id} user={u} className="h-3.5 w-3.5" />)}</div>
              )}
              {m.id === myLast?.id && m.id !== data?.seenMessageId && !m.id.startsWith("tmp") && (
                <p className="text-right text-[11px] text-muted-foreground">Sent</p>
              )}
            </div>
          );
        })}
        {typingList.length > 0 && (
          <div className="flex items-end gap-2 pt-1" aria-live="polite">
            <UserAvatar user={{ name: typingList[0].name ?? typingList[0].firstName, avatarUrl: typingList[0].avatarUrl }} className="h-7 w-7" />
            <span className="sr-only">{typingList.map((t) => t.firstName).join(", ")} typing…</span>
            <span className="flex gap-1 rounded-[18px] bg-secondary px-3 py-3">
              {[0, 150, 300].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: `${d}ms` }} />)}
            </span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* composer */}
      <form
        className="flex items-center gap-1 p-2"
        onSubmit={(e) => { e.preventDefault(); const t = text; setText(""); send(t); }}
      >
        {!recording && (
          <button type="button" onClick={() => fileRef.current?.click()} aria-label="Send a photo" className="rounded-full p-1.5 text-brand hover:bg-secondary">
            {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImageIcon className="h-5 w-5" />}
          </button>
        )}
        {!text.trim() && <VoiceRecorder onSend={sendVoice} onRecordingChange={setRecording} />}
        {!recording && (<>
        <div className="flex flex-1 items-center rounded-full bg-secondary pl-3 pr-1">
          <input value={text} onChange={(e) => onType(e.target.value)} placeholder="Aa" className="h-9 min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
          <EmojiPicker onPick={(e) => setText((t) => t + e)} />
        </div>
        {text.trim() ? (
          <button className="rounded-full p-1.5 text-brand hover:bg-secondary"><SendHorizonal className="h-5 w-5" /></button>
        ) : (
          <button type="button" onClick={() => send("👍")} className="rounded-full p-1.5 text-brand hover:bg-secondary"><ThumbsUp className="h-5 w-5 fill-current" /></button>
        )}
        </>)}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const [url] = await upload(e.target.files ?? []);
            if (url) await send("", url);
            e.target.value = "";
          }}
        />
      </form>
    </div>
  );
}

/** "Active now" with a live green dot, or "Active 5m ago". */
function PresenceLabel({ user }: { user?: { id: string; lastActiveAt?: string } }) {
  const online = useIsOnline(user);
  const lastActive = useLastActive(user);
  if (online) return <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />Active now</span>;
  return <>{lastActive ? `Active ${timeAgo(lastActive)} ago` : "Offline"}</>;
}

/** Call log entry in the chat ("Missed video call", "Voice call · 3:12") with a call-back button. */
function CallLogBubble({ m, meId, onCallBack }: { m: Message; meId?: string; onCallBack?: (video: boolean) => void }) {
  const c = m.call!;
  const missed = c.status === "missed" || c.status === "declined";
  const outgoing = c.callerId === meId;
  const Icon = missed && !outgoing ? PhoneMissed : outgoing ? PhoneOutgoing : PhoneIncoming;
  // the caller sees "Missed call" as "No answer"
  const label = outgoing && c.status === "missed" ? `${c.video ? "Video" : "Voice"} call · No answer` : m.content;
  return (
    <span className="flex items-center gap-3 rounded-[18px] bg-secondary px-3 py-2">
      <span className={cn("flex h-9 w-9 items-center justify-center rounded-full", missed && !outgoing ? "bg-red-500 text-white" : "bg-muted-foreground/20")}>
        {c.video ? <Video className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold">{label}</span>
        <span className="block text-xs text-muted-foreground">{format(new Date(m.createdAt), "HH:mm")}</span>
      </span>
      {onCallBack && (
        <button onClick={() => onCallBack(c.video)} className="ml-1 shrink-0 whitespace-nowrap rounded-full bg-background px-3 py-1 text-sm font-semibold hover:bg-background/70">
          Call back
        </button>
      )}
    </span>
  );
}
