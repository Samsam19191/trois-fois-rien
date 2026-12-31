let ctx: AudioContext | null = null;
let muted = false;
let evenWhenSilent = true;

type AudioCtor = typeof AudioContext;
type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

export function configureSound(options: { sound: boolean; evenWhenSilent: boolean }): void {
  muted = !options.sound;
  evenWhenSilent = options.evenWhenSilent;
  // Before a game, leave the phone's music alone.
  if (ctx && ctx.state === 'running') applySession();
}

/**
 * On iPhone, web sounds follow the silent switch unless the page asks for "playback" (Safari 16.4+).
 * The price is that music playing on the same phone stops, so players can turn it off.
 */
function applySession(type = !muted && evenWhenSilent ? 'playback' : 'ambient'): void {
  const session = (navigator as AudioSessionNavigator).audioSession;
  if (!session) return;
  try {
    session.type = type;
  } catch {
    /* unsupported value: sounds just follow the silent switch */
  }
}

/** iOS only plays Web Audio after a tap has unlocked it, and can leave it interrupted after a call: call this from every tap of a game. */
export function unlockAudio(): void {
  if (muted) return;
  try {
    if (!ctx || ctx.state === 'closed') {
      const Ctor: AudioCtor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
      if (!Ctor) return;
      applySession();
      ctx = new Ctor();
    }
    if (ctx.state !== 'running') {
      applySession();
      void ctx.resume().catch(() => undefined);
    }
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, 22050);
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    /* audio unavailable: every sound also has a visual cue */
  }
}

/** Outside a game: gives the phone's sound back to its music. */
export function releaseAudio(): void {
  if (!ctx || ctx.state === 'closed') return;
  void ctx.suspend().catch(() => undefined);
  applySession('auto');
}

interface Note {
  freq: number;
  at: number;
  length: number;
  type?: OscillatorType;
  volume?: number;
  slideTo?: number;
}

function play(notes: Note[]): void {
  if (muted || !ctx) return;
  try {
    if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
    const t0 = ctx.currentTime + 0.01;
    for (const { freq, at, length, type = 'triangle', volume = 0.5, slideTo } of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = t0 + at;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + length);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + length + 0.05);
    }
  } catch {
    /* ignore */
  }
}

export const sounds = {
  countdown: () => play([{ freq: 523, at: 0, length: 0.14 }]),
  go: () => play([{ freq: 784, at: 0, length: 0.32 }]),
  found: () => play([{ freq: 784, at: 0, length: 0.12 }, { freq: 1175, at: 0.09, length: 0.22 }]),
  pass: () => play([{ freq: 330, at: 0, length: 0.18, slideTo: 220 }]),
  tick: () => play([{ freq: 1320, at: 0, length: 0.05, type: 'square', volume: 0.22 }]),
  /** A harsh triple buzz, so it can't be confused with a found card. Not too low: phone speakers barely play bass. */
  timeUp: () =>
    play([0, 0.28, 0.56].flatMap((at) => [
      { freq: 392, at, length: 0.24, type: 'sawtooth' as const, volume: 0.55 },
      { freq: 277, at, length: 0.24, type: 'square' as const, volume: 0.35 },
    ])),
  win: () => play([523, 659, 784, 1047, 784, 1047].map((freq, i) => ({ freq, at: i * 0.13, length: i === 5 ? 0.6 : 0.16 }))),
};
