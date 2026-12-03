"use client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Loader2, Mic, Pause, Play, SendHorizonal, Trash2 } from "lucide-react";
import { MAX_VOICE_SECONDS } from "@/lib/media-limits";
import { cn } from "@/lib/utils";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Best format this browser can record: webm/opus (Chrome, Firefox, Edge) or mp4/aac (Safari). */
function pickMimeType() {
  if (typeof MediaRecorder === "undefined") return null;
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported?.(t)) return t;
  }
  return "";
}

/** Mic button that turns the composer into a recorder: live timer + level meter, cancel or send. */
export function VoiceRecorder({
  onSend,
  onRecordingChange,
}: {
  onSend: (file: File, seconds: number) => Promise<void>;
  onRecordingChange?: (recording: boolean) => void;
}) {
  const [state, setState] = useState<"idle" | "recording" | "sending">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const rec = useRef<{ recorder: MediaRecorder; stream: MediaStream; chunks: Blob[]; started: number; cancel: boolean; ctx?: AudioContext } | null>(null);

  useEffect(() => onRecordingChange?.(state !== "idle"), [state, onRecordingChange]);
  useEffect(() => () => stopTracks(), []);

  function stopTracks() {
    rec.current?.stream.getTracks().forEach((t) => t.stop());
    rec.current?.ctx?.close().catch(() => {});
  }

  async function start() {
    const mimeType = pickMimeType();
    if (mimeType === null || !navigator.mediaDevices?.getUserMedia) return toast.error("Voice messages aren't supported in this browser");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      return toast.error("Allow microphone access to record a voice message");
    }
    const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 48_000 });
    const r = { recorder, stream, chunks: [] as Blob[], started: Date.now(), cancel: false, ctx: undefined as AudioContext | undefined };
    rec.current = r;
    recorder.ondataavailable = (e) => e.data.size && r.chunks.push(e.data);
    recorder.onstop = async () => {
      stopTracks();
      const seconds = Math.min(MAX_VOICE_SECONDS, Math.max(1, Math.round((Date.now() - r.started) / 1000)));
      if (r.cancel || !r.chunks.length) return setState("idle");
      const type = (recorder.mimeType || mimeType || "audio/webm").split(";")[0];
      const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
      const file = new File(r.chunks, `voice-${Date.now()}.${ext}`, { type });
      setState("sending");
      try {
        await onSend(file, seconds);
      } finally {
        setState("idle");
      }
    };
    recorder.start(250);
    setElapsed(0);
    setState("recording");

    // input level meter
    try {
      const ctx = new AudioContext();
      r.ctx = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (rec.current !== r || recorder.state !== "recording") return;
        analyser.getByteTimeDomainData(buf);
        let peak = 0;
        for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
        setLevel(Math.min(1, peak / 64));
        requestAnimationFrame(tick);
      };
      tick();
    } catch {}
  }

  // timer + hard limit
  useEffect(() => {
    if (state !== "recording") return;
    const t = setInterval(() => {
      const s = (Date.now() - (rec.current?.started ?? Date.now())) / 1000;
      setElapsed(s);
      if (s >= MAX_VOICE_SECONDS) stop(false);
    }, 200);
    return () => clearInterval(t);
  }, [state]);

  function stop(cancel: boolean) {
    const r = rec.current;
    if (!r || r.recorder.state === "inactive") return;
    r.cancel = cancel;
    r.recorder.stop();
  }

  if (state === "idle")
    return (
      <button type="button" onClick={start} title="Record a voice message" aria-label="Record a voice message" className="rounded-full p-1.5 text-brand hover:bg-secondary">
        <Mic className="h-5 w-5" />
      </button>
    );

  return (
    <div className="flex flex-1 items-center gap-2">
      <button type="button" onClick={() => stop(true)} disabled={state === "sending"} aria-label="Delete recording" className="rounded-full p-1.5 text-red-500 hover:bg-secondary disabled:opacity-50">
        <Trash2 className="h-5 w-5" />
      </button>
      <div className="flex h-9 flex-1 items-center gap-2 rounded-full bg-brand px-3 text-white">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-400" />
        <span className="flex flex-1 items-center gap-0.5 overflow-hidden" aria-hidden>
          {Array.from({ length: 24 }, (_, i) => (
            <span key={i} className="w-1 rounded-full bg-white/80 transition-all" style={{ height: `${4 + level * 18 * (0.4 + 0.6 * Math.abs(Math.sin(i * 1.7 + elapsed * 3)))}px` }} />
          ))}
        </span>
        <span className="text-sm tabular-nums">{fmt(elapsed)}</span>
      </div>
      <button type="button" onClick={() => stop(false)} disabled={state === "sending"} aria-label="Send voice message" className="rounded-full p-1.5 text-brand hover:bg-secondary disabled:opacity-50">
        {state === "sending" ? <Loader2 className="h-5 w-5 animate-spin" /> : <SendHorizonal className="h-5 w-5" />}
      </button>
    </div>
  );
}

/** Messenger-style voice bubble: play/pause, waveform-ish progress, remaining time. */
export function VoicePlayer({ src, duration, mine }: { src: string; duration?: number | null; mine: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [total, setTotal] = useState(duration ?? 0);

  // only one voice message plays at a time
  useEffect(() => {
    const onOther = (e: Event) => e.target !== audio.current && audio.current?.pause();
    document.addEventListener("play", onOther, true);
    return () => document.removeEventListener("play", onOther, true);
  }, []);

  const bars = 28;
  const progress = total ? pos / total : 0;
  return (
    <span className={cn("flex w-56 items-center gap-2 rounded-[18px] px-2.5 py-2", mine ? "bg-brand text-white" : "bg-secondary")}>
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setTotal(e.currentTarget.duration)}
        onTimeUpdate={(e) => setPos(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setPos(0); }}
      />
      <button
        type="button"
        onClick={() => (playing ? audio.current?.pause() : audio.current?.play().catch(() => toast.error("Couldn't play this voice message")))}
        aria-label={playing ? "Pause" : "Play voice message"}
        className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", mine ? "bg-white text-brand" : "bg-brand text-white")}
      >
        {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
      </button>
      <span
        className="flex h-7 flex-1 cursor-pointer items-center gap-[2px]"
        onClick={(e) => {
          if (!audio.current || !total) return;
          const r = e.currentTarget.getBoundingClientRect();
          audio.current.currentTime = ((e.clientX - r.left) / r.width) * total;
        }}
        aria-hidden
      >
        {Array.from({ length: bars }, (_, i) => (
          <span
            key={i}
            className={cn("w-[3px] rounded-full", i / bars < progress ? (mine ? "bg-white" : "bg-brand") : mine ? "bg-white/45" : "bg-muted-foreground/40")}
            style={{ height: `${6 + 14 * Math.abs(Math.sin(i * 2.3) * Math.cos(i * 0.7))}px` }}
          />
        ))}
      </span>
      <span className="w-9 shrink-0 text-right text-xs tabular-nums">{fmt(playing || pos ? Math.max(0, total - pos) : total)}</span>
    </span>
  );
}
