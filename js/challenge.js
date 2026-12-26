// Retos: escucha la batería por MIDI o micrófono, compara cada golpe con su momento exacto y da medallas.
const Challenge = (() => {
  const KEY = 'baquetas-retos', BARS = 8, PASS = 90, NAMES = ['Bronce', 'Plata', 'Oro'];
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const medal = id => Profile.medals()[id] || 0;   // 1 bronce, 2 plata, 3 oro
  // Retardo del equipo en segundos: es distinto por USB y por micrófono.
  const offsets = saved.offsets || (Number.isFinite(saved.offset) ? { midi: saved.offset } : {});
  let source = saved.source === 'mic' ? 'mic' : 'midi', sens = Number.isFinite(saved.sens) ? saved.sens : 50, busy = false;
  let ex = null, access = null, game = null, calib = null, lastHit = '';

  const store = () => localStorage.setItem(KEY, JSON.stringify({ offsets, source, sens }));
  const goals = e => e.goals || [60, 90, 120];
  const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  const inputs = () => access ? [...access.inputs.values()].filter(i => i.state === 'connected') : [];
  const connected = () => source === 'mic' ? Mic.active() : inputs().length > 0;
  const offset = () => offsets[source] || 0;
  const say = (title, text = '') => { $('chTitle').textContent = title; $('chText').textContent = text; };

  // --- Batería ---
  async function connect() {
    if (source === 'midi') return connectMidi();
    if (Mic.active()) { Practice.stop(); Mic.stop(); return render(); }
    if (!navigator.mediaDevices || !window.AudioWorkletNode) return say('Este navegador no puede usar el micrófono', 'Abre Baquetas en Chrome o Edge.');
    busy = true; render();
    try {
      await Mic.start((t, vel) => { lastHit = `Último golpe: fuerza ${vel}.`; hit(t, null, vel); }, () => { Practice.stop(); render(); });
      if (source !== 'mic') Mic.stop(); else say('');
    } catch (e) {
      say(e.name === 'NotAllowedError' ? 'Falta el permiso para usar el micrófono' : 'No se ha podido abrir el micrófono',
        e.name === 'NotAllowedError' ? 'Permite el micrófono en los ajustes del sitio y vuelve a activarlo.' : 'Comprueba que está conectado y que ningún otro programa lo tiene ocupado.');
    }
    busy = false; render();
  }
  function setSource(s) {
    if (s === source) return;
    Practice.stop(); Mic.stop();
    source = s; lastHit = ''; store(); say(''); render();
  }
  async function connectMidi() {
    if (!navigator.requestMIDIAccess) return say('Este navegador no puede leer la batería', 'Abre Baquetas en Chrome o Edge.');
    try { access = await navigator.requestMIDIAccess(); }
    catch { return say('Falta el permiso para leer la batería', 'Permite los dispositivos MIDI en los ajustes del sitio y vuelve a conectar.'); }
    access.onstatechange = bind;
    bind();
  }
  function bind() {
    for (const i of access.inputs.values()) i.onmidimessage = onMidi;
    render();
  }
  const recent = {};
  function onMidi(e) {
    if (source !== 'midi') return;
    const [status, note, vel] = e.data;
    // 44 es el pedal del charles. Por debajo de 8 suele ser la vibración de otro pad.
    if ((status & 0xf0) !== 0x90 || vel < 8 || note === 44) return;
    if (e.timeStamp - recent[note] < 25) return;   // rebote del mismo pad
    recent[note] = e.timeStamp;
    const kick = note === 35 || note === 36;
    lastHit = `Último golpe: ${kick ? 'bombo' : 'manos'} (nota ${note}, fuerza ${vel}).`;
    if (Sound.ctx) hit(Sound.heardAt(e.timeStamp), kick, vel); else showStatus();
  }
  // kick: true bombo, false manos, null si no se sabe (micrófono).
  function hit(t, kick, vel) {
    showStatus();
    if (!calib) Profile.heard();
    if (calib) calib.hits.push(t);
    else if (game) judge(t - offset(), kick, vel);
  }
  // --- Reto ---
  // Con notas muy rápidas el margen se estrecha para no confundir un golpe con el siguiente.
  const newGame = (e, level, step) => ({ ex: e, level, notes: [], extra: 0, near: Math.min(0.08, step * 0.45), good: Math.min(0.03, step * 0.3) });
  function begin(level) {
    Practice.stop();
    const bpm = goals(ex)[level], step = 60 / bpm / ex.sub;
    say(`${NAMES[level]}: ${BARS} compases a ${bpm} ppm`, 'Cuatro golpes de entrada y empiezas.');
    game = newGame(ex, level, step);
    Practice.start({ bpm, sub: ex.sub, steps: BARS * 4 * ex.sub, note, update, finish, cancel });
  }
  const note = n => game.notes.push(n);
  const mark = (n, grade) => { n.grade = grade; Practice.mark(n.step, grade); Drummer.mood(grade === 'ok' ? 'good' : grade === 'miss' ? 'ouch' : 'play'); };

  function judge(t, kick, vel) {
    let best = null;
    for (const n of game.notes) {
      if (n.grade || (kick !== null && (n.hand === 'K') !== kick) || Math.abs(t - n.t) > game.near) continue;
      if (!best || Math.abs(t - n.t) < Math.abs(t - best.t)) best = n;
    }
    // Lo que se toque durante los golpes de entrada no cuenta.
    if (!best) { if (game.notes.length && t > game.notes[0].t - game.near) { game.extra++; Highway.extra(); } return; }
    best.dev = t - best.t; best.vel = vel;
    mark(best, Math.abs(best.dev) <= game.good ? 'ok' : best.dev < 0 ? 'early' : 'late');
  }
  function update(now) {
    // Se espera más que el margen: si la página da un tirón, el golpe se lee tarde aunque se tocara a tiempo.
    const limit = now - game.near - Math.max(0, offset()) - 0.25;
    for (const n of game.notes) if (!n.grade && n.t < limit) mark(n, 'miss');
  }
  function cancel() { game = null; say('Reto cancelado'); }

  // Clavado vale 1, pronto o tarde medio, y cada golpe de más resta medio.
  function score(g) {
    const n = { ok: 0, early: 0, late: 0, miss: 0, extra: g.extra };
    let total = 0;
    for (const x of g.notes) if (x.grade) { n[x.grade]++; total++; }
    return { n, total, pct: Math.max(0, Math.floor(100 * (n.ok + (n.early + n.late) / 2 - n.extra / 2) / (total || 1))) };
  }
  function accuracy() { const s = game && score(game); return s && s.total >= 4 ? s.pct : null; }
  function tally(g) {
    for (const n of g.notes) if (!n.grade) n.grade = 'miss';
    const { n, pct } = score(g);
    return { pct, n, tip: advice(g, n.miss) };
  }
  function finish() {
    const g = game; game = null;
    const res = tally(g), won = res.pct >= PASS, medalName = NAMES[g.level].toLowerCase(), xp = Profile.challenge(g.ex.id, g.level, res.pct, won);
    Drummer.mood(won ? 'win' : 'lose');
    const title = won ? `${res.pct} %: medalla de ${medalName}` : `${res.pct} %: necesitas un ${PASS} %`;
    say(title, res.tip);
    if (won) Practice.refresh(); else render();
    Series.panel({ res, xp, text: won ? `¡Medalla de ${medalName}! ${res.tip}` : `Para la medalla de ${medalName} necesitas un ${PASS} %. ${res.tip}`, again: () => begin(g.level) });
  }
  // Puntúa una serie normal, sin medalla. Devuelve null si la app no puede oírte todavía.
  function listen(e, bpm, sub) {
    stopCalibration();
    if (!connected() || !Number.isFinite(offsets[source])) return null;
    say('');
    const g = game = newGame(e, null, 60 / bpm / sub);
    return { note, update, mute: source === 'mic', cancel: () => { game = null; }, finish: () => { game = null; return tally(g); } };
  }
  function advice(g, miss) {
    const hit = g.notes.filter(n => n.dev !== undefined), total = g.notes.length;
    if (!hit.length) return 'No ha llegado ningún golpe a tiempo. Comprueba que "Último golpe" cambia al tocar y ajusta el retardo.';
    if (miss > total * 0.15) return 'Se te escapan golpes: practícalo libre, más lento, y vuelve.';
    if (g.extra > total * 0.1) return 'Hay golpes de más: controla el rebote de la baqueta.';
    const ms = Math.round(mean(hit.map(n => n.dev)) * 1000), side = v => v < 0 ? 'adelantas' : 'atrasas';
    if (Math.abs(ms) >= 10) return `Te ${side(ms)} unos ${Math.abs(ms)} ms de media.`;
    const beats = [0, 1, 2, 3].map(b => mean(hit.filter(n => n.beat === b).map(n => n.dev)) * 1000);
    const worst = beats.reduce((a, v, i) => Math.abs(v) > Math.abs(beats[a]) ? i : a, 0);
    if (Math.abs(beats[worst]) >= 10) return `Te ${side(beats[worst])} unos ${Math.round(Math.abs(beats[worst]))} ms en el pulso ${worst + 1}.`;
    const hands = hit.filter(n => n.hand !== 'K'), loud = hands.filter(n => n.accent), soft = hands.filter(n => !n.accent);
    if (loud.length && soft.length && mean(loud.map(n => n.vel)) < mean(soft.map(n => n.vel)) + 15) return 'El tiempo va bien. Marca más los acentos: casi no se distinguen.';
    return 'El tiempo va muy centrado.';
  }

  // --- Ajuste del retardo ---
  function calibrate() {
    if (calib) { stopCalibration(); return say('Ajuste cancelado'); }
    Practice.stop();
    const ctx = Sound.init(), gap = 0.75, t0 = ctx.currentTime + 0.3;
    const c = calib = { bus: Sound.bus(), hits: [] };
    for (let i = 0; i < 20; i++) Sound.click(c.bus, t0 + i * gap, i % 4 === 0);
    c.timer = setTimeout(() => {
      const devs = [];
      let leaks = 0;
      for (let i = 0; i < 20; i++) {
        const near = c.hits.map(h => h - (t0 + i * gap)).filter(d => Math.abs(d) < 0.3);
        if (!near.length) continue;
        if (i < 4) leaks++; else devs.push(near.reduce((a, b) => Math.abs(a) < Math.abs(b) ? a : b));
      }
      stopCalibration();
      // Si en los clics de solo escuchar ya hay golpes, el micrófono está oyendo el metrónomo.
      if (source === 'mic' && leaks > 1) return say('El micrófono oye golpes en los cuatro clics de escucha', 'Usa auriculares o baja la sensibilidad, espera sin tocar esos cuatro clics y repítelo.');
      const m = devs.length ? median(devs) : 0;
      if (devs.length < 12 || median(devs.map(d => Math.abs(d - m))) > 0.03) return say('No ha salido bien el ajuste', 'Toca un golpe con cada clic, lo más regular que puedas, y repítelo.');
      offsets[source] = m; store(); render();
      say('Retardo ajustado', `Se descuentan ${Math.round(m * 1000)} ms. Repítelo si cambias de altavoces o auriculares.`);
    }, (0.3 + 20 * gap) * 1000);
    say('Toca un golpe con cada clic', 'Escucha los cuatro primeros sin tocar y toca los 16 siguientes.');
    render();
  }
  function stopCalibration() {
    if (!calib) return;
    clearTimeout(calib.timer); calib.bus.disconnect(); calib = null; render();
  }

  // --- Interfaz ---
  function showStatus() {
    if (source === 'mic') {
      $('midiStatus').textContent = Mic.active() ? `Micrófono activo. ${lastHit || 'Da un golpe para probar.'}`
        : 'Para batería acústica o pad. Ponte auriculares: si el micrófono oye el metrónomo, lo cuenta como golpes.';
      return;
    }
    const names = inputs().map(i => i.name).join(', ');
    $('midiStatus').textContent = names ? `Conectada: ${names}. ${lastHit || 'Da un golpe para probar.'}`
      : access ? 'No aparece ninguna batería. Conéctala por USB y enciéndela.' : 'Conecta la batería al ordenador por USB.';
  }
  function render() {
    if (!ex) return;
    showStatus();
    const mic = source === 'mic', tuned = Number.isFinite(offsets[source]);
    document.querySelectorAll('#chSource button').forEach(b => b.setAttribute('aria-pressed', b.dataset.source === source));
    $('midiConnect').hidden = !mic && !!access;
    $('midiConnect').disabled = busy && mic;
    $('midiConnect').textContent = !mic ? 'Conectar batería' : Mic.active() ? 'Apagar micrófono' : 'Activar micrófono';
    $('micSens').hidden = !mic || !Mic.active();
    $('midiCalib').hidden = !connected();
    $('midiCalib').textContent = calib ? 'Cancelar ajuste' : !tuned ? 'Ajustar retardo' : 'Repetir ajuste de retardo';
    const i = EXERCISES.indexOf(ex), before = i > 0 && !medal(ex.id) && !medal(EXERCISES[i - 1].id) ? EXERCISES[i - 1] : null;
    const ready = connected() && tuned && !calib;
    $('chLevels').replaceChildren(...NAMES.map((name, l) => {
      const b = document.createElement('button'), s = document.createElement('span'), d = document.createElement('small');
      const won = medal(ex.id) > l;
      b.className = 'medal' + (won ? ' won' : ''); b.dataset.level = l;
      s.textContent = name; d.textContent = `${goals(ex)[l]} ppm${won ? ', conseguida' : ''}`;
      b.append(s, d); b.disabled = !ready || !!before; b.onclick = () => begin(l);
      return b;
    }));
    $('chNeed').textContent = before ? `Se desbloquea con el bronce de "${before.name}". Puedes practicarlo libre cuando quieras.`
      : connected() && !tuned ? 'Antes del primer reto, ajusta el retardo: son 15 segundos.'
      : `Toca ${BARS} compases con un ${PASS} % de precisión para ganar la medalla.`
        + (mic && ex.p.includes('K') ? ' El micrófono no distingue el bombo de las manos: solo puntúa el tiempo.' : '');
  }
  function select(e) { if (e !== ex) say(''); ex = e; render(); }

  document.querySelectorAll('#chSource button').forEach(b => { b.onclick = () => setSource(b.dataset.source); });
  $('sens').value = sens; Mic.sensitivity(sens);
  $('sens').oninput = e => { sens = +e.target.value; Mic.sensitivity(sens); store(); };
  $('midiConnect').onclick = connect;
  $('midiCalib').onclick = calibrate;
  // En segundo plano el navegador frena los temporizadores y el reto no sería justo.
  document.addEventListener('visibilitychange', () => { if (document.hidden && (game || Series.resting())) Practice.stop(); });
  if (navigator.permissions) navigator.permissions.query({ name: 'midi' }).then(p => { if (p.state === 'granted') connectMidi(); }).catch(() => {});

  return { select, listen, accuracy, stopCalibration, medal: id => NAMES[medal(id) - 1] || '' };
})();
