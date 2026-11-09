(() => {
  const MOBILE = window.matchMedia('(max-width: 1023px)');
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- Scene videos ----------
  // Each section plays its clip once when it becomes active and holds the last frame; layers crossfade via CSS.
  const layers = new Map(
    [...document.querySelectorAll('.scene-layer')].map((el) => [el.dataset.scene, el])
  );
  let activeScene = '1';

  function srcFor(scene) {
    return `media/video/scene${scene}${MOBILE.matches ? '_m' : ''}.mp4`;
  }

  function posterFor(scene) {
    if (MOBILE.matches) return `media/img/scene${scene}_m_first.jpg`;
    return `media/img/scene${scene}_${REDUCED.matches ? 'last' : 'first'}.jpg`;
  }

  // Only the hero clip loads with the page; the rest are attached shortly before they are needed,
  // so the first paint stays light on mobile data. Each poster stands in until its clip is ready.
  function attach(scene) {
    const video = layers.get(scene)?.querySelector('video');
    if (!video || REDUCED.matches) return;
    const src = srcFor(scene);
    if (!video.src.endsWith(src)) {
      video.src = src;
      video.load();
    }
  }

  function loadSources() {
    layers.forEach((layer, scene) => {
      const video = layer.querySelector('video');
      video.poster = posterFor(scene);
      if (REDUCED.matches) {
        video.removeAttribute('src');
        video.load();
      } else if (scene === '1' || video.src) {
        attach(scene);
      }
    });
  }

  // Warm the remaining clips once the page is idle, one at a time, in scroll order.
  function prefetchRest() {
    if (REDUCED.matches) return;
    // On data-saver or a slow connection, let the nearby-section observer do the loading instead.
    const net = navigator.connection;
    if (net && (net.saveData || /^([23]g|slow-2g)$/.test(net.effectiveType || ''))) return;
    const queue = [...document.querySelectorAll('.section[data-scene]')].map((s) => s.dataset.scene).filter((s) => s !== '1');
    const next = () => {
      const scene = queue.shift();
      if (!scene) return;
      const video = layers.get(scene)?.querySelector('video');
      if (!video) return next();
      if (video.readyState >= 3) return next();
      video.addEventListener('canplaythrough', next, { once: true });
      video.addEventListener('error', next, { once: true });
      attach(scene);
    };
    next();
  }

  function playScene(scene) {
    const video = layers.get(scene)?.querySelector('video');
    if (!video || REDUCED.matches) return;
    try { video.currentTime = 0; } catch (_) { /* not loaded yet */ }
    const p = video.play();
    if (p && p.catch) p.catch(() => {});
  }

  function setScene(scene) {
    if (scene === activeScene) return;
    layers.get(activeScene)?.classList.remove('is-active');
    layers.get(scene)?.classList.add('is-active');
    activeScene = scene;
    playScene(scene);
  }

  loadSources();
  playScene('1');
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
  window.addEventListener('load', () => idle(prefetchRest));
  MOBILE.addEventListener('change', () => { loadSources(); playScene(activeScene); });
  REDUCED.addEventListener('change', () => { loadSources(); playScene(activeScene); });

  // ---------- Section tracking ----------
  const navLinks = [...document.querySelectorAll('.site-nav a')];
  const sections = [...document.querySelectorAll('.section[data-scene]')];

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const section = entry.target;
      setScene(section.dataset.scene);
      navLinks.forEach((a) => a.setAttribute('aria-current', String(a.hash === `#${section.id}`)));
    });
  }, { rootMargin: '-45% 0px -45% 0px' });
  sections.forEach((s) => observer.observe(s));

  // A section within one screen of the viewport gets its clip attached now, ahead of the prefetch queue.
  const nearby = new IntersectionObserver((entries) => {
    entries.forEach((e) => e.isIntersecting && attach(e.target.dataset.scene));
  }, { rootMargin: '100% 0px 100% 0px' });
  sections.forEach((s) => nearby.observe(s));

  // ---------- Mobile menu ----------
  const toggle = document.querySelector('.menu-toggle');
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  toggle.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  navLinks.forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
})();
