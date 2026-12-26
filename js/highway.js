// La pista: las notas vienen del batería hacia tus tambores. Cada una es una pelota que toca el parche justo en el golpe y rebota.
const Highway = (() => {
  const INK = '#1c2333', LANE = '#2b3553', BLUE = '#2f7bf0', BRASS = '#f2b92c', RAY = '#f8cb50', WHITE = '#fff';
  const COLOR = { R: BLUE, L: WHITE, K: BRASS };
  // Verde y rojo solo significan acierto y fallo; las manos van en azul y blanco.
  const WORD = { ok: '✓ Clavado', early: 'Pronto', late: 'Tarde', miss: '✕ Fallo', extra: '✕ De más' };
  const TINT = { ok: '#3ddc7f', early: '#ffb13d', late: '#ffb13d', miss: '#ff5a4a', extra: '#ff5a4a' };
  const DEPTH = 2.4;   // cuánto se encoge la pista hacia el fondo
  const cv = $('road'), g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const cond = getComputedStyle(document.documentElement).getPropertyValue('--cond');
  let w, h, cx, top, strike, vanish, half, small;   // medidas de la escena
  let balls = [], words = {}, dip = { R: -9, L: -9, K: -9 }, rays = 0, raysTo = 0, last = 0, odd = false;

  function measure() {
    const dpr = Math.min(2, devicePixelRatio || 1), d = $('drummer');
    w = cv.clientWidth; h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    small = w < 700; cx = w / 2; half = small ? w * 0.42 : Math.min(w * 0.31, 310);
    top = d.offsetTop + d.offsetHeight * 1.02; strike = h - half * 0.34;
    const far = 1 / (1 + DEPTH);
    vanish = (top - far * strike) / (1 - far);
  }
  // d: 0 en el parche, 1 al fondo. x: de -1 a 1 a lo ancho de la pista.
  const at = (x, d) => { const s = 1 / (1 + DEPTH * d); return { x: cx + x * half * s, y: vanish + (strike - vanish) * s, s }; };
  const lane = hand => hand === 'R' ? 0.5 : -0.5;
  const ease = v => 1 - (1 - v) ** 3;

  function text(str, x, y, size, fill, line) {
    g.font = `800 ${size}px ${cond}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (line) { g.strokeStyle = line; g.lineWidth = size * 0.22; g.strokeText(str, x, y); }
    g.fillStyle = fill; g.fillText(str, x, y + size * 0.04);
  }
  function quad(x1, x2, d1, d2, fill) {
    const a = at(x1, d1), b = at(x2, d1), c = at(x2, d2), e = at(x1, d2);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(e.x, e.y); g.closePath();
    g.fillStyle = fill; g.fill();
  }
  const radius = accent => half * (accent ? 0.215 : 0.165);

  function ball(x, y, r, hand, accent, spin = 0, squash = 1) {
    g.save(); g.translate(x, y); g.rotate(spin); g.scale(2 - squash, squash);
    if (accent) {   // los acentos llevan una corona de picos
      g.beginPath();
      for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, q = r * (i % 2 ? 1.02 : 1.3); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
      g.closePath(); g.fillStyle = BRASS; g.fill();
    }
    g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = COLOR[hand]; g.fill();
    g.lineWidth = Math.max(1.5, r * 0.09); g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.76, 3.5, 4.4); g.strokeStyle = hand === 'L' ? '#c9d0db' : '#b9d3ff'; g.lineWidth = r * 0.13; g.lineCap = 'round'; g.stroke();
    if (r > 7) text(hand, 0, 0, r * 1.15, hand === 'L' ? INK : WHITE);
    g.restore();
  }

  function backdrop() {
    g.fillStyle = BRASS; g.fillRect(0, 0, w, h);
    const y = top - 60, R = w + h;
    g.fillStyle = RAY;
    for (let i = 0; i < 12; i++) {
      const a = rays + i * Math.PI / 6;
      g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + Math.cos(a) * R, y + Math.sin(a) * R); g.lineTo(cx + Math.cos(a + 0.26) * R, y + Math.sin(a + 0.26) * R); g.fill();
    }
  }
  function road(notes, now, lead, t) {
    const near = -0.2;
    quad(-1.05, 1.05, 1, near, INK);
    const glow = Math.max(0, 1 - (t - dip.K) / 0.25);
    for (const x of [-0.5, 0.5]) quad(x - 0.4, x + 0.4, 1, near, LANE);
    const verdict = tint('K', t);
    if (verdict) { g.globalAlpha = verdict.a * 0.6; quad(-1.05, 1.05, 1, near, verdict.c); g.globalAlpha = 1; }
    else if (glow) { g.globalAlpha = glow * 0.55; quad(-1.05, 1.05, 1, near, BRASS); g.globalAlpha = 1; }
    for (const n of notes) {
      const d = (n.t - now) / lead;
      if (!n.beat || d > 1 || d < near) continue;
      const fat = n.beat === 2 ? 0.012 : 0.005;
      quad(-1.05, 1.05, d + fat, d - fat, n.beat === 2 ? '#aeb8cc' : '#5d6a8a');
    }
  }
  // Color del último resultado de esa mano, que se apaga en un momento
  function tint(hand, t) {
    const o = words[hand], a = o ? (t - o.t) / 0.4 : 1;
    return a < 1 ? { c: TINT[o.grade], a: 1 - a * a } : null;
  }
  function drum(hand, t) {
    const age = t - dip[hand], push = age < 0.3 ? Math.sin((1 - age / 0.3) * Math.PI / 2) : 0;
    const c = at(lane(hand), 0), rx = half * 0.43, ry = rx * 0.34, y = c.y + push * 7, deep = half * 0.4;
    g.lineWidth = 4; g.strokeStyle = INK;
    g.beginPath(); g.ellipse(c.x, y + deep, rx, ry, 0, 0, Math.PI); g.lineTo(c.x - rx, y); g.lineTo(c.x + rx, y); g.closePath();
    g.fillStyle = COLOR[hand]; g.fill(); g.stroke();
    g.beginPath(); g.ellipse(c.x, y, rx, ry, 0, 0, 7); g.fillStyle = INK; g.fill();
    g.beginPath(); g.ellipse(c.x, y, rx * 0.93, ry * 0.88, 0, 0, 7); g.fillStyle = '#f4f6fa'; g.fill();
    const verdict = tint(hand, t);
    if (verdict) { g.globalAlpha = verdict.a; g.fillStyle = verdict.c; g.fill(); g.globalAlpha = 1; }
    if (age < 0.45) {   // ondas en el parche
      const v = ease(age / 0.45);
      g.globalAlpha = 1 - v; g.strokeStyle = verdict || hand === 'L' ? INK : BLUE; g.lineWidth = 7 * (1 - v) + 1;
      g.beginPath(); g.ellipse(c.x, y, rx * 0.9 * v, ry * 0.85 * v, 0, 0, 7); g.stroke(); g.globalAlpha = 1;
    } else {
      g.strokeStyle = '#c9d0db'; g.lineWidth = 2; g.beginPath(); g.ellipse(c.x, y, rx * 0.45, ry * 0.42, 0, 0, 7); g.stroke();
    }
  }
  function kickBar(d, dead) {
    const a = at(-1, d), b = at(1, d), th = half * 0.13 * a.s;
    g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x + th, a.y); g.lineTo(b.x - th, b.y);
    g.strokeStyle = INK; g.lineWidth = th + 6 * a.s; g.stroke(); g.strokeStyle = dead ? '#7d879c' : BRASS; g.lineWidth = th; g.stroke();
    g.beginPath(); g.arc(cx, a.y, th * 1.05, 0, 7); g.fillStyle = dead ? '#7d879c' : BRASS; g.fill(); g.lineWidth = 3 * a.s; g.strokeStyle = INK; g.stroke();
    if (th > 6) text('K', cx, a.y, th * 1.35, INK);
  }

  function launch(n, d, t) {
    if (n.hand === 'K' || calm.matches) return;
    const p = at(lane(n.hand), Math.max(0, d)), side = n.hand === 'R' ? 1 : -1, k = half / 300;
    balls.push({ n, t, x: p.x, y: p.y - radius(n.accent) * p.s, r: radius(n.accent) * p.s, vx: side * (330 + Math.random() * 190) * k, vy: -(n.accent ? 900 : 640) * k, side });
  }

  function draw(s, t) {
    measure();
    const { now, lead, notes } = s;
    // Golpes y pulsos que acaban de pasar
    for (const n of notes) {
      if (s.idle) break;
      if (n.beat && !n.ticked && n.t <= now) { n.ticked = true; raysTo += Math.PI / 24 * n.beat; }
      if (n.struck || n.hand === '-') continue;
      const fresh = now - n.t < 0.5;
      if (s.challenge) { if (n.grade && n.grade !== 'miss') { n.struck = true; if (fresh) { dip[n.hand] = t; launch(n, (n.t - now) / lead, t); } } continue; }
      // Sin reto: toca el parche justo cuando suena, se aplasta un instante y sale rebotada.
      if (!n.landed && n.t <= now) { n.landed = true; if (fresh) dip[n.hand] = t; }
      if (n.t + (n.hand === 'K' ? 0 : HOLD) <= now) { n.struck = true; if (fresh) launch(n, 0, t); }
    }
    if (!calm.matches) rays += (raysTo - rays) * 0.16;
    backdrop();
    g.save();
    const thump = t - dip.K;
    if (thump < 0.16 && !calm.matches) g.translate(0, 5 * (1 - thump / 0.16));
    road(notes, now, lead, t);

    if (s.count) {
      const p = at(0, 0.3), age = Math.min(1, (now - s.count.t) / 0.25);
      text(s.count.n, p.x, p.y, half * (0.75 - 0.2 * ease(Math.max(0, age))), WHITE);
    }
    const flying = [], resting = [];
    for (const n of notes) {
      if (n.struck || n.hand === '-') continue;
      const d = (n.t - now) / lead;
      if (d <= 1) (d < 0.1 && n.hand !== 'K' ? resting : flying).unshift(n);
    }
    const put = n => {
      let d = (n.t - now) / lead;
      const over = now - n.t, dead = n.grade === 'miss';
      if (n.hand === 'K') { if (over < 0.4) { g.globalAlpha = dead ? 0.4 : 1; kickBar(Math.max(0, d), dead); g.globalAlpha = 1; } return; }
      const p = at(lane(n.hand), Math.max(0, d)), r = radius(n.accent) * p.s;
      // En un reto espera sobre el parche hasta saber si la has tocado; si no, se desinfla.
      if (d <= 0) { if (over < 0.6) { g.globalAlpha = dead ? Math.max(0, 1 - over / 0.6) : 1; const q = dead ? 0.45 : 0.72; ball(p.x, p.y - r * q, r, n.hand, n.accent, 0, q); g.globalAlpha = 1; } return; }
      const bob = s.idle && !calm.matches ? Math.sin(t * 2.4 + n.step * 0.8) * 7 * p.s : 0;
      // Al llegar salta por encima del borde y cae en el parche justo a tiempo.
      const hop = s.idle || d > 0.22 ? 0 : Math.sin(Math.PI * (1 - d / 0.22)) * half * 0.2;
      if (d >= 0.1) { g.globalAlpha = 0.4 * Math.min(1, (1 - d) * 8); g.fillStyle = '#0d1220'; g.beginPath(); g.ellipse(p.x, p.y, r * 0.95, r * 0.34, 0, 0, 7); g.fill(); }
      g.globalAlpha = Math.min(1, (1 - d) * 8); ball(p.x, p.y - r - bob - hop, r, n.hand, n.accent); g.globalAlpha = 1;
    };
    flying.forEach(put);
    drum('L', t); drum('R', t);
    resting.forEach(put);

    balls = balls.filter(b => t - b.t < 0.9);
    for (const b of balls) {
      const a = t - b.t;
      g.globalAlpha = Math.min(1, (0.9 - a) * 4);
      ball(b.x + b.vx * a, b.y + b.vy * a + 1100 * a * a * half / 300, b.r, b.n.hand, b.n.accent, b.side * a * 9);
    }
    g.globalAlpha = 1;
    for (const hand in words) {
      const o = words[hand], a = t - o.t;
      if (a > 0.7) continue;
      const pop = calm.matches ? 1 : 1 + 0.2 * Math.max(0, 1 - a / 0.12), x = hand === 'K' || hand === 'X' ? cx : small ? cx + lane(hand) * half : cx + (hand === 'R' ? 1 : -1) * (half + (w / 2 - half) / 2);
      g.globalAlpha = Math.min(1, (0.7 - a) * 5);
      text(WORD[o.grade], x, hand === 'X' ? strike - half * 0.62 : hand === 'K' || small ? strike - half * 0.5 : strike - 40, (small ? 22 : 27) * pop, TINT[o.grade], INK);
    }
    g.globalAlpha = 1;
    if (s.accuracy !== null && s.accuracy !== undefined) {   // porcentaje en vivo
      const x = small ? 48 : (w / 2 - half) * 0.45, y = small ? top + 26 : strike - 190, v = s.accuracy;
      text(`${v}%`, x, y, small ? 36 : 68, v >= 90 ? '#0b7a3b' : v >= 70 ? INK : '#c02216', WHITE);
      if (s.streak >= 5) text(`${s.streak} seguidos`, x, y + (small ? 28 : 52), small ? 15 : 21, INK);
    }
    g.restore();
  }

  function loop(ms) {
    requestAnimationFrame(loop);
    if ($('exercises').hidden) return;
    const s = Practice.scene();
    if (s.idle) Drummer.rest(); else Drummer.follow(s.notes, s.now);
    odd = !odd;
    if (s.idle && odd && !balls.length) return;   // en reposo basta la mitad de fotogramas
    draw(s, ms / 1000); last = ms / 1000;
  }
  function grade(n, value) { words[n.hand] = { grade: value, t: last }; }
  const extra = () => { words.X = { grade: 'extra', t: last }; };
  return { begin: () => requestAnimationFrame(loop), grade, extra };
})();
