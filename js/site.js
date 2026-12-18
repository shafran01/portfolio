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
    p.querySelectorAll('video').forEach(v => {
      if (!on) return v.pause();
      v.muted = true;
      if (v.preload === 'none') { v.preload = 'auto'; v.load(); }
      // if the browser refuses autoplay (Safari Low Power Mode), show the play button
      const p2 = v.play();
      if (p2) p2.catch(() => { v.controls = true; });
    });
  });
  document.body.classList.toggle('at-home', page.id === 'home');
  links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + page.id));
  if (small.matches && page.id !== 'home') page.scrollIntoView();
  else scrollTo(0, 0);
}
addEventListener('hashchange', show);
show();
}
