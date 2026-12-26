const views = { exercises: Practice, songs: Songs };
let view = 'exercises';
Highway.begin();
function show(v) {
  if (v !== view) views[view].stop();
  view = v;
  for (const k in views) $(k).hidden = k !== v;
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v));
  if (v === 'songs') Songs.draw();
}
document.querySelectorAll('nav button').forEach(b => { b.onclick = () => show(b.dataset.view); });

addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches('input:not([type=checkbox]):not([type=range])')) return;
  if (e.code === 'Space' && !e.target.matches('button,input[type=checkbox]')) { e.preventDefault(); if (!e.repeat) views[view].toggle(); }
  if (e.target.matches('input[type=range]')) return;
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); views[view].nudge(e.key === 'ArrowUp' ? 1 : -1); }
});
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => {
  e.preventDefault();
  if (e.dataTransfer.files.length) { show('songs'); Songs.add([...e.dataTransfer.files]); }
});
// Tras un clic de ratón se suelta el foco, para que espacio y flechas controlen la reproducción.
addEventListener('click', e => {
  const a = document.activeElement;
  if (e.detail && a && a.matches('button,input[type=checkbox],input[type=range]')) a.blur();
});
