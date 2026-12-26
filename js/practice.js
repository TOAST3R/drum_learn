const Practice = (() => {
  const KEY = 'baquetas';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const custom = saved.custom || [];
  const prefs = saved.prefs || {};   // por ejercicio: { bpm, sub, acc }
  let ex, bpm, sub, acc, cells = [], run = null;

  const all = () => [...EXERCISES, ...custom];
  const store = () => {
    prefs[ex.id] = { bpm, sub, acc };
    localStorage.setItem(KEY, JSON.stringify({ custom, prefs, last: ex.id }));
  };
  const hands = () => $('swap').checked ? ex.p.replace(/[RL]/g, c => c === 'R' ? 'L' : 'R') : ex.p;

  function select(e) {
    stop();
    ex = e;
    const p = prefs[e.id] || {};
    bpm = p.bpm || 70; sub = p.sub || e.sub; acc = p.acc || [...e.acc];
    render(); store();
  }

  function showTempo() { $('bpm').value = $('bpmRange').value = bpm; }

  function setBpm(v) {
    if (run && run.ch) return showTempo();   // en un reto la velocidad es fija
    if (!Number.isFinite(v)) return showTempo();
    bpm = clamp(Math.round(v), 30, 260);
    showTempo(); store();
  }

  const gcd = (a, b) => b ? gcd(b, a % b) : a;

  function drawPattern() {
    const p = hands(), n = p.length;
    // Se repite hasta completar pulsos enteros, si cabe.
    let len = n * sub / gcd(n, sub);
    if (len > 32) len = n;
    while (len < 8) len *= 2;
    const max = innerWidth <= 820 ? 8 : 16;
    let cols = len;
    if (len > max) cols = sub <= max ? Math.floor(max / sub) * sub : max;
    const box = $('pattern');
    box.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`;
    box.style.setProperty('--lanes', p.includes('K') ? 3 : 2);
    cells = Array.from({ length: len }, (_, i) => {
      const h = p[i % n], b = document.createElement('button'), on = acc.includes(i % n);
      b.className = 'stroke' + (on ? ' accent' : '') + (i % sub ? '' : ' beat');
      b.dataset.h = h;
      b.style.setProperty('--row', { R: 0, L: 1, K: 2, '-': 0.5 }[h]);
      const c = document.createElement('b'); c.textContent = h === '-' ? '–' : h; b.append(c);
      if (h === '-') b.disabled = true;
      b.setAttribute('aria-label', `${{ R: 'Derecha', L: 'Izquierda', K: 'Bombo', '-': 'Silencio' }[h]}${on ? ', acentuado' : ''}`);
      b.onclick = () => {
        acc = on ? acc.filter(x => x !== i % n) : [...acc, i % n];
        store(); drawPattern(); cells[i].focus();
      };
      return b;
    });
    box.replaceChildren(...cells);
  }

  function render() {
    $('exName').textContent = ex.name;
    Challenge.select(ex);
    showTempo();
    $('subs').replaceChildren(...[1, 2, 3, 4, 6, 8].map(s => {
      const b = document.createElement('button');
      b.textContent = s; b.setAttribute('aria-pressed', s === sub);
      b.onclick = () => { if (run && run.ch) stop(); sub = s; store(); render(); if (run) { stop(); start(); } $('subs').querySelector('[aria-pressed=true]').focus(); };
      return b;
    }));
    drawPattern();
    $('exList').replaceChildren(...all().map(e => libraryItem({
      name: e.name, detail: [e.p, Challenge.medal(e.id)].filter(Boolean).join(' · '), active: e === ex, onPick: () => select(e),
      onDelete: custom.includes(e) && (() => {
        if (!confirm(`¿Borrar "${e.name}"?`)) return;
        custom.splice(custom.indexOf(e), 1); delete prefs[e.id];
        if (e === ex) select(EXERCISES[0]); else { store(); render(); }
      }),
    })));
  }

  // ch: reto en marcha { bpm, sub, steps, note, update, finish, cancel }, o nada en práctica libre.
  function start(ch) {
    Challenge.stopCalibration();
    const ctx = Sound.init(), back = { bpm, sub };
    if (ch) { bpm = ch.bpm; sub = ch.sub; render(); }
    clearMarks();
    const r = run = { ch, back, end: Infinity, bus: Sound.bus(), next: ctx.currentTime + 0.12, step: 0, count: 4, queue: [], timer: 0, raf: 0 };
    const tick = () => {
      // Si el equipo se duerme, retomar sin soltar de golpe todo lo atrasado.
      if (r.next < ctx.currentTime - 0.3) {
        if (ch && r.step < ch.steps) return stop();
        r.next = ctx.currentTime + 0.05;
      }
      if (ch) {
        ch.update(ctx.currentTime);
        if (r.step >= ch.steps) {
          if (ctx.currentTime > r.end) { r.ch = null; stop(); restore(r); ch.finish(); }
          return;
        }
      }
      while (r.next < ctx.currentTime + 0.15 && !(ch && r.step >= ch.steps)) {
        if (r.count) {
          Sound.click(r.bus, r.next, r.count === 4);
          r.queue.push({ t: r.next, beat: 4 - r.count, cell: -1 });
          r.count--; r.next += 60 / bpm;
          continue;
        }
        const barLen = sub * 4, inBar = r.step % barLen;
        if (r.step && !inBar && !ch && $('ladder').checked) {
          const every = Math.max(1, +$('ladBars').value || 4), top = clamp(+$('ladMax').value || 140, 30, 260);
          if ((r.step / barLen) % every === 0 && bpm < top) setBpm(Math.min(top, bpm + Math.max(1, +$('ladStep').value || 5)));
        }
        const p = hands(), i = r.step % p.length, onBeat = inBar % sub === 0;
        if (onBeat && (ch || $('sndClick').checked)) Sound.click(r.bus, r.next, inBar === 0);
        if (p[i] !== '-' && !ch && $('sndHits').checked) Sound.hit(r.bus, r.next, p[i], acc.includes(i));
        r.queue.push({ t: r.next, beat: Math.floor(inBar / sub), onBeat, cell: r.step % cells.length });
        if (ch && p[i] !== '-') ch.note({ t: r.next, hand: p[i], accent: acc.includes(i), beat: Math.floor(inBar / sub), cell: r.step % cells.length });
        r.step++; r.next += 60 / bpm / sub;
        if (ch && r.step >= ch.steps) r.end = r.next + 0.4;
      }
    };
    const paint = () => {
      const now = ctx.currentTime - (ctx.outputLatency || 0);
      let hit;
      while (r.queue.length && r.queue[0].t <= now) hit = r.queue.shift();
      if (hit) {
        const p = hands(), i = hit.cell % p.length;
        Drummer.hit(p[i], acc.includes(i), hit.cell < 0 || hit.onBeat);   // en la entrada solo mueve la cabeza
        cells.forEach((c, i) => c.classList.toggle('now', i === hit.cell));
        [...$('beats').children].forEach((b, i) => b.classList.toggle('on', i === hit.beat));
      }
      r.raf = requestAnimationFrame(paint);
    };
    r.timer = setInterval(tick, 25); tick(); paint();
    $('exPlay').textContent = 'Parar';
    Drummer.mood('play');
  }

  function stop() {
    Challenge.stopCalibration();
    if (!run) return;
    const r = run;
    clearInterval(r.timer); cancelAnimationFrame(r.raf); r.bus.disconnect(); run = null;
    document.querySelectorAll('.stroke.now,.beats .on').forEach(e => e.classList.remove('now', 'on'));
    $('exPlay').textContent = 'Empezar';
    Drummer.mood('idle');
    if (r.ch) { restore(r); r.ch.cancel(); }
  }
  function restore(r) { ({ bpm, sub } = r.back); render(); }
  function clearMarks() { cells.forEach(c => delete c.dataset.grade); }
  function mark(i, grade) { if (cells[i]) cells[i].dataset.grade = grade; }
  const toggle = () => run ? stop() : start(null);
  const nudge = d => setBpm(bpm + d);

  $('exPlay').onclick = toggle;
  $('bpmDown').onclick = () => nudge(-5);
  $('bpmUp').onclick = () => nudge(5);
  $('bpm').onchange = e => setBpm(e.target.value === '' ? NaN : +e.target.value);
  $('bpmRange').oninput = e => setBpm(+e.target.value);
  const tap = tapper();
  $('exTap').onclick = () => { const v = tap(); if (v) setBpm(v); };
  $('swap').onchange = drawPattern;
  addEventListener('resize', () => drawPattern());
  $('customForm').onsubmit = e => {
    e.preventDefault();
    const p = $('customPat').value.toUpperCase().replace(/\s/g, '');
    const bad = !/^[RLK-]+$/.test(p) || !/[RLK]/.test(p);
    $('customErr').textContent = bad ? 'Usa solo R, L, K y guiones, con al menos un golpe. Por ejemplo: LLRR.' : '';
    if (bad) return;
    const n = { id: 'c' + Date.now(), name: $('customName').value.trim() || p, p, acc: [], sub: p.length % 3 === 0 && p.length % 4 ? 3 : 4 };
    custom.push(n); e.target.reset(); select(n);
  };

  select(all().find(e => e.id === saved.last) || EXERCISES[0]);
  return { toggle, stop, nudge, start, mark, refresh: render, playing: () => !!run };
})();
