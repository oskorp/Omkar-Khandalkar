/* Interactions for the Ventura case study. Needs /case-studies/case.js first. */
(function () {
  var reduce = window.CS && CS.reduce;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function press(list, on) { list.forEach(function (b) { b.setAttribute('aria-pressed', b === on ? 'true' : 'false'); }); }
  function again(el) { el.classList.remove('fadein'); void el.offsetWidth; el.classList.add('fadein'); }

  /* Live phones: load when near, then take messages. */
  function Phone(id) {
    var f = $('#' + id), ready = false, next = null;
    var me = { el: f, load: function () { if (f.dataset.src) { f.src = f.dataset.src; delete f.dataset.src; } }, go: function (s) { me.load(); if (ready) f.contentWindow.postMessage({ vp: s }, location.origin); else next = s; } };
    window.addEventListener('message', function (e) { if (e.origin === location.origin && e.source === f.contentWindow && e.data && e.data.vpReady) { ready = true; if (next) me.go(next); next = null; } });
    if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { me.load(); io.disconnect(); } }, { rootMargin: '700px 0px' }); io.observe(f.parentElement); } else me.load();
    return me;
  }

  /* Hero */
  var st = $('#stage');
  if (reduce) st.classList.add('go'); else new IntersectionObserver(function (es) { es.forEach(function (e) { st.classList.toggle('go', false); if (e.isIntersecting) setTimeout(function () { st.classList.add('go'); }, 500); }); }, { threshold: .35 }).observe(st);

  /* Memory game */
  (function () {
    var box = $('#gStage'), bar = $('#game .g-time i'), note = $('#gNote');
    var C = ['#DE9348', '#755DE7', '#3F78D8'];
    var K = ['3Y return', '5Y return', 'Fee a year', 'Exit load', 'Min SIP', 'Fund size', 'Age', 'NAV plan', 'Risk'];
    var D = [['HDFC Flexi Cap', ['15.6%', '18.3%', '0.75%', '1%', '₹100', '₹1.1L Cr', '13 yrs', 'Direct', 'Very high']], ['Nippon India Flexi Cap', ['9.2%', '11.2%', '0.65%', '1%', '₹100', '₹9,000 Cr', '5 yrs', 'Direct', 'Very high']], ['ICICI Pru Flexi Cap', ['15.0%', '16.1%', '0.84%', '1%', '₹100', '₹25,382 Cr', '5 yrs', 'Direct', 'Very high']]];
    function card(i) {
      if (i > 2) return ask();
      box.innerHTML = '<div class="g-card" style="--c:' + C[i] + '"><h3>' + D[i][0] + '</h3><dl>' + K.map(function (k, j) { return '<div><dt>' + k + '</dt><dd>' + D[i][1][j] + '</dd></div>'; }).join('') + '</dl></div>';
      note.textContent = 'Page ' + (i + 1) + ' of 3';
      if (bar.animate) bar.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 3000 });
      setTimeout(function () { var c = $('.g-card', box); if (c) c.classList.add('out'); }, 2750);
      setTimeout(function () { card(i + 1); }, 3000);
    }
    function ask() {
      note.textContent = 'No peeking';
      box.innerHTML = '<div class="g-q fadein"><h3>Which fund charges the lowest yearly fee?</h3><div class="g-opts">' + ['HDFC', 'Nippon', 'ICICI Pru'].map(function (n, i) { return '<button class="btn btn-outline" type="button" data-i="' + i + '">' + n + '</button>'; }).join('') + '<button class="btn btn-outline" type="button" data-i="-1">I can’t remember</button></div></div>';
      $$('button', box).forEach(function (b) { b.addEventListener('click', function () { end(+b.dataset.i); }); });
    }
    function end(i) {
      var msg = i === 1 ? 'Right, it’s Nippon. Now do that for nine numbers.' : i < 0 ? 'Fair enough. It was Nippon, and it was on screen a moment ago.' : 'It was Nippon. An easy one to lose.';
      box.innerHTML = '<div class="g-rows" tabindex="-1"><p>' + msg + '</p><div class="g-row h"><span></span><span>HDFC</span><span>Nippon</span><span>ICICI Pru</span></div>' + [0, 2, 6].map(function (k, j) { return '<div class="g-row ' + (k === 2 ? 'hit' : '') + '" style="animation-delay:' + (.2 + j * .12) + 's"><span>' + K[k] + '</span>' + D.map(function (d) { return '<span>' + d[1][k] + '</span>'; }).join('') + '</div>'; }).join('') + '</div>';
      note.innerHTML = 'Lined up, you just look. <button type="button" class="pill" id="gAgain" style="margin-left:8px">Play again</button>';
      $('#gAgain').addEventListener('click', function () { card(0); });
      $('.g-rows', box).focus({ preventScroll: true });
    }
    $('#gStart').addEventListener('click', function () { card(0); });
  })();

  /* Markers on the old page */
  (function () {
    var all = $$('#spots [data-i]');
    function on(i) { all.forEach(function (b) { b.classList.toggle('on', b.dataset.i === i); }); }
    all.forEach(function (b) { ['mouseenter', 'focus', 'click'].forEach(function (ev) { b.addEventListener(ev, function () { on(b.dataset.i); }); }); });
    on('0');
  })();

  /* Bar race */
  (function () {
    var F = [['HDFC', 'var(--fa)', { 1: 8.8, 3: 15.6, 5: 18.3 }], ['Nippon', 'var(--fb)', { 1: 5, 3: 9.2, 5: 11.2 }], ['ICICI Pru', 'var(--fc)', { 1: 10.4, 3: 15, 5: 16.1 }]];
    var say = { 1: 'On 1 year, ICICI Pru leads. Case closed?', 3: 'On 3 years, HDFC edges ahead. This is where compare opens.', 5: 'On 5 years, HDFC leads clearly. Same funds, a different story.' };
    var box = $('#raceBars'), btns = $$('#race [data-p]');
    box.innerHTML = F.map(function (f) { return '<div class="rb"><span>' + f[0] + '</span><div><i style="background:' + f[1] + ';width:0"></i><b></b></div></div>'; }).join('');
    var rows = $$('.rb', box);
    function set(p) {
      var o = F.slice().sort(function (a, b) { return b[2][p] - a[2][p]; });
      F.forEach(function (f, i) { rows[i].style.transform = 'translateY(' + o.indexOf(f) * 66 + 'px)'; $('i', rows[i]).style.width = f[2][p] / 18.3 * 74 + '%'; $('b', rows[i]).textContent = f[2][p].toFixed(1) + '%'; });
      $('#raceSay').textContent = say[p]; again($('#raceSay'));
      press(btns, btns.filter(function (b) { return b.dataset.p === String(p); })[0]);
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { set(b.dataset.p); }); });
    $('#race').addEventListener('reveal', function () { set(1); }); set(1);
  })();

  /* Journey */
  (function () {
    var N = ['Explore', 'Shortlist', 'Compare', 'Decide', 'Invest', 'Reflect'];
    var now = [['Which flexi cap is good?', 'Too many funds, and no place to start.'], ['These three look fine.', 'She saves three, but there’s nowhere to keep a shortlist.'], ['What was the first one’s fee again?', 'Open a page, go back, open the next. Fifteen numbers, three times.'], ['Biggest number wins, I guess.', 'She picks the highest 1-year return.'], ['Hope I picked right.', 'She types everything in from scratch.'], ['Should I have picked the other one?', 'Nothing records why she chose it.']];
    var cmp = [['Oh, I can compare.', '“Compare funds” sits right next to Explore.'], ['They’re already in here.', 'Funds she viewed are waiting to be added.'], ['Now I see the difference.', 'One screen, same rows, plain words.'], ['I know why I want this one.', 'Three years first. Facts only. No winner picked.'], ['That was quick.', 'The SIP opens with her details filled in.'], ['Right, that’s why.', 'The comparison is saved in her Watchlist.']];
    var Y = { now: [90, 86, 178, 160, 118, 142], cmp: [86, 74, 34, 28, 40, 46] }, X = [60, 180, 300, 420, 540, 660];
    var svg = $('#jmSvg'), tabs = $('#jmTabs'), say = $('#jmSay'), mode = 'now', i = 2, modes = $$('#jm [data-m]');
    function d(y) { var s = 'M' + X[0] + ' ' + y[0]; for (var k = 1; k < 6; k++) { var m = (X[k - 1] + X[k]) / 2; s += ' C' + m + ' ' + y[k - 1] + ' ' + m + ' ' + y[k] + ' ' + X[k] + ' ' + y[k]; } return s; }
    svg.innerHTML = '<text x="0" y="14" font-size="13" fill="var(--muted)">Sure</text><text x="0" y="206" font-size="13" fill="var(--muted)">Lost</text><path class="gh" stroke="var(--borderS)" stroke-dasharray="4 7" d="' + d(Y.now) + '"/><path class="ln" d="' + d(Y.now) + '"/>' + X.map(function (x, k) { return '<circle cx="' + x + '" cy="' + Y.now[k] + '" r="6"/>'; }).join('');
    tabs.innerHTML = N.map(function (n) { return '<button type="button">' + n + '</button>'; }).join('');
    var tb = $$('button', tabs), ln = $('.ln', svg), cs = $$('circle', svg);
    function draw() {
      var c = mode === 'now' ? 'var(--muted)' : 'var(--accent)';
      var path = d(Y[mode]); ln.setAttribute('d', path); ln.style.d = 'path("' + path + '")'; ln.style.stroke = c;
      cs.forEach(function (o, k) { o.style.cy = Y[mode][k] + 'px'; o.setAttribute('cy', Y[mode][k]); o.style.fill = k === i ? 'var(--accent)' : c; o.style.r = (k === i ? 11 : 6) + 'px'; });
      var t = (mode === 'now' ? now : cmp)[i]; say.innerHTML = '<div class="fadein"><q>' + t[0] + '</q><p>' + t[1] + '</p></div>';
      press(tb, tb[i]); press(modes, modes[mode === 'now' ? 0 : 1]);
    }
    tb.forEach(function (b, k) { b.addEventListener('click', function () { i = k; draw(); }); });
    modes.forEach(function (b) { b.addEventListener('click', function () { mode = b.dataset.m; draw(); }); });
    draw();
  })();

  /* Sorting the numbers */
  (function () {
    var A = [
      ['3Y and 5Y return', 's', 'Long enough to cover good and bad markets.'], ['NAV', 'x', 'A higher NAV doesn’t mean a costlier or better fund. It only misleads here.'], ['Expense ratio', 's', 'The one cost that eats into returns every year.'], ['Volatility', 't', 'Useful to know, but it won’t start the decision.'],
      ['Star rating', 'x', 'It reads as “buy this one”. We don’t recommend.'], ['Exit load', 's', 'Matters if she may need the money early.'], ['1Y return', 't', 'Short and noisy. One tap away, never first.'], ['Risk level', 's', 'Most flexi caps share it, so we show it once.'],
      ['Alpha', 'x', 'Too technical for a first decision.'], ['Minimum SIP', 's', 'Answers “can I afford to start?”'], ['Fund managers', 't', 'Good background, once she’s interested.'], ['Fund size', 's', 'Helps spot very small funds.'], ['Sharpe ratio', 'x', 'Too technical for a first decision.'], ['Fund age', 's', 'A new fund has less to judge it by.'], ['Top holdings', 't', 'Good depth for people who want it.']
    ];
    var area = $('#sortArea'), btn = $('#sortBtn'), note = $('#sortNote'), why = $('#sortWhy'), sorted = false;
    var els = A.map(function (a) { var b = document.createElement('button'); b.type = 'button'; b.className = 'chipx'; b.textContent = a[0]; b.addEventListener('click', function () { els.forEach(function (e) { e.classList.toggle('on', e === b); }); why.innerHTML = '<b>' + a[0] + '.</b> ' + a[2]; again(why); }); return b; });
    function bucket(c, t) { var d = document.createElement('div'); d.className = 'bucket ' + c; d.innerHTML = (t ? '<h3>' + t + '</h3>' : '') + '<div></div>'; area.appendChild(d); return d.lastElementChild; }
    function lay() {
      var was = els.map(function (e) { return e.isConnected ? e.getBoundingClientRect() : null; });
      area.innerHTML = ''; area.classList.toggle('sorted', sorted);
      if (sorted) { var B = { s: bucket('b-show', 'Show it'), t: bucket('b-tap', 'One tap away'), x: bucket('b-out', 'Leave it out') }; els.forEach(function (e, i) { B[A[i][1]].appendChild(e); }); }
      else { var all = bucket('', ''); els.forEach(function (e) { all.appendChild(e); }); }
      btn.textContent = sorted ? 'Mix them up' : 'Sort them'; note.textContent = sorted ? 'Now there’s an order' : 'Everything, all at once';
      if (!reduce) els.forEach(function (e, i) { if (!was[i] || !e.animate) return; var n = e.getBoundingClientRect(); e.animate([{ transform: 'translate(' + (was[i].left - n.left) + 'px,' + (was[i].top - n.top) + 'px)' }, { transform: 'none' }], { duration: 750, delay: i * 18, easing: 'cubic-bezier(.2,1.1,.3,1)', fill: 'backwards' }); });
    }
    btn.addEventListener('click', function () { sorted = !sorted; lay(); }); lay();
  })();

  /* Layouts */
  (function () {
    var T = { s: ['sketch', 'A notebook page with rough phone sketches of the flow', 'First, the order of things', 'Five rough screens, to see if the path made sense before any of it looked nice. Two slots at first. The brief asked for three.'], a: ['option-a', 'A table with every number for three funds', 'Everything in a grid', 'All the numbers, so it felt complete. But on a small phone each column is about 80 pixels wide. Names and values got cut off.'], b: ['option-b', 'A card showing one fund at a time', 'One fund on each card', 'Lovely and roomy. But you swipe, and the last one is gone. I had rebuilt the same problem.'], c: ['', '', 'All three, on every row', 'Three slots on top, light rows below. You never scroll sideways and never have to remember. Go on, it’s live.'] };
    var ph = Phone('layFrame'), img = $('#layImg'), say = $('#laySay'), wrap = $('.lay-phone'), btns = $$('#lay [data-k]');
    function set(k) { var t = T[k]; wrap.classList.toggle('c', k === 'c'); wrap.classList.toggle('s', k === 's'); $('#layFrame').tabIndex = k === 'c' ? 0 : -1; if (k === 'c') ph.load(); else { img.src = '/images/ventura/' + t[0] + '.webp'; img.alt = t[1]; again(img); } say.innerHTML = '<div class="fadein"><h3>' + t[2] + '</h3><p>' + t[3] + '</p></div>'; press(btns, btns.filter(function (b) { return b.dataset.k === k; })[0]); }
    btns.forEach(function (b) { b.addEventListener('click', function () { set(b.dataset.k); }); }); set('s');
  })();

  /* Scroll story */
  (function () {
    var ph = Phone('storyFrame'), sp = $$('#story .sp'), cur = -1, t = 0;
    function check() {
      var r = $('#story').getBoundingClientRect(), vh = window.innerHeight; if (r.bottom < 0 || r.top > vh) return;
      var line = vh * (window.innerWidth <= 760 ? .8 : .55), best = 0; sp.forEach(function (s, i) { if (s.getBoundingClientRect().top < line) best = i; });
      if (best === cur) return; cur = best; sp.forEach(function (s, i) { s.classList.toggle('on', i === cur); });
      clearTimeout(t); t = setTimeout(function () { ph.go(sp[cur].dataset.go); }, 140);
    }
    window.addEventListener('scroll', check, { passive: true }); window.addEventListener('resize', check); check(); if (cur < 0) sp[0].classList.add('on');
  })();

  /* Before / after */
  (function () {
    Phone('baFrame'); var box = $('#baBox'), r = $('#baRange'), moved = false;
    function set(v) { box.style.setProperty('--x', v + '%'); $('.ba-l', box).style.opacity = v < 28 ? 0 : 1; $('.ba-r', box).style.opacity = v > 72 ? 0 : 1; }
    r.addEventListener('input', function () { moved = true; set(+r.value); }); set(50);
    $('.bawrap').addEventListener('reveal', function () { if (reduce) return; var t0 = performance.now(); (function f(t) { if (moved) return; var k = Math.min(1, (t - t0) / 2200), v = 50 + Math.sin(k * Math.PI * 2) * 36 * (1 - k * .3); set(v); r.value = v; if (k < 1) requestAnimationFrame(f); else { set(50); r.value = 50; } })(t0); });
  })();

  $$('#flips .flip').forEach(function (b) { b.addEventListener('click', function () { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); }); });

  /* Edge cases */
  (function () { var ph = Phone('edgeFrame'), btns = $$('#edgeBox [data-go]'); btns.forEach(function (b) { b.addEventListener('click', function () { press(btns, b); ph.go(b.dataset.go); }); }); })();

  /* Pop-ups */
  (function () {
    var box = $('#pops'), all = $$('.pop', box);
    function upd() { box.classList.toggle('clear', all.every(function (p) { return p.classList.contains('gone'); })); }
    all.forEach(function (p) { $('button', p).addEventListener('click', function () { p.classList.add('gone'); upd(); if (box.classList.contains('clear')) $('#popsAgain').focus({ preventScroll: true }); }); });
    $('#popsAgain').addEventListener('click', function () { all.forEach(function (p) { p.classList.remove('gone'); }); upd(); });
  })();
  (function () { var ph = Phone('tellFrame'); $('#tellPlay').addEventListener('click', function () { ph.go('disc'); }); var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); ph.go('disc'); } }, { threshold: .6 }); io.observe(ph.el.parentElement); })();
  (function () { var ph = Phone('tryFrame'); $('#tryAgain').addEventListener('click', function () { ph.go('home'); }); })();
})();
