// Perfiles: nombre, experiencia, tiempo tocado y medallas. Se guardan solo en el navegador.
const LEVELS = ['Primer golpe', 'Baqueta nueva', 'Toc, toc', 'Pulso firme', 'Cuatro por cuatro', 'Manos sueltas', 'Vecinos avisados', 'Golpe limpio', 'Corchea', 'Semicorchea',
  'Tresillo', 'Contratiempo', 'Baqueta gastada', 'Caja afinada', 'Nota fantasma', 'Muñeca de goma', 'Groove de barrio', 'Ensayo en el garaje', 'Paradiddle andante', 'Charles abierto',
  'Metrónomo humano', 'Rimshot', 'Flam', 'Redoble', 'Primer bolo', 'Shuffle', 'Síncopa', 'Bombo incansable', 'Plato roto', 'Baquetas al aire',
  'Gira en furgoneta', 'Swing', 'Doble pedal', 'Compás de siete', 'Polirritmia', 'Sala llena', 'Solo de un minuto', 'Cabeza de cartel', 'Tormenta de toms', 'Pulso de acero',
  'Gira mundial', 'Disco de oro', 'Manos de rayo', 'Estadio en pie', 'Solo de diez minutos', 'Trueno', 'Terremoto', 'Maestría total', 'Mito', 'Leyenda'];

const Profile = (() => {
  const KEY = 'baquetas-perfiles';
  // Experiencia total para llegar al nivel n: cada nivel pide 50 más que el anterior.
  const need = n => 100 * (n - 1) + 25 * (n - 1) * (n - 2);
  const levelOf = xp => { let n = 1; while (n < LEVELS.length && xp >= need(n + 1)) n++; return n; };
  // Cada medalla vale una sola vez: bronce 100, plata 200, oro 300.
  const medalXp = (from, to) => { let s = 0; for (let l = from + 1; l <= to; l++) s += 100 * l; return s; };
  const blank = (name = '') => ({ id: Date.now(), name, xp: 0, seconds: 0, medals: {} });

  let data = null, lastHit = 0, toastTimer = 0;
  try { data = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!data || !Array.isArray(data.list) || !data.list.length) {
    // Primera vez: se recogen las medallas ganadas antes de que hubiera perfiles.
    const p = blank();
    try { p.medals = JSON.parse(localStorage.getItem('baquetas-retos')).medals || {}; } catch {}
    for (const m of Object.values(p.medals)) p.xp += medalXp(0, m);
    data = { current: p.id, list: [p] };
    store();
  }
  const me = () => data.list.find(p => p.id === data.current) || data.list[0];
  function store() { localStorage.setItem(KEY, JSON.stringify(data)); }

  function gain(xp) {
    const p = me(), before = levelOf(p.xp);
    p.xp += xp; store(); render();
    const now = levelOf(p.xp);
    if (now > before) toast(`¡Nivel ${now}! ${LEVELS[now - 1]}`);
  }
  // Cada golpe oído con el metrónomo o una canción en marcha suma el tiempo desde el anterior: 1 punto cada 10 segundos.
  function heard() {
    const now = performance.now(), d = (now - lastHit) / 1000;
    if (!Practice.playing() && !Songs.playing()) { lastHit = 0; return; }
    const known = lastHit > 0; lastHit = now;
    if (!known || d > 5) return;   // una pausa larga no es práctica
    const p = me(), old = Math.floor(p.seconds / 10);
    p.seconds += d;
    const pts = Math.floor(p.seconds / 10) - old;
    if (pts) gain(pts);
  }
  // Devuelve los puntos ganados. Sin medalla no importa la velocidad, para que no compense correr tocando mal.
  function challenge(id, level, pct, won) {
    const p = me(), had = p.medals[id] || 0;
    let xp = Math.round(won ? pct / 2 * (level + 1) : pct / 4);
    if (won && level + 1 > had) { xp += medalXp(had, level + 1); p.medals[id] = level + 1; }
    gain(xp);
    return xp;
  }

  // Una serie da menos que un reto superado, y en proporción a los compases tocados.
  function series(pct, bars) { const xp = Math.round(pct / 4 * bars / 8); gain(xp); return xp; }

  function toast(text) {
    clearTimeout(toastTimer);
    $('toast').textContent = text; $('toast').classList.add('on');
    toastTimer = setTimeout(() => $('toast').classList.remove('on'), 5000);
  }
  const duration = s => s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min`;

  function render() {
    const p = me(), n = levelOf(p.xp), top = n === LEVELS.length, from = need(n), size = need(n + 1) - from;
    const pct = top ? 100 : (p.xp - from) / size * 100, left = top ? 'Nivel máximo' : `Faltan ${size - (p.xp - from)} XP para el nivel ${n + 1}`;
    $('pfName').textContent = p.name || 'Crear perfil';
    $('pfLevel').textContent = `Nivel ${n}`;
    $('pfBar').style.width = $('pfBigBar').style.width = pct + '%';
    $('pfOpen').title = left;
    $('pfTitle').textContent = p.name || 'Crea tu perfil';
    $('pfRank').textContent = `Nivel ${n}: ${LEVELS[n - 1]}`;
    $('pfLeft').textContent = left;
    const medals = Object.values(p.medals).reduce((a, b) => a + b, 0);
    $('pfStats').textContent = `${p.xp} XP en total, ${duration(p.seconds)} tocando, ${medals} ${medals === 1 ? 'medalla' : 'medallas'}.`;
    $('pfSave').textContent = p.name ? 'Cambiar nombre' : 'Crear perfil';
    $('pfOthers').hidden = !p.name;
    $('pfList').replaceChildren(...data.list.map(o => libraryItem({
      name: o.name || 'Sin nombre', detail: `Nivel ${levelOf(o.xp)}`, active: o === p, onPick: () => use(o),
      onDelete: () => {
        if (!confirm(`¿Borrar el perfil "${o.name || 'Sin nombre'}" con su nivel y sus medallas? No se puede deshacer.`)) return;
        data.list = data.list.filter(x => x !== o);
        if (!data.list.length) data.list.push(blank());
        use(data.list.includes(p) ? p : data.list[0]);
      },
    })));
    $('pfLevels').replaceChildren(...LEVELS.map((name, i) => {
      const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('small');
      li.className = i + 1 < n ? 'done' : i + 1 === n ? 'here' : '';
      if (i + 1 === n) li.setAttribute('aria-current', 'step');
      a.textContent = `${i + 1}. ${name}`; b.textContent = `${need(i + 1)} XP`;
      li.append(a, b); return li;
    }));
  }
  function use(p) {
    Practice.stop(); Songs.stop();
    data.current = p.id; lastHit = 0; store();
    $('pfInput').value = p.name; render(); Practice.refresh();
  }

  $('pfOpen').onclick = () => {
    $('pfInput').value = me().name; render(); $('profile').showModal();
    const here = $('pfLevels').querySelector('.here');
    $('pfLevels').scrollTop = here.offsetTop - $('pfLevels').offsetTop - 60;
  };
  $('pfClose').onclick = () => $('profile').close();
  $('profile').onclick = e => { if (e.target === $('profile')) $('profile').close(); };
  $('pfForm').onsubmit = e => {
    e.preventDefault();
    const name = $('pfInput').value.trim();
    if (!name) return;
    me().name = name; store(); render();
  };
  $('pfNewForm').onsubmit = e => {
    e.preventDefault();
    const name = $('pfNew').value.trim();
    if (!name) return;
    const p = blank(name);
    data.list.push(p); $('pfNew').value = ''; use(p);
  };
  render();
  return { medals: () => me().medals, heard, challenge, series };
})();
