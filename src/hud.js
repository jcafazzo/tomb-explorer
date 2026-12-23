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
  $('o-notes').textContent = `${foundNotes} of ${noteCount}`;
  $('o-cham').textContent = `${foundChambers} / ${chamberCount}`;
  const hunt = $('o-hunt');
  if (hunt) hunt.textContent = foundNotes >= 1 ? `${foundNotes} of ${noteCount}` : `1 of ${noteCount}`;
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

export function createPerfHud(renderer) {
  const el = $('perf');
  let visible = false;
  let frames = 0;
  let last = performance.now();
  let fps = 0;
  addEventListener('keydown', (e) => {
    if (e.code === 'F10') {
      e.preventDefault();
      visible = !visible;
      if (el) el.style.display = visible ? 'block' : 'none';
    }
  });
  function tick() {
    frames++;
    const now = performance.now();
    if (now - last >= 400) {
      fps = frames / ((now - last) / 1000);
      frames = 0; last = now;
      if (visible && el) {
        const info = renderer.info;
        const heap = performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(1) : 'n/a';
        el.textContent =
          `FPS ${fps.toFixed(0)}\n` +
          `draws ${info.render.calls}\n` +
          `tris ${info.render.triangles}\n` +
          `heap ${heap} MB`;
      }
    }
    return fps;
  }
  return { tick, getFps: () => fps, isVisible: () => visible };
}

export function setStreamProgress(p) {
  const bar = $('stream-bar');
  const wrap = $('stream');
  if (!wrap) return;
  if (p >= 1) { wrap.style.display = 'none'; return; }
  wrap.style.display = 'block';
  if (bar) bar.style.width = Math.round(p * 100) + '%';
}
