/* Ventura fund compare prototype. Plain JS, no dependencies.
   Embed with ?embed=1 and drive it with postMessage({ vp: 'cmp3' }). */
{
const EMBED = new URLSearchParams(location.search).has('embed');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app'), nav = $('#nav'), layer = $('#layer');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = n => '₹' + n.toLocaleString('en-IN');
const IOS = 'cubic-bezier(.32,.72,0,1)';

/* ---------- Data ---------- */
/* Chart points come from the Figma charts (month ends). Pixel height above the start, times k, is growth. */
const Y3 = {
  hdfc: [145.5,135.1,128.8,116.9,112,114.7,92.6,76.9,73.8,64.4,61.7,67.1,61.4,77.7,77.7,89.7,85,66.2,49.8,46.3,54.3,42.1,34.6,33.6,33.5,31.2,26.3,47.5,48.2,48.1,55.7,35.2,25.5,33.8,50,17.5,0],
  nip: [80.2,69.2,66.5,63.6,58.6,58,35.1,18.2,18.8,8.7,9.3,22.6,12,33.6,44,61,60.1,41.8,18.6,16.3,27.7,15.9,14.7,13.3,16.6,17.7,14.1,32.4,32,18.3,32.2,11.1,5.3,15,29.8,9.7,0],
  ici: [139.4,131.4,123.4,113,103.2,106.4,88.9,70.6,65.3,50.9,50.4,66.5,57.6,78.9,84.8,107.3,104.3,83.7,63.9,60.3,66.5,44,37.1,39.2,38.3,39.4,36.5,59.6,53.7,43.3,55.3,32.1,7.8,23.4,37.3,13.9,0]
};
const Y5 = {
  hdfc: [90.8,88.9,88.4,92.6,85.9,92.1,91,90.6,85.1,82,84.1,80,77.6,79.4,79.9,80.7,80.2,77.3,74.3,71.1,67.9,64.7,65.8,65.3,56.5,52.5,50,45.4,43.5,44.6,36,29.9,28.7,25,24,26.1,23.9,30.2,30.2,34.8,33,25.7,19.3,18,21.1,16.4,13.5,13.1,13,12.2,10.2,18.5,18.8,18.7,21.7,13.7,9.9,13.1,19.5,6.8,0],
  nip: [48.4,45.8,47.9,53.6,47.4,54.7,53.9,53.7,49,46.6,48.7,48.2,46.1,48.7,48.9,50.3,49.7,46.4,44.1,40.8,36.9,33.4,34,33.4,27.2,23.5,22.6,21.6,19.9,19.7,11.9,6.1,6.4,3,3.2,7.6,4.1,11.4,14.9,20.7,20.4,14.2,6.3,5.5,9.4,5.4,5,4.5,5.6,6,4.8,11,10.9,6.2,10.9,3.8,1.8,5.1,10.1,3.3,0],
  ici: [76.9,75.4,76.2,80.7,75.8,81.4,79.4,77.7,72.4,70,71.9,70,69,71.1,70.6,72.6,72,67.9,65.6,62.6,61.4,57.8,57.9,57.2,50.2,47.3,44.5,40.7,37.2,38.3,32,25.4,23.5,18.4,18.1,23.9,20.8,28.4,30.5,38.6,37.6,30.1,23,21.7,23.9,15.8,13.3,14.1,13.8,14.2,13.1,21.5,19.3,15.6,19.9,11.5,2.8,8.4,13.4,5,0]
};
const grow = (ys, k) => ys.map(y => 1 + (ys[0] - y) * k);
const rebase = v => v.map(x => x / v[0]);
const SER = {};
for (const id of ['hdfc', 'nip', 'ici']) {
  const g3 = grow(Y3[id], .003744);
  SER[id] = { '1Y': rebase(g3.slice(24)), '3Y': g3, '5Y': grow(Y5[id], .0145) };
}
SER.mer = { '1Y': [1, 1.012, 1.004, .985, .992, 1.01, 1.001, 1.03, 1.045, 1.028, 1.02, 1.055, 1.071] };

const logoH = '<svg viewBox="0 0 17 17" width="60%"><path d="M.4 0v7.6H3V3.1h4.5V0H.4Zm8.7 0v3.1h4.5v4.5h2.8V0H9.1ZM.4 9.2v7.6h7.1v-3.1H3V9.2H.4Zm13.2 0v4.5H9.1v3.1h7.3V9.2h-2.8Z" fill="#004C8F"/><path d="M5.8 6v4.8h4.9V6H5.8Z" fill="#ED232A"/></svg>';
const logoI = '<svg viewBox="0 0 28 28" width="100%"><path d="M21.64 6.37C19.6 3.5 14.54 4.57 10.31 8.8c-4.22 4.22-6 9.98-3.95 12.86.67.96 1.68 1.47 2.88 1.58.8 0 1.47-.91 2.01-2.14.56-1.28.9-2.48 1.17-3.59.39-1.76.42-3.03.22-3.29-.34-.45-1.1-.34-1.97.16-.42.23-.97.08-.31-.72.66-.8 3.28-2.74 4.23-3.04 1.03-.3 2.21.1 1.81 1.25-.28.83-3.89 10.38-1.23 9.45.85-.58 1.7-1.27 2.52-2.09 4.22-4.21 6-9.98 3.95-12.86Zm-4.13 2.47c-.84.85-1.94 1.15-2.41.66-.51-.49-.21-1.58.63-2.44.85-.86 1.95-1.13 2.42-.64.49.49.19 1.57-.64 2.42Z" fill="#AE282E"/></svg>';
const F = {
  hdfc: { n: 'HDFC Flexi Cap Fund', s: 'HDFC', lg: logoH, r: { '1Y': 8.8, '3Y': 15.6, '5Y': 18.3 }, er: .75, ex: '1% < 1 yr', min: 100, size: '₹1,10,441 Cr', age: '13 yrs' },
  nip: { n: 'Nippon India Flexi Cap Fund', s: 'Nippon', bg: '#D7282F', tx: 'NI', r: { '1Y': 5.0, '3Y': 9.2, '5Y': 11.2 }, er: .65, ex: '1% < 1 yr', min: 100, size: '₹9,000 Cr', age: '5 yrs' },
  ici: { n: 'ICICI Prudential Flexi Cap Fund', s: 'ICICI Pru', lg: logoI, r: { '1Y': 10.4, '3Y': 15.0, '5Y': 16.1 }, er: .84, ex: '1% < 1 month', min: 100, size: '₹25,382 Cr', age: '5 yrs' },
  mer: { n: 'Meridian Long Term Opportunities Flexi Cap Fund', s: 'Meridian', bg: '#6B4F9C', tx: 'ML', sample: 1, launch: 'Mar 2025', r: { '1Y': 7.1, '3Y': null, '5Y': null }, er: .58, ex: '1% < 1 yr', min: 500, size: '₹640 Cr', age: '1 yr' },
  ast: { n: 'Aster Flexi Cap Fund', s: 'Aster', bg: '#A0522D', tx: 'AS', sample: 1, closed: 1, r: {} }
};
const COL = ['#DE9348', '#755DE7', '#3F78D8'], L = 'ABC';
const XL = { '1Y': ['Dec/25', 'Mar/26', 'Jun/26', 'Sep/26', 'Dec/26'], '3Y': ['Dec/23', 'Sep/24', 'Jun/25', 'Mar/26', 'Dec/26'], '5Y': ['Dec/21', 'Mar/23', 'Jun/24', 'Sep/25', 'Dec/26'] };
const EXP = {
  ret: ['Return a year', 'How much the fund grew on average each year. Finance apps call this CAGR.', 'A SIP is a long plan, so 3 and 5 years say more than 1 year.'],
  er: ['Expense ratio', 'The yearly fee the fund charges. It is taken out of your returns, so you never get a bill for it.', 'A lower fee leaves more of the return with you. It is one factor, not the only one.'],
  ex: ['Exit load', 'A small fee if you take money out too soon after putting it in.', 'It matters only if you might need the money early.'],
  min: ['Minimum SIP', 'The smallest amount you can invest every month.', 'Check that it fits what you plan to invest.'],
  size: ['Fund size', 'All the money people have put into this fund.', 'It matters at the extremes. Very small or very new funds have less of a track record.'],
  age: ['Fund age', 'How long the fund has been running.', 'A younger fund has less history to judge it by.'],
  risk: ['Risk level', 'SEBI’s label for how much a fund’s value can swing.', 'Most flexi-cap funds share the same label, so we show it once.']
};
const S = { tray: [], per: '3Y', seen: false, pick: null, amt: 5000, date: 5, now: true, mode: 'SIP', saved: false };

/* ---------- Icons ---------- */
const ic = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  back: ic('<path d="M20 12H4m7-7-7 7 7 7"/>'), bell: ic('<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>'),
  mark: ic('<path d="M6 3h12v18l-6-5-6 5z"/>'), search: ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'),
  plus: ic('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'), x: ic('<path d="M5 5l14 14M19 5 5 19"/>'),
  info: ic('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/>'), chev: ic('<path d="m6 9 6 6 6-6"/>'),
  cal: ic('<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'), chk: ic('<path d="m5 12 5 5 9-10"/>')
};
const stat = '<div class="stat" aria-hidden="true"><span>11:15</span><svg width="44" height="14" viewBox="0 0 44 14"><path d="M0 4q7-6 14 0L7 12z" fill="#dcdbe2"/><path d="M30 1v12H18z" fill="#191442"/><rect x="35" y="2" width="7" height="11" rx="1.5" fill="#191442"/></svg></div>';
const logo = (id, s = 28) => { const f = F[id]; return `<span class="lg" style="width:${s}px;height:${s}px;${f.bg ? `background:${f.bg};border:0;font-size:${Math.round(s * .34)}px` : ''}">${f.lg || f.tx}</span>`; };
const key = i => `<span class="k" style="background:${COL[i]}">${L[i]}</span>`;
const lab = id => F[id].n + (F[id].sample ? ' <small>(Sample)</small>' : '');

