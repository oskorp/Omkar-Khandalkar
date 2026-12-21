/* links from older versions of the site: send them to the matching place */
(() => {
  const go = () => {
    const h = location.hash;
    if (h.startsWith('#cs-')) { location.replace('/classic/' + h); return; }
    const to = { '#projects': 'work', '#path': 'experience', '#stack': 'skills', '#signal': 'home', '#offair': 'beyond' }[h];
    if (to) { history.replaceState(null, '', '#' + to); document.getElementById(to).scrollIntoView({ behavior: 'instant' }); }
  };
  go();
  addEventListener('hashchange', go);
})();

(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* menu */
  const root = document.documentElement, burger = $('#burger');
  const menu = (o) => {
    root.classList.toggle('open', o);
    burger.setAttribute('aria-expanded', o);
    burger.textContent = o ? 'Close' : 'Menu';
  };
  burger.onclick = () => menu(!root.classList.contains('open'));
  $$('#menu a').forEach((a) => a.addEventListener('click', () => menu(false)));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && root.classList.contains('open')) { menu(false); burger.focus(); }
  });

  /* huge words sized to exactly fill the row */
  const fit = () => $$('[data-fit]').forEach((el) => {
    const cs = getComputedStyle(el.parentElement);
    const w = el.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const r = document.createRange();
    r.selectNodeContents(el);
    el.style.fontSize = parseFloat(getComputedStyle(el).fontSize) * (w * 0.985) / r.getBoundingClientRect().width + 'px';
  });
  fit();
  addEventListener('resize', fit);
  if (document.fonts) document.fonts.ready.then(fit);

  /* marquee: repeat content for a seamless loop */
  $$('.tape__row').forEach((r) => { r.innerHTML = r.innerHTML.repeat(4); });
  $$('.card').forEach((c, i) => c.style.setProperty('--i', i));

  /* statement lights up word by word; feature images drift; nav tracks position */
  const st = $('#state');
  st.innerHTML = st.textContent.split(' ').map((w) => `<span>${w}</span>`).join(' ');
  const words = $$('span', st), feats = $$('.feat');
  const secs = $$('#menu a').map((a) => [a, $(a.hash)]);
  let queued = false;
  const onScroll = () => {
    queued = false;
    const vh = innerHeight;
    if (!reduce) {
      const b = st.getBoundingClientRect(), p = (vh * 0.88 - b.top) / (b.height + vh * 0.28);
      words.forEach((w, i) => { w.style.opacity = p * words.length > i ? 1 : 0.2; });
      feats.forEach((f) => {
        const r = f.getBoundingClientRect();
        if (r.bottom > 0 && r.top < vh) f.style.setProperty('--p', ((vh / 2 - r.top - r.height / 2) / vh).toFixed(3));
      });
    }
    let cur = secs[0], top = -Infinity;
    secs.forEach((s) => {
      const t = s[1].getBoundingClientRect().top;
      if (t < vh * 0.4 && t > top) { top = t; cur = s; }
    });
    secs.forEach((s) => s[0].classList.toggle('on', s === cur));
  };
  addEventListener('scroll', () => {
    if (!queued) { queued = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  /* gallery: drag with a mouse, swipe on touch, buttons for everyone */
  const gal = $('#gal'), bubble = $('#drag');
  const step = (d) => gal.scrollBy({ left: d * (gal.firstElementChild.offsetWidth + 22), behavior: reduce ? 'auto' : 'smooth' });
  $('#prev').onclick = () => step(-1);
  $('#next').onclick = () => step(1);
  let down = false, x0 = 0, s0 = 0, moved = 0, v = 0, lx = 0;
  gal.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button) return;
    down = true; x0 = lx = e.clientX; s0 = gal.scrollLeft; moved = v = 0;
  });
  addEventListener('pointermove', (e) => {
    if (!down) return;
    moved = Math.max(moved, Math.abs(e.clientX - x0));
    if (moved > 4) gal.classList.add('drg');
    v = e.clientX - lx; lx = e.clientX;
    gal.scrollLeft = s0 - (e.clientX - x0);
  });
  const release = () => {
    if (!down) return;
    down = false; gal.classList.remove('drg');
    if (reduce) return;
    (function glide() {
      if (down || Math.abs(v) < 0.4) return;
      gal.scrollLeft -= v; v *= 0.94;
      requestAnimationFrame(glide);
    })();
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  gal.addEventListener('dragstart', (e) => e.preventDefault());
  gal.addEventListener('click', (e) => { if (moved > 6) e.preventDefault(); moved = 0; }, true);
  if (fine && !reduce) {
    gal.addEventListener('pointermove', (e) => {
      bubble.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
      bubble.style.opacity = 1;
    });
    gal.addEventListener('pointerleave', () => { bubble.style.opacity = 0; });
    addEventListener('scroll', () => { bubble.style.opacity = 0; }, { passive: true });
  }

  /* hero fluid: turbulent at first, settles into calm folds as you scroll */
  const cv = $('#fluid'), gl = cv.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) { cv.remove(); return; }
  const shader = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, shader(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(pr, shader(gl.FRAGMENT_SHADER, `precision highp float;
uniform vec2 r,m;uniform float t,c;
void main(){
  vec2 u=(gl_FragCoord.xy-.5*r)/r.y;
  vec2 q=u*1.15+vec2(.4,.1);
  vec2 d=u-m;float g=exp(-dot(d,d)*5.);
  q+=d*g*.55;
  float a=mix(1.05,.35,c);
  for(float i=1.;i<5.;i++){
    q.x+=a/i*sin(i*1.35*q.y+t*.32+i*1.7);
    q.y+=a/i*cos(i*1.15*q.x+t*.26+i*.9);
  }
  float f=.5+.5*sin(q.x*1.5+q.y*1.2+g*.8);
  float s=smoothstep(.5,1.,f);
  vec3 col=mix(vec3(.018,.024,.02),vec3(.0,.32,.16),s);
  col=mix(col,vec3(.10,.66,.37),pow(s,3.)*.85);
  col=mix(col,vec3(.72,.95,.74),pow(s,18.)*.35);
  col+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.03;
  gl_FragColor=vec4(col,1.);
}`));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.remove(); return; }
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ['r', 'm', 't', 'c'].forEach((n) => { U[n] = gl.getUniformLocation(pr, n); });
  let quality = 0.7, last = 0, slow = 0;
  const size = () => {
    const s = Math.min(devicePixelRatio, 1.5) * quality;
    cv.width = cv.clientWidth * s; cv.height = cv.clientHeight * s;
    gl.viewport(0, 0, cv.width, cv.height);
  };
  let mx = 0.5, my = 0, tx = 0.5, ty = 0, on = false, raf = 0;
  const draw = (ms) => {
    mx += (tx - mx) * 0.07; my += (ty - my) * 0.07;
    gl.uniform2f(U.r, cv.width, cv.height);
    gl.uniform2f(U.m, mx, my);
    gl.uniform1f(U.t, ms / 1000 + 8);
    gl.uniform1f(U.c, reduce ? 0.5 : Math.min(1, scrollY / (cv.clientHeight * 0.8)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (ms) => {
    /* drop resolution on devices that can't hold ~35fps */
    slow = last && ms - last > 28 && ms - last < 250 ? slow + 1 : 0;
    last = ms;
    if (slow > 12 && quality > 0.25) { quality *= 0.6; slow = 0; size(); }
    draw(ms);
    raf = on ? requestAnimationFrame(loop) : 0;
  };
  size();
  addEventListener('resize', () => { size(); draw(reduce ? 0 : performance.now()); });
  if (reduce) { draw(0); return; }
  $('.hero').addEventListener('pointermove', (e) => {
    const r = cv.getBoundingClientRect();
    tx = (e.clientX - r.left - r.width / 2) / r.height;
    ty = -(e.clientY - r.top - r.height / 2) / r.height;
  });
  new IntersectionObserver(([e]) => {
    on = e.isIntersecting;
    last = 0;
    if (on && !raf) raf = requestAnimationFrame(loop);
  }).observe(cv);
})();
