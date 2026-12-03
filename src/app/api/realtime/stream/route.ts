import crypto from "crypto";
import { route } from "@/lib/api";
import { bus, hasLocalConnection, userChannel, type Connection } from "@/lib/realtime";
import { goOffline } from "@/lib/live";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// a page navigation / network blip reconnects well within this window, so the dot never flickers
const OFFLINE_GRACE_MS = 5_000;

/**
 * Server-Sent Events stream (built-in transport, used when Pusher isn't configured).
 * The connection is automatically subscribed to the user's own channel; conversation channels are
 * added via POST /api/realtime/subscribe after an authorization check.
 */
export const GET = route(async ({ req, userId }) => {
  const encoder = new TextEncoder();
  const id = crypto.randomUUID();
  let keepAlive: ReturnType<typeof setInterval> | undefined;

  function cleanup() {
    clearInterval(keepAlive);
    if (!bus.connections.delete(id)) return;
    // last tab gone (closed, crashed, lost network) → offline for friends, even without a beacon
    setTimeout(() => {
      if (!hasLocalConnection(userId)) goOffline(userId).catch(() => {});
    }, OFFLINE_GRACE_MS);
  }

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      const conn: Connection = { id, uid: userId, channels: new Set([userChannel(userId)]), send: (msg) => write(`data: ${msg}\n\n`) };
      bus.connections.set(id, conn);
      // retry: reconnect delay hint for EventSource
      write(`retry: 2000\nevent: connected\ndata: ${JSON.stringify({ connectionId: id })}\n\n`);
      keepAlive = setInterval(() => write(`: ping\n\n`), 20_000);
      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      // no-transform stops compression middleware from buffering the stream
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
});