/* ---------- Navigation ---------- */
const stack = [];
let busy = 0, scale = 1;
function slide(el, from, to, o) { if (RM) return; el.animate([from, to], { duration: 460, easing: IOS, ...o }); }
function push(name, animate = true) {
  const old = stack[stack.length - 1];
  const el = SCR[name](); el.dataset.name = name; nav.appendChild(el); stack.push(el);
  el._mount && el._mount();
  if (!old) return el;
  if (!animate) { old.classList.add('under'); return el; }
  slide(el, { transform: 'translateX(100%)' }, { transform: 'none' });
  slide(old, { transform: 'none', filter: 'brightness(1)' }, { transform: 'translateX(-28%)', filter: 'brightness(.86)' });
  lock(old); return el;
}
function lock(old) { busy = 1; app.style.pointerEvents = 'none'; setTimeout(() => { busy = 0; app.style.pointerEvents = ''; if (old && old !== stack[stack.length - 1]) old.classList.add('under'); }, RM ? 0 : 440); }
function pop() {
  if (stack.length < 2 || busy) return;
  const el = stack.pop(), under = stack[stack.length - 1];
  under.classList.remove('under');
  slide(el, { transform: 'none' }, { transform: 'translateX(100%)' }, { fill: 'forwards' });
  slide(under, { transform: 'translateX(-28%)', filter: 'brightness(.86)' }, { transform: 'none', filter: 'brightness(1)' });
  setTimeout(() => el.remove(), RM ? 0 : 450); lock();
}
const top = () => stack[stack.length - 1];
function reset(names) {
  clearLayer(); nav.replaceChildren(); stack.length = 0; busy = 0; app.style.pointerEvents = '';
  names.forEach(n => push(n, false));
  if (!RM) top().animate([{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: IOS });
}

/* ---------- Screens ---------- */
const mk = (cls, html) => { const d = document.createElement('div'); d.className = 'scr ' + cls; d.innerHTML = html; return d; };
const hd = (right = true) => `${stat}<div class="hd"><button class="ib" data-a="back" aria-label="Back">${I.back}</button>${right ? `<div><span class="ib">${I.bell}</span><span class="ib">${I.mark}</span><span class="ib">${I.search}</span></div>` : ''}</div>`;
const SCR = {
  home() {
    return mk('home', `<img src="img/home-top.webp" alt="" width="360" height="90" style="position:relative;z-index:3"><div class="scroll" data-dead><div style="position:relative"><img src="img/home.webp" width="360" height="2240" alt="Ventura dashboard with market, portfolio, quick access and product tiles"><button class="hot hint" data-a="mf" aria-label="Mutual funds" style="left:263px;top:535px;width:78px;height:72px"></button></div></div><div class="navb"><img src="img/home-nav.webp" alt="" width="360" height="56"><img class="spot" src="img/spot.webp" alt=""></div>`);
  },
  mf() {
    return mk('mf', `<img src="img/mf-top.webp" alt="" width="360" height="80" style="position:relative;z-index:3"><button class="hot" data-a="back" aria-label="Back" style="left:4px;top:38px;width:44px;height:42px;z-index:4"></button><div class="scroll" data-dead><div style="position:relative"><img src="img/mf.webp" width="360" height="1555" alt="Mutual fund home with top performing funds, Explore all funds and Compare funds"><button class="hot ${S.seen ? '' : 'hint'}" data-a="compare" aria-label="Compare funds" style="left:187px;top:256px;width:158px;height:53px">${S.seen ? '' : '<span class="new">New</span>'}</button></div></div>`);
  },
  cmp() {
    const el = mk('cmp', `<div class="top">${hd()}</div><div class="mini" aria-hidden="true"></div><div class="scroll"><div class="trow"><h1>Compare Mutual Funds <button class="q" data-a="replay" aria-label="How compare works">?</button></h1><span class="cat">Flexi Cap</span></div><div class="slots"></div><div class="body"></div></div><div class="bar" hidden><p>You choose the fund on the next step</p><div class="two"><button class="btn o" data-a="invest:Lumpsum">Lumpsum</button><button class="btn" data-a="invest:SIP">Start SIP</button></div></div>`);
    const sc = $('.scroll', el);
    sc.addEventListener('scroll', () => $('.mini', el).classList.toggle('on', S.tray.length > 1 && sc.scrollTop > 180), { passive: true });
    el._mount = () => { chart = null; renderCmp(); };
    return el;
  },
  sip() {
    const f = F[S.pick];
    const el = mk('sip', `${hd(false)}<div class="scroll"><div class="pad"><div class="crow" style="align-items:flex-start"><b style="font:600 16px Inter;max-width:230px">${f.n}</b><div style="text-align:right"><b style="color:var(--pos);font-size:16px">${f.r['3Y'] == null ? '—' : f.r['3Y'] + '%'}</b><div style="font-size:11.5px;color:var(--t2)">3Y CAGR</div></div></div><div style="font-size:12.5px;color:var(--t2);margin-top:4px">Equity · Flexi Cap · Very high risk</div><div class="form"><div class="tabs" role="group" aria-label="Investment type"><i></i><button data-a="mode:SIP">SIP</button><button data-a="mode:Lumpsum">Lumpsum</button></div><div style="padding:16px 14px"><label for="amt">Enter amount</label><input class="fld" id="amt" inputmode="numeric" autocomplete="off" value="${S.amt.toLocaleString('en-IN')}"><div class="chips">${[5000, 7500, 10000].map(a => `<button data-a="amt:${a}">+ ${inr(a)}</button>`).join('')}</div><div class="only"><span class="lbl">SIP date</span><button class="fld" data-a="date"><span class="dl"></span>${I.cal.replace('class="i"', 'class="i" width="20" style="color:#F5791F"')}</button><button class="chk" data-a="now" role="checkbox"><i>${I.chk}</i>Make first SIP payment now</button></div></div></div><div class="box" style="background:#FFEFD9">Place orders before 02:30 PM for same-day execution.</div><div class="box" style="background:var(--lav);color:var(--ink)">Carried over from your comparison, so there is nothing to type again.</div></div></div><div class="bar"><button class="btn pay" data-a="pay">Continue to make payment</button><p class="err" style="text-align:center;margin:8px 0 0"></p></div>`);
    el._mount = () => syncSip(el);
    $('#amt', el).addEventListener('input', e => { S.amt = parseInt(e.target.value.replace(/\D/g, '').slice(0, 8)) || 0; e.target.value = S.amt ? S.amt.toLocaleString('en-IN') : ''; syncSip(el); });
    return el;
  },
  done() {
    const f = F[S.pick], sip = S.mode === 'SIP';
    return mk('done', `${stat}<div class="scroll"><div class="pad"><div class="ok"><svg width="36" height="36" viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg></div><h2 class="in" style="font:600 19px/1.35 Inter;text-align:center;margin:20px 0 0;animation-delay:.15s">${sip ? 'SIP started in' : 'Invested in'}<br>${f.n}</h2><div class="sum in" style="animation-delay:.25s"><div><span>Amount</span><b>${inr(S.amt)}${sip ? ' every month' : ''}</b></div>${sip ? `<div><span>SIP date</span><b>${ord(S.date)} of every month</b></div><div><span>First instalment</span><b>${S.now ? 'Today, 10 Dec 2026' : 'On the ' + ord(S.date)}</b></div>` : ''}</div><div class="box in" style="background:var(--lav);color:var(--ink);animation-delay:.35s">Your comparison is saved in Watchlist, so you can come back to it.</div></div></div><div class="bar" style="border:0"><button class="btn o" data-a="again" style="margin-bottom:10px">Compare again</button><button class="btn" data-a="home">Done</button></div>`);
  }
};
const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
function syncSip(el = top()) {
  const sip = S.mode === 'SIP';
  $('.tabs i', el).style.transform = sip ? 'none' : 'translateX(100%)';
  el.querySelectorAll('.tabs button').forEach((b, i) => { b.classList.toggle('on', (i === 0) === sip); b.setAttribute('aria-pressed', (i === 0) === sip); });
  $('.only', el).hidden = !sip; $('.dl', el).textContent = ord(S.date) + ' of every month'; $('.chk', el).setAttribute('aria-checked', S.now);
  const ok = S.amt >= F[S.pick].min; $('.pay', el).disabled = !ok; $('.err', el).textContent = ok ? 'Prototype only. No money moves.' : 'The minimum is ' + inr(F[S.pick].min) + '.';
}

/* ---------- Compare ---------- */
let chart = null, lastSlots = [];
function cmpEl() { return stack.find(s => s.dataset.name === 'cmp'); }
function renderCmp(skipPop) {
  const el = cmpEl(); if (!el) return;
  const n = S.tray.length;
  $('.slots', el).innerHTML = [0, 1, 2].map(i => {
    const id = S.tray[i];
    if (!id) return `<button class="slot add" data-a="add">${I.plus.replace('class="i"', 'class="i" width="22"')}Add Fund</button>`;
    return `<div class="slot ${!skipPop && lastSlots[i] !== id ? 'pop' : ''}" data-id="${id}">${logo(id)}<button class="x" data-a="rm:${id}" aria-label="Remove ${esc(F[id].n)}">${I.x}</button><b title="${esc(F[id].n)}">${F[id].n.replace('Prudential', 'Pru')}</b><small>${key(i)}${F[id].sample ? 'Sample fund' : 'Direct Growth'}</small></div>`;
  }).join('');
  lastSlots = S.tray.slice();
  $('.bar', el).hidden = n < 2;
  $('.mini', el).innerHTML = `<div class="cols" style="--n:${n || 1}">${S.tray.map((id, i) => `<div>${key(i)}<span>${F[id].s}</span></div>`).join('')}</div>`;
  if (n < 2) $('.mini', el).classList.remove('on');
  const body = $('.body', el);
  if (n < 2) {
    chart = null;
    const left = ['hdfc', 'nip', 'ici'].filter(id => !S.tray.includes(id));
    body.innerHTML = `<div class="in"><p style="font-size:12px;color:var(--t2);margin:0;padding:4px 12px 14px">${n ? 'Add 1 more fund to start comparing.' : 'Add up to 3 flexi-cap funds to see returns, costs and risk side by side.'}</p><h2 style="font:600 14px Inter;margin:0;padding:0 12px 10px">Recently viewed</h2>${left.map(id => `<button class="item" data-a="addf:${id}">${logo(id)}<span><b>${F[id].n}</b><small>3Y return ${F[id].r['3Y'].toFixed(1)}%</small></span><span class="go">+ Add</span></button>`).join('')}</div>`;
    return;
  }
  const open = [...body.querySelectorAll('.acc.open')].map(a => a.dataset.k);
  const fresh = !body.querySelector('.chart');
  const row = (k, l, v) => `<div class="kr"><button class="lb" data-a="term:${k}" aria-label="What is ${l}?">${l} ${I.info}</button><div class="cols" style="--n:${n}">${S.tray.map(id => `<div class="v">${v(F[id])}</div>`).join('')}</div></div>`;
  const dd = S.tray.map(id => fall(id)), mx = Math.max(...dd.filter(Boolean), 1);
  const acc = (k, t, h) => `<div class="acc ${open.includes(k) ? 'open' : ''}" data-k="${k}"><button data-a="acc" aria-expanded="${open.includes(k)}">${t}${I.chev}</button><div><div>${h}</div></div></div>`;
  body.innerHTML = `<div class="${fresh ? 'in' : ''}"><div class="meta">Flexi Cap · Direct Growth plans · Data as of 10 Dec 2026</div>
  <div class="card"><div class="crow"><h2>Returns <button data-a="term:ret" aria-label="What are returns?" style="vertical-align:-2px;color:var(--t2)">${I.info.replace('class="i"', 'class="i" width="14"')}</button></h2><div class="per">${['1Y', '3Y', '5Y'].map(p => `<button data-a="per:${p}">${p}</button>`).join('')}</div></div><div class="chart"><svg viewBox="0 0 310 172" preserveAspectRatio="none" role="img" aria-label="Growth of each fund over the chosen period"></svg><div class="tip"></div></div><div class="xl"></div><div class="cols rv" style="--n:${n}"></div></div>
  <div class="card"><h2>Key details</h2>${row('er', 'Expense ratio', f => f.er.toFixed(2) + '%')}${row('ex', 'Exit load', f => esc(f.ex))}${row('min', 'Minimum SIP', f => inr(f.min))}${row('size', 'Fund size', f => f.size)}${row('age', 'Fund age', f => f.age)}<div class="kr crow"><button class="lb" style="margin:0" data-a="term:risk">Risk level ${I.info}</button><span class="v">Very High for ${n === 2 ? 'both' : 'all three'}</span></div></div>
  ${acc('ud', 'Ups and downs', `<p>Biggest fall from a high point in the last 5 years, using month-end values.</p>${S.tray.map((id, i) => `<div class="fb"><span>${F[id].s}</span>${dd[i] == null ? '<span style="color:var(--t2);font-weight:400">Too new to say</span><em>—</em>' : `<span><i style="width:${dd[i] / mx * 100}%;background:${COL[i]}"></i></span><em>−${dd[i].toFixed(1)}%</em>`}</div>`).join('')}`)}
  ${acc('wh', 'Where the money is invested', '<p>Large, mid and small company split, and top holdings, from the latest factsheet. Not filled in for this prototype.</p>')}
  ${acc('fm', 'Fund managers', '<p>Who runs each fund and since when. Not filled in for this prototype.</p>')}
  <p class="legal">Mutual fund investments are subject to market risks, read all scheme related documents carefully.</p></div>`;
  drawReturns(true); bindScrub();
}
function fall(id) { const v = SER[id]['5Y']; if (!v) return null; let pk = 0, d = 0; v.forEach(x => { pk = Math.max(pk, x); d = Math.max(d, 1 - x / pk); }); return d * 100; }
const N = 73;
const resample = v => Array.from({ length: N }, (_, i) => { const t = i / (N - 1) * (v.length - 1), a = Math.floor(t), b = Math.min(v.length - 1, a + 1); return v[a] + (v[b] - v[a]) * (t - a); });
let raf = 0;
function drawReturns(intro) {
  const el = cmpEl(), p = S.per, n = S.tray.length; if (!el || n < 2) return;
  el.querySelectorAll('.per button').forEach(b => { const on = b.textContent === p; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('.xl', el).innerHTML = XL[p].map(x => `<span>${x}</span>`).join('');
  const vals = S.tray.map(id => F[id].r[p]), has = vals.filter(v => v != null), hi = Math.max(...has);
  const rv = $('.rv', el), prev = [...rv.querySelectorAll('b')].map(b => parseFloat(b.dataset.v));
  rv.innerHTML = S.tray.map((id, i) => `<div><div class="l">${key(i)}${logo(id, 20)}</div>${vals[i] == null ? `<b style="color:var(--t2)">—</b><br><small>No ${p} return yet. Launched ${F[id].launch}</small>` : `<b data-v="${vals[i]}">${vals[i].toFixed(1)}%</b> <small>a year</small><br>${has.length > 1 && vals[i] === hi ? '<span class="tag">Highest</span>' : ''}`}</div>`).join('');
  rv.querySelectorAll('b[data-v]').forEach((b, i) => tick(b, isNaN(prev[i]) ? 0 : prev[i], +b.dataset.v));
  /* Chart target */
  const ser = {}; S.tray.forEach(id => { const v = SER[id][p]; if (v) ser[id] = resample(v); });
  const all = Object.values(ser).flat(), lo = Math.min(...all), top_ = Math.max(...all), H = 160;
  const tgt = {}; for (const id in ser) tgt[id] = ser[id].map(v => 6 + (1 - (v - lo) / (top_ - lo || 1)) * H);
  const from = {}; for (const id in tgt) from[id] = chart && chart.y[id] ? chart.y[id].slice() : tgt[id].map(() => 6 + H);
  chart = { y: from, ser, per: p };
  const svg = $('.chart svg', el), t0 = performance.now(), D = RM ? 1 : 750;
  svg.innerHTML = `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${COL[0]}" stop-opacity=".2"/><stop offset="1" stop-color="${COL[0]}" stop-opacity="0"/></linearGradient></defs>` + S.tray.map((id, i) => ser[id] ? (i === 0 ? '<path class="ar" fill="url(#g)"/>' : '') + `<path data-id="${id}" fill="none" stroke="${COL[i]}" stroke-width="1.8" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>` : '').join('') + '<line class="cx" y1="0" y2="172" stroke="#191442" stroke-dasharray="3 3" stroke-width="1" opacity="0" vector-effect="non-scaling-stroke"/>';
  const paint = () => S.tray.forEach((id, i) => { const y = chart.y[id]; if (!y) return; const d = 'M' + y.map((v, j) => (j / (N - 1) * 310).toFixed(1) + ' ' + v.toFixed(1)).join('L'); const q = svg.querySelector(`[data-id="${id}"]`); if (q) q.setAttribute('d', d); if (i === 0) { const a = svg.querySelector('.ar'); a && a.setAttribute('d', d + 'L310 172L0 172Z'); } });
  cancelAnimationFrame(raf);
  if (document.hidden || RM) { chart.y = tgt; paint(); return; }
  const start = JSON.parse(JSON.stringify(from));
  const step = t => { const k = Math.max(0, Math.min(1, (t - t0) / D)), e = 1 - Math.pow(1 - k, 4); for (const id in tgt) chart.y[id] = tgt[id].map((v, j) => start[id][j] + (v - start[id][j]) * e); paint(); if (k < 1) raf = requestAnimationFrame(step); };
  paint(); raf = requestAnimationFrame(step);
}
function tick(b, from, to) { if (RM || document.hidden) return; const t0 = performance.now(); (function f(t) { const k = Math.max(0, Math.min(1, (t - t0) / 600)), e = 1 - Math.pow(1 - k, 3); b.textContent = (from + (to - from) * e).toFixed(1) + '%'; if (k < 1 && b.isConnected) requestAnimationFrame(f); })(t0); }
function bindScrub() {
  const c = $('.chart', cmpEl()), tip = $('.tip', c);
  const mv = e => {
    if (!chart) return; const r = c.getBoundingClientRect(), t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), j = Math.round(t * (N - 1));
    const yrs = parseInt(chart.per), d = new Date(2026, 11 - Math.round((1 - t) * yrs * 12), 1);
    const cx = $('.cx', c); if (!cx) return; cx.setAttribute('x1', t * 310); cx.setAttribute('x2', t * 310); cx.setAttribute('opacity', .5);
    tip.style.opacity = 1; tip.style.left = Math.max(22, Math.min(78, t * 100)) + '%';
    tip.innerHTML = `<b>${d.toLocaleString('en-IN', { month: 'short', year: 'numeric' })}</b> · ₹100 became<br>` + S.tray.map((id, i) => chart.ser[id] ? `<span style="color:${['#F2B377', '#B9ABFF', '#9CC1FF'][i]}">●</span> ${F[id].s} ₹${Math.round(chart.ser[id][j] * 100)}` : '').filter(Boolean).join('<br>');
  };
  const end = () => { tip.style.opacity = 0; const cx = $('.cx', c); cx && cx.setAttribute('opacity', 0); };
  c.addEventListener('pointermove', mv); c.addEventListener('pointerdown', mv); c.addEventListener('pointerleave', end); c.addEventListener('pointerup', e => e.pointerType !== 'mouse' && end()); c.addEventListener('pointercancel', end);
}

/* ---------- Sheets, toast ---------- */
let sheet = null, toastT = 0;
function clearLayer() { layer.replaceChildren(); sheet = null; clearTimeout(toastT); }
function openSheet(kind, html) {
  if (sheet) { sheet.el.dataset.kind = kind; $('.in-s', sheet.el).innerHTML = html; sheet.kind = kind; return sheet.el; }
  killToast();
  const sc = document.createElement('div'); sc.className = 'scrim'; sc.dataset.a = 'close';
  const el = document.createElement('div'); el.className = 'sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.dataset.kind = kind;
  el.innerHTML = `<div class="grab"></div><div class="in-s" style="display:flex;flex-direction:column;min-height:0">${html}</div>`;
  layer.append(sc, el); sheet = { el, sc, kind }; el.offsetHeight; sc.classList.add('on'); el.classList.add('on');
  const g = $('.grab', el); let y0 = null, t0, dy = 0;
  g.addEventListener('pointerdown', e => { y0 = e.clientY; t0 = e.timeStamp; dy = 0; el.classList.add('drag'); g.setPointerCapture(e.pointerId); });
  g.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, (e.clientY - y0) / scale); el.style.transform = `translateY(${dy}px)`; });
  const up = e => { if (y0 == null) return; y0 = null; el.classList.remove('drag'); el.style.transform = ''; if (dy > 110 || dy / (e.timeStamp - t0) > .6) closeSheet(); };
  g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  return el;
}
function closeSheet() { if (!sheet) return; const s = sheet; sheet = null; s.el.classList.remove('on'); s.sc.classList.remove('on'); s.sc.style.pointerEvents = s.el.style.pointerEvents = 'none'; setTimeout(() => { s.el.remove(); s.sc.remove(); }, 480); }
function killToast() { clearTimeout(toastT); layer.querySelectorAll('.toast').forEach(t => t.remove()); }
function toast(msg, undo) { killToast(); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-a="undo">Undo</button>' : ''}`; layer.append(t); toastT = setTimeout(() => t.remove(), 5000); }

function addSheet(q = '') {
  const m = id => F[id].n.toLowerCase().includes(q.trim().toLowerCase());
  const it = id => `<div class="fr ${F[id].closed ? 'off' : ''}">${logo(id)}<span><b>${lab(id)}</b><small>${F[id].closed ? 'Closed for new SIPs' : F[id].launch ? 'New · launched ' + F[id].launch : 'Equity · Flexi Cap'}</small></span>${F[id].closed ? '' : `<button class="addb ${S.tray.includes(id) ? 'done' : ''}" data-a="addf:${id}" ${S.tray.includes(id) ? 'disabled' : ''}>${S.tray.includes(id) ? 'Added' : '+ Add'}</button>`}</div>`;
  const a = ['hdfc', 'nip', 'ici'].filter(m), b = ['mer', 'ast'].filter(m);
  const list = (a.length ? '<div class="gl">Recently viewed</div>' + a.map(it).join('') : '') + (b.length ? '<div class="gl">More in Flexi Cap</div>' + b.map(it).join('') : '') || '<p class="sub" style="padding:20px 0">No flexi-cap fund matches that name.</p>';
  if (sheet && sheet.kind === 'add' && $('.sc', sheet.el)) { $('.sc', sheet.el).innerHTML = list; const b2 = $('.cta', sheet.el); setCta(b2); return; }
  const el = openSheet('add', `<h3>Add a fund to compare</h3><label class="srch">${I.search}<input placeholder="Search flexi-cap funds" aria-label="Search funds" autocomplete="off"></label><div class="sc">${list}</div><button class="btn cta" data-a="close" style="margin-top:10px;flex:none"></button>`);
  $('input', el).addEventListener('input', e => addSheet(e.target.value)); setCta($('.cta', el));
}
function setCta(b) { const n = S.tray.length; b.disabled = n < 2; b.textContent = n < 2 ? `Add ${2 - n} more to compare` : `Compare ${n} funds`; }
function termSheet(k) {
  const e = EXP[k]; let ex = '';
  if (k === 'er' && S.tray.length > 1) { const v = S.tray.map(id => F[id].er), a = Math.min(...v), b = Math.max(...v); ex = `<div class="box" style="background:var(--s2)"><b>In this comparison</b>${a.toFixed(2)}% to ${b.toFixed(2)}%. On ₹1 lakh, that is ${inr(Math.round(a * 1000))} to ${inr(Math.round(b * 1000))} a year.</div>`; }
  openSheet('term', `<h3>${e[0]}</h3><p style="font-size:13px;margin:0 0 4px">${e[1]}</p>${ex}<div class="box" style="background:var(--peach)"><b>Why it matters</b>${e[2]}</div><button class="btn" data-a="close">Got it</button>`);
}
function pickSheet() {
  openSheet('pick', `<h3>Which fund do you want to invest in?</h3><p class="sub">Pick one. You can start another SIP later.</p>${S.tray.map(id => `<button class="opt" data-a="pick:${id}" aria-pressed="false"><span class="rad"></span>${logo(id)}<span><b>${F[id].n}</b><small>Min SIP ${inr(F[id].min)} · 3Y ${F[id].r['3Y'] == null ? 'not available yet' : F[id].r['3Y'].toFixed(1) + '% a year'}</small></span></button>`).join('')}<p class="sub" style="margin:4px 0 12px">You can pause, change or stop a SIP anytime.</p><button class="btn cont" data-a="cont" disabled>Choose a fund to continue</button>`);
}
function replaceSheet(id) { S.pend = id; openSheet('rep', `<h3>You can compare up to 3 funds</h3><p class="sub">Swap one out for ${F[id].n}?</p>${S.tray.map(t => `<button class="opt" data-a="repl:${t}">${logo(t)}<span style="flex:1"><b>${F[t].n}</b></span><span class="go" style="flex:none;color:var(--rust);font-weight:600;font-size:13px">Replace</span></button>`).join('')}<button class="btn o" data-a="close" style="margin-top:4px">Keep current 3</button>`); }
function add(id, src) {
  if (S.tray.includes(id)) return;
  if (S.tray.length >= 3) { replaceSheet(id); return; }
  const slot = cmpEl() && $('.slots', cmpEl()).children[S.tray.length];
  const go = () => {
    S.tray.push(id); const inSheet = sheet && sheet.kind === 'add';
    renderCmp(); if (inSheet) { addSheet($('input', sheet.el).value); if (S.tray.length === 3) setTimeout(closeSheet, 450); }
  };
  if (!src || !slot || RM || document.hidden) { go(); return; }
  const A = app.getBoundingClientRect(), s = src.getBoundingClientRect(), d = slot.getBoundingClientRect();
  const fl = document.createElement('div'); fl.className = 'fly'; fl.innerHTML = logo(id); layer.append(fl);
  const p = r => [(r.left - A.left) / scale, (r.top - A.top) / scale], [x1, y1] = p(s), [x2, y2] = [p(d)[0] + 10, p(d)[1] + 10];
  fl.animate([{ transform: `translate(${x1}px,${y1}px)` }, { transform: `translate(${(x1 + x2) / 2}px,${Math.min(y1, y2) - 30}px) scale(1.5)`, offset: .55 }, { transform: `translate(${x2}px,${y2}px)` }], { duration: 480, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' });
  setTimeout(() => { fl.remove(); go(); }, 470);
}

/* ---------- First-tap discovery ---------- */
function runDisc() {
  clearLayer();
  const d = document.createElement('div'); d.className = 'dv';
  d.innerHTML = `<div class="lst">${[46, 76, 106].map(t => `<div class="ll" style="top:${t + 18}px"></div>`).join('')}${[0, 1, 2].map(i => `<div class="lc l${i}"><i style="background:${COL[i]}"></i><u></u><u style="width:65%"></u><u></u><u style="width:45%"></u></div>`).join('')}</div><b style="font-size:18px;color:var(--ink)">Lining up your funds…</b><div style="font-size:12.5px;color:var(--t2);margin-top:4px;max-width:220px">We’ve added the 2 flexi-cap funds you viewed today</div><div class="trk"><i></i></div>`;
  layer.append(d);
  setTimeout(() => d.classList.add('go'), 450);
  const tok = runDisc.t = {};
  setTimeout(() => { if (runDisc.t !== tok || !d.isConnected) return; d.style.opacity = 0; setTimeout(() => d.remove(), 350); card(1); }, RM ? 400 : 2000);
}
const BARS = ['hdfc', 'nip', 'ici'];
function bars(p) { const o = BARS.slice().sort((a, b) => F[b].r[p] - F[a].r[p]); layer.querySelectorAll('.br').forEach(b => { const id = b.dataset.id, k = o.indexOf(id), v = F[id].r[p]; b.style.transform = `translateY(${k * 29}px)`; b.classList.toggle('f', k === 0); $('i', b).style.width = v / 18.3 * 100 + 'px'; $('b', b).textContent = v.toFixed(1) + '%'; }); }
const CARDS = {
  1: ['Your shortlist, already here', 'We added the 2 flexi-cap funds you viewed today. Add one more, or start comparing.', 'Next', () => `<div class="sh">${['hdfc', 'nip'].map((id, i) => `<div style="animation-delay:${.1 + i * .1}s">${logo(id, 30)}${F[id].s}</div>`).join('')}<div style="animation-delay:.3s;background:var(--peach);border:1.5px dashed #ffb694;color:var(--rust)"><span style="font-size:22px;font-weight:400;line-height:1">+</span>Add one</div></div><div style="text-align:center;font:500 11.5px Inter;color:var(--ink);margin-top:12px">Added from what you viewed today</div>`],
  2: ['Is the top fund really on top?', 'Tap 5 years. The fund that leads on 1 year can trail over 5. A SIP is a 5-year plan.', 'Next', () => `<div class="tg"><i></i><button class="on" data-a="flip:1Y">1 year</button><button data-a="flip:5Y">5 years</button></div><div class="brs">${BARS.map((id, i) => `<div class="br" data-id="${id}"><span>${F[id].s}</span><i style="background:${COL[i]};width:0"></i><b></b><em>Highest</em></div>`).join('')}</div>`],
  3: ['You decide. We just line it up.', 'We never pick a fund for you. Tap ⓘ on any term for a plain-words meaning.', 'Start comparing', () => `<div style="display:grid;place-items:center;gap:14px;align-content:center;min-height:130px;font:600 12.5px Inter;color:var(--ink)"><span style="background:#fff;border-radius:7px;padding:5px 12px">Highest</span><span style="background:#fff;border-radius:9px;padding:9px 14px;font-weight:500">Expense ratio ⓘ <span style="color:var(--t2)">→ plain words</span></span><span>We show the differences. You pick.</span></div>`]
};
function card(n) {
  if (n > 3) return endDisc();
  let st = $('.stk', layer);
  if (!st) { const sc = document.createElement('div'); sc.className = 'scrim'; layer.append(sc); sc.offsetHeight; sc.classList.add('on'); st = document.createElement('div'); st.className = 'stk'; st.innerHTML = '<div class="pk b"></div><div class="pk a"></div>'; layer.append(st); }
  const pk = st.querySelectorAll('.pk'); pk[0].style.opacity = n > 1 ? 0 : 1; pk[1].style.opacity = n > 2 ? 0 : 1;
  const old = $('.dc', st); const c = CARDS[n];
  const el = document.createElement('div'); el.className = 'dc'; el.dataset.n = n; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `How compare works, ${n} of 3`);
  el.innerHTML = `<div class="dt"><span>${[1, 2, 3].map(k => `<i class="${k === n ? 'on' : ''}"></i>`).join('')}</span>${n < 3 ? '<button data-a="skip">Skip</button>' : ''}</div><div class="vis">${c[3]()}</div><h4>${c[0]}</h4><p>${c[1]}</p><button class="btn" data-a="next">${c[2]}</button>`;
  if (old) { const o = { position: 'absolute', left: 0, right: 0, bottom: 0 }; Object.assign(old.style, o); if (!RM) old.animate([{ transform: old.style.transform || 'none', opacity: 1 }, { transform: 'translateX(-115%) rotate(-8deg)', opacity: 0 }], { duration: 420, easing: IOS, fill: 'forwards' }); setTimeout(() => old.remove(), RM ? 0 : 410); st.insertBefore(el, old); }
  else st.append(el);
  if (!RM) el.animate(old ? [{ transform: 'translateY(-9px) scale(.95)' }, { transform: 'none' }] : [{ transform: 'translateY(120%)' }, { transform: 'none' }], { duration: 520, easing: IOS });
  if (n === 2) { el.offsetHeight; setTimeout(() => bars('1Y'), 60); }
  /* Swipe left for the next card */
  let x0 = null; el.addEventListener('pointerdown', e => { if (!e.target.closest('button')) x0 = e.clientX; });
  el.addEventListener('pointermove', e => { if (x0 != null) { const dx = Math.min(0, (e.clientX - x0) / scale); el.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`; } });
  const up = e => { if (x0 == null) return; const dx = (e.clientX - x0) / scale; x0 = null; if (dx < -70) card(n + 1); else el.style.transform = ''; };
  el.addEventListener('pointerup', up); el.addEventListener('pointerleave', up); el.addEventListener('pointercancel', () => { x0 = null; el.style.transform = ''; });
}
function flip(p) { bars(p); const c = $('.dc', layer); if (!c) return; $('.tg i', c).style.transform = p === '5Y' ? 'translateX(100%)' : 'none'; c.querySelectorAll('.tg button').forEach(b => b.classList.toggle('on', b.dataset.a === 'flip:' + p)); $('h4', c).textContent = p === '5Y' ? 'Over 5 years, the order changes' : CARDS[2][0]; $('p', c).textContent = p === '5Y' ? 'ICICI Pru leads on 1 year. HDFC leads on 5. That’s why compare opens on 3 years, with 5 a tap away.' : CARDS[2][1]; }
function endDisc() { S.seen = true; runDisc.t = null; const st = $('.stk', layer); layer.querySelectorAll('.scrim').forEach(s => { s.classList.remove('on'); s.style.pointerEvents = 'none'; }); if (st && !RM) st.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(110%)', opacity: 0 }], { duration: 380, easing: IOS, fill: 'forwards' }); setTimeout(() => { if (st) st.remove(); layer.querySelectorAll('.scrim').forEach(s => s.remove()); const e = cmpEl() && $('.slot.add', cmpEl()); if (e) e.classList.add('hint'); toast('Tap ? anytime to see this again'); }, RM ? 0 : 380); }

/* ---------- Actions ---------- */
function act(a, v, t) {
  switch (a) {
    case 'back': pop(); break;
    case 'home': reset(['home']); S.tray = []; break;
    case 'mf': push('mf'); break;
    case 'compare': if (!S.seen) { S.tray = ['hdfc', 'nip']; S.per = '3Y'; push('cmp'); setTimeout(runDisc, RM ? 0 : 380); } else push('cmp'); break;
    case 'add': addSheet(); break;
    case 'addf': { const l = t.closest('.fr,.item'); add(v, l && $('.lg', l)); break; }
    case 'rm': { const i = S.tray.indexOf(v); S.undo = { v, i }; const sl = t.closest('.slot'); const go = () => { S.tray.splice(S.tray.indexOf(v), 1); renderCmp(); toast(F[v].n.replace('Prudential', 'Pru').replace(' Fund', '') + ' removed', true); }; if (RM || document.hidden) go(); else { sl.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(.8)', opacity: 0 }], { duration: 200, fill: 'forwards' }); setTimeout(go, 190); } break; }
    case 'undo': if (S.undo && S.tray.length < 3) { S.tray.splice(S.undo.i, 0, S.undo.v); S.undo = null; renderCmp(); } killToast(); break;
    case 'repl': S.tray[S.tray.indexOf(v)] = S.pend; closeSheet(); renderCmp(); toast(F[v].s + ' swapped for ' + F[S.pend].s); break;
    case 'per': S.per = v; drawReturns(); break;
    case 'term': termSheet(v); break;
    case 'acc': { const b = t.closest('.acc'), o = b.classList.toggle('open'); t.setAttribute('aria-expanded', o); break; }
    case 'invest': S.mode = v; S.pick = null; pickSheet(); break;
    case 'pick': S.pick = v; sheet.el.querySelectorAll('.opt').forEach(o => { const on = o === t; o.classList.toggle('on', on); o.setAttribute('aria-pressed', on); }); { const c = $('.cont', sheet.el); c.disabled = false; c.textContent = 'Continue with ' + F[v].s; } break;
    case 'cont': closeSheet(); push('sip'); break;
    case 'mode': S.mode = v; syncSip(); break;
    case 'amt': S.amt = Math.min(S.amt + +v, 9999999); { const i = $('#amt', top()); i.value = S.amt.toLocaleString('en-IN'); } syncSip(); break;
    case 'date': openSheet('date', `<h3>Pick a SIP date</h3><p class="sub">Dates 29 to 31 don’t exist in every month, so they aren’t offered.</p><div class="days">${Array.from({ length: 28 }, (_, i) => `<button class="${i + 1 === S.date ? 'on' : ''}" data-a="day:${i + 1}">${i + 1}</button>`).join('')}</div>`); break;
    case 'day': S.date = +v; sheet.el.querySelectorAll('.days button').forEach(b => b.classList.toggle('on', b === t)); syncSip(); setTimeout(closeSheet, 220); break;
    case 'now': S.now = !S.now; syncSip(); break;
    case 'pay': t.innerHTML = '<span class="spin"></span>'; t.style.pointerEvents = 'none'; setTimeout(() => { if (top().dataset.name === 'sip') push('done'); }, RM ? 200 : 900); break;
    case 'again': reset(['home', 'mf', 'cmp']); break;
    case 'close': closeSheet(); break;
    case 'replay': runDisc(); break;
    case 'next': card(+t.closest('.dc').dataset.n + 1); break;
    case 'skip': endDisc(); break;
    case 'flip': flip(v); break;
  }
}
app.addEventListener('click', e => {
  const t = e.target.closest('[data-a]');
  if (t && !t.disabled) { const [a, v] = t.dataset.a.split(':'); act(a, v, t); return; }
  const d = e.target.closest('[data-dead]');
  if (d) d.querySelectorAll('.hot').forEach(h => { h.classList.remove('flash', 'hint'); h.offsetHeight; h.classList.add('flash'); const r = h.getBoundingClientRect(), s = d.getBoundingClientRect(); if (r.bottom > s.bottom || r.top < s.top) h.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('.stk', layer)) endDisc(); else if (sheet) closeSheet(); } });

/* ---------- Jump to a moment ---------- */
function toCmp(tray, per = '3Y') {
  S.per = per; S.seen = true;
  const i = stack.findIndex(s => s.dataset.name === 'cmp');
  clearLayer(); runDisc.t = null;
  if (i < 0) { S.tray = tray; if (stack.length) { push('cmp'); } else reset(['cmp']); if (stack.length > 4) stack.splice(0, stack.length - 4).forEach(s => s.remove()); return; }
  while (stack.length - 1 > i) { if (stack.length - 1 === i + 1) { busy = 0; pop(); } else stack.pop().remove(); }
  stack[i].classList.remove('under');
  $('.scroll', cmpEl()).scrollTo({ top: 0 });
  S.tray = tray; renderCmp();
}
const later = (f, ms) => { const j = jump.id; setTimeout(() => j === jump.id && f(), RM ? 0 : ms); };
const T3 = () => ['hdfc', 'nip', 'ici'];
const J = {
  home() { S.seen = false; S.tray = []; reset(['home']); }, mf() { S.seen = false; S.tray = []; reset(['home', 'mf']); },
  cmp0() { toCmp([]); }, add() { toCmp([]); later(addSheet, 250); }, cmp2() { toCmp(['hdfc', 'nip']); }, cmp3() { toCmp(T3()); },
  y1() { toCmp(T3(), '1Y'); }, y5() { toCmp(T3(), '5Y'); },
  term() { toCmp(T3()); later(() => termSheet('er'), 250); }, pick() { toCmp(T3()); S.mode = 'SIP'; S.pick = null; later(pickSheet, 250); },
  sip() { if (!cmpEl()) toCmp(T3()); clearLayer(); S.tray = T3(); S.pick = 'hdfc'; S.mode = 'SIP'; if (top().dataset.name === 'done') { busy = 0; pop(); } else if (top().dataset.name !== 'sip') push('sip'); const p = top() && $('.pay', top()); if (p) { p.textContent = 'Continue to make payment'; p.style.pointerEvents = ''; } },
  done() { J.sip(); later(() => push('done'), 60); },
  disc() { S.tray = ['hdfc', 'nip']; reset(['home', 'mf']); later(() => { push('cmp'); later(runDisc, 420); }, 900); },
  undo() { toCmp(T3()); later(() => { const x = $('[data-a="rm:ici"]', cmpEl()); x && act('rm', 'ici', x); }, 900); },
  miss() { toCmp(['hdfc', 'nip', 'mer'], '5Y'); }, four() { toCmp(T3()); later(() => replaceSheet('mer'), 500); },
  lump() { toCmp(T3()); }
};
function jump(n) { if (!J[n]) return; jump.id = (jump.id || 0) + 1; J[n](); document.querySelectorAll('#jumps button').forEach(b => b.classList.toggle('on', b.dataset.j === n)); }
$('#jumps').addEventListener('click', e => { const b = e.target.closest('[data-j]'); if (b) jump(b.dataset.j); });
window.addEventListener('message', e => { if (e.source === window.parent && e.origin === location.origin && e.data && typeof e.data.vp === 'string') jump(e.data.vp); });

/* ---------- Fit ---------- */
function fit() {
  const full = EMBED || innerWidth <= 620; document.body.classList.toggle('full', full);
  let w, h;
  if (full) { w = innerWidth; scale = w / 360; h = innerHeight; app.style.height = h / scale + 'px'; }
  else { scale = Math.min(1.05, (innerHeight - 60) / 780); w = 360 * scale; h = 780 * scale; app.style.height = '780px'; }
  const vp = $('#vp'); vp.style.width = w + 'px'; vp.style.height = h + 'px'; app.style.transform = `scale(${scale})`;
}
addEventListener('resize', fit); fit();
const h0 = location.hash.slice(1); jump(J[h0] ? h0 : 'home');
addEventListener('hashchange', () => jump(location.hash.slice(1)));
if (EMBED && parent !== window) parent.postMessage({ vpReady: 1 }, location.origin);
}
