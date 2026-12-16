// Click-to-enlarge viewer for every gallery image, with arrows, keyboard and swipe.
{
  const links = [...document.querySelectorAll('a.lb')];
  const box = document.getElementById('lb');
  if (box && links.length) {
    const img = box.querySelector('img'), cap = box.querySelector('figcaption');
    let i = 0, lastFocus = null, x0 = null;
    const show = (n) => {
      i = (n + links.length) % links.length;
      const a = links[i];
      img.src = a.getAttribute('href');
      img.alt = a.querySelector('img')?.alt || '';
      cap.textContent = a.dataset.cap || '';
    };
    const open = (n) => { lastFocus = document.activeElement; show(n); box.hidden = false; document.body.style.overflow = 'hidden'; box.querySelector('.x').focus(); };
    const close = () => { box.hidden = true; document.body.style.overflow = ''; img.removeAttribute('src'); lastFocus?.focus(); };
    links.forEach((a, n) => a.addEventListener('click', (ev) => { ev.preventDefault(); open(n); }));
    box.querySelector('.x').addEventListener('click', close);
    box.querySelector('.prev').addEventListener('click', () => show(i - 1));
    box.querySelector('.next').addEventListener('click', () => show(i + 1));
    box.addEventListener('click', (ev) => { if (ev.target === box) close(); });
    document.addEventListener('keydown', (ev) => {
      if (box.hidden) return;
      if (ev.key === 'Escape') close();
      if (ev.key === 'ArrowLeft') show(i - 1);
      if (ev.key === 'ArrowRight') show(i + 1);
    });
    box.addEventListener('touchstart', (ev) => { x0 = ev.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', (ev) => {
      if (x0 === null) return;
      const dx = ev.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1));
    });
  }
  // keep muted autoplay going on phones that pause it, and only play what's on screen
  const vids = document.querySelectorAll('video[autoplay]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((en) => {
      const v = en.target;
      if (en.isIntersecting) { v.muted = v.muted ?? true; v.play().catch(() => {}); } else if (v.muted) v.pause();
    }), { threshold: 0.25 });
    vids.forEach((v) => io.observe(v));
  }
}
