const Songs = (() => {
  const audio = new Audio();
  audio.preservesPitch = true;
  let list = [], song = null, url = null, rate = 100, playing = false, pending = null, drag = null;

  // --- Almacenamiento (IndexedDB) ---
  const db = new Promise((ok, no) => {
    const r = indexedDB.open('baquetas', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id', autoIncrement: true });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const tx = async (mode, fn) => {
    const t = (await db).transaction('songs', mode), req = fn(t.objectStore('songs'));
    return new Promise((ok, no) => { t.oncomplete = () => ok(req.result); t.onerror = t.onabort = () => no(t.error); });
  };
  const fail = m => { $('songErr').textContent = m; };
  const save = s => tx('readwrite', o => o.put(s)).catch(() => fail('No se han podido guardar los ajustes de la canción.'));

  // --- Análisis ---
  function analyse(buf) {
    const chans = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
    const N = buf.length, hop = 512, frames = Math.floor(N / hop), energy = new Float32Array(frames);
    const peaks = new Array(1000).fill(0);
    for (let f = 0; f < frames; f++) {
      let sum = 0, pk = 0;
      for (let i = f * hop; i < (f + 1) * hop; i++) {
        let v = 0; for (const c of chans) v += c[i];
        v /= chans.length; sum += v * v; if (Math.abs(v) > pk) pk = Math.abs(v);
      }
      energy[f] = Math.log(1e-4 + sum / hop);
      const b = Math.floor(f / frames * 1000); if (pk > peaks[b]) peaks[b] = pk;
    }
    const top = Math.max(...peaks) || 1;
    return { peaks: peaks.map(p => p / top), bpm: estimate(energy, buf.sampleRate / hop) };
  }

  // Autocorrelación de los ataques, sumando 1, 2, 4 y 8 pulsos para afinar.
  function estimate(energy, fps) {
    const from = Math.floor(Math.max(0, energy.length / 2 - fps * 45)), seg = energy.subarray(from, from + Math.floor(fps * 90));
    const on = new Float32Array(seg.length);
    for (let i = 1; i < seg.length; i++) on[i] = Math.max(0, seg[i] - seg[i - 1]);
    const mean = on.reduce((a, b) => a + b, 0) / (on.length || 1);
    for (let i = 0; i < on.length; i++) on[i] -= mean;
    const ac = new Float32Array(Math.min(on.length, Math.ceil(fps * 8.1) + 2));
    for (let l = 0; l < ac.length; l++) { let s = 0; for (let i = l; i < on.length; i++) s += on[i] * on[i - l]; ac[l] = s / (on.length - l); }
    let best = 0, score = 0;
    for (let b = 60; b <= 200; b += 0.5) {
      let s = 0;
      for (const k of [1, 2, 4, 8]) {
        const l = fps * 60 / b * k, i = Math.floor(l);
        if (i + 1 < ac.length) s += ac[i] + (ac[i + 1] - ac[i]) * (l - i);
      }
      s *= Math.exp(-0.5 * (Math.log2(b / 115) / 0.9) ** 2);
      if (s > score) { score = s; best = b; }
    }
    return best || null;
  }

  async function add(files) {
    fail('');
    const errors = [];
    let last = null;
    for (const file of files) {
      $('songName').textContent = `Analizando ${file.name}…`;
      let buf;
      try { buf = await Sound.init().decodeAudioData(await file.arrayBuffer()); }
      catch { errors.push(`No se puede leer "${file.name}". Prueba con un MP3, M4A o WAV sin protección.`); continue; }
      const s = { name: file.name.replace(/\.[^.]+$/, ''), blob: file, duration: buf.duration, rate: 100, loop: null, ...analyse(buf) };
      try { s.id = await tx('readwrite', o => o.add(s)); list.push(s); last = s; }
      catch { errors.push(`No se ha podido guardar "${file.name}". Puede que falte espacio en el navegador.`); }
    }
    fail(errors.join(' '));
    if (last) select(last); else render();
  }

  // --- Interfaz ---
  const time = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function select(s) {
    stop();
    if (url) URL.revokeObjectURL(url);
    url = null; song = s;
    if (s) { audio.src = url = URL.createObjectURL(s.blob); setRate(s.rate, false); }
    else audio.removeAttribute('src');
    render();
  }

  function setRate(v, keep = true) {
    if (Number.isFinite(v)) rate = clamp(Math.round(v), 40, 130);
    audio.defaultPlaybackRate = audio.playbackRate = rate / 100;
    if (keep && song) { song.rate = rate; save(song); }
    $('rate').value = $('rateRange').value = rate;
    showBpm();
  }
  function showBpm() {
    $('songBpmNow').textContent = song && song.bpm ? `${Math.round(song.bpm * rate / 100)} ppm` : '';
  }
  function setBpm(v) {
    if (Number.isFinite(v) && v > 0) { song.bpm = clamp(Math.round(v * 2) / 2, 30, 300); save(song); }
    $('songBpm').value = song.bpm || ''; showBpm();
  }
  function setLoop(l) {
    song.loop = l && l[1] - l[0] >= 0.5 ? l : null;
    save(song); showLoop(); draw();
  }
  function showLoop() {
    $('loopText').textContent = song.loop ? `Se repite de ${time(song.loop[0])} a ${time(song.loop[1])}.` : 'Arrastra sobre la onda para elegir el trozo.';
  }

  function render() {
    $('songControls').hidden = $('wave').hidden = !song;
    $('songName').textContent = song ? song.name : 'Añade una canción para tocar encima';
    $('songHint').textContent = song ? 'Pulsa en la onda para saltar a un punto. Arrastra para repetir un trozo.' : 'Sirve cualquier archivo de audio de tu ordenador: MP3, M4A, WAV…';
    if (song) { $('songBpm').value = song.bpm || ''; showBpm(); showLoop(); }
    draw();
    $('songList').replaceChildren(...list.map(s => libraryItem({
      name: s.name, detail: time(s.duration), active: s === song, onPick: () => select(s),
      onDelete: async () => {
        if (!confirm(`¿Borrar "${s.name}" de Baquetas? Tu archivo original no se toca.`)) return;
        try { await tx('readwrite', o => o.delete(s.id)); } catch { return fail('No se ha podido borrar la canción.'); }
        list = list.filter(x => x !== s);
        if (s === song) select(list[0] || null); else render();
      },
    })));
  }

  function draw() {
    const c = $('wave');
    $('songTime').textContent = song ? `${time(audio.currentTime)} / ${time(song.duration)}` : '';
    if (!song || !c.clientWidth) return;
    const w = c.clientWidth, h = 220, d = devicePixelRatio || 1;
    if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = h * d; }
    const g = c.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    const x = t => t / song.duration * w, l = drag && drag.moved ? [Math.min(drag.a, drag.b), Math.max(drag.a, drag.b)] : song.loop;
    if (l) { g.fillStyle = '#fff'; g.fillRect(x(l[0]), 0, x(l[1]) - x(l[0]), h); }
    const pos = x(audio.currentTime);
    for (let i = 0; i < w; i += 5) {
      const v = Math.max(3, song.peaks[Math.floor(i / w * song.peaks.length)] * (h - 20));
      g.fillStyle = i < pos ? '#1c2333' : '#1c233380'; g.fillRect(i, (h - v) / 2, 3, v);
    }
    g.fillStyle = '#1c2333'; g.fillRect(pos - 1, 0, 3, h);
  }

  // --- Reproducción ---
  function checkLoop() {
    if (!playing || pending || !song.loop) return;
    if (audio.currentTime >= song.loop[1] || (audio.ended && song.loop[1] >= song.duration - 0.3)) {
      audio.currentTime = song.loop[0];
      if ($('loopLadder').checked && rate < 100) setRate(Math.min(100, rate + 5));
      if (audio.paused) audio.play().catch(playFailed);
    }
  }
  function frame() { if (!playing) return; checkLoop(); draw(); requestAnimationFrame(frame); }
  function playFailed(e) { if (e.name === 'AbortError') return; stop(); fail('El navegador no puede reproducir este archivo.'); }

  function start() {
    if (!song || playing) return;
    const ctx = Sound.init();
    playing = true; $('songPlay').textContent = 'Parar';
    if (song.loop && (audio.currentTime < song.loop[0] || audio.currentTime >= song.loop[1])) audio.currentTime = song.loop[0];
    if ($('songCount').checked && song.bpm) {
      const gap = 60 / (song.bpm * rate / 100), bus = Sound.bus(), t = ctx.currentTime + 0.1;
      for (let i = 0; i < 4; i++) Sound.click(bus, t + i * gap, i === 0);
      pending = { bus, id: setTimeout(() => { pending = null; audio.play().catch(playFailed); }, (0.1 + 4 * gap) * 1000) };
    } else audio.play().catch(playFailed);
    frame();
  }
  function stop() {
    if (pending) { clearTimeout(pending.id); pending.bus.disconnect(); pending = null; }
    playing = false; audio.pause(); $('songPlay').textContent = 'Empezar';
  }
  const toggle = () => playing ? stop() : start();
  const nudge = d => song && setRate(rate + d);

  audio.ontimeupdate = checkLoop;
  audio.onseeked = draw;
  audio.onended = () => {
    checkLoop();
    if (!audio.ended) return;
    stop(); audio.currentTime = 0;
  };

  const wave = $('wave');
  const at = e => { const r = wave.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * song.duration; };
  wave.onpointerdown = e => { wave.setPointerCapture(e.pointerId); drag = { x: e.clientX, a: at(e), b: at(e), moved: false }; };
  wave.onpointermove = e => { if (!drag) return; drag.b = at(e); if (Math.abs(e.clientX - drag.x) > 5) drag.moved = true; draw(); };
  wave.onpointerup = () => {
    if (!drag) return;
    const { a, b, moved } = drag; drag = null;
    if (moved) { setLoop([Math.min(a, b), Math.max(a, b)]); if (song.loop) audio.currentTime = song.loop[0]; }
    else {
      if (song.loop && (a < song.loop[0] || a >= song.loop[1])) setLoop(null);
      audio.currentTime = a;
    }
    draw();
  };
  wave.onpointercancel = () => { drag = null; draw(); };

  $('songPlay').onclick = toggle;
  $('rateDown').onclick = () => nudge(-5);
  $('rateUp').onclick = () => nudge(5);
  $('rate').onchange = e => setRate(e.target.value === '' ? NaN : +e.target.value);
  $('rateRange').oninput = e => setRate(+e.target.value);
  $('songBpm').onchange = e => setBpm(+e.target.value);
  $('bpmHalf').onclick = () => setBpm(song.bpm / 2);
  $('bpmDouble').onclick = () => setBpm(song.bpm * 2);
  const tap = tapper();
  // Se marca sobre lo que suena, así que se deshace el cambio de velocidad.
  $('songTap').onclick = () => { const v = tap(); if (v) setBpm(v / (rate / 100)); };
  $('loopA').onclick = () => { const t = audio.currentTime, end = song.loop && song.loop[1] > t ? song.loop[1] : song.duration; setLoop([t, end]); };
  $('loopB').onclick = () => { const t = audio.currentTime, a = song.loop && song.loop[0] < t ? song.loop[0] : 0; setLoop([a, t]); };
  $('loopClear').onclick = () => setLoop(null);
  audio.volume = 0.8;
  $('songVol').oninput = e => { audio.volume = +e.target.value; };
  $('songFile').onchange = async e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) await add(f); };
  addEventListener('resize', draw);

  tx('readonly', o => o.getAll()).then(r => { list = r; select(list[0] || null); })
    .catch(() => { render(); fail('Este navegador no permite guardar canciones. Prueba fuera del modo privado.'); });
  return { toggle, stop, nudge, add, draw, playing: () => playing && !pending };
})();
