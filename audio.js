// 聲音：全部用 Web Audio 即時合成，沒有音檔。預設靜音，第一次按下才建立。
let ctx, master, music, analyser, noise, timer = 0, bus = null, cur = null, bar = 0, nextAt = 0, startedAt = 0, lastHit = 0;
export const wave = new Uint8Array(256).fill(128);
export const audio = { on: false, playing: null, onchange: () => {} };

const hz = m => 440 * 2 ** ((m - 69) / 12);

function init() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor();
  music = ctx.createGain(); music.gain.value = .8;
  analyser = ctx.createAnalyser(); analyser.fftSize = 512; analyser.smoothingTimeConstant = .6;
  music.connect(analyser); music.connect(master);
  // 短短的房間殘響
  const ir = ctx.createBuffer(2, ctx.sampleRate * 1.6, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }
  const rev = ctx.createConvolver(); rev.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = .22;
  music.connect(rev).connect(wet).connect(master);
  master.connect(comp).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

export function setSound(on) {
  if (on) { init(); ctx.resume(); }
  audio.on = on;
  if (ctx) master.gain.setTargetAtTime(on ? .55 : 0, ctx.currentTime, .05);
  if (!on) stop();
  audio.onchange();
}

function voice(freq, t, len, vol, { type = 'sine', a = .008, cut = 3000, harm = 0, detune = 0 }) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = cut;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a);
  g.gain.exponentialRampToValueAtTime(.0004, t + len);
  f.connect(g).connect(bus);
  for (const [mult, v, dt] of [[1, 1, 0], ...(harm ? [[harm, .22, 0]] : []), ...(detune ? [[1, .7, detune]] : [])]) {
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = type; o.frequency.value = freq * mult; o.detune.value = dt; og.gain.value = v;
    o.connect(og).connect(f); o.start(t); o.stop(t + len + .05);
  }
}
function brush(t, vol, cut) {
  const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  s.buffer = noise; f.type = 'highpass'; f.frequency.value = cut;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0003, t + .13);
  s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * 3, .2);
}

const TONES = {
  keys: { type: 'triangle', cut: 1500, harm: 2, len: 2.2, vol: .1, pat: [0, 1.5, 2.5], drum: 1 },
  reed: { type: 'square', cut: 950, len: .5, vol: .055, a: .02, pat: [0, 1.5, 2, 3.5], drum: 1 },
  bell: { type: 'sine', cut: 4000, harm: 3, len: 3.6, vol: .12, pat: [0], arp: 1 },
  pluck: { type: 'triangle', cut: 2200, harm: 2, len: .9, vol: .11, arp: .5, drum: .6 },
  synth: { type: 'sawtooth', cut: 900, len: 1.1, vol: .06, detune: 11, arp: .5, drum: 1.3 },
  string: { type: 'sawtooth', cut: 1100, len: 3.6, vol: .045, a: .5, detune: 7, pat: [0], arp: 0 },
};

function playBar(r, n, t) {
  const b = 60 / r.bpm, T = TONES[r.tone], ch = r.chords[n % r.chords.length];
  voice(hz(r.root + ch[0] - 12), t, b * 2.2, .2, { type: 'sine', cut: 700, harm: 2 });
  voice(hz(r.root + ch[0] - 5), t + b * 2, b * 1.8, .14, { type: 'sine', cut: 700, harm: 2 });
  if (T.pat) for (const p of T.pat) for (const [i, c] of ch.entries()) voice(hz(r.root + c + (i ? 12 : 0)), t + p * b + i * .012, T.len, T.vol, T);
  if (T.arp) for (let p = 0, i = 0; p < 4; p += T.arp, i++) voice(hz(r.root + 12 + ch[(i * 3 + n) % ch.length]), t + p * b, T.len, T.vol, T);
  // 一小段隨機但在和弦內的旋律
  for (let p = .5; p < 4; p += 1) if (Math.random() < .4) voice(hz(r.root + 24 + ch[Math.random() * ch.length | 0]), t + p * b, 1.2, .05, { type: 'triangle', cut: 2600, harm: 2 });
  if (T.drum) for (let p = 0; p < 4; p++) { brush(t + p * b, .035 * T.drum, 5000); if (p % 2) brush(t + p * b, .06 * T.drum, 1800); brush(t + (p + .66) * b, .018 * T.drum, 7000); }
}

export function play(r) {
  if (!audio.on) setSound(true);
  stop(true);
  bus = ctx.createGain(); bus.connect(music);
  // 炒豆聲
  const c = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = c.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * .004 + (Math.random() < .00016 ? (Math.random() - .5) * .7 : 0);
  const s = ctx.createBufferSource(); s.buffer = c; s.loop = true; s.connect(bus); s.start(); bus.src = s;
  cur = r; bar = 0; nextAt = ctx.currentTime + .5; startedAt = ctx.currentTime;
  const tick = () => { while (nextAt < ctx.currentTime + .6) { playBar(cur, bar++, nextAt); nextAt += 240 / cur.bpm; } };
  tick(); timer = setInterval(tick, 200);
  audio.playing = r.id; audio.onchange();
}
export function stop(quiet) {
  clearInterval(timer);
  if (bus) { const b = bus; b.gain.setTargetAtTime(0, ctx.currentTime, .08); setTimeout(() => { b.src.stop(); b.disconnect(); }, 600); bus = null; }
  cur = null; audio.playing = null; wave.fill(128);
  if (!quiet) audio.onchange();
}
export const elapsed = () => cur ? ctx.currentTime - startedAt : 0;
export function readWave() { if (cur) analyser.getByteTimeDomainData(wave); return !!cur; }

// 唱片相撞：力道決定音量，音高取自目前這張唱片的調
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17];
export function hit(force, root = 50) {
  if (!audio.on || !ctx || ctx.currentTime - lastHit < .07) return;
  lastHit = ctx.currentTime;
  const old = bus; bus = music;
  voice(hz(root + 24 + SCALE[Math.random() * SCALE.length | 0]), ctx.currentTime, 1.6, Math.min(.2, .05 + force * .09), { type: 'sine', cut: 5000, harm: 2.76, a: .003 });
  bus = old;
}
