// El batería: toca lo que suena y pone caras. Se ve como en un espejo: su mano a la derecha de la pantalla es tu derecha.
const Drummer = (() => {
  const SKIN = '#f3bd94';
  const side = (hand, glove) => `
    <g class="tom" data-tom="${hand}">
      <path d="M192 136v26a30 9 0 0 0 60 0v-26z" fill="${glove}"/><ellipse cx="222" cy="136" rx="30" ry="9" fill="#fff"/>
    </g>
    <g class="arm" data-arm="${hand}">
      <path d="M158 112Q178 134 194 118" fill="none" stroke-width="17"/><path d="M158 112Q178 134 194 118" fill="none" stroke="${SKIN}" stroke-width="11"/>
      <g class="stick"><path d="M186 112L226 131" stroke-width="7"/><path d="M186 112L226 131" stroke="#f7e2b0" stroke-width="3"/></g>
      <circle cx="194" cy="117" r="9" fill="${glove}"/>
    </g>`;
  $('drummer').innerHTML = `<svg viewBox="0 0 260 196" stroke="#1c2333" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <path d="M98 160Q92 104 112 98H148Q168 104 162 160z" fill="#f2b92c"/>
    <g class="head">
      <path d="M118 82h24v20q-12 8-24 0z" fill="${SKIN}"/>
      <path class="hair" d="M90 66Q76 34 100 24Q104 6 126 12Q146 0 158 18Q184 24 172 50Q180 62 170 74L160 50H100z" fill="#1c2333"/>
      <path d="M98 46Q98 92 130 92T162 46Q130 34 98 46z" fill="${SKIN}"/>
      <path d="M96 48Q130 36 164 48V38Q130 24 96 38z" fill="#e0402f"/>
      <g class="f f-open"><circle cx="117" cy="58" r="7" fill="#fff"/><circle cx="143" cy="58" r="7" fill="#fff"/><circle cx="118" cy="59" r="2"/><circle cx="142" cy="59" r="2"/></g>
      <g class="f f-shut" fill="none"><path d="M110 59q7 6 14 0M136 59q7 6 14 0"/></g>
      <g class="f f-happy" fill="none"><path d="M110 61q7-9 14 0M136 61q7-9 14 0"/></g>
      <g class="f f-ouch" fill="none"><path d="M111 53l11 6-11 6M149 53l-11 6 11 6"/></g>
      <g class="f f-cool"><path d="M106 52h48v8q-4 9-12 9t-11-10h-2q-3 10-11 10t-12-9z" fill="#1c2333"/><path d="M112 56l5 6M140 56l5 6" stroke="#fff"/></g>
      <path class="f f-tongue" d="M130 80q0 11 7 11t7-11z" fill="#e8707a"/>
      <path class="f f-grin" d="M116 79h28q-2 11-14 11t-14-11z" fill="#fff"/>
      <ellipse class="f f-oh" cx="130" cy="84" rx="6" ry="5" fill="#7a1c1c"/>
      <path class="tash" d="M130 73Q118 66 106 80Q120 86 130 78Q140 86 154 80Q142 66 130 73z" fill="#1c2333"/>
      <ellipse cx="130" cy="69" rx="7" ry="5.5" fill="#e79a78"/>
      <path class="f f-sweat" d="M172 40q-7 11 0 13t0-13z" fill="#8cc8f0"/>
    </g>
    <g class="kick"><circle cx="130" cy="152" r="39" fill="#1c2333"/><circle cx="130" cy="152" r="31" fill="#fff"/>
      <text x="130" y="160" text-anchor="middle" stroke="none" fill="#1c2333">BUM</text></g>
    ${side('R', '#e0402f')}<g transform="translate(260 0) scale(-1 1)">${side('L', '#fff')}</g>
    <g class="f f-zzz" stroke="none" fill="#1c2333"><text x="176" y="52">z</text><text x="190" y="36">z</text><text x="206" y="20">Z</text></g>
  </svg>`;
  const box = $('drummer'), q = s => box.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let timer = 0, nod = 7;

  function mood(m) {
    clearTimeout(timer);
    if (box.dataset.mood !== m) box.dataset.mood = m;
    if (m === 'idle') timer = setTimeout(mood, 15000, 'sleep');
    if (m === 'win' || m === 'lose') timer = setTimeout(mood, 6000, 'idle');
  }
  const move = (s, frames, ms) => q(s).animate(frames.map(transform => ({ transform })), { duration: ms, easing: 'ease-out' });
  // Los brazos siguen la misma línea de tiempo que la pista: suben antes de la nota y la baqueta toca el tambor justo en ella.
  const REST = -24, TOUCH = 0.02;   // la baqueta se queda apoyada un instante, para que se vea el contacto
  const arms = ['R', 'L'].map(hand => ({ hand, arm: q(`[data-arm=${hand}]`), stick: q(`[data-arm=${hand}] .stick`) }));
  function swing(hand, notes, now) {
    let prev = null, next = null;
    for (const n of notes) {
      if (n.hand !== hand) continue;
      if (n.t <= now) prev = n; else { next = n; break; }
    }
    // Tras el golpe la baqueta rebota hasta la posición de reposo.
    const back = prev ? Math.min(1, Math.max(0, now - prev.t - TOUCH) / 0.12) : 1, base = REST * (1 - (1 - back) ** 2);
    if (!next) return base;
    const windup = Math.min(0.3, prev ? (next.t - prev.t - 2 * TOUCH) * 0.75 : 0.3), p = Math.min(1, 1 - (next.t - TOUCH - now) / windup);
    if (p <= 0) return base;
    const up = next.accent ? -72 : -50;
    return p < 0.6 ? base + (up - base) * Math.sin(p / 0.6 * Math.PI / 2) : up * (1 - ((p - 0.6) / 0.4) ** 2);
  }
  function follow(notes, now) {
    if (calm.matches) return;
    for (const a of arms) {
      const deg = swing(a.hand, notes, now);
      a.arm.style.transform = `rotate(${deg}deg)`;
      a.stick.style.transform = `rotate(${-28 * Math.min(1, deg / REST)}deg)`;
    }
  }
  function rest() { for (const a of arms) a.arm.style.transform = a.stick.style.transform = ''; }

  // Lo que ocurre al sonar: se hunde el tambor, bota el bombo y cabecea.
  function hit(hand, beat) {
    if (calm.matches) return;
    if (hand === 'R' || hand === 'L') {
      move(`[data-tom=${hand}]`, ['translateY(7px) scaleY(.9)', 'none'], 140);
    }
    if (hand === 'K') move('.kick', ['scale(1.2)', 'none'], 180);
    if (beat) {
      move('.head', [`translateY(10px) rotate(${nod = -nod}deg)`, 'none'], 320);
      move('.hair', ['none', 'translateY(-10px) scaleY(1.2)', 'none'], 300);
      move('.tash', ['none', 'translateY(-4px) rotate(-9deg)', 'none'], 260);
    }
  }
  mood('idle');
  return { mood, hit, follow, rest };
})();
