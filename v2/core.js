/* Shared engine: smooth scroll, scramble text, cursor, channel nav. */
(function () {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const GLYPHS = '01<>/\\[]{}=+*#%&@$?!~^:;ABCDEFGHJKLMNPQRSTUVWXYZ';

  const OK = (window.OK = { reduced, finePointer });

  /* ---------- scramble ---------- */
  // Decodes el's text from noise into its final string. Returns a promise.
  OK.scramble = function (el, finalText, opts = {}) {
    const text = finalText != null ? finalText : (el.dataset.text || el.textContent);
    el.dataset.text = text;
    if (reduced) { el.textContent = text; return Promise.resolve(); }
    const dur = opts.duration || 900;
    const t0 = performance.now();
    if (el._scrRaf) cancelAnimationFrame(el._scrRaf);
    return new Promise((resolve) => {
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        let out = '';
        for (let i = 0; i < text.length; i++) {
          const c = text[i];
          const lockAt = (i / text.length) * 0.75 + 0.15;
          if (c === ' ' || p >= lockAt) out += c;
          else out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
        el.textContent = out;
        if (p < 1) el._scrRaf = requestAnimationFrame(tick);
        else { el.textContent = text; resolve(); }
      };
      el._scrRaf = requestAnimationFrame(tick);
    });
  };

  // Keeps an element's text in a permanent noisy state, mixing a fraction of the real text.
  OK.noiseText = function (text, clarity) {
    let out = '';
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      out += c === ' ' || Math.random() < clarity ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0];
    }
    return out;
  };

  /* ---------- noise words: always jittering, decode on hover ---------- */
  OK.initNoiseWords = function () {
    document.querySelectorAll('.noise-word').forEach((w) => {
      const word = w.dataset.word;
      w.setAttribute('aria-label', word);
      w.innerHTML = `<span class="nw-mono" aria-hidden="true"></span>`;
      const span = w.firstChild;
      let clear = false, timer;
      const jitter = () => { if (!clear) span.textContent = OK.noiseText(word, 0.35); };
      if (reduced) { span.textContent = word; span.className = 'nw-serif'; return; }
      jitter();
      timer = setInterval(jitter, 90);
      const decode = () => {
        clear = true;
        span.className = 'nw-serif';
        OK.scramble(span, word, { duration: 450 });
      };
      const corrupt = () => { clear = false; span.className = 'nw-mono'; };
      w.addEventListener('mouseenter', decode);
      w.addEventListener('mouseleave', corrupt);
      w.addEventListener('focus', decode);
      w.addEventListener('blur', corrupt);
      w.tabIndex = 0;
      w._decode = decode; w._corrupt = corrupt;
    });
  };

  /* ---------- cursor ---------- */
  OK.initCursor = function () {
    if (!finePointer || reduced) return;
    const c = document.createElement('div');
    c.className = 'cursor';
    c.innerHTML = '<div class="cursor__ring"></div><div class="cursor__dot"></div><div class="cursor__label"></div>';
    document.body.appendChild(c);
    root.classList.add('has-cursor');
    const label = c.querySelector('.cursor__label');
    const ring = c.querySelector('.cursor__ring');
    const dot = c.querySelector('.cursor__dot');
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y;
    addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; OK.mouse = { x, y }; }, { passive: true });
    const loop = () => {
      rx += (x - rx) * 0.2; ry += (y - ry) * 0.2;
      dot.style.transform = `translate(${x}px, ${y}px) translate(-50%,-50%)`;
      ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%,-50%)`;
      label.style.transform = `translate(${rx}px, ${ry}px)`;
      requestAnimationFrame(loop);
    };
    loop();
    document.addEventListener('pointerover', (e) => {
      const t = e.target.closest('a, button, [data-cursor]');
      if (t) { c.classList.add('is-hover'); label.textContent = t.dataset.cursor || ''; }
    });
    document.addEventListener('pointerout', (e) => {
      const t = e.target.closest('a, button, [data-cursor]');
      if (t && !t.contains(e.relatedTarget)) c.classList.remove('is-hover');
    });
  };

  /* ---------- smooth scroll ---------- */
  OK.initScroll = function () {
    if (reduced || !window.Lenis) return null;
    const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
    OK.lenis = lenis;
    if (window.gsap && window.ScrollTrigger) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
    return lenis;
  };

  OK.goTo = function (target, offset) {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    if (OK.lenis) OK.lenis.scrollTo(el, { offset: offset || 0, duration: 1.4, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  };

  /* ---------- nav: channels, hide on scroll, sheet ---------- */
  OK.initNav = function () {
    const nav = document.querySelector('.nav');
    const sheet = document.querySelector('.sheet');
    const menuBtn = document.querySelector('.nav__menu');
    const closeBtn = document.querySelector('.sheet__close');
    const chLinks = [...document.querySelectorAll('[data-ch]')];
    const freqEl = document.querySelector('.nav__freq');

    document.querySelectorAll('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        const id = a.getAttribute('href');
        if (id.length < 2 || !document.querySelector(id)) return;
        e.preventDefault();
        if (sheet) closeSheet();
        OK.goTo(id);
      });
    });

    const openSheet = () => { sheet.classList.add('is-open'); menuBtn.setAttribute('aria-expanded', 'true'); OK.lenis && OK.lenis.stop(); sheet.querySelector('a').focus(); };
    const closeSheet = () => { if (!sheet.classList.contains('is-open')) return; sheet.classList.remove('is-open'); menuBtn.setAttribute('aria-expanded', 'false'); OK.lenis && OK.lenis.start(); };
    menuBtn && menuBtn.addEventListener('click', openSheet);
    closeBtn && closeBtn.addEventListener('click', () => { closeSheet(); menuBtn.focus(); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

    // keyboard channel switching: 1–7
    const sections = [...new Set(chLinks.map((a) => a.getAttribute('href')))].map((id) => document.querySelector(id)).filter(Boolean);
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea/i.test(document.activeElement.tagName)) return;
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= sections.length) OK.goTo(sections[n - 1]);
    });

    // active channel
    let last = -1, lastY = scrollY;
    const update = () => {
      const mid = innerHeight * 0.45;
      let idx = 0;
      sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= mid) idx = i; });
      if (sections.length && idx !== last) {
        last = idx;
        const id = '#' + sections[idx].id;
        chLinks.forEach((a) => a.classList.toggle('is-on', a.getAttribute('href') === id));
        if (freqEl) OK.scramble(freqEl, `CH 0${idx + 1} · ${sections[idx].dataset.chName || ''}`, { duration: 500 });
        document.body.classList.toggle('is-flip', sections[idx].hasAttribute('data-flip'));
        OK.onPalette && OK.onPalette();
      }
      const y = scrollY;
      if (nav) nav.classList.toggle('is-hidden', y > lastY && y > innerHeight * 0.8 && !document.querySelector('.sheet.is-open'));
      lastY = y;
    };
    addEventListener('scroll', update, { passive: true });
    update();
  };

  /* ---------- UI that follows the cursor ---------- */
  OK.initFollow = function () {
    if (!finePointer || reduced) return;
    // magnetic: element leans toward the cursor
    document.querySelectorAll('[data-magnetic]').forEach((el) => {
      const k = parseFloat(el.dataset.magnetic) || 0.32;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.classList.add('is-pulling');
        el.style.translate = `${(e.clientX - r.left - r.width / 2) * k}px ${(e.clientY - r.top - r.height / 2) * k}px`;
      });
      el.addEventListener('pointerleave', () => { el.classList.remove('is-pulling'); el.style.translate = ''; });
    });
    // tilt: surface turns to face the cursor
    document.querySelectorAll('[data-tilt]').forEach((el) => {
      const deg = parseFloat(el.dataset.tilt) || 9;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.classList.add('is-tilting');
        el.style.transform = `perspective(900px) rotateX(${-y * deg}deg) rotateY(${x * deg}deg)`;
      });
      el.addEventListener('pointerleave', () => { el.classList.remove('is-tilting'); el.style.transform = ''; });
    });
    // spotlight: a glow that tracks the cursor across a surface
    const spot = (el, e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', e.clientX - r.left + 'px');
      el.style.setProperty('--my', e.clientY - r.top + 'px');
    };
    document.querySelectorAll('[data-spot]').forEach((el) => {
      el.addEventListener('pointermove', (e) => spot(el, e));
      el.addEventListener('pointerleave', () => { el.style.removeProperty('--mx'); el.style.removeProperty('--my'); });
    });
    document.querySelectorAll('[data-spot-each]').forEach((wrap) => {
      const items = wrap.querySelectorAll(wrap.dataset.spotEach);
      wrap.addEventListener('pointermove', (e) => items.forEach((it) => spot(it, e)));
      wrap.addEventListener('pointerleave', () => items.forEach((it) => { it.style.removeProperty('--mx'); it.style.removeProperty('--my'); }));
    });
    // follower: element chases the cursor inside its parent
    document.querySelectorAll('[data-follow]').forEach((el) => {
      const host = el.parentElement;
      host.addEventListener('pointermove', (e) => {
        const r = host.getBoundingClientRect();
        el.style.translate = `${e.clientX - r.left - r.width / 2}px ${e.clientY - r.top - r.height / 2}px`;
      });
      host.addEventListener('pointerleave', () => (el.style.translate = ''));
    });
  };

  /* ---------- theme: dark / light, remembered ---------- */
  OK.initTheme = function () {
    const btns = document.querySelectorAll('[data-theme-toggle]');
    const meta = document.querySelector('meta[name="theme-color"]');
    const apply = (t, save) => {
      root.dataset.theme = t;
      if (save) { try { localStorage.setItem('ok-theme', t); } catch (e) {} }
      if (meta) meta.content = t === 'light' ? '#f0eee7' : '#0b0b0a';
      btns.forEach((b) => {
        b.setAttribute('aria-pressed', String(t === 'light'));
        const l = b.querySelector('span');
        if (l) l.textContent = t === 'light' ? 'Light' : 'Dark';
        b.setAttribute('aria-label', 'Switch to ' + (t === 'light' ? 'dark' : 'light') + ' mode');
      });
      OK.onPalette && OK.onPalette();
    };
    apply(root.dataset.theme === 'light' ? 'light' : 'dark');
    btns.forEach((b) => b.addEventListener('click', () => apply(root.dataset.theme === 'light' ? 'dark' : 'light', true)));
    matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => {
      let saved = null; try { saved = localStorage.getItem('ok-theme'); } catch (er) {}
      if (!saved) apply(e.matches ? 'light' : 'dark');
    });
  };

  /* ---------- reveal: masked lines ---------- */
  OK.initReveals = function () {
    const els = document.querySelectorAll('[data-reveal]');
    if (reduced || !window.gsap) { els.forEach((el) => (el.style.visibility = 'visible')); return; }
    els.forEach((el) => {
      gsap.set(el, { visibility: 'visible' });
      if (el.dataset.reveal === 'lines' && window.SplitText) {
        SplitText.create(el, {
          type: 'lines', mask: 'lines', autoSplit: true,
          onSplit: (self) => gsap.from(self.lines, { yPercent: 110, stagger: 0.08, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } }),
        });
      } else if (el.dataset.reveal === 'decode') {
        el.dataset.text = el.textContent;
        ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => OK.scramble(el, null, { duration: 1100 }) });
      } else {
        gsap.from(el, { y: 40, autoAlpha: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
      }
    });
  };
})();
