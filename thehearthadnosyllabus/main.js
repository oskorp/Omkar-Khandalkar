(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;

  /* ---------- Call log: 33 days per row, a lit dot is a night she called ---------- */
  $$('.calls dd').forEach((dd) => {
    const gap = +dd.dataset.gap;
    for (let d = 0; d < 33; d++) {
      const dot = document.createElement('i');
      if (d % gap === 0) dot.className = 'on';
      dd.append(dot);
    }
  });

  /* ---------- Pre-booking form (a Google Apps Script saves each one in Omkar's Sheet and emails him) ---------- */
  const form = $('.slip'), stub = $('.stub'), btn = $('.slip button'), sendErr = $('.send');
  const cleanPhone = (v) => {
    const plus = v.trim().startsWith('+');
    let d = v.replace(/\D/g, '');
    if (plus) return d.length >= 8 && d.length <= 15 && (!d.startsWith('91') || /^91[6-9]\d{9}$/.test(d)) ? '+' + d : null;
    if (d.length === 11 && d[0] === '0') d = d.slice(1);
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
    return /^[6-9]\d{9}$/.test(d) ? '+91' + d : null;
  };
  const rules = {
    n: (v) => (v.trim().length > 1 ? '' : 'Enter your name.'),
    p: (v) => (cleanPhone(v) ? '' : 'Enter a 10-digit mobile number, or start with + and your country code.'),
  };
  const check = (id) => {
    const el = $('#' + id), msg = rules[id](el.value);
    $('#' + id + '-e').textContent = msg;
    msg ? el.setAttribute('aria-invalid', 'true') : el.removeAttribute('aria-invalid');
    return !msg;
  };
  Object.keys(rules).forEach((id) => {
    const el = $('#' + id);
    el.addEventListener('input', () => el.hasAttribute('aria-invalid') && check(id));
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    sendErr.textContent = '';
    const bad = Object.keys(rules).filter((id) => !check(id));
    if (bad.length) return $('#' + bad[0]).focus();
    const data = new URLSearchParams(new FormData(form));
    data.set('name', data.get('name').trim());
    data.set('phone', cleanPhone(data.get('phone')));
    btn.disabled = true;
    btn.textContent = 'Sending…';
    try {
      const res = await fetch(form.getAttribute('action'), {
        method: 'POST',
        body: data, // Sent as plain form data, which Apps Script accepts from other sites.
      });
      if (!res.ok || !(await res.json()).success) throw new Error(res.status);
      $('.who').textContent = ', ' + data.get('name').split(/\s+/)[0];
      const done = () => {
        form.hidden = true;
        stub.hidden = false;
        stub.focus({ preventScroll: true });
        if (window.ScrollTrigger) ScrollTrigger.refresh();
      };
      if (root.classList.contains('motion') && window.gsap) {
        gsap.to(form, {
          y: 260, rotation: 9, opacity: 0, duration: 0.7, ease: 'power2.in',
          onComplete() { done(); gsap.from(stub, { y: -30, rotation: -3, opacity: 0, duration: 0.9, ease: 'expo.out' }); },
        });
      } else done();
    } catch {
      sendErr.textContent = 'Your pre-booking was not sent. Check your connection and try again, or message @inkbyomkar on Instagram.';
      btn.disabled = false;
      btn.textContent = 'Pre-book my copy';
    }
  });

  // The floating button steps aside while the form itself is on screen.
  new IntersectionObserver(([e]) => $('header .pill').classList.toggle('off', e.isIntersecting), { rootMargin: '-15% 0px' }).observe($('#prebook'));

  // Opening a question changes the page length, so scroll positions are measured again.
  $$('.faq details').forEach((d) => d.addEventListener('toggle', () => setTimeout(() => window.ScrollTrigger && ScrollTrigger.refresh(), 550)));

  /* ---------- The song: starts when a reader reaches it, or when they press play ---------- */
  const song = $('.song');
  const playSong = (byHand) => {
    const play = $('.play', song);
    if (!play) return;
    const f = document.createElement('iframe');
    f.title = 'I Think They Call This Love by Matthew Ifield, on YouTube';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.referrerPolicy = 'strict-origin-when-cross-origin'; // YouTube refuses to play without it.
    f.src = `https://www.youtube-nocookie.com/embed/${play.dataset.id}?autoplay=1&playsinline=1&rel=0`;
    play.replaceWith(f);
    if (byHand) f.focus({ preventScroll: true });
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  };
  $('.play').addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    playSong(true);
  });
  // Browsers block sound until the reader has tapped, clicked or pressed a key somewhere on the page.
  // So it starts by itself from that moment on, and the play button stays for everyone else.
  if (root.classList.contains('motion')) {
    let inView = false, touched = false;
    const auto = () => {
      if (inView && (navigator.userActivation ? navigator.userActivation.hasBeenActive : touched)) playSong(false);
    };
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; auto(); }, { threshold: 0.6 }).observe(song);
    ['click', 'keydown'].forEach((n) => addEventListener(n, (e) => {
      touched = true;
      if (!e.target.closest?.('a, button, input, summary')) auto();
    }));
  }

  /* ---------- The book: one angle, set by scrolling, dragging or the three buttons ---------- */
  const spin = $('.spin'), vol = $('.vol'), sides = $$('.sides button');
  const pose = { y: 24 };
  let held = false, grab = null; // held: the reader has turned the book, so scrolling leaves it alone.
  const drawBook = () => {
    vol.style.transform = `rotateX(-5deg) rotateY(${pose.y}deg)`;
    $('.book').style.setProperty('--wide', 0.3 + 0.7 * Math.abs(Math.cos(pose.y * Math.PI / 180))); // The shadow narrows edge-on.
  };
  const turn = (y, duration = 1.1, ease = 'power3.out') => {
    const a = ((y % 360) + 360) % 360, side = a < 58 || a > 270 ? 0 : a < 112 ? 1 : 2;
    sides.forEach((b, i) => b.setAttribute('aria-pressed', i === side));
    if (root.classList.contains('motion') && window.gsap) gsap.to(pose, { y, duration, ease, overwrite: true, onUpdate: drawBook });
    else { pose.y = y; drawBook(); }
  };
  // From wherever the book is, go the short way round.
  sides.forEach((b) => b.addEventListener('click', () => {
    held = true;
    const to = +b.dataset.y;
    turn(to + Math.round((pose.y - to) / 360) * 360, 1.4);
  }));
  spin.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    held = true;
    grab = { x: e.clientX, y: pose.y, v: 0, px: e.clientX, t: e.timeStamp };
    spin.setPointerCapture(e.pointerId);
  });
  spin.addEventListener('pointermove', (e) => {
    if (!grab) return;
    const dt = Math.max(e.timeStamp - grab.t, 1);
    grab.v = grab.v * 0.6 + ((e.clientX - grab.px) / dt) * 0.4;
    grab.px = e.clientX; grab.t = e.timeStamp;
    turn(grab.y + (e.clientX - grab.x) * 0.55, 0.25);
  });
  // Let go and it coasts on a little, as a real book on a table would.
  ['pointerup', 'pointercancel'].forEach((n) => spin.addEventListener(n, (e) => {
    if (!grab) return;
    const fling = e.timeStamp - grab.t < 80 ? Math.max(-150, Math.min(150, grab.v * 130)) : 0;
    const y = grab.y + (grab.px - grab.x) * 0.55 + fling;
    grab = null;
    turn(y, 1.4);
  }));

  /* ---------- Motion ---------- */
  if (!root.classList.contains('motion')) return;
  if (!window.gsap || !window.ScrollTrigger) { root.classList.remove('motion'); return; }

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const small = '(max-aspect-ratio:1/1)';

  if (window.Lenis) {
    const lenis = new Lenis({ lerp: 0.09, anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // The red line from the cover draws itself.
  gsap.set('.flourish path', { strokeDasharray: 1, strokeDashoffset: 1 });
  gsap.to('.t2 .flourish path', { strokeDashoffset: 0, duration: 1.8, stagger: 0.35, ease: 'power2.inOut', delay: 0.3 });
  gsap.to('.close .flourish path', { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '.close', start: 'top 65%', end: 'bottom 95%', scrub: 0.6 } });

  // Drops are decoration, so they only exist when motion is welcome.
  const drops = $('.drops');
  for (let i = 0; i < 46; i++) {
    const d = document.createElement('i');
    d.style.cssText = `left:${(i * 37.7) % 104}%;opacity:${0.35 + (i % 5) * 0.13};animation-duration:${1.3 + (i % 7) * 0.17}s;animation-delay:-${(i * 0.31) % 3}s`;
    drops.append(d);
  }
  const sizeRain = () => drops.style.setProperty('--h', $('.rain').offsetHeight + 'px');
  sizeRain();
  addEventListener('resize', sizeRain);
  new IntersectionObserver(([e]) => drops.classList.toggle('on', e.isIntersecting)).observe($('.rain'));

  const mm = gsap.matchMedia();
  mm.add({ small, any: 'all' }, (ctx) => {
    const isSmall = ctx.conditions.small;
    const apart = isSmall ? 5 : 21;

    // 1. Strangers: the two halves close.
    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: '.meet', start: 'top top', end: '+=150%', pin: true, scrub: 0.7, anticipatePin: 1, invalidateOnRefresh: true },
    })
      .to('.meet .title', { yPercent: -14, opacity: 0, duration: 0.3, ease: 'power1.in' }, 0)
      .fromTo('.meet .l', { x: () => (-apart * innerWidth) / 100 }, { x: 0, duration: 0.6, ease: 'power2.inOut' }, 0.1)
      .fromTo('.meet .r', { x: () => (apart * innerWidth) / 100 }, { x: 0, duration: 0.6, ease: 'power2.inOut' }, 0.1)
      // On phones the art starts small to clear the title, then grows into the space it leaves.
      .to('.meet .art', { scale: () => (isSmall ? gsap.utils.clamp(1, 1.3, (innerWidth * 0.6) / $('.meet .art').offsetWidth) : 1), duration: 0.6, ease: 'power2.inOut' }, 0.1)
      .fromTo('.cap', { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 0.2, ease: 'power2.out' }, 0.58)
      .to({}, { duration: 0.2 });

    // 2. Scraps drift into place.
    $$('.scrap').forEach((s) => {
      gsap.from(s, {
        xPercent: +s.dataset.x * (isSmall ? 0.5 : 1.6), y: +s.dataset.y * 5, rotation: +s.dataset.r * 1.6,
        ease: 'power2.out',
        scrollTrigger: { trigger: s.parentNode, start: 'top 100%', end: isSmall ? 'bottom 90%' : 'bottom 85%', scrub: 0.8 },
      });
    });

    // 3a. The chat arrives one message at a time.
    gsap.from('.msgs li', {
      opacity: 0, y: 24, scale: 0.94, duration: 0.7, stagger: 0.42, ease: 'expo.out',
      scrollTrigger: { trigger: '.msgs', start: 'top 72%', once: true },
    });

    // 3b. Her grapes cross the table.
    gsap.timeline({ scrollTrigger: { trigger: '.table', start: 'center 82%', end: 'center 32%', scrub: 0.7 } })
      .to('.grapes', { x: 385, ease: 'power1.inOut' });

    // 3c. The call, line by line.
    $$('.ln').forEach((l) => gsap.fromTo(l, { opacity: 0.12 }, { opacity: 1, ease: 'none', scrollTrigger: { trigger: l, start: 'top 82%', end: 'top 56%', scrub: true } }));

    // 4. The tear. It opens from the top, she goes, he stays.
    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: '.tear', start: 'top top', end: '+=230%', pin: true, scrub: 0.7, anticipatePin: 1, invalidateOnRefresh: true },
    })
      .to({}, { duration: 0.18 })
      .to('.tear .l', { rotation: -2.6, duration: 0.3, ease: 'power2.in' }, 0.18)
      .to('.tear .r', { rotation: 2.6, duration: 0.3, ease: 'power2.in' }, 0.18)
      .to('.tear .r', { x: () => innerWidth * 0.72, rotation: 9, duration: 0.55, ease: 'power2.in' }, 0.48)
      .to('.tear .l', { x: () => innerWidth * (isSmall ? -0.12 : -0.06), rotation: -1, duration: 0.5, ease: 'power2.out' }, 0.5)
      .from('.under h2', { opacity: 0, x: -50, duration: 0.3, ease: 'power2.out' }, 0.78)
      .from('.under p', { opacity: 0, duration: 0.2 }, 1.02)
      .to({}, { duration: 0.2 });

    // 5. Night
    $$('.calls dl>div').forEach((row) => gsap.from($$('i.on', row), {
      opacity: 0, scale: 0, stagger: { amount: 0.9 }, duration: 0.5, ease: 'back.out(2)',
      scrollTrigger: { trigger: row, start: 'top 82%', once: true },
    }));
    const q = $('.lasts');
    if (!q.dataset.split) {
      q.innerHTML = q.textContent.trim().split(/\s+/).map((w) => `<span>${w}</span>`).join(' ');
      q.dataset.split = 1;
    }
    gsap.fromTo('.lasts span', { opacity: 0.14 }, { opacity: 1, stagger: 0.12, duration: 0.2, ease: 'none', scrollTrigger: { trigger: q, start: 'top 82%', end: 'bottom 62%', scrub: true } });

    // 6. The book turns from its back, past the spine, to face you.
    const face = (s) => { if (!held) turn(172 - 148 * s.progress, 0.9); };
    ScrollTrigger.create({ trigger: '.book', start: 'top 92%', end: 'center 50%', onUpdate: face, onRefresh: face });
  });

  // Headings rise out of the paper.
  $$('.chat h2, .calls h2, .slip h2, .about h2, .parts h2, .author h2, .faq h2').forEach((h) => gsap.from(h, {
    yPercent: 60, clipPath: 'inset(0% -5% 110% -5%)', duration: 1.3, ease: 'expo.out', clearProps: 'all',
    scrollTrigger: { trigger: h, start: 'top 88%', once: true },
  }));

  /* ---------- Touch and cursor ---------- */
  // The book leans a little toward the cursor.
  const ry = gsap.quickTo(spin, 'rotationY', { duration: 0.6, ease: 'power3.out' });
  const rx = gsap.quickTo(spin, 'rotationX', { duration: 0.6, ease: 'power3.out' });

  // Scraps lift under the cursor, or on a tap.
  const lift = (s) => $$('.scrap').forEach((o) => o.classList.toggle('up', o === s));
  $$('.scrap').forEach((s) => {
    s.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && lift(s));
    s.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && lift(null));
    s.addEventListener('click', (e) => e.pointerType !== 'mouse' && lift(s.classList.contains('up') ? null : s));
  });

  gsap.matchMedia().add('(hover: hover) and (pointer: fine)', () => {
    // He and she drift gently with the cursor; the title moves the other way.
    // The offset keeps each picture pushed past its torn edge, so no gap opens there.
    const move = [['.meet .l .art', 9, 7, 9], ['.meet .r .art', 9, 7, -9], ['.meet .branch', -12, -8, 0], ['h1', -9, -6, 0]].map(([s, dx, dy, off]) => ({
      x: gsap.quickTo(s, 'x', { duration: 1.1, ease: 'power3.out' }), y: gsap.quickTo(s, 'y', { duration: 1.1, ease: 'power3.out' }), dx, dy, off,
    }));
    const look = (e) => {
      const nx = (e.clientX / innerWidth) * 2 - 1, ny = (e.clientY / innerHeight) * 2 - 1;
      if (scrollY < innerHeight * 3) move.forEach((m) => { m.x(nx * m.dx + m.off); m.y(Math.abs(ny) * m.dy); });
      if (!grab) {
        const r = spin.getBoundingClientRect();
        if (r.top < innerHeight && r.bottom > 0) { ry(nx * 9); rx(-ny * 5); }
      }
    };
    addEventListener('pointermove', look, { passive: true });

    // Buttons lean toward the cursor.
    $$('.pill, .slip button').forEach((b) => {
      const k = b.matches('.pill') ? 0.3 : 0.05;
      const x = gsap.quickTo(b, 'x', { duration: 0.6, ease: 'power3.out' }), y = gsap.quickTo(b, 'y', { duration: 0.6, ease: 'power3.out' });
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        x((e.clientX - r.left - r.width / 2) * k); y((e.clientY - r.top - r.height / 2) * k * 1.3);
      });
      b.addEventListener('pointerleave', () => { x(0); y(0); });
    });
    return () => removeEventListener('pointermove', look);
  });

  document.fonts.ready.then(() => ScrollTrigger.refresh());
  addEventListener('load', () => ScrollTrigger.refresh());

  /* ---------- Petals: coral before the tear, blue after it, as on the cover ---------- */
  const cv = $('#petals'), c = cv.getContext('2d');
  let W, H, ps;
  const size = () => {
    const r = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * r; cv.height = H * r; c.setTransform(r, 0, 0, r, 0, 0);
    ps = Array.from({ length: W < 800 ? 9 : 16 }, (_, i) => ({
      x: Math.random() * W, y: Math.random() * H, s: 6 + Math.random() * 7, v: 0.35 + Math.random() * 0.5,
      a: Math.random() * 6, w: 0.004 + Math.random() * 0.01, k: i % 5 === 4,
    }));
  };
  size();
  addEventListener('resize', size);
  // The cursor stirs the petals, and a tap or click lets a few more go.
  const wind = { x: -999, y: -999, vx: 0, vy: 0 }, loose = [];
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    wind.vx = gsap.utils.clamp(-24, 24, e.clientX - wind.x); wind.vy = gsap.utils.clamp(-24, 24, e.clientY - wind.y);
    wind.x = e.clientX; wind.y = e.clientY;
  }, { passive: true });
  addEventListener('click', (e) => {
    if (!e.clientX || e.target.closest('form, .book-side')) return;
    for (let i = 0; i < 8 && loose.length < 40; i++) {
      const t = Math.random() * 6.3, f = 1.5 + Math.random() * 3.5;
      loose.push({ x: e.clientX, y: e.clientY, s: 5 + Math.random() * 6, v: 0.8, a: t, w: 0.02, k: i % 4 === 3, vx: Math.cos(t) * f, vy: Math.sin(t) * f - 1.5, life: 1 });
    }
  });
  let after = false, last = scrollY;
  ScrollTrigger.create({ trigger: '.night', start: 'top 60%', endTrigger: '.night', end: 'bottom 40%', onToggle: (s) => (after = s.isActive) });
  gsap.ticker.add(() => {
    if (document.hidden) return;
    const dy = gsap.utils.clamp(-30, 30, scrollY - last);
    last = scrollY;
    c.clearRect(0, 0, W, H);
    wind.vx *= 0.9; wind.vy *= 0.9;
    for (let i = loose.length; i--;) if ((loose[i].life -= 0.009) <= 0) loose.splice(i, 1);
    for (const p of ps.concat(loose)) {
      const near = 1 - Math.hypot(p.x - wind.x, p.y - wind.y) / 150;
      p.vx = (p.vx || 0) * 0.96 + (near > 0 ? wind.vx * near * 0.05 : 0);
      p.vy = (p.vy || 0) * 0.96 + (near > 0 ? wind.vy * near * 0.05 : 0);
      p.x += p.vx; p.y += p.vy;
      p.a += p.w; p.y += p.v - dy * 0.06 * p.v; p.x += Math.sin(p.a * 1.7) * 0.5 - 0.12;
      if (p.y > H + 20) p.y = -20; if (p.y < -20) p.y = H + 20; if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20;
      c.save(); c.translate(p.x, p.y); c.rotate(p.a * 2); c.scale(1, 0.55 + 0.35 * Math.sin(p.a * 3));
      c.fillStyle = after || p.k ? '#7ea3d8' : '#ee6b78'; c.globalAlpha = (after ? 0.5 : 0.65) * Math.min(1, (p.life ?? 1) * 2);
      c.beginPath(); c.moveTo(-p.s, 0); c.quadraticCurveTo(0, -p.s * 0.9, p.s * 1.2, 0); c.quadraticCurveTo(0, p.s * 0.8, -p.s, 0); c.fill(); c.restore();
    }
  });
})();
