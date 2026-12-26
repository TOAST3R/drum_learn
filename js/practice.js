const Practice = (() => {
  const KEY = 'baquetas';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const custom = saved.custom || [];
  const prefs = saved.prefs || {};   // por ejercicio: { bpm, sub, acc }
  let sync = Number.isFinite(saved.sync) ? saved.sync : 0;   // ajuste de la imagen en ms: positivo, antes
  let ex, bpm, sub, acc, cells = [], run = null;

  const all = () => [...EXERCISES, ...custom];
  const store = () => {
    prefs[ex.id] = { bpm, sub, acc };
    localStorage.setItem(KEY, JSON.stringify({ custom, prefs, last: ex.id, sync }));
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

  // Las letras bajo la pista: enseñan la secuencia entera y sirven para poner acentos.
  function drawPattern() {
    const p = hands(), n = p.length;
    // Se repite hasta completar pulsos enteros, si cabe.
    let len = n * sub / gcd(n, sub);
    if (len > 32) len = n;
    while (len < 8) len *= 2;
    cells = Array.from({ length: len }, (_, i) => {
      const h = p[i % n], b = document.createElement('button'), on = acc.includes(i % n);
      b.className = 'stroke' + (on ? ' accent' : '') + (i % sub ? '' : ' beat');
      b.dataset.h = h;
      b.textContent = h === '-' ? '–' : h;
      if (h === '-') b.disabled = true;
      b.setAttribute('aria-label', `${{ R: 'Derecha', L: 'Izquierda', K: 'Bombo', '-': 'Silencio' }[h]}${on ? ', acentuado' : ''}`);
      b.onclick = () => {
        acc = on ? acc.filter(x => x !== i % n) : [...acc, i % n];
        store(); drawPattern(); cells[i].focus();
      };
      return b;
    });
    $('pattern').replaceChildren(...cells);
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
    const r = run = { ch, shown: [], streak: 0, lit: null, back, end: Infinity, bus: Sound.bus(), next: ctx.currentTime + 0.12, step: 0, count: 4, queue: [], timer: 0, raf: 0 };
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
        r.shown.push(visual(r.step, r.next));
        r.queue.push({ t: r.next, beat: Math.floor(inBar / sub), onBeat, cell: r.step % cells.length });
        if (ch && p[i] !== '-') ch.note({ t: r.next, hand: p[i], accent: acc.includes(i), beat: Math.floor(inBar / sub), step: r.step });
        r.step++; r.next += 60 / bpm / sub;
        if (ch && r.step >= ch.steps) r.end = r.next + 0.4;
      }
    };
    const paint = () => {
      const now = seen();
      let hit;
      while (r.queue.length && r.queue[0].t <= now) hit = r.queue.shift();
      if (hit) {
        const p = hands(), i = hit.cell % p.length;
        r.lit = hit.cell < 0 ? { n: hit.beat + 1, t: hit.t } : null;
        Drummer.hit(p[i], hit.cell < 0 || hit.onBeat);   // en la entrada solo mueve la cabeza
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
  function mark(step, grade) {
    const n = run && run.shown.find(x => x.step === step);
    if (!n) return;
    n.grade = grade; run.streak = grade === 'miss' ? 0 : run.streak + 1;
    Highway.grade(n, grade);
  }

  // --- Lo que se ve en la pista ---
  // Momento que hay que dibujar para que se vea a la vez que se oye: la pantalla tarda un par de fotogramas en enseñarlo.
  // Usa la hora del fotograma, igual para todo lo que se dibuja en él: baquetas, pelotas y letras.
  const seen = () => Sound.heardAt(document.timeline.currentTime) + 0.04 + sync / 1000;
  function visual(step, t) {
    const p = hands(), i = step % p.length;
    return { step, t, hand: p[i], accent: acc.includes(i), beat: step % sub ? 0 : step % (sub * 4) ? 1 : 2 };
  }
  function scene() {
    const dt = 60 / bpm / sub, lead = clamp(12 * dt, 1.4, 3.2), notes = [], r = run;
    if (!r) {   // en reposo, el principio del ejercicio esperando sobre la pista
      for (let i = 0; i * dt < lead * 0.85; i++) notes.push(visual(i, lead * 0.15 + i * dt));
      return { idle: true, now: 0, lead, notes };
    }
    const now = seen(), first = r.next + r.count * 60 / bpm;
    r.shown = r.shown.filter(n => n.t > now - 1);
    notes.push(...r.shown);
    // Lo que aún no se ha programado se calcula con el tempo actual.
    for (let i = r.step; ; i++) {
      const t = first + (i - r.step) * dt;
      if (t > now + lead || (r.ch && i >= r.ch.steps)) break;
      notes.push(visual(i, t));
    }
    return { now, lead, notes, challenge: !!r.ch, streak: r.streak, count: r.lit };
  }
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
  const showSync = () => { $('syncOut').textContent = sync ? `${Math.abs(sync)} ms ${sync > 0 ? 'antes' : 'después'}` : 'Sin ajuste'; };
  $('sync').value = sync; showSync();
  $('sync').oninput = e => { sync = +e.target.value; showSync(); store(); };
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
  return { toggle, stop, nudge, start, mark, scene, refresh: render, playing: () => !!run };
})();
