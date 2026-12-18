{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
document.documentElement.classList.add('js');

const sections = $$('main > section');
const rail = $('.rail'), fill = rail.querySelector('.fill'), head = rail.querySelector('.head');
const navLinks = $$('.nav a');

// one tick on the line for every section
const ticks = sections.map(s => {
  const t = document.createElement('i');
  t.className = 'tick';
  t.innerHTML = `<span>${s.dataset.label}</span>`;
  t.addEventListener('click', () => s.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth' }));
  rail.append(t);
  return t;
});

let stops = [];
function measure() {
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const off = innerHeight * .35;
  stops = sections.map(s => Math.min(1, Math.max(0, (s.offsetTop - off) / max)));
  stops[0] = 0;
  const h = rail.clientHeight;
  ticks.forEach((t, i) => t.style.top = stops[i] * h + 'px');
  update();
}

let raf = 0;
function update() {
  raf = 0;
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const p = Math.min(1, Math.max(0, scrollY / max));
  const y = p * rail.clientHeight;
  fill.style.height = y + 'px';
  head.style.top = y + 'px';
  let cur = 0;
  stops.forEach((s, i) => { if (p >= s - .002) cur = i; });
  ticks.forEach((t, i) => { t.classList.toggle('on', i <= cur); t.classList.toggle('cur', i === cur); });
  const id = sections[cur].id;
  navLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + id));
}
addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
addEventListener('resize', measure);
addEventListener('load', measure);
new ResizeObserver(measure).observe(document.body);
measure();

// videos play only while on screen
const vio = new IntersectionObserver(es => es.forEach(e => {
  const v = e.target;
  if (e.isIntersecting && !reduce.matches) v.play().catch(() => {}); else v.pause();
}), { threshold: .35 });
$$('video').forEach(v => {
  vio.observe(v);
  if (reduce.matches) v.controls = true;
});

// gentle reveal
const rio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
$$('.sec-head, .services li, .ethic, .case, .site, .print article, .paint, .reach, .flow').forEach(el => { el.classList.add('reveal'); rio.observe(el); });

// copy email
let tt;
$$('.copy').forEach(b => b.addEventListener('click', async () => {
  let msg = 'Email copied';
  try { await navigator.clipboard.writeText(b.dataset.copy); } catch (e) { msg = b.dataset.copy; }
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2400);
}));
}
