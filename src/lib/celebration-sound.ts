import type { MatchResult } from "./match-result";

/**
 * Confetti popper sounds for the full-time screen (public/sounds). Draws have no confetti, so no sound.
 * Browsers only allow sound after the visitor has tapped the page once, so `unlockSound`
 * must run inside a tap; until then celebrations simply play silently.
 */
export type ResultSound = Exclude<MatchResult["kind"], "draw">;

const STORAGE_KEY = "bfl-celebration-sound";
const VOLUME = 0.55;
const FADE_SECONDS = 0.35;

let context: AudioContext | null = null;
let enabled: boolean | null = null;
const loading = new Map<ResultSound, Promise<AudioBuffer>>();

export function soundEnabled() {
  if (enabled === null) {
    try { enabled = window.localStorage.getItem(STORAGE_KEY) !== "off"; } catch { enabled = true; }
  }
  return enabled;
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  try { window.localStorage.setItem(STORAGE_KEY, on ? "on" : "off"); } catch { /* the choice lasts for this visit only */ }
}

export function soundReady() {
  return context?.state === "running";
}

/** Call from a tap or key press. */
export async function unlockSound() {
  try {
    context ??= new AudioContext();
    // Some phones never answer, so don't hold the celebration back for long.
    if (context.state !== "running") await Promise.race([context.resume(), new Promise((done) => setTimeout(done, 300))]);
  } catch { /* no sound on this device */ }
}

function load(ctx: AudioContext, kind: ResultSound) {
  let sound = loading.get(kind);
  if (!sound) {
    sound = fetch(`/sounds/${kind}.mp3`).then((res) => {
      if (!res.ok) throw new Error(`Sound ${kind} not found`);
      return res.arrayBuffer();
    }).then((data) => ctx.decodeAudioData(data));
    sound.catch(() => loading.delete(kind));
    loading.set(kind, sound);
  }
  return sound;
}

/** Starts the sound, joining partway in if it was slow to load. Returns a function that fades it out. */
export function playResultSound(kind: ResultSound): () => void {
  const ctx = context;
  if (!ctx || ctx.state !== "running" || !soundEnabled()) return () => {};
  const asked = ctx.currentTime;
  let stopped = false;
  let source: AudioBufferSourceNode | null = null;
  const gain = ctx.createGain();
  gain.gain.value = VOLUME;
  gain.connect(ctx.destination);
  load(ctx, kind).then((buffer) => {
    const late = ctx.currentTime - asked;
    if (stopped || late >= buffer.duration) return;
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    source.start(0, late < 0.3 ? 0 : late);
  }).catch(() => {});
  return () => {
    if (stopped) return;
    stopped = true;
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(VOLUME, now);
    gain.gain.linearRampToValueAtTime(0, now + FADE_SECONDS);
    source?.stop(now + FADE_SECONDS);
  };
}
