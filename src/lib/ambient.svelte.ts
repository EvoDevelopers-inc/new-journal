// Фоновый звук без файлов: шум и аккорды синтезируются WebAudio. Контекст создаётся только по клику (политика автозапуска).

export type Layer = 'rain' | 'ocean' | 'pad' | 'fire';
export const LAYERS: { key: Layer; label: string }[] = [
  { key: 'pad', label: 'Лоу-фай пэд' },
  { key: 'rain', label: 'Дождь' },
  { key: 'ocean', label: 'Океан' },
  { key: 'fire', label: 'Камин' },
];

const STORE = 'bj-ambient';
export const ambient = $state<{ playing: boolean; volume: number; layers: Record<Layer, boolean> }>({
  playing: false,
  volume: 0.45,
  layers: { pad: true, rain: false, ocean: false, fire: false },
});

type Running = { out: GainNode; stop: () => void };

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let reverb: ConvolverNode | null = null;
const running = new Map<Layer, Running>();

function noiseBuffer(c: AudioContext, brown: boolean, seconds = 4): AudioBuffer {
  const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    } else d[i] = w;
  }
  return buf;
}

function loop(c: AudioContext, buf: AudioBuffer): AudioBufferSourceNode {
  const s = c.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.start();
  return s;
}

function impulse(c: AudioContext, seconds = 3.2): AudioBuffer {
  const buf = c.createBuffer(2, c.sampleRate * seconds, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2.4;
  }
  return buf;
}

const builders: Record<Layer, (c: AudioContext, out: GainNode) => () => void> = {
  rain(c, out) {
    const src = loop(c, noiseBuffer(c, false));
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 7000;
    const g = c.createGain();
    g.gain.value = 0.3;
    src.connect(hp).connect(lp).connect(g).connect(out);
    return () => src.stop();
  },
  ocean(c, out) {
    const src = loop(c, noiseBuffer(c, true));
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const swell = c.createGain();
    swell.gain.value = 0.55;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.08;
    const depth = c.createGain();
    depth.gain.value = 0.35;
    lfo.connect(depth).connect(swell.gain);
    lfo.start();
    src.connect(lp).connect(swell).connect(out);
    return () => (src.stop(), lfo.stop());
  },
  pad(c, out) {
    const chords = [
      [110, 164.81, 246.94, 261.63, 392],
      [87.31, 130.81, 220, 261.63, 329.63],
      [130.81, 196, 246.94, 329.63, 392],
      [98, 146.83, 246.94, 293.66, 329.63],
    ];
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 720;
    const dry = c.createGain();
    dry.gain.value = 0.7;
    const wet = c.createGain();
    wet.gain.value = 0.5;
    lp.connect(dry).connect(out);
    if (reverb) lp.connect(wet).connect(reverb);
    const oscs = chords[0]!.map((f, i) => {
      const o = c.createOscillator();
      o.type = i % 2 ? 'sine' : 'triangle';
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 12;
      const g = c.createGain();
      g.gain.value = 0.045;
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.05 + Math.random() * 0.08;
      const depth = c.createGain();
      depth.gain.value = 0.025;
      lfo.connect(depth).connect(g.gain);
      lfo.start();
      o.connect(g).connect(lp);
      o.start();
      return { o, lfo };
    });
    let k = 0;
    const timer = window.setInterval(() => {
      k = (k + 1) % chords.length;
      oscs.forEach(({ o }, i) => o.frequency.setTargetAtTime(chords[k]![i]!, c.currentTime, 2.5));
    }, 16_000);
    return () => {
      window.clearInterval(timer);
      oscs.forEach(({ o, lfo }) => (o.stop(), lfo.stop()));
    };
  },
  fire(c, out) {
    const brown = noiseBuffer(c, true);
    const src = loop(c, brown);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    const g = c.createGain();
    g.gain.value = 0.35;
    src.connect(lp).connect(g).connect(out);
    const pops = noiseBuffer(c, false, 1);
    let timer = 0;
    const crackle = () => {
      const s = c.createBufferSource();
      s.buffer = pops;
      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1400 + Math.random() * 2500;
      const e = c.createGain();
      const t = c.currentTime;
      e.gain.setValueAtTime(0.05 + Math.random() * 0.1, t);
      e.gain.exponentialRampToValueAtTime(0.0001, t + 0.03 + Math.random() * 0.05);
      s.connect(hp).connect(e).connect(out);
      s.start(t, Math.random() * 0.8, 0.12);
      timer = window.setTimeout(crackle, 80 + Math.random() * 700);
    };
    crackle();
    return () => (src.stop(), window.clearTimeout(timer));
  },
};

function ensure(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    reverb = ctx.createConvolver();
    reverb.buffer = impulse(ctx);
    reverb.connect(master);
  }
  return ctx;
}

function startLayer(l: Layer): void {
  if (!ctx || !master || running.has(l)) return;
  const out = ctx.createGain();
  out.gain.value = 0;
  out.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
  out.connect(master);
  running.set(l, { out, stop: builders[l](ctx, out) });
}

function stopLayer(l: Layer): void {
  const r = running.get(l);
  if (!r || !ctx) return;
  running.delete(l);
  r.out.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
  window.setTimeout(() => (r.stop(), r.out.disconnect()), 1800);
}

function sync(): void {
  if (!ctx || !master) return;
  master.gain.setTargetAtTime(ambient.playing ? ambient.volume : 0, ctx.currentTime, 0.4);
  for (const { key } of LAYERS) (ambient.playing && ambient.layers[key] ? startLayer : stopLayer)(key);
}

function persist(): void {
  void chrome.storage.local.set({ [STORE]: { volume: ambient.volume, layers: ambient.layers } }).catch?.(() => {});
}

export async function playPause(): Promise<void> {
  const c = ensure();
  if (!ambient.playing && c.state === 'suspended') await c.resume();
  ambient.playing = !ambient.playing;
  if (ambient.playing && !Object.values(ambient.layers).some(Boolean)) ambient.layers.pad = true;
  sync();
}

export function toggleLayer(l: Layer): void {
  ambient.layers[l] = !ambient.layers[l];
  sync();
  persist();
}

export function setVolume(v: number): void {
  ambient.volume = Math.min(1, Math.max(0, v));
  sync();
  persist();
}

export function shutdown(): void {
  ambient.playing = false;
  for (const l of [...running.keys()]) {
    const r = running.get(l)!;
    r.stop();
    r.out.disconnect();
  }
  running.clear();
  void ctx?.close();
  ctx = master = reverb = null;
}

void chrome.storage.local.get(STORE).then((s) => {
  const saved = s[STORE] as { volume?: number; layers?: Partial<Record<Layer, boolean>> } | undefined;
  if (!saved) return;
  if (typeof saved.volume === 'number') ambient.volume = saved.volume;
  Object.assign(ambient.layers, saved.layers);
});
