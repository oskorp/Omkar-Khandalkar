/* Shared behaviour for the long-form case study pages. */
(function () {
  var html = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Theme: follow the device, like the homepage; the button flips it for this visit. */
  var lightQ = window.matchMedia('(prefers-color-scheme: light)');
  var themeBtn = document.getElementById('themeToggle');
  var sun = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var moon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  function applyTheme(t) {
    html.setAttribute('data-theme', t);
    var bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.setAttribute('content', t === 'light' ? '#ffffff' : '#000000');
    if (themeBtn) {
      themeBtn.innerHTML = t === 'light' ? moon : sun;
      themeBtn.setAttribute('aria-label', t === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
      themeBtn.setAttribute('aria-pressed', t === 'light' ? 'true' : 'false');
    }
  }
  /* A page can keep its own brand theme with data-theme-lock on <html>. */
  if (!html.hasAttribute('data-theme-lock')) {
    applyTheme(lightQ.matches ? 'light' : 'dark');
    lightQ.addEventListener('change', function () { applyTheme(lightQ.matches ? 'light' : 'dark'); });
  }
  if (themeBtn) themeBtn.addEventListener('click', function () {
    applyTheme(html.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
  });

  /* Split chapter headings into words; words inside <em> are the accent words. */
  document.querySelectorAll('.wh').forEach(function (h) {
    var label = h.textContent.replace(/\s+/g, ' ').trim();
    var out = [];
    h.childNodes.forEach(function (n) {
      var key = n.nodeType === 1 && n.tagName === 'EM';
      (n.textContent || '').split(/\s+/).filter(Boolean).forEach(function (w) { out.push({ w: w, k: key }); });
    });
    h.setAttribute('aria-label', label);
    h.innerHTML = out.map(function (o, i) {
      return '<span class="x' + (o.k ? ' k' : '') + '" aria-hidden="true" style="transition-delay:' + (i * 0.045).toFixed(3) + 's">' + o.w + '</span>';
    }).join('');
  });

  /* Reveal on scroll */
  var targets = document.querySelectorAll('.wh, .rv');
  if (reduce || !('IntersectionObserver' in window)) {
    targets.forEach(function (t) { t.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); e.target.dispatchEvent(new CustomEvent('reveal')); io.unobserve(e.target); }
      });
    }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
    targets.forEach(function (t) { io.observe(t); });
  }

  /* Chapter rail + progress */
  var rail = document.querySelector('.rail');
  var links = rail ? Array.prototype.slice.call(rail.querySelectorAll('a[href^="#"]')) : [];
  var secs = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
  var bar = document.querySelector('.progress');
  var hero = document.querySelector('.hero');
  var ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY, vh = window.innerHeight;
    var max = document.documentElement.scrollHeight - vh;
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? y / max : 0) + ')';
    if (rail && hero) rail.classList.toggle('show', y > hero.offsetHeight * 0.45);
    var cur = 0;
    secs.forEach(function (s, i) { if (s && s.getBoundingClientRect().top < vh * 0.4) cur = i; });
    links.forEach(function (a, i) {
      var on = i === cur;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* Lightbox */
  var lb = document.createElement('div');
  lb.className = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Enlarged image'); lb.tabIndex = -1;
  lb.innerHTML = '<img alt="">';
  document.body.appendChild(lb);
  var lbImg = lb.querySelector('img'), lbFrom = null;
  function closeLb() { lb.classList.remove('open'); document.body.style.overflow = ''; if (lbFrom) lbFrom.focus(); }
  document.querySelectorAll('[data-zoom]').forEach(function (b) {
    b.addEventListener('click', function () {
      var img = b.querySelector('img');
      lbImg.src = img.currentSrc || img.src; lbImg.alt = img.alt;
      lbFrom = b; lb.classList.add('open'); document.body.style.overflow = 'hidden'; lb.focus();
    });
  });
  lb.addEventListener('click', closeLb);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && lb.classList.contains('open')) closeLb(); });

  window.CS = { reduce: reduce };
})();
