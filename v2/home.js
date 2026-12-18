/* Home: boot → hero wave → tuner → circuit → board → meters. */
document.addEventListener('DOMContentLoaded', () => {
  const OK = window.OK;
  const root = document.documentElement;
  const R = OK.reduced;
  const hasGsap = !!(window.gsap && window.ScrollTrigger);

  if (hasGsap) {
    gsap.registerPlugin(ScrollTrigger);
    if (window.SplitText) gsap.registerPlugin(SplitText);
    ScrollTrigger.config({ ignoreMobileResize: true });
  } else {
    root.classList.remove('motion');
  }

  OK.initScroll();
  OK.initCursor();
  OK.initNoiseWords();
  OK.initTheme();
  OK.initNav();
  OK.initFollow();

  /* =========================================================
     Static noise painter (shared by boot and TV)
     ========================================================= */
  function makeNoise(canvas, w, h) {
    const ctx = canvas.getContext('2d');
    canvas.width = w; canvas.height = h;
    const img = ctx.createImageData(w, h);
    const buf = new Uint32Array(img.data.buffer);
    let roll = 0;
    return function paint(amount, tint) {
      roll = (roll + 3) % h;
      for (let i = 0; i < buf.length; i++) {
        const y = (i / w) | 0;
        const band = Math.abs(y - roll) < 6 ? 60 : 0;
        const v = (Math.random() * 255 * amount + band) | 0;
        const a = (amount * 255) | 0;
        buf[i] = (a << 24) | (v << 16) | (tint ? (v * 0.75) << 8 : v << 8) | (tint ? v * 0.6 : v);
      }
      ctx.putImageData(img, 0, 0);
    };
  }

  /* =========================================================
     BOOT: scan → find signal → CRT power-on
     ========================================================= */
  const boot = document.getElementById('boot');
  const heroTitle = document.getElementById('heroTitle');
  const runHeroIn = () => {
    if (!hasGsap || R) return;
    gsap.fromTo('.hero__title .line', { yPercent: 40, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 1.3, stagger: 0.09, ease: 'expo.out' });
    gsap.fromTo('.hero__bottom > *, .status, .hero__monitor', { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 1.1, stagger: 0.06, ease: 'expo.out', delay: 0.25 });
  };

  const S = OK.sound;
  OK.initSoundToggle && OK.initSoundToggle();

  if (!boot || R || !hasGsap) {
    boot && boot.remove();
    runHeroIn();
  } else {
    const fast = root.classList.contains('booted-before');
    try { sessionStorage.setItem('ok-booted', '1'); } catch (e) {}
    OK.lenis && OK.lenis.stop();
    const bc = document.getElementById('bootNoise');
    const paint = makeNoise(bc, 200, 120);
    let noiseAmt = 0.55, alive = true;
    (function loop() { if (!alive) return; paint(noiseAmt); requestAnimationFrame(loop); })();

    const nameEl = document.getElementById('bootName');
    const logEl = document.getElementById('bootLog');
    const bar = document.getElementById('bootBar');
    const line = document.getElementById('bootLine');
    const gate = document.getElementById('bootGate');
    const skipHint = boot.querySelector('.boot__skip');
    let tl = null, done = false;

    const finish = () => {
      if (done) return; done = true;
      tl && tl.kill();
      S && S.lock();
      const out = gsap.timeline({ onComplete: () => { alive = false; boot.remove(); OK.lenis && OK.lenis.start(); ScrollTrigger.refresh(); } });
      out.to('.boot__inner, .boot__skip, .boot__gate', { autoAlpha: 0, duration: 0.18 })
         .to(bc, { autoAlpha: 0, duration: 0.22 }, 0)
         .set(line, { opacity: 1 })
         .fromTo(line, { scaleX: 0 }, { scaleX: 1, duration: 0.32, ease: 'expo.out' })
         .add(() => S && S.powerOn())
         .set(boot, { background: 'transparent' })
         .to('.boot__half--t', { yPercent: -100, duration: 0.85, ease: 'expo.inOut' })
         .to('.boot__half--b', { yPercent: 100, duration: 0.85, ease: 'expo.inOut' }, '<')
         .to(line, { scaleY: 30, opacity: 0, duration: 0.45, ease: 'expo.out' }, '<')
         .add(runHeroIn, '<0.15');
    };
    const armSkip = () => ['click', 'keydown', 'wheel', 'touchstart'].forEach((ev) => addEventListener(ev, finish, { once: true, passive: true }));

    // the scan itself; sound rides along if it is on
    const runScan = (short) => {
      tl = gsap.timeline({ onComplete: finish });
      if (short) {
        S && S.boot(0.6);
        tl.to(bar, { scaleX: 1, duration: 0.5, ease: 'power2.inOut' })
          .add(() => { logEl.textContent = 'SIGNAL LOCKED'; noiseAmt = 0.15; });
        OK.scramble(nameEl, 'OMKAR KHANDALKAR', { duration: 450 });
      } else {
        S && S.boot(1.85);
        const logs = ['SCANNING 88.0 MHz', 'SCANNING 96.4 MHz', 'SIGNAL FOUND · 104.8', 'DECODING…', 'COMPLEX → SIMPLE'];
        tl.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 1.7, ease: 'power2.inOut' }, 0);
        logs.forEach((l, i) => tl.add(() => OK.scramble(logEl, l, { duration: 260 }), i * 0.33));
        tl.add(() => OK.scramble(nameEl, 'OMKAR KHANDALKAR', { duration: 1200 }), 0.25);
        tl.to({ v: 0.55 }, { v: 0.08, duration: 1.4, ease: 'power2.in', onUpdate() { noiseAmt = this.targets()[0].v; } }, 0.35);
        tl.to({}, { duration: 0.15 });
      }
      setTimeout(armSkip, 60);
    };

    gsap.set('.hero__title .line, .hero__bottom > *, .status, .hero__monitor', { autoAlpha: 0 });

    // Decide about sound. Browsers only allow audio after a click or key press,
    // so on a first visit we ask once; afterwards we remember the answer.
    const pref = S ? S.pref() : 'off';
    const begin = () => {
      if (!S || !S.supported || pref === 'off') return runScan(fast);
      if (S.probe()) { S.enable(false).then(() => runScan(fast)); return; }
      if (fast) return runScan(true); // repeat visit in this session: stay quick and quiet
      // first visit: hold on "signal found" and ask
      logEl.textContent = 'SIGNAL FOUND';
      OK.scramble(nameEl, 'OMKAR KHANDALKAR', { duration: 900 });
      gsap.to(bar, { scaleX: 0.35, duration: 0.8, ease: 'power2.out' });
      noiseAmt = 0.4;
      skipHint.style.visibility = 'hidden';
      gate.hidden = false;
      gsap.fromTo(gate, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'expo.out' });
      let decided = false;
      const decide = async (withSound) => {
        if (decided) return; decided = true;
        clearTimeout(auto);
        removeEventListener('keydown', onKey);
        boot.removeEventListener('click', onBootClick);
        if (withSound) await S.enable(true);
        gsap.to(gate, { autoAlpha: 0, duration: 0.2 });
        skipHint.style.visibility = '';
        runScan(false);
      };
      const onKey = (e) => { if (e.key === 'Escape') decide(false); else decide(true); };
      const onBootClick = (e) => { if (!e.target.closest('[data-silent]')) decide(true); };
      gate.querySelector('[data-silent]').addEventListener('click', (e) => { e.stopPropagation(); decide(false); });
      addEventListener('keydown', onKey);
      boot.addEventListener('click', onBootClick);
      addEventListener('wheel', () => decide(false), { once: true, passive: true });
      const auto = setTimeout(() => decide(false), 6000);
    };

    // never start (or make noise) in a background tab: wait until it is shown
    if (document.visibilityState === 'visible') begin();
    else document.addEventListener('visibilitychange', function once() {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', once);
      begin();
    });
  }

  /* =========================================================
     HERO WAVE: noise on the left, clarity on the right.
     Cursor movement injects noise.
     ========================================================= */
  const wave = document.getElementById('heroWave');
  if (wave) {
    const ctx = wave.getContext('2d');
    const hero = document.getElementById('signal');
    const roNoise = document.getElementById('roNoise');
    const roClar = document.getElementById('roClar');
    let W, H, dpr, t = 0, energy = 0, mx = 0.5, my = 0.5, lastX = 0, lastY = 0, visible = true;
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = hero.clientWidth; H = hero.clientHeight;
      wave.width = W * dpr; wave.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize(); addEventListener('resize', resize);
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height;
      const d = Math.hypot(e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX; lastY = e.clientY;
      energy = Math.min(1, energy + d / 500);
      mx = nx; my = ny;
    }, { passive: true });
    new IntersectionObserver(([en]) => (visible = en.isIntersecting)).observe(hero);

    let cSig = '#3ddc84', cWave = '238,234,225';
    const readPalette = () => {
      const cs = getComputedStyle(hero);
      cSig = cs.getPropertyValue('--signal').trim() || cSig;
      cWave = cs.getPropertyValue('--wave').trim() || cWave;
    };
    const prev = OK.onPalette;
    OK.onPalette = () => { prev && prev(); readPalette(); };
    readPalette();
    const LINES = 5;
    let frame = 0;
    const draw = () => {
      requestAnimationFrame(draw);
      if (!visible) return;
      t += R ? 0 : 0.016;
      energy *= 0.965;
      ctx.clearRect(0, 0, W, H);
      const base = H * 0.66;
      for (let l = 0; l < LINES; l++) {
        const isMain = l === 2;
        ctx.beginPath();
        ctx.lineWidth = isMain ? 1.6 : 1;
        ctx.strokeStyle = isMain ? cSig : `rgba(${cWave},${0.09 + l * 0.025})`;
        const off = (l - 2) * 16;
        for (let x = 0; x <= W; x += 3) {
          const u = x / W;
          const chaos = Math.pow(1 - u, 2.2);               // complexity fades left → right
          const near = Math.exp(-Math.pow((u - mx) * 5, 2)); // cursor injects noise locally
          const amp = 26 + l * 3;
          const clean = Math.sin(u * 9 + t * 1.4 + l * 0.6) * amp * (0.35 + 0.65 * u);
          const n = (Math.random() - 0.5) * (chaos * 70 + near * energy * 160) + Math.sin(u * 140 + t * 9 + l) * chaos * 18;
          const y = base + off + clean * (1 - chaos * 0.6) + n;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      if (roNoise && ++frame % 6 === 0) {
        const nz = Math.round(12 + energy * 88);
        roNoise.textContent = String(nz).padStart(2, '0') + '%';
        roClar.textContent = 100 - nz + '%';
      }
    };
    draw();
  }

  /* =========================================================
     THE TUNER (signature move)
     ========================================================= */
  const tuner = document.getElementById('work');
  if (tuner) {
    const stationBtns = [...tuner.querySelectorAll('.station')];
    const STATIONS = stationBtns.map((b) => parseFloat(b.dataset.freq));
    const names = stationBtns.map((b) => b.dataset.name);
    const N = STATIONS.length;
    const F0 = 88, F1 = 108;
    const imgs = [...tuner.querySelectorAll('.screen__img')];
    const projs = [...tuner.querySelectorAll('.proj')];
    const needle = document.getElementById('needle');
    const freqEl = document.getElementById('freq');
    const tag = document.getElementById('screenTag');
    const chEl = document.getElementById('screenCh');
    const lockText = document.getElementById('lockText');
    const screen = document.getElementById('screen');
    const tv = document.getElementById('tvNoise');
    const paintTv = makeNoise(tv, 160, 100);

    // position station buttons on the band from their frequencies
    stationBtns.forEach((b, i) => (b.style.left = ((STATIONS[i] - F0) / (F1 - F0)) * 100 + '%'));

    // Scroll progress → frequency: a short lead-in, then hold / sweep / hold … so each station locks.
    const LEAD = 0.06, SWEEP = 0.12, HOLDLEN = (1 - LEAD - SWEEP * (N - 1)) / N;
    const SEG = [[0, LEAD, 88.6, STATIONS[0]]];
    const HOLD = [];
    let p0 = LEAD;
    STATIONS.forEach((f, i) => {
      SEG.push([p0, p0 + HOLDLEN, f, f]); HOLD.push(p0 + HOLDLEN / 2); p0 += HOLDLEN;
      if (i < N - 1) { SEG.push([p0, p0 + SWEEP, f, STATIONS[i + 1]]); p0 += SWEEP; }
    });
    const ease = (x) => x * x * (3 - 2 * x);
    const progToFreq = (p) => {
      for (const [a, b, fa, fb] of SEG) if (p <= b) return fa + (fb - fa) * ease((p - a) / (b - a || 1));
      return STATIONS[N - 1];
    };

    let current = -1, strength = 0, freq = F0, inView = false, lastTitleTick = 0, wasLocked = false;
    const titles = projs.map((p) => p.querySelector('.proj__title'));

    const setFreq = (f) => {
      freq = f;
      const pct = ((f - F0) / (F1 - F0)) * 100;
      needle.style.left = pct + '%';
      freqEl.textContent = f.toFixed(1);
      let best = 0, dist = 99;
      STATIONS.forEach((s, i) => { const d = Math.abs(s - f); if (d < dist) { dist = d; best = i; } });
      strength = Math.max(0, 1 - dist / 2.2);
      const locked = dist < 0.15;
      tuner.classList.toggle('is-locked', locked);
      if (S && Math.abs(f - (setFreq.last || f)) > 0.001) S.tuner(strength);
      if (S && locked && !wasLocked && setFreq.last != null) S.lock();
      wasLocked = locked; setFreq.last = f;
      if (best !== current) {
        current = best;
        imgs.forEach((im, i) => im.classList.toggle('is-on', i === best));
        projs.forEach((p, i) => p.classList.toggle('is-on', i === best));
        stationBtns.forEach((b, i) => b.classList.toggle('is-on', i === best));
        chEl.textContent = '0' + (best + 1);
      }
      lockText.textContent = locked ? `SIGNAL LOCKED · ${names[best]}` : strength > 0.2 ? `TUNING… ${Math.round(strength * 100)}%` : 'SEARCHING…';
      tag.textContent = locked ? `● LIVE · ${STATIONS[best].toFixed(1)} MHz` : 'NO SIGNAL';
      // title: scrambled in proportion to signal loss
      const now = performance.now();
      const t = titles[best];
      if (locked) { if (t.textContent !== t.dataset.title) OK.scramble(t, t.dataset.title, { duration: 380 }); }
      else if (now - lastTitleTick > 70 && !R) { lastTitleTick = now; t.textContent = OK.noiseText(t.dataset.title, strength * strength); }
      // image distortion
      const loss = 1 - strength;
      const shift = loss * 22;
      imgs[best].style.transform = `translateX(${(Math.random() - 0.5) * shift}px) scale(${1 + loss * 0.06})`;
      imgs[best].style.filter = `saturate(${1 - loss * 0.8}) contrast(${1 + loss * 0.6}) hue-rotate(${loss * 40}deg)`;
      screen.style.setProperty('--scan', (0.15 + loss * 0.6).toFixed(2));
    };

    const reticle = document.getElementById('reticle');
    const reticleRo = document.getElementById('reticleRo');
    if (reticle && OK.finePointer && !R) screen.addEventListener('pointermove', (e) => {
      const r = screen.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      reticle.style.setProperty('--rx', x + 'px');
      reticle.style.setProperty('--ry', y + 'px');
      reticleRo.textContent = `X ${String(Math.round(x)).padStart(3, '0')} · Y ${String(Math.round(y)).padStart(3, '0')} · ${freq.toFixed(1)}`;
    });

    (function tvLoop() {
      requestAnimationFrame(tvLoop);
      if (!inView) return;
      const amt = Math.min(1, Math.pow(1 - strength, 1.4) * 1.05 + 0.04);
      tv.style.opacity = amt;
      if (amt > 0.06) paintTv(1);
    })();

    const isMobile = matchMedia('(max-width: 900px)').matches;
    if (hasGsap && !R) {
      const st = ScrollTrigger.create({
        trigger: tuner,
        start: 'top top',
        end: () => '+=' + innerHeight * (isMobile ? 0.8 : 1) * N,
        pin: true,
        anticipatePin: 1,
        scrub: true,
        snap: { snapTo: HOLD, duration: { min: 0.25, max: 0.7 }, delay: 0.12, ease: 'power2.inOut', directional: false },
        onUpdate: (self) => setFreq(progToFreq(self.progress)),
        onToggle: (self) => (inView = self.isActive || isNear()),
      });
      const isNear = () => { const r = tuner.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
      new IntersectionObserver(([en]) => (inView = en.isIntersecting)).observe(tuner);
      stationBtns.forEach((b, i) => b.addEventListener('click', () => {
        const y = st.start + (st.end - st.start) * HOLD[i];
        OK.lenis ? OK.lenis.scrollTo(y, { duration: 1.2 }) : scrollTo({ top: y, behavior: 'smooth' });
      }));
      setFreq(88.6);
      // keyboard: arrows while tuner focused
      tuner.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const n = Math.max(0, Math.min(N - 1, current + (e.key === 'ArrowRight' ? 1 : -1)));
        stationBtns[n].click();
      });
    } else {
      // static version: buttons switch station directly
      inView = true;
      stationBtns.forEach((b, i) => b.addEventListener('click', () => setFreq(STATIONS[i])));
      setFreq(STATIONS[0]);
    }
  }

  /* archive marquee — velocity reactive */
  const mq1 = document.getElementById('mq1'), mq2 = document.getElementById('mq2');
  if (mq1 && hasGsap && !R) {
    let x1 = 0, x2 = 0, boost = 0;
    if (OK.lenis) OK.lenis.on('scroll', (l) => (boost = Math.min(30, Math.abs(l.velocity))));
    gsap.ticker.add(() => {
      const w1 = mq1.scrollWidth / 2, w2 = mq2.scrollWidth / 2;
      const v = 0.6 + boost * 0.25; boost *= 0.92;
      x1 = (x1 - v) % w1; x2 = (x2 + v * 0.8) % w2;
      mq1.style.transform = `translateX(${x1}px)`;
      mq2.style.transform = `translateX(${x2 - w2}px)`;
    });
  }

  /* =========================================================
     CIRCUIT: experience trace draws with scroll
     ========================================================= */
  const circuit = document.getElementById('circuit');
  if (circuit) {
    const svg = document.getElementById('circuitSvg');
    const base = document.getElementById('trBase');
    const live = document.getElementById('trLive');
    const nodes = [...circuit.querySelectorAll('.node')];
    let len = 0;
    const build = () => {
      const w = svg.clientWidth, h = circuit.clientHeight;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      const xA = w * 0.3, xB = w * 0.62;
      let d = `M ${xA} 0`;
      nodes.forEach((n, i) => {
        const y = n.offsetTop + 51;
        d += ` L ${xA} ${y}`;
        if (i < nodes.length - 1) {
          const ny = nodes[i + 1].offsetTop + 51;
          const mid = (y + ny) / 2, j = Math.min(40, (ny - y) / 6);
          d += ` L ${xA} ${mid - j} L ${xB} ${mid - j + (xB - xA) * 0} L ${xB} ${mid + j} L ${xA} ${mid + j + 0}`;
        }
      });
      d += ` L ${xA} ${h}`;
      base.setAttribute('d', d); live.setAttribute('d', d);
      len = live.getTotalLength();
      live.style.strokeDasharray = len;
      live.style.strokeDashoffset = R ? 0 : len;
    };
    build();
    addEventListener('resize', build);
    if (hasGsap && !R) {
      ScrollTrigger.create({
        trigger: circuit, start: 'top 65%', end: 'bottom 65%', scrub: 0.4,
        onUpdate: (s) => {
          live.style.strokeDashoffset = len * (1 - s.progress);
          const reach = s.progress * circuit.clientHeight;
          nodes.forEach((n) => n.classList.toggle('is-live', n.offsetTop + 40 <= reach));
        },
        onRefresh: build,
      });
      nodes.forEach((n) => gsap.from(n.children, { y: 30, autoAlpha: 0, duration: 1, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: n, start: 'top 82%', once: true } }));
    } else nodes.forEach((n) => n.classList.add('is-live'));
  }

  /* =========================================================
     BOARD: chips wired to the core, hover sends current
     ========================================================= */
  const board = document.getElementById('board');
  if (board) {
    const svg = document.getElementById('boardSvg');
    const chips = [...board.querySelectorAll('.chip')];
    const cpu = document.getElementById('cpu').querySelector('b');
    let paths = [];
    const build = () => {
      const br = board.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${br.width} ${br.height}`);
      const cr = cpu.getBoundingClientRect();
      const cx = cr.left - br.left + cr.width / 2, cy = cr.top - br.top;
      svg.innerHTML = '';
      const rects = chips.map((c) => c.getBoundingClientRect());
      const bottoms = [...new Set(rects.map((r) => Math.round(r.bottom)))].sort((a, b) => a - b);
      const lastRowBottom = bottoms[bottoms.length - 1];
      const gapX = rects.length > 1 && Math.round(rects[1].top) === Math.round(rects[0].top) ? rects[1].left - rects[0].right : 24;
      paths = chips.map((c, i) => {
        const r = rects[i];
        const x = r.left - br.left + r.width / 2 + ((i % 3) - 1) * 8;
        const yb = r.bottom - br.top;
        const busY = cy - 14 - (i % 3) * 6;
        const tx = cx + (i - 2.5) * 9;
        let d = `M ${x} ${yb}`;
        if (Math.round(r.bottom) !== lastRowBottom) {
          // run in the gap under this chip, sideways to the gutter, then down past the chips below
          const gapY = yb + 12 + (i % 3) * 4;
          const goLeft = r.left - br.left + r.width / 2 < cx;
          const gx = goLeft ? r.left - br.left - gapX / 2 + (i % 3) * 3 : r.right - br.left + gapX / 2 - (i % 3) * 3;
          d += ` L ${x} ${gapY} L ${gx} ${gapY} L ${gx} ${busY}`;
        } else {
          d += ` L ${x} ${busY}`;
        }
        d += ` L ${tx} ${busY} L ${tx} ${cy}`;
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', d);
        svg.appendChild(p);
        return p;
      });
    };
    requestAnimationFrame(build);
    addEventListener('resize', build);
    if (document.fonts) document.fonts.ready.then(build);
    let hovering = false, auto = 0, timer;
    const light = (i) => {
      chips.forEach((c, k) => c.classList.toggle('is-hot', k === i));
      paths.forEach((p, k) => p.classList.toggle('is-hot', k === i));
    };
    chips.forEach((c, i) => {
      c.addEventListener('mouseenter', () => { hovering = true; light(i); });
      c.addEventListener('focus', () => { hovering = true; light(i); });
      c.addEventListener('mouseleave', () => { hovering = false; });
      c.addEventListener('blur', () => { hovering = false; });
    });
    if (!R) {
      new IntersectionObserver(([en]) => {
        clearInterval(timer);
        if (en.isIntersecting) timer = setInterval(() => { if (!hovering) light((auto = (auto + 1) % chips.length)); }, 1800);
      }).observe(board);
    }
    if (hasGsap && !R) gsap.from(chips, { y: 50, autoAlpha: 0, duration: 1, stagger: 0.07, ease: 'expo.out', scrollTrigger: { trigger: board, start: 'top 80%', once: true }, onComplete: build });
  }

  /* meters count up */
  document.querySelectorAll('[data-count]').forEach((el) => {
    const end = +el.dataset.count, suf = el.dataset.suffix || '';
    if (!hasGsap || R) return;
    const o = { v: 0 };
    ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => gsap.to(o, { v: end, duration: 1.8, ease: 'expo.out', onUpdate: () => (el.textContent = Math.round(o.v) + suf) }) });
    el.textContent = '0' + suf;
  });

  /* community image rotators */
  document.querySelectorAll('[data-rotate]').forEach((box, k) => {
    const ims = [...box.querySelectorAll('img')];
    let i = 0; ims[0].classList.add('is-on');
    if (R || ims.length < 2) return;
    setTimeout(() => setInterval(() => { ims[i].classList.remove('is-on'); i = (i + 1) % ims.length; ims[i].classList.add('is-on'); }, 2800), k * 500);
  });

  /* film strip: drag to scroll */
  const film = document.getElementById('film');
  if (film) {
    let down = false, sx = 0, sl = 0, moved = false;
    film.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = film.scrollLeft; film.style.scrollSnapType = 'none'; });
    addEventListener('pointerup', () => { if (!down) return; down = false; film.style.scrollSnapType = ''; });
    film.addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 3) moved = true; film.scrollLeft = sl - dx; });
    if (hasGsap && !R) gsap.from(film.children, { x: 120, autoAlpha: 0, duration: 1.2, stagger: 0.07, ease: 'expo.out', scrollTrigger: { trigger: film, start: 'top 85%', once: true } });
  }

  /* copy email */
  const copyBtn = document.getElementById('copyMail');
  copyBtn && copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText('oomkarsk6@gmail.com'); } catch (e) {}
    const t = document.getElementById('copyToast'); t.classList.add('is-on'); setTimeout(() => t.classList.remove('is-on'), 1800);
  });
  const mail = document.getElementById('mail');
  if (mail && !R) mail.addEventListener('mouseenter', () => OK.scramble(mail, 'oomkarsk6@gmail.com', { duration: 500 }));

  OK.initReveals();
  if (hasGsap) {
    document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
    addEventListener('load', () => ScrollTrigger.refresh());
  }
});
