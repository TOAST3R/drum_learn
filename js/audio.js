const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const HOLD = 0.05;   // lo que baqueta y pelota se quedan sobre el parche desde que suena el golpe, en segundos

const Sound = {
  ctx: null, noise: null,
  init() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.3, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    this.ctx.resume();
    return this.ctx;
  },
  // Qué instante del audio se está oyendo en el momento ms (reloj de performance.now), contando lo que tarda en salir.
  heardAt(ms) {
    const c = this.ctx, o = c.getOutputTimestamp ? c.getOutputTimestamp() : {}, rough = c.currentTime - (c.outputLatency || 0) + (ms - performance.now()) / 1000;
    if (!(o.performanceTime > 0)) return rough;
    const t = o.contextTime + (ms - o.performanceTime) / 1000;
    return Math.abs(t - rough) < 0.5 ? t : rough;
  },
  // Cada reproducción usa su propio canal: al parar se desconecta y calla lo ya programado.
  bus() { const g = this.ctx.createGain(); g.connect(this.ctx.destination); return g; },
  env(bus, t, vol, len) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(bus);
    return g;
  },
  tone(bus, t, type, f0, f1, vol, len) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + len);
    o.connect(this.env(bus, t, vol, len));
    o.start(t); o.stop(t + len);
  },
  click(bus, t, strong) { this.tone(bus, t, 'square', strong ? 1900 : 1250, strong ? 1800 : 1200, strong ? 0.22 : 0.14, 0.035); },
  hit(bus, t, hand, accent) {
    const vol = accent ? 0.75 : 0.25;
    if (hand === 'K') return this.tone(bus, t, 'sine', 150, 42, accent ? 1 : 0.7, 0.24);
    this.tone(bus, t, 'triangle', hand === 'R' ? 230 : 190, hand === 'R' ? 170 : 140, vol * 0.7, 0.09);
    const n = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter();
    n.buffer = this.noise;
    f.type = 'highpass'; f.frequency.value = hand === 'R' ? 1900 : 1300;
    n.connect(f); f.connect(this.env(bus, t, vol, accent ? 0.15 : 0.09));
    n.start(t); n.stop(t + 0.2);
  },
};

// Devuelve una función que, llamada en cada toque, da el tempo medio (o null).
function tapper() {
  let taps = [];
  return () => {
    const now = performance.now();
    if (taps.length && now - taps[taps.length - 1] > 2000) taps = [];
    taps.push(now);
    taps = taps.slice(-8);
    return taps.length < 3 ? null : 60000 * (taps.length - 1) / (now - taps[0]);
  };
}

function libraryItem({ name, detail, active, onPick, onDelete }) {
  const row = document.createElement('div'); row.className = 'item';
  const b = document.createElement('button'); b.className = 'pick';
  b.setAttribute('aria-pressed', active);
  const s = document.createElement('span'); s.textContent = name;
  const d = document.createElement('small'); d.textContent = detail;
  b.append(s, d); b.onclick = onPick; row.append(b);
  if (onDelete) {
    const x = document.createElement('button'); x.className = 'del';
    x.textContent = 'Borrar'; x.setAttribute('aria-label', 'Borrar ' + name);
    x.onclick = onDelete; row.append(x);
  }
  return row;
}
