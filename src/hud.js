export function $(id) {
  return document.getElementById(id);
}

export function setLoad(t) {
  window.__loadTick = Date.now();
  const l = document.getElementById('load');
  if (l) l.textContent = t;
}

export function showError(m) {
  window.__errShown = true;
  const msg = $('err-msg');
  if (msg) msg.textContent = m;
  const ed = $('err'); if (ed) ed.style.display = 'flex';
  const l = $('load'); if (l) l.style.display = 'none';
}

export function updateHUD(foundNotes, noteCount, foundChambers, chamberCount) {
  $('o-notes').textContent = `${foundNotes} / ${noteCount}`;
  $('o-cham').textContent = `${foundChambers} / ${chamberCount}`;
}

export function banner(name, fact, blip) {
  const b = $('banner');
  b.querySelector('.b-name').textContent = name;
  b.querySelector('.b-fact').textContent = fact;
  b.style.opacity = 1;
  clearTimeout(b._t);
  b._t = setTimeout(() => { b.style.opacity = 0; }, 5200);
  blip(392, 0.25, 0.08, 'triangle');
  setTimeout(() => blip(523, 0.3, 0.07, 'triangle'), 160);
}
