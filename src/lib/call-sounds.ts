"use client";
/**
 * Ringtone (incoming) and ringback (outgoing) generated with Web Audio — no audio files to ship.
 * Browsers only allow sound after the user has interacted with the page; if they haven't yet,
 * the ring is silent but the incoming-call window still shows (and the tab title flashes).
 */
let ctx: AudioContext | null = null;
function audio() {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

function beep(c: AudioContext, freqs: number[], start: number, dur: number, gain: number) {
  const g = c.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + 0.02);
  g.gain.setValueAtTime(gain, start + dur - 0.05);
  g.gain.linearRampToValueAtTime(0, start + dur);
  g.connect(c.destination);
  for (const f of freqs) {
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    o.connect(g);
    o.start(start);
    o.stop(start + dur);
  }
}

/** Plays a pattern every `period` ms until the returned stop() is called. */
function loop(pattern: (c: AudioContext, t: number) => void, period: number) {
  const play = () => {
    const c = audio();
    if (c) pattern(c, c.currentTime + 0.01);
  };
  play();
  const id = setInterval(play, period);
  return () => clearInterval(id);
}

/** Incoming call: two short rising chirps. */
export const startRingtone = () =>
  loop((c, t) => {
    beep(c, [660, 880], t, 0.35, 0.12);
    beep(c, [740, 990], t + 0.45, 0.35, 0.12);
  }, 2500);

/** Outgoing call: the classic European ringback (425 Hz, 1s on / 4s off). */
export const startRingback = () => loop((c, t) => beep(c, [425], t, 1, 0.06), 4000);

/** Short "call ended" tone. */
export function playHangup() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.01;
  beep(c, [480], t, 0.18, 0.08);
  beep(c, [360], t + 0.22, 0.25, 0.08);
}
