// Series: unos compases de cada ejercicio, el resultado, un descanso corto y el siguiente a la misma velocidad.
const Series = (() => {
  const KEY = 'baquetas-series';
  let saved = {}, rest = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  $('serOn').checked = saved.on !== false;
  if (saved.bars) $('serBars').value = saved.bars;
  if (saved.pause) $('serPause').value = saved.pause;
  const store = () => localStorage.setItem(KEY, JSON.stringify({ on: $('serOn').checked, bars: +$('serBars').value, pause: +$('serPause').value }));
  for (const id of ['serOn', 'serBars', 'serPause']) $(id).onchange = store;

  function begin() {
    clear();
    const { ex, bpm, sub } = Practice.current(), bars = +$('serBars').value;
    const game = Challenge.listen(ex, bpm, sub);   // null si no hay batería ni micrófono listos
    Practice.start({
      series: true, scored: !!game, mute: !!game && game.mute, bpm, sub, bars, steps: bars * 4 * sub,
      note: n => game && game.note(n), update: t => game && game.update(t), cancel: () => game && game.cancel(),
      finish: () => finish(ex, bars, game && game.finish()),
    });
  }
  function finish(ex, bars, res) {
    const { bpm } = Practice.current(), next = Practice.following();
    if (res) {
      const xp = Profile.series(res.pct, bars);
      $('srTitle').textContent = `${res.pct} %`;
      $('srText').textContent = `${res.pct >= 90 ? '¡Muy limpio!' : res.pct >= 70 ? 'Bien, casi lo tienes.' : 'Te vendría bien repetirlo.'} ${res.tip}`;
      $('srCounts').textContent = `${res.counts} +${xp} XP.`;
      Drummer.mood(res.pct >= 90 ? 'win' : res.pct >= 60 ? 'good' : 'lose');
    } else {
      $('srTitle').textContent = 'Serie hecha';
      $('srText').textContent = `${ex.name}: ${bars} compases a ${bpm} ppm.`;
      $('srCounts').textContent = 'Para ver tu precisión, conecta la batería o el micrófono y ajusta el retardo en Reto.';
      Drummer.mood('good');
    }
    $('srNext').textContent = next ? 'Siguiente ya' : 'Volver al primero';
    $('srWait').hidden = !next;
    $('result').hidden = false; $('exPlay').textContent = 'Parar';
    const total = +$('serPause').value * 1000, r = rest = { next, bpm, end: performance.now() + total, timer: 0 };
    if (!next) { $('srUp').textContent = 'Era el último ejercicio de la lista.'; return; }
    const tick = () => {
      const left = r.end - performance.now();
      $('srUp').textContent = `Después: ${next.name}, a ${bpm} ppm`;
      $('srLeft').textContent = Math.max(1, Math.ceil(left / 1000));
      $('srBar').style.width = Math.max(0, left / total * 100) + '%';
      if (left <= 0) go();
    };
    r.timer = setInterval(tick, 100); tick();
  }
  function go() { const r = rest; Practice.select(r.next || EXERCISES[0], r.bpm); begin(); }
  function clear() {
    if (!rest) return;
    clearInterval(rest.timer); rest = null;
    $('result').hidden = true; $('exPlay').textContent = 'Empezar';
  }
  $('srAgain').onclick = begin;
  $('srNext').onclick = go;
  $('srStop').onclick = () => Practice.stop();
  return { begin, clear, on: () => $('serOn').checked, resting: () => !!rest };
})();
