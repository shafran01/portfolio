{
const pages = [...document.querySelectorAll('.page')];
const links = [...document.querySelectorAll('.list a')];
const small = matchMedia('(max-width: 760px)');

function show() {
  const id = decodeURIComponent(location.hash.slice(1));
  const page = pages.find(p => p.id === id) || pages[0];
  pages.forEach(p => {
    const on = p === page;
    p.classList.toggle('on', on);
    p.querySelectorAll('video:not(.bg)').forEach(v => {
      if (!on) return v.pause();
      v.muted = true;
      if (v.preload === 'none') { v.preload = 'auto'; v.load(); }
      // if the browser refuses autoplay (Safari Low Power Mode), show the play button
      const p2 = v.play();
      if (p2) p2.catch(() => { v.controls = true; });
    });
  });
  document.body.classList.toggle('at-home', page.id === 'home');
  fit(); // size the frames first: some sites lay themselves out once, at load
  // load the live site only once its page is on screen and laid out
  setTimeout(() => page.querySelectorAll('iframe[data-src]').forEach(f => { if (!f.src) { fit(); f.src = f.dataset.src; } }), 150);
  links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + page.id));
  if (small.matches && page.id !== 'home') page.scrollIntoView();
  else scrollTo(0, 0);
}
// live sites run at their real size (no scaling, so every tap lands):
// desktop sites get a wide window, the Door app a phone-width one.
function fit() {
  document.querySelectorAll('.page.on .site').forEach(box => {
    const f = box.firstElementChild;
    const room = box.closest('.page').clientWidth - 48;
    let W, H;
    if (small.matches) { W = room + 12; H = Math.round(innerHeight * .78); }
    else if (box.classList.contains('phone')) {
      const n = box.parentElement.querySelectorAll(':scope > .site.phone').length;
      W = Math.min(375, Math.floor((room - 22 * (n - 1)) / n)); H = Math.round(Math.min(innerHeight * .78, 780));
    } else { W = Math.min(room, 1100); H = Math.round(Math.min(innerHeight * .68, W * .66)); }
    f.style.width = W + 'px'; f.style.height = H + 'px'; f.style.transform = '';
    box.style.width = W + 'px'; box.style.height = H + 'px';
  });
}
addEventListener('resize', fit);
addEventListener('hashchange', show);
// tapping the project you're already on still takes you to it
links.forEach(a => a.addEventListener('click', () => { if (a.getAttribute('href') === location.hash) setTimeout(show); }));
show();

// home background: the clip plays in slow motion (about 10 seconds) on a plain loop
const bg = document.querySelector('.home .bg');
if (bg) {
  const slow = () => { bg.defaultPlaybackRate = 0.5; bg.playbackRate = 0.5; };
  slow(); bg.addEventListener('loadedmetadata', slow); bg.addEventListener('play', slow);
  const sync = () => bg.closest('.page').classList.contains('on') ? bg.play().catch(() => {}) : bg.pause();
  addEventListener('hashchange', sync); sync();
}
}
