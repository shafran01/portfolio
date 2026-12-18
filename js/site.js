{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const bar = $('.rail i'), sections = $$('main > section[id]'), links = $$('.nav a');

// the blue line fills as you scroll down
let raf = 0;
function update() {
  raf = 0;
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  bar.style.height = (Math.min(1, scrollY / max) * 100) + '%';
  let cur = '';
  sections.forEach(s => { if (s.getBoundingClientRect().top < innerHeight * .4) cur = s.id; });
  links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + cur));
}
addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
addEventListener('resize', update);
update();

// videos play while on screen
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting && !reduce.matches) e.target.play().catch(() => {}); else e.target.pause();
}), { threshold: .3 });
$$('video').forEach(v => { io.observe(v); if (reduce.matches) v.controls = true; });

// copy email
let tt;
$$('.copy').forEach(b => b.addEventListener('click', async () => {
  let msg = 'Email copied';
  try { await navigator.clipboard.writeText(b.dataset.copy); } catch (e) { msg = b.dataset.copy; }
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2400);
}));
}
