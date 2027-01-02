/* Interactions for the EPFO Simplifier case study. Every number comes from the app or from a source listed on the page. */
{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', b === on));
  const again = (el) => { el.classList.remove('fadein'); void el.offsetWidth; el.classList.add('fadein'); };
  const rs = (n) => 'Rs ' + Math.round(n).toLocaleString('en-IN');

  /* Chapter rail and progress */
  const CH = [['brief', '·', 'The brief'], ['minute', '·', 'In a minute'], ['scene', '01', 'The scene'], ['five', '02', 'One in five'], ['who', '03', 'Where it breaks'], ['others', '04', 'Who else helps'], ['catch', '05', 'What we can catch'], ['ways', '06', 'Three ways in'], ['follow', '07', 'Following Rahul'], ['ba', '08', 'Paper to product'], ['honest', '09', 'Promises I took back'], ['system', '10', 'The system'], ['trade', '11', 'Trade-offs'], ['edge', '12', 'Messy moments'], ['trust', '13', 'Earning trust'], ['try', '14', 'Try it'], ['measure', '15', 'Measuring it'], ['learn', '·', 'Learnings'], ['sources', '·', 'Sources']];
  $('#rail').innerHTML = CH.map(([id, n, t]) => `<li><a href="#${id}"><span>${n}</span>${t}</a></li>`).join('');
  const links = $$('#rail a'), secs = CH.map(([id]) => document.getElementById(id));

  /* Live phones: the page tells the app which scene to show */
  const phones = [];
  function Phone(id) {
    const f = $('#' + id), box = f.parentElement; let ready = false, next = null;
    const me = { go: (s) => { if (ready) f.contentWindow.postMessage({ vp: s }, '*'); else next = s; } };
    addEventListener('message', (e) => { if (e.source === f.contentWindow && e.data && e.data.vpReady) { ready = true; if (next) me.go(next); next = null; } });
    const size = () => { const k = box.clientWidth / 390; f.style.transform = `scale(${k})`; f.style.height = Math.ceil(box.clientHeight / k) + 'px'; };
    const ro = new ResizeObserver(size); ro.observe(box); size(); phones.push(ro);
    /* The frame may have said it was ready before this script ran, so ask until it answers. */
    let n = 0; const ping = setInterval(() => { if (ready || ++n > 40) return clearInterval(ping); f.contentWindow?.postMessage({ vpPing: 1 }, '*'); }, 300);
    return me;
  }

  /* Records line up */
  { const st = $('#stage'); if (calm) st.classList.add('go'); else { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { setTimeout(() => st.classList.add('go'), 500); io.disconnect(); } }), { threshold: .35 }); io.observe(st); } }

  /* Spot the mismatch */
  {
    const box = $('#gStage'), bar = $('#game .g-time i'), note = $('#gNote');
    const K = ['Name', 'Birth date', 'Gender', 'Mobile'], N = ['EPFO', 'Aadhaar', 'Bank'];
    const D = [['Rahul S Patil', '14 Aug 1996', 'Male', 'Ends 210'], ['Rahul Patil', '14 Aug 1996', 'Male', 'Ends 210'], ['Rahul S Patil', '14 Aug 1996', 'Male', 'Ends 210']];
    const card = (i) => {
      if (i > 2) return ask();
      box.innerHTML = `<div class="g-card"><h3>${N[i]} record</h3><dl>${K.map((k, j) => `<div><dt>${k}</dt><dd>${D[i][j]}</dd></div>`).join('')}</dl></div>`;
      note.textContent = `Record ${i + 1} of 3`;
      if (bar.animate) bar.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 3000 });
      setTimeout(() => card(i + 1), 3000);
    };
    const ask = () => {
      note.textContent = 'No peeking';
      box.innerHTML = `<div class="g-q"><h3>Would you file this claim?</h3><div class="g-opts">${['Yes, it all matches', 'No, the name is off', 'No, the birth date is off', 'I’m not sure'].map((t, i) => `<button class="btn btn-outline" type="button" data-i="${i}">${t}</button>`).join('')}</div></div>`;
      $$('button', box).forEach((b) => b.addEventListener('click', () => end(+b.dataset.i)));
    };
    const end = (i) => {
      const msg = ['It looked fine, didn’t it? One missing “S” can send the claim back.', 'Good eye. One missing “S” can send the claim back.', 'The birth date was fine. It was the name.', 'Fair enough. It was the name, missing one letter.'][i];
      box.innerHTML = `<div class="g-rows" tabindex="-1"><p>${msg}</p><div class="g-row h"><span></span>${N.map((n) => `<span>${n}</span>`).join('')}</div>${K.slice(0, 3).map((k, j) => `<div class="g-row ${j ? '' : 'hit'}"><span>${k}</span>${D.map((d) => `<span>${d[j]}</span>`).join('')}</div>`).join('')}</div>`;
      note.innerHTML = '<button type="button" class="pill" id="gAgain">Play again</button>';
      $('#gAgain').addEventListener('click', () => card(0)); $('.g-rows', box).focus({ preventScroll: true });
    };
    $('#gStart').addEventListener('click', () => card(0));
  }

  /* Doors */
  {
    const A = [
      ['Member portal', 'The main site', 'File claims, edit KYC, request a transfer, see the passbook.', 'It doesn’t warn you about a mismatch or clearly show how much you can take. It can be slow at busy hours.'],
      ['UMANG', 'Government app', 'Since July 2026, the place to create and activate a UAN, using a face scan.', 'EPFO sits among more than 1,000 other services. The face scan can fail in low light.'],
      ['WhatsApp', 'New in Nov 2026', 'Balance, last five transactions and the passbook.', 'Read only. Early users reported that it didn’t reply.'],
      ['SMS', 'From your linked number', 'Balance and last deposit, by text.', 'It only works from the mobile number linked to your UAN. Old numbers get nothing.'],
      ['Missed call', 'From your linked number', 'The same balance, with no data needed.', 'It only works from the linked number. No history and no help.'],
    ], box = $('#doors'), say = $('#doorSay');
    box.innerHTML = A.map((a) => `<button type="button">${a[0]}<small>${a[1]}</small></button>`).join('');
    const bs = $$('button', box), set = (i) => { say.innerHTML = `<div><h3>What it does</h3><p>${A[i][2]}</p></div><div><h3>Where it stops</h3><p>${A[i][3]}</p></div>`; again(say); press(bs, bs[i]); };
    bs.forEach((b, i) => b.addEventListener('click', () => set(i))); set(0);
  }

  /* 100 claims */
  {
    const Y = [[29, '29%', 'Nearly 29 in every 100 claims were rejected in 2021-22.'], [22, '22%', 'About 22 in 100. That is 1.74 crore claims in one year, each one a person who had to start again.'], [8, '7.82%', 'The government says its new claims system cut rejections to 7.82% between July and November 2026. It’s good news, and still about 8 people in every 100.']];
    const d = $('#dots'), bs = $$('#yearSeg button'); d.innerHTML = '<i></i>'.repeat(100);
    const order = [...Array(100).keys()].sort((a, b) => ((a * 37) % 101) - ((b * 37) % 101)), is = $$('i', d);
    const set = (k) => { const on = new Set(order.slice(0, Y[k][0])); is.forEach((e, i) => e.classList.toggle('bad', on.has(i))); $('#yNum').textContent = Y[k][1]; $('#ySay').textContent = Y[k][2]; press(bs, bs[k]); };
    bs.forEach((b) => b.addEventListener('click', () => set(+b.dataset.y))); set(1);
  }

  /* Journey */
  {
    const N = ['Discover', 'Access', 'Verify', 'Manage', 'Decide', 'Claim', 'Track', 'Receive'];
    const T = {
      now: [['What is this PF cut on my payslip?', 'He asks HR. The answer is full of short forms: UAN, EPS, ECR.'], ['Which app do I even need?', 'Activation moved to UMANG in July 2026. The OTP goes to an old number.'], ['Why does HR have to approve my own name?', 'A mismatch needs a joint declaration, and then he waits for his employer.'], ['Is this all of it?', 'PF from an old job sits in a separate account, and nobody marked his exit date.'], ['How much can I take? Will I lose my pension?', 'The rules changed, and old advice is still all over the internet.'], ['I hope I picked the right one.', 'He files without knowing that his name doesn’t match.'], ['It still says “under process”.', 'He checks again and again. There is no date and no next step.'], ['Rejected. Now what?', 'The reason is written for EPFO staff, not for him.']],
      app: [['So that’s what it is.', 'The first screen says what the app does, in plain words, and what it won’t do.'], ['I know what I need before I start.', 'A short guide: find the UAN, good light, the right phone in hand. UMANG still does the activation.'], ['I know exactly what to ask HR.', 'The app shows both spellings and writes the message. HR still has to approve it, so this stays the slow part.'], ['There’s my old job.', 'Both accounts add up to one balance, with each month listed.'], ['Rs 1,75,197. And my pension isn’t touched.', 'One amount, what stays behind, and a line each on tax and pension.'], ['Two things to fix first. Good to know.', 'Every check runs again before he goes to the official site to file.'], ['Day 3 of 20. I can wait.', 'He updates the stage himself. If 20 days pass, the app shows him how to complain.'], ['Oh, it’s just the name.', 'He pastes EPFO’s reason and gets three steps to fix it.']],
    };
    const Y = { now: [92, 128, 176, 120, 168, 150, 182, 190], app: [70, 84, 132, 52, 40, 48, 78, 66] }, X = N.map((_, i) => 50 + i * 100);
    const svg = $('#jmSvg'), tabs = $('#jmTabs'), say = $('#jmSay'), modes = $$('#jm [data-m]'); let mode = 'now', i = 2;
    const path = (y) => y.reduce((s, v, k) => { if (!k) return `M${X[0]} ${v}`; const m = (X[k - 1] + X[k]) / 2; return `${s} C${m} ${y[k - 1]} ${m} ${v} ${X[k]} ${v}`; }, '');
    svg.innerHTML = `<text x="0" y="16" font-size="15" fill="var(--muted)">Sure</text><text x="0" y="218" font-size="15" fill="var(--muted)">Lost</text><path stroke="var(--borderS)" stroke-dasharray="4 8" d="${path(Y.now)}"/><path class="ln"/>${X.map((x) => `<circle cx="${x}" r="7"/>`).join('')}`;
    tabs.innerHTML = N.map((n) => `<button type="button">${n}</button>`).join('');
    const tb = $$('button', tabs), ln = $('.ln', svg), cs = $$('circle', svg);
    const draw = () => { const c = mode === 'now' ? 'var(--red)' : 'var(--accent)'; ln.setAttribute('d', path(Y[mode])); ln.setAttribute('stroke', c); cs.forEach((o, k) => { o.setAttribute('cy', Y[mode][k]); o.setAttribute('r', k === i ? 13 : 7); o.setAttribute('fill', c); }); const t = T[mode][i]; say.innerHTML = `<div class="fadein"><b>“${t[0]}”</b><p>${t[1]}</p></div>`; press(tb, tb[i]); press(modes, modes[mode === 'now' ? 0 : 1]); };
    tb.forEach((b, k) => b.addEventListener('click', () => { i = k; draw(); })); modes.forEach((b) => b.addEventListener('click', () => { mode = b.dataset.m; draw(); })); draw();
  }

  /* Sorting the problems */
  {
    const A = [['Name doesn’t match', 'c', 'You type the name on your Aadhaar. The app compares it with the one printed in your passbook.'], ['Portal is down', 'o', 'Only EPFO can fix its site.'], ['Birth date is different', 'c', 'The app shows the date EPFO holds and asks if it’s right.'], ['EPFO’s wording is unclear', 'e', 'Paste the reason and the app matches it to one of six common causes.'], ['Bank not verified', 'c', 'The app tells you where to look and asks what you see.'], ['HR is slow to approve', 'e', 'The app can’t speed HR up. It can write the message, and point you to a grievance if nobody replies.'], ['Old job has no exit date', 'c', 'Checked when your passbooks show more than one job.'], ['Old mobile number', 'c', 'Without it the OTP never arrives, so the app asks before you start.'], ['More than one UAN', 'e', 'There’s a transfer guide, but no check yet. This is a known gap.'], ['Less than 12 months of PF', 'c', 'Months are counted from your passbook and checked against the rule.'], ['Settled, but no money yet', 'o', 'The app can count days, but it can’t see the payment.'], ['Missing deposits', 'c', 'The app reads every month and lists the gaps. You don’t have to answer anything.'], ['Asking for too much', 'c', 'The maximum is worked out for you, so you can’t plan above it.'], ['Rules change again', 'o', 'The app can’t stop it. It can show which rule is in force and when it was last checked.'], ['Aadhaar or PAN not linked', 'c', 'Asked as one question, with the place to look.']];
    const area = $('#sortArea'), btn = $('#sortBtn'), why = $('#sortWhy'); let sorted = false;
    const els = A.map((a) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chipx'; b.textContent = a[0]; b.addEventListener('click', () => { els.forEach((e) => e.classList.toggle('on', e === b)); why.innerHTML = `<b>${a[0]}.</b> ${a[2]}`; }); return b; });
    const bucket = (c, t) => { const d = document.createElement('div'); d.className = 'bucket ' + c; d.innerHTML = (t ? `<h3>${t}</h3>` : '') + '<div></div>'; area.append(d); return d.lastElementChild; };
    const lay = () => {
      const was = els.map((e) => (e.isConnected ? e.getBoundingClientRect() : null)); area.innerHTML = ''; area.classList.toggle('sorted', sorted);
      if (sorted) { const B = { c: bucket('b-c', 'Checked before you file'), e: bucket('b-e', 'Explained, you fix it'), o: bucket('b-o', 'Out of our hands') }; els.forEach((e, i) => B[A[i][1]].append(e)); } else { const all = bucket('', ''); els.forEach((e) => all.append(e)); }
      btn.textContent = sorted ? 'Mix them up' : 'Sort them'; $('#sortNote').textContent = sorted ? '9 checked, 3 explained, 3 out of reach' : 'Everything that can go wrong';
      if (!calm) els.forEach((e, i) => { if (!was[i] || !e.animate) return; const n = e.getBoundingClientRect(); e.animate([{ transform: `translate(${was[i].left - n.left}px,${was[i].top - n.top}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,1.1,.3,1)' }); });
    };
    btn.addEventListener('click', () => { sorted = !sorted; lay(); }); lay();
  }

  /* Three ways in */
  {
    const W = [
      [[['You', 'Type UAN and password'], ['password', 1], ['Our server', 'Holds the key to your PF', 'risk'], ['signs in as you', 1], ['EPFO', 'Sees a login']], 'It works until it doesn’t', 'The app would sign in to EPFO as you. That means holding the one key that guards your savings, and it could break each time EPFO changes its site. I ruled it out first.'],
      [[['You', 'Type UAN and OTP'], ['OTP', 0], ['Data provider', 'Paid, per check'], ['passbook', 0], ['Our server', 'Needed to keep the access key safe']], 'The live version, for a price', 'Licensed companies sell this. You approve with an OTP and the passbook loads by itself. It needs a contract, a server and a budget. I haven’t confirmed their prices, or whether they accept an individual. It’s the upgrade path.'],
      [[['EPFO passbook site', 'You sign in there'], ['PDF', 0], ['Your phone', 'The app reads the file here', 'safe'], ['nothing is sent', 0], ['No server', 'There isn’t one']], 'Slower to start, nothing to fear', 'You download your passbook from the official site and open it in the app. It adds up every year and compares it with the totals EPFO prints, so you know it was read correctly. No file with you? Paste the balance SMS or type the number.'],
    ], bs = $$('#ways3 button');
    const set = (i) => { const [nodes, h, p] = W[i]; $('#wire').innerHTML = nodes.map((n, k) => (k % 2 ? `<div class="ar ${n[1] ? 'red' : ''}">${n[0]}</div>` : `<div class="nd ${n[2] || ''}">${n[0]}<small>${n[1]}</small></div>`)).join(''); $('#waySay').innerHTML = `<div class="fadein"><h3>${h}</h3><p>${p}</p></div>`; press(bs, bs[i]); };
    bs.forEach((b, i) => b.addEventListener('click', () => set(i))); set(2);
  }

  /* Scroll story */
  let storyCheck;
  {
    const A = [['start', 'Arrive', 'It says what it won’t do', 'Before asking for anything, the first screen tells him it can’t file a claim or move money.'], ['home', 'See', 'One number first', 'Both jobs in one balance. Right below it sits the thing that matters most: two problems to fix.'], ['health', 'Check', 'A list, not a lecture', 'Seven checks, each with a word and not just a colour. The button always names the next fix.'], ['checkname', 'Fix', 'The message is already written', 'Both names side by side, three steps, and a note to HR that he can copy. The slowest part of PF is asking someone else.'], ['amount', 'Decide', 'How much, in rupees', 'The answer comes before the form. What stays behind, tax and pension are all on the same screen.'], ['review', 'Pause', 'It says no before EPFO does', 'The checks run once more. Two are still open, so the app tells him to clear them first.'], ['claim', 'Wait', 'Four stages and a day count', 'Once he files on the official site, he tracks it here. “Day 3 of 20” is calmer than “under process”.'], ['explained', 'Recover', 'If it still comes back', 'He pastes what EPFO wrote. The app says what it means, what to do, and that his money is safe.']];
    $('#steps').innerHTML = A.map((a, i) => `<article class="sp"><span>${i + 1} of 8: ${a[1]}</span><h3>${a[2]}</h3><p>${a[3]}</p></article>`).join('');
    const ph = Phone('storyFrame'), sp = $$('#story .sp'); let cur = -1, t = 0;
    storyCheck = () => { const r = $('#story').getBoundingClientRect(), vh = innerHeight; if (cur >= 0 && (r.bottom < 0 || r.top > vh)) return; const line = vh * (innerWidth <= 760 ? .8 : .55); let best = 0; sp.forEach((s, i) => { if (s.getBoundingClientRect().top < line) best = i; }); if (best === cur) return; cur = best; sp.forEach((s, i) => s.classList.toggle('on', i === cur)); clearTimeout(t); t = setTimeout(() => ph.go(A[cur][0]), 120); };
  }

  /* Low-fi to product */
  { Phone('baFrame'); const box = $('#baBox'), r = $('#baRange'); r.addEventListener('input', () => box.style.setProperty('--x', r.value + '%')); }

  /* Rules */
  {
    const { RULES, eligibility } = PFRules, base = RULES.minBalancePct, bs = $$('#ruleSeg button'), bal = $('#bal'); let mode = 'now';
    const draw = () => { const p = mode === 'now' ? base : RULES.pending.minBalancePct, w = mode === 'now' ? RULES.fullExitWaitMonths : RULES.pending.fullExitWaitMonths; RULES.minBalancePct = p; const e = eligibility({ pf: +bal.value, months: 43, reason: 'illness' }); RULES.minBalancePct = base; $('#balV').textContent = rs(bal.value); $('#maxV').textContent = rs(e.max); $('#keepV').textContent = `${rs(e.keep)} (${p}%) stays and keeps earning interest.`; $('#kA').style.flex = 100 - p; $('#kB').style.flex = p; $('#ruleTxt').textContent = `Keep ${p}% in the account. Wait ${w} months after leaving a job to take it all.`; };
    bs.forEach((b) => b.addEventListener('click', () => { mode = b.dataset.r; press(bs, b); draw(); })); bal.addEventListener('input', draw); draw();
  }

  /* Trade-offs */
  {
    $('#flips').innerHTML = [['It can’t file a claim', 'No code path submits anything. Nobody’s savings can move by mistake.', 'You still finish the job on EPFO’s own site.'], ['A file, not a login', 'The app never touches your password.', 'You download a PDF for each job and year before you see anything.'], ['Today’s rule, not the good news', 'The amount uses the 25% rule in force, even though 10% is approved.', 'The number looks smaller than the headlines say it should be.'], ['Five reasons, not three groups', 'EPFO has three groups. But education allows 10 withdrawals and marriage 5, so the app asks for the real reason.', 'A longer list to read on the first step.'], ['You update your own claim', 'The app shows only what you’ve seen on EPFO, with the date you said it.', 'It can fall behind if you forget.'], ['Ask, when it can’t check', 'Yes, No or Not sure. “Not sure” never counts as a pass.', 'A wrong answer gives a wrong result.']].map(([h, p, c]) => `<button class="flip" type="button" aria-pressed="false"><span class="fr"><b>${h}</b><em>${p}</em><u>What it cost</u></span><span class="bk"><small>It cost</small>${c}</span></button>`).join('');
    $$('#flips .flip').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true')));
  }

  /* Edge cases */
  {
    const ph = Phone('edgeFrame'), box = $('#edgePick');
    box.innerHTML = [['short', 'Only eight months in', 'It says no, gives the rule, and lets him correct the count.'], ['badpdf', 'The PDF is a scan', 'It says why it can’t be read, and offers two other ways in.'], ['mismatch', 'The totals don’t add up', 'The balance still shows, with a warning to compare it. It never hides doubt.'], ['late', 'The claim is stuck', 'After 20 days the badge changes and the complaint link appears.'], ['unknown', 'A reason nobody’s seen', 'It admits it doesn’t know, and lists the closest matches.']].map(([k, b, s], i) => `<button type="button" data-go="${k}" aria-pressed="${!i}"><b>${b}</b><span>${s}</span></button>`).join('');
    const bs = $$('button', box); bs.forEach((b) => b.addEventListener('click', () => { press(bs, b); ph.go(b.dataset.go); }));
  }

  /* Trust */
  {
    const box = $('#pops'), all = $$('.pop', box), upd = () => box.classList.toggle('clear', all.every((p) => p.classList.contains('gone')));
    all.forEach((p) => $('button', p).addEventListener('click', () => { p.classList.add('gone'); upd(); if (box.classList.contains('clear')) $('#popsAgain').focus({ preventScroll: true }); }));
    $('#popsAgain').addEventListener('click', () => { all.forEach((p) => p.classList.remove('gone')); upd(); });
  }
  { const ph = Phone('tryFrame'); $('#tryAgain').addEventListener('click', () => ph.go('start')); }

  /* Enlarge a screen */
  {
    const lb = document.createElement('div'); lb.className = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Enlarged screen. Press Escape to close.'); lb.tabIndex = -1; lb.innerHTML = '<img alt="">'; document.body.append(lb); let from;
    const close = () => { lb.classList.remove('open'); from?.focus({ preventScroll: true }); };
    $$('.zoom').forEach((b) => b.addEventListener('click', () => { const m = $('img', b); $('img', lb).src = m.src; $('img', lb).alt = m.alt; from = b; lb.classList.add('open'); lb.focus(); }));
    lb.addEventListener('click', close); addEventListener('keydown', (e) => { if (e.key === 'Escape' && lb.classList.contains('open')) close(); });
  }

  let tick = false;
  const onScroll = () => { tick = false; const max = document.documentElement.scrollHeight - innerHeight; $('.progress').style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`; let cur = -1; secs.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .4) cur = i; }); links.forEach((a, i) => { a.classList.toggle('on', i === cur); if (i === cur) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); storyCheck(); };
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(onScroll); } }, { passive: true }); addEventListener('resize', onScroll); onScroll();
}
