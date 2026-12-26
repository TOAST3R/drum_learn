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
    const go = () => { Practice.select(next || EXERCISES[0], bpm); begin(); };
    Drummer.mood(!res || (res.pct >= 60 && res.pct < 90) ? 'good' : res.pct >= 90 ? 'win' : 'lose');
    panel({
      res, again: begin, go, next: next ? 'Siguiente ya' : 'Volver al primero', xp: res && Profile.series(res.pct, bars),
      text: res ? `${res.pct >= 90 ? '¡Muy limpio!' : res.pct >= 70 ? 'Bien, casi lo tienes.' : 'Te vendría bien repetirlo.'} ${res.tip}`
        : `${ex.name}: ${bars} compases a ${bpm} ppm. Para ver tu acierto, conecta la batería o el micrófono y ajusta el retardo en Reto.`,
      up: next ? `Después: ${next.name}, a ${bpm} ppm` : 'Era el último ejercicio de la lista.',
      wait: next ? +$('serPause').value : 0,
    });
  }
  // Resultado sobre la pista, para series y retos. wait: segundos hasta seguir solo (0, espera a que elijas).
  function panel({ res, xp, text, up = '', again, go, next, wait = 0 }) {
    clear();
    $('srTitle').textContent = res ? `${res.pct} %` : 'Serie hecha';
    $('srTitle').className = !res ? '' : res.pct >= 90 ? 'good' : res.pct >= 70 ? '' : 'bad';
    $('srText').textContent = text; $('srUp').textContent = up;
    const chips = res ? [['ok', `✓ ${res.n.ok} clavados`], ['near', `${res.n.early} pronto`], ['near', `${res.n.late} tarde`], ['bad', `✕ ${res.n.miss} sin tocar`], ['bad', `✕ ${res.n.extra} de más`]] : [];
    $('srCounts').replaceChildren(...chips.map(([kind, label]) => {
      const s = document.createElement('span'); s.textContent = label;
      s.className = parseInt(label.replace(/\D+/, ''), 10) ? kind : ''; return s;
    }), ...(xp ? [Object.assign(document.createElement('span'), { textContent: `+${xp} XP`, className: 'xp' })] : []));
    $('srNext').hidden = !go; $('srNext').textContent = next || '';
    $('srWait').hidden = !wait;
    $('result').hidden = false; $('exPlay').textContent = 'Parar';
    const total = wait * 1000, r = rest = { again, go, end: performance.now() + total, timer: 0 };
    if (!wait) return;
    const tick = () => {
      const left = r.end - performance.now();
      $('srLeft').textContent = Math.max(1, Math.ceil(left / 1000));
      $('srBar').style.width = Math.max(0, left / total * 100) + '%';
      if (left <= 0) go();
    };
    r.timer = setInterval(tick, 100); tick();
  }
  function clear() {
    if (!rest) return;
    clearInterval(rest.timer); rest = null;
    $('result').hidden = true; $('exPlay').textContent = 'Empezar';
  }
  $('srAgain').onclick = () => rest.again();
  $('srNext').onclick = () => rest.go();
  $('srStop').onclick = () => Practice.stop();
  return { begin, panel, clear, on: () => $('serOn').checked, resting: () => !!rest };
})();
