{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const html = document.documentElement, vp = $('#viewport'), world = $('#world'), svg = $('#lines');
const hero = $('#hero'), stops = $$('.stop');
const drawer = $('#drawer'), index = $('#index'), cursor = $('#cursor'), label = cursor.querySelector('.label');
const thread = $('#thread'), tPath = $('#t-path'), tEnd = $('#t-end'), tText = $('#t-text');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const fineQ = matchMedia('(hover: hover) and (pointer: fine)');
const wideQ = matchMedia('(min-width: 900px) and (min-height: 540px)');
const NS = 'http://www.w3.org/2000/svg';

let MAP = false, cur = -1, drawerOn = false;
const cam = { x: 0, y: 0, s: 1 };
let anim = 0, inertia = 0;
const seen = new Set(load());

function load() { try { return JSON.parse(localStorage.getItem('ss-seen') || '[]'); } catch (e) { return []; } }
function save() { try { localStorage.setItem('ss-seen', JSON.stringify([...seen])); } catch (e) {} }
const nm = i => i < 0 ? 'Cover' : stops[i].dataset.name;
const kindOf = s => s.querySelector('.kicker').lastChild.textContent.trim();
const no = i => i < 0 ? '00' : stops[i].dataset.n;
const nextOf = i => i + 1 < stops.length ? i + 1 : -1;
const box = el => ({ x: +el.dataset.x, y: +el.dataset.y, w: +el.dataset.w, h: +el.dataset.h });
const vw = () => innerWidth, vh = () => innerHeight;

/* ---------- layout mode ---------- */
function place() {
  $$('#world>[data-x]').forEach(el => {
    const d = el.dataset;
    if (MAP) { el.style.left = d.x + 'px'; el.style.top = d.y + 'px'; if (d.w) { el.style.width = d.w + 'px'; el.style.height = d.h + 'px'; } }
    else el.style.left = el.style.top = el.style.width = el.style.height = '';
  });
}
function setMode() {
  html.classList.toggle('fine', fineQ.matches);
  const m = wideQ.matches;
  if (m === MAP) { if (MAP) view(cur, false); return; }
  MAP = m; html.classList.toggle('map', m); place();
  if (MAP) { buildLines(); view(cur, false); }
  else { world.style.transform = ''; closeDrawer(); }
  paintSeen(); routeLabel();
}

/* ---------- camera ---------- */
function apply() { world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.s})`; drawThread(); }
function fitTo(b, offR = 0, max = 1) {
  const top = 84, bot = 96, side = 48;
  const aw = vw() - offR - side * 2, ah = vh() - top - bot;
  const s = Math.max(.16, Math.min(max, aw / b.w, ah / b.h));
  return { s, x: (vw() - offR) / 2 - (b.x + b.w / 2) * s, y: top + ah / 2 - (b.y + b.h / 2) * s };
}
function fly(t, ms = 950) {
  cancelAnimationFrame(anim); cancelAnimationFrame(inertia);
  if (reduce.matches || !ms) { Object.assign(cam, t); return apply(); }
  const a = { ...cam }, t0 = performance.now();
  // zoom out a little on long trips so the eye keeps its place
  const dist = Math.hypot(t.x - a.x, t.y - a.y), dip = Math.min(.35, dist / 6000);
  const step = now => {
    const p = Math.min(1, (now - t0) / ms), e = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
    const s = a.s + (t.s - a.s) * e, sd = s * (1 - dip * Math.sin(Math.PI * e));
    const cx = vw() / 2, cy = vh() / 2;
    // interpolate the world point at screen centre, then rebuild x,y for the dipped scale
    const wa = { x: (cx - a.x) / a.s, y: (cy - a.y) / a.s }, wt = { x: (cx - t.x) / t.s, y: (cy - t.y) / t.s };
    const wx = wa.x + (wt.x - wa.x) * e, wy = wa.y + (wt.y - wa.y) * e;
    cam.s = sd; cam.x = cx - wx * sd; cam.y = cy - wy * sd;
    if (p === 1) Object.assign(cam, t);
    apply();
    if (p < 1) anim = requestAnimationFrame(step);
  };
  anim = requestAnimationFrame(step);
}
function bounds() {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  $$('#world>[data-x]').forEach(el => { const b = box(el); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + (b.w || 400)); y1 = Math.max(y1, b.y + (b.h || 300)); });
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function clampCam() {
  const b = bounds(), m = 160;
  cam.x = Math.min(vw() - m - b.x * cam.s, Math.max(m - (b.x + b.w) * cam.s, cam.x));
  cam.y = Math.min(vh() - m - b.y * cam.s, Math.max(m - (b.y + b.h) * cam.s, cam.y));
}
function zoomAt(f, px, py) {
  cancelAnimationFrame(anim);
  const s = Math.max(.14, Math.min(1.6, cam.s * f)); f = s / cam.s;
  cam.x = px - (px - cam.x) * f; cam.y = py - (py - cam.y) * f; cam.s = s; clampCam(); apply();
}

/* ---------- route ---------- */
function view(i, animate = true) {
  if (!MAP) return;
  const el = i < 0 ? hero : stops[i];
  const offR = drawerOn ? drawer.offsetWidth : 0;
  fly(fitTo(box(el), offR, i < 0 ? 1 : .95), animate ? 950 : 0);
}
function go(i, animate = true) {
  cur = i;
  if (i >= 0) { seen.add(stops[i].id); save(); }
  if (MAP) {
    if (drawerOn && (i < 0 || stops[i].classList.contains('end'))) closeDrawer(false);
    else if (drawerOn) fill(i);
    view(i, animate);
    try { history.replaceState(null, '', i < 0 ? location.pathname + location.search : '#' + stops[i].id); } catch (e) {}
  } else {
    (i < 0 ? hero : stops[i]).scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
  }
  paintSeen(); routeLabel(); moveCursor();
}
function routeLabel() {
  if (MAP) { $('#where-n').textContent = no(cur); $('#where-t').textContent = nm(cur); $('#next').title = 'Next: ' + nm(nextOf(cur)); }
  else { const n = nextOf(cur); $('#where-n').textContent = n < 0 ? '↑' : '↓ ' + no(n); $('#where-t').textContent = n < 0 ? 'Back to the top' : nm(n); }
}
function paintSeen() {
  stops.forEach(s => s.classList.toggle('seen', seen.has(s.id)));
  $$('#lines .pin').forEach((p, k) => p.classList.toggle('seen', seen.has(stops[k].id)));
  $$('#lines .done').forEach((p, k) => { const a = k === 0 ? true : seen.has(stops[k - 1].id); p.style.display = a && seen.has(stops[k].id) ? '' : 'none'; });
  $$('#i-list li').forEach((li, k) => li.classList.toggle('seen', seen.has(stops[k].id)));
  $$('.toc li').forEach((li, k) => li.classList.toggle('seen', seen.has(stops[k].id)));
}

/* ---------- map lines ---------- */
function anchor(el) {
  const tag = el.querySelector('.tag'), ov = tag.querySelector('h2'), b = box(el);
  return { x: b.x + tag.offsetLeft + ov.offsetLeft + ov.offsetWidth / 2, y: b.y + tag.offsetTop + ov.offsetTop + ov.offsetHeight / 2, rx: ov.offsetWidth / 2, ry: ov.offsetHeight / 2 };
}
function buildLines() {
  if (!MAP) return;
  svg.replaceChildren();
  const hb = box(hero), c = { x: hb.x + hb.w / 2, y: hb.y + hb.h / 2 };
  // where a ray from the spread's centre leaves its frame (plus a margin)
  const edge = p => { const dx = p.x - c.x, dy = p.y - c.y, k = Math.min((hb.w / 2 + 50) / Math.abs(dx || 1e-9), (hb.h / 2 + 50) / Math.abs(dy || 1e-9)); return { x: c.x + dx * k, y: c.y + dy * k }; };
  const anchors = stops.map(anchor);
  const pts = [edge(anchors[0]), ...anchors];
  const mk = (cls, d) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', cls); p.setAttribute('d', d); svg.append(p); return p; };
  // spokes from an ellipse around me to every stop
  anchors.forEach(p => {
    const e = edge(p), a = Math.atan2(p.y - c.y, p.x - c.x);
    const tx = p.x - Math.cos(a) * (p.ry + 30), ty = p.y - Math.sin(a) * (p.ry + 30);
    if (Math.hypot(tx - c.x, ty - c.y) > Math.hypot(e.x - c.x, e.y - c.y)) mk('spoke', `M${e.x},${e.y}L${tx},${ty}`);
  });
  // the route: a smooth curve through the stops, start to finish
  const segs = [];
  for (let k = 0; k < pts.length - 1; k++) {
    const p0 = pts[k - 1] || pts[k], p1 = pts[k], p2 = pts[k + 1], p3 = pts[k + 2] || p2, t = .5 / 3;
    segs.push(`M${p1.x},${p1.y}C${p1.x + (p2.x - p0.x) * t},${p1.y + (p2.y - p0.y) * t} ${p2.x - (p3.x - p1.x) * t},${p2.y - (p3.y - p1.y) * t} ${p2.x},${p2.y}`);
  }
  mk('route', segs.join(''));
  segs.forEach(d => mk('done', d));
  svg.parentNode.insertBefore(svg, svg.parentNode.firstChild);
  paintSeen();
}

/* ---------- drawer ---------- */
function fill(i) {
  const s = stops[i];
  drawer.dataset.i = i;
  $('#d-no').textContent = `No. ${s.dataset.n} / ${String(stops.length).padStart(2, '0')}`;
  $('#d-title').textContent = s.dataset.name;
  $('#d-kind').textContent = kindOf(s);
  $('#d-body').innerHTML = s.querySelector('.more').innerHTML;
  const pics = $('#d-pics'); pics.replaceChildren();
  s.querySelectorAll('.board figure').forEach(f => { const g = f.cloneNode(true); g.removeAttribute('style'); g.querySelector('img').loading = 'eager'; pics.append(g); });
  // put the link after the text, pictures after that
  const n = nextOf(i);
  $('#d-next').innerHTML = `<div><span>Next page</span><br>${no(n)} ${n < 0 ? 'Back to the cover' : s === stops[n] ? '' : stops[n].dataset.name}</div><b aria-hidden="true">→</b>`;
  drawer.scrollTop = 0;
}
function openDrawer(i) {
  if (stops[i].classList.contains('end')) return go(i);
  fill(i); drawerOn = true; drawer.classList.add('on'); drawer.setAttribute('aria-hidden', 'false');
  go(i); setTimeout(() => drawer.focus({ preventScroll: true }), 60);
}
function closeDrawer(refit = true) {
  if (!drawerOn) return;
  drawerOn = false; drawer.classList.remove('on'); drawer.setAttribute('aria-hidden', 'true');
  if (refit && MAP) view(cur);
}

/* ---------- pointer: drag, pinch, click-to-advance ---------- */
const ptrs = new Map(); let drag = null, pinch = null, last = { x: innerWidth / 2, y: innerHeight / 2 }, over = null;
vp.addEventListener('pointerdown', e => {
  if (!MAP || e.target.closest('a,button')) return;
  vp.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  cancelAnimationFrame(anim); cancelAnimationFrame(inertia);
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; drag = null; return; }
  drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, vx: 0, vy: 0, el: e.target };
});
vp.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  const p = ptrs.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && ptrs.size === 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    zoomAt(d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch.d = d; return;
  }
  if (!drag) return;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  if (drag.moved > 5) { vp.classList.add('drag'); cursor.classList.add('drag'); }
  const now = performance.now(), dt = Math.max(1, now - drag.t);
  drag.vx = dx / dt * 16; drag.vy = dy / dt * 16; drag.t = now;
  cam.x += dx; cam.y += dy; clampCam(); apply();
});
const up = e => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (pinch) { if (ptrs.size < 2) pinch = null; return; }
  const d = drag; drag = null; vp.classList.remove('drag'); cursor.classList.remove('drag');
  if (!d || e.type === 'pointercancel') return;
  if (d.moved <= 5) {
    const s = d.el.closest('.stop');
    if (s) return openDrawer(stops.indexOf(s));
    if (drawerOn) return closeDrawer();
    return go(nextOf(cur));
  }
  if (reduce.matches) return;
  let vx = d.vx, vy = d.vy;
  const glide = () => { vx *= .92; vy *= .92; cam.x += vx; cam.y += vy; clampCam(); apply(); if (Math.abs(vx) + Math.abs(vy) > .4) inertia = requestAnimationFrame(glide); };
  if (performance.now() - d.t < 80) inertia = requestAnimationFrame(glide);
};
vp.addEventListener('pointerup', up); vp.addEventListener('pointercancel', up);
vp.addEventListener('wheel', e => {
  if (!MAP) return;
  e.preventDefault(); cancelAnimationFrame(anim); cancelAnimationFrame(inertia);
  const k = e.deltaMode === 1 ? 16 : 1;
  if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * k * .0045), e.clientX, e.clientY);
  else { cam.x -= e.deltaX * k; cam.y -= e.deltaY * k; clampCam(); apply(); }
}, { passive: false });

/* ---------- guide cursor + red thread ---------- */
let raf = 0;
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
  last = { x: e.clientX, y: e.clientY }; over = e.target;
  cursor.classList.remove('hide');
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; moveCursor(); });
}, { passive: true });
document.addEventListener('pointerleave', () => cursor.classList.add('hide'));
document.addEventListener('mouseleave', () => { cursor.classList.add('hide'); thread.classList.add('off'); });

function moveCursor() {
  if (!MAP || !fineQ.matches) return;
  cursor.style.transform = `translate3d(${last.x}px,${last.y}px,0)`;
  const t = over && over.closest ? over : document.body;
  const s = t.closest('.stop'), a = t.closest('a,button,[role=button]'), inUI = t.closest('#drawer,#route,#top,#index');
  cursor.classList.toggle('open', !!s && !a && !inUI && !s.classList.contains('end'));
  cursor.classList.toggle('link', !!a);
  let txt;
  if (a && a.dataset.open) txt = `<b>Open</b>${stops[+a.dataset.open].dataset.name}`;
  else if (a) txt = a.classList.contains('visit') || (a.href && a.target === '_blank') ? '<b>Visit</b>↗' : a.dataset.copy ? '<b>Copy</b>' : '';
  else if (inUI) txt = '';
  else if (s && !s.classList.contains('end')) txt = `<b>Open</b>${s.dataset.name}`;
  else if (drawerOn) txt = '<b>Close</b>the page';
  else { const n = nextOf(cur); txt = n < 0 ? '<b>Back</b>to the cover' : `<b>${cur < 0 ? 'Start' : 'Next'}</b>${no(n)} · ${nm(n)}`; }
  if (label.innerHTML !== txt) label.innerHTML = txt;
  label.style.opacity = txt ? 1 : 0;
  drawThread();
}
function drawThread() {
  if (!MAP || !fineQ.matches) return;
  const t = over && over.closest ? over : document.body;
  const hide = drawerOn || !index.hidden || (t.closest && t.closest('.stop,#route,#top,a,button'));
  const n = nextOf(cur), el = n < 0 ? hero : stops[n];
  if (hide) { thread.classList.add('off'); return; }
  const an = n < 0 ? (() => { const b = box(hero); return { x: b.x + b.w / 2, y: b.y + b.h * .45, rx: 140 }; })() : anchor(el);
  let ex = cam.x + an.x * cam.s, ey = cam.y + an.y * cam.s;
  const m = 34, x0 = m, y0 = 86, x1 = vw() - m, y1 = vh() - 96;
  const off = ex < x0 || ex > x1 || ey < y0 || ey > y1;
  if (off) { // clamp to the frame along the line from the cursor
    const dx = ex - last.x, dy = ey - last.y;
    let k = 1;
    if (ex < x0) k = Math.min(k, (x0 - last.x) / dx); if (ex > x1) k = Math.min(k, (x1 - last.x) / dx);
    if (ey < y0) k = Math.min(k, (y0 - last.y) / dy); if (ey > y1) k = Math.min(k, (y1 - last.y) / dy);
    k = Math.max(0, k); ex = last.x + dx * k; ey = last.y + dy * k;
  } else { // stop at the oval's rim
    const a = Math.atan2(last.y - ey, last.x - ex), r = Math.min(an.rx * cam.s + 6, 160);
    ex += Math.cos(a) * r; ey += Math.sin(a) * Math.min(r, 40);
  }
  const len = Math.hypot(ex - last.x, ey - last.y);
  if (len < 40) { thread.classList.add('off'); return; }
  thread.classList.remove('off');
  const sx = last.x + 20 * (ex - last.x) / len, sy = last.y + 20 * (ey - last.y) / len;
  const mx = (sx + ex) / 2, my = (sy + ey) / 2 + Math.min(120, len * .16);
  tPath.setAttribute('d', `M${sx},${sy}Q${mx},${my} ${ex},${ey}`);
  tEnd.setAttribute('cx', ex); tEnd.setAttribute('cy', ey);
  tText.textContent = off ? `${no(n)} ${nm(n)} →` : '';
  const right = ex > vw() - 180;
  tText.setAttribute('x', right ? ex - 14 : ex + 14); tText.setAttribute('y', ey + (ey > vh() - 140 ? -14 : 22));
  tText.setAttribute('text-anchor', right ? 'end' : 'start');
}

/* ---------- controls ---------- */
$('#next').onclick = () => go(nextOf(cur));
$('#prev').onclick = () => go(cur <= -1 ? stops.length - 1 : cur - 1);
$('#where').onclick = () => MAP ? (cur >= 0 && !stops[cur].classList.contains('end') ? openDrawer(cur) : go(nextOf(cur))) : go(nextOf(cur));
$('#overview').onclick = () => { closeDrawer(false); fly(fitTo(bounds(), 0, 1)); };
$('#d-close').onclick = () => closeDrawer();
$('#d-next').onclick = () => { const n = nextOf(+drawer.dataset.i); n < 0 || stops[n].classList.contains('end') ? (closeDrawer(false), go(n)) : openDrawer(n); };
$$('[data-go]').forEach(a => a.addEventListener('click', e => {
  if (!MAP) return; e.preventDefault();
  const id = a.dataset.go; go(id === 'hero' ? -1 : stops.findIndex(s => s.id === id));
}));
stops.forEach((s, i) => {
  s.addEventListener('keydown', e => { if (MAP && (e.key === 'Enter' || e.key === ' ') && e.target === s) { e.preventDefault(); openDrawer(i); } });
  s.addEventListener('focus', () => { if (MAP && cur !== i && !drawerOn) go(i); });
});
$$('.copy').forEach(b => b.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy); toast('Email copied'); }
  catch (e) { toast(b.dataset.copy); }
}));
let tt; function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 2400); }

// index
$('#i-list').innerHTML = stops.map((s, i) => `<li><button type="button" data-i="${i}"><span class="n">${s.dataset.n}</span><span class="t">${s.dataset.name}</span><span class="k">${kindOf(s)}</span></button></li>`).join('');
// contents on the cover, and the contact sheet
$('.toc').innerHTML = stops.map((s, i) => `<li><button type="button" data-open="${i}"><span class="n">${s.dataset.n}</span><span class="t">${s.dataset.name}</span></button></li>`).join('');
$$('[data-open]').forEach(b => b.addEventListener('click', () => { const i = +b.dataset.open; MAP && !stops[i].classList.contains('end') ? openDrawer(i) : go(i); }));
$('#open-index').onclick = () => { index.hidden = false; thread.classList.add('off'); paintSeen(); $('#i-close').focus(); };
$('#i-close').onclick = () => { index.hidden = true; $('#open-index').focus(); drawThread(); };
$('#i-list').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; index.hidden = true; const i = +b.dataset.i; MAP && !stops[i].classList.contains('end') ? openDrawer(i) : go(i); });

addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!index.hidden) return $('#i-close').click(); if (drawerOn) return closeDrawer(); }
  if (!MAP || !index.hidden || /input|textarea/i.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); drawerOn ? $('#d-next').click() : go(nextOf(cur)); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); $('#prev').click(); }
  else if (e.key === 'Home' || e.key === '0') go(-1);
  else if (e.key === '=' || e.key === '+') zoomAt(1.2, vw() / 2, vh() / 2);
  else if (e.key === '-') zoomAt(1 / 1.2, vw() / 2, vh() / 2);
});

/* ---------- phone: follow the scroll ---------- */
const io = new IntersectionObserver(es => {
  if (MAP) return;
  es.forEach(en => { if (en.isIntersecting) { const i = stops.indexOf(en.target); cur = i; if (i >= 0) { seen.add(en.target.id); save(); } paintSeen(); routeLabel(); } });
}, { rootMargin: '-45% 0px -45% 0px' });
[hero, ...stops].forEach(s => io.observe(s));

// the browser's own jump-to-#anchor would scroll the map under the camera
vp.addEventListener('scroll', () => { if (MAP && (vp.scrollTop || vp.scrollLeft)) { vp.scrollTop = 0; vp.scrollLeft = 0; } });
addEventListener('scroll', () => { if (MAP && scrollY) scrollTo(0, 0); });

/* ---------- start ---------- */
fineQ.addEventListener('change', setMode); wideQ.addEventListener('change', setMode);
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => MAP && view(cur, false), 120); });
const fromHash = () => stops.findIndex(s => '#' + s.id === location.hash);
cur = fromHash();
setMode();
if (MAP && cur >= 0) go(cur, false);
setTimeout(() => { if (document.activeElement && document.activeElement.classList.contains('stop')) document.activeElement.blur(); }, 0);
addEventListener('hashchange', () => { const i = fromHash(); if (MAP && i !== cur) go(i); });
document.fonts && document.fonts.ready.then(() => { buildLines(); drawThread(); });
addEventListener('load', () => { buildLines(); setTimeout(() => $$('img[loading=lazy]').forEach(im => { if (MAP) im.loading = 'eager'; }), 1200); });
}
