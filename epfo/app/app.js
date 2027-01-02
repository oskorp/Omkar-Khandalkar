/* EPFO Simplifier: screens and state. No network calls; everything stays in this browser. */
(() => {
  const { RULES, eligibility, compareNames, explainRejection, REJECTIONS } = PFRules;
  const $ = (s, r = document) => r.querySelector(s);
  const h = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rs = (n) => 'Rs ' + Math.round(n).toLocaleString('en-IN');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtMonth = (s) => (s ? `${MON[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}` : '');
  const fmtDate = (s) => (s ? `${+s.slice(8, 10)} ${MON[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}` : '');
  const local = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const mIdx = (s) => +s.slice(0, 4) * 12 + +s.slice(5, 7) - 1;
  const fyOf = (d) => +d.slice(0, 4) - (+d.slice(5, 7) < 4 ? 1 : 0);
  const digits = (s) => Number(String(s || '').replace(/[^\d.]/g, '')) || 0;

  /* ---------- state ---------- */
  const KEY = 'epfo-simplifier-v1';
  const fresh = () => ({ v: 1, source: null, books: [], quick: null, answers: {}, plan: { reason: 'illness', amount: '' }, saved: null, claim: null });
  let S = fresh(), canSave = true;
  // Embedded in the case study: start fresh and keep nothing, so the phones on the page do not share state.
  const EMBED = !!window.EPFO_EMBED;
  if (!EMBED) try { const r = JSON.parse(localStorage.getItem(KEY)); if (r && r.v === 1) S = { ...fresh(), ...r }; } catch { canSave = false; }
  const save = () => { if (EMBED) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { canSave = false; } };
  let pending = null, uploadMsg = null, lockedFile = null, smsText = '';

  /* ---------- derived facts ---------- */
  function facts() {
    const acc = {};
    for (const b of S.books) (acc[b.memberId || '?'] ||= []).push(b);
    const accounts = Object.values(acc).map((list) => {
      list.sort((a, b) => a.fy - b.fy);
      const l = list.at(-1), months = [...new Set(list.flatMap((b) => b.rows.filter((r) => r.kind === 'in' && r.month).map((r) => r.month)))].sort();
      const c = l.closing || { ee: 0, er: 0, eps: 0 };
      return { id: l.memberId, estab: l.estab, list, months, ee: c.ee, er: c.er, eps: c.eps, pf: c.ee + c.er, asOf: l.printedOn || (l.closingDate > local() ? local() : l.closingDate) };
    }).sort((a, b) => (b.months.at(-1) || '').localeCompare(a.months.at(-1) || ''));
    const allMonths = [...new Set(accounts.flatMap((a) => a.months))].sort();
    const cur = accounts[0];
    const gaps = [];
    if (cur && cur.months.length > 1) for (let i = mIdx(cur.months[0]); i < mIdx(cur.months.at(-1)); i++) { const k = `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`; if (!cur.months.includes(k)) gaps.push(k); }
    const pf = accounts.length ? accounts.reduce((a, x) => a + x.pf, 0) : S.quick ? S.quick.balance : 0;
    const withdrawn = S.books.flatMap((b) => b.rows).filter((r) => r.kind === 'out' && r.date >= RULES.schemeStart).reduce((a, r) => a + Math.abs(r.ee) + Math.abs(r.er), 0);
    const opened = S.books.some((b) => b.opening && b.opening.ee + b.opening.er > 0 && !S.books.some((o) => o.memberId === b.memberId && o.fy < b.fy));
    const months = S.answers.months ? +S.answers.months : allMonths.length;
    const b0 = S.books[0] || {};
    return { accounts, cur, gaps, pf, withdrawn, months, seenMonths: allMonths.length, partial: opened, name: b0.name, dob: b0.dob, asOf: accounts.map((a) => a.asOf).filter(Boolean).sort().at(-1) || S.quick?.asOf, lastMonth: allMonths.at(-1) || S.quick?.month, unverified: S.books.filter((b) => !b.verified) };
  }

  function checks(F) {
    const A = S.answers, out = [];
    const nm = F.name && A.aadhaarName ? compareNames(F.name, A.aadhaarName) : 'unknown';
    out.push({ id: 'name', title: 'Name matches Aadhaar', st: { match: 'pass', close: 'warn', different: 'fail', unknown: 'todo' }[nm],
      note: { match: `Both say ${F.name}`, close: `EPFO: ${F.name} · Aadhaar: ${A.aadhaarName}. Same words, different order or spacing.`, different: `EPFO: ${F.name} · Aadhaar: ${A.aadhaarName}`, unknown: F.name ? `EPFO has ${F.name}. Compare it with your Aadhaar.` : 'Add a passbook to compare names' }[nm] });
    const yn = (id, title, yes, no, todo) => out.push({ id, title, st: A[id] === 'yes' ? 'pass' : A[id] === 'no' ? 'fail' : A[id] === 'unsure' ? 'warn' : 'todo', note: A[id] === 'yes' ? yes : A[id] === 'no' ? no : A[id] === 'unsure' ? 'You were not sure. Check your KYC page.' : todo });
    yn('dob', 'Birth date matches Aadhaar', F.dob ? `EPFO has ${fmtDate(F.dob)}` : 'You told us it matches', F.dob ? `EPFO has ${fmtDate(F.dob)}` : 'You told us it is different', F.dob ? `EPFO has ${fmtDate(F.dob)}. Is that right?` : 'Compare it on your EPFO profile');
    yn('bank', 'Bank account verified', 'You told us it is verified', 'Not verified yet, so EPFO cannot pay you', 'See KYC on the member portal');
    yn('kyc', 'Aadhaar and PAN linked', 'You told us both are linked', 'One of them is missing', 'See KYC on the member portal');
    yn('mobile', 'Aadhaar mobile is with you', 'OTPs will reach you', 'You will not get the OTP you need', 'EPFO sends an OTP to this number');
    if (F.accounts.length > 1) yn('exit', 'Exit date from old job', 'You told us it is marked', `Missing for ${F.accounts[1].estab || 'your old job'}`, `Is it marked for ${F.accounts[1].estab || 'your old job'}?`);
    if (F.cur) out.push(F.gaps.length ? { id: 'gaps', title: 'Monthly deposits', st: 'warn', note: `${F.gaps.length} month${F.gaps.length > 1 ? 's' : ''} missing: ${F.gaps.slice(0, 4).map(fmtMonth).join(', ')}${F.gaps.length > 4 ? '…' : ''}`, auto: true } : { id: 'gaps', title: 'Monthly deposits', st: 'pass', note: 'No missing months in the passbooks you added', auto: true });
    return out;
  }

  /* ---------- small pieces ---------- */
  const I = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>', out: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>', list: '<path d="M4 6h16M4 12h10M4 18h6"/>',
    help: '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>', back: '<path d="M15 5l-7 7 7 7"/>', book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h6"/>', swap: '<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>', people: '<path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.300 2.700-6 6-6s6 2.700 6 6M16 5a3.500 3.500 0 0 1 0 6M18 14.500c1.800.9 3 2.900 3 5.500"/>', file: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M12 11v6M9 14l3-3 3 3"/>', sms: '<path d="M4 5h16v11H9l-5 4z"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  };
  const ico = (n) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
  const top = (t, back) => `<header class="ep-topbar">${back ? `<a class="ep-icon-btn" href="#${back}" aria-label="Back">${ico('back')}</a>` : ''}<h1>${h(t)}</h1></header>`;
  const nav = (cur) => `<nav class="ep-nav" aria-label="Main">${[['home', 'Home', 'home'], ['withdraw', 'Withdraw', 'out'], ['track', 'Track', 'list'], ['help', 'Help', 'help']].map(([r, l, i]) => `<a class="ep-nav-item" href="#${r}" ${r === cur ? 'aria-current="page"' : ''}>${ico(i)}${l}</a>`).join('')}</nav>`;
  const btn = (label, act, kind = 'primary', extra = '') => `<button type="button" class="ep-btn ep-btn-${kind} ep-btn-block" data-act="${act}" ${extra}>${h(label)}</button>`;
  const link = (label, href, kind = 'primary') => `<a class="ep-btn ep-btn-${kind} ep-btn-block" href="${href}" ${href[0] === '#' ? '' : 'target="_blank" rel="noopener noreferrer"'}>${h(label)}</a>`;
  const alertBox = (tone, title, body) => `<div class="ep-alert ep-alert-${tone}" ${tone === 'error' ? 'role="alert"' : ''}><div><div class="ep-alert-title">${h(title)}</div><div class="ep-alert-body">${h(body)}</div></div></div>`;
  const prog = (n, of, label) => `<div class="stack"><span class="small muted">${h(label)}</span><div class="ep-progress" role="progressbar" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="${of}" aria-label="${h(label)}"><span style="width:${(n / of) * 100}%"></span></div></div>`;
  const field = (id, label, val, help = '', attrs = '') => `<div class="ep-field"><label class="ep-label" for="${id}">${h(label)}</label><input class="ep-input" id="${id}" value="${h(val)}" ${attrs}>${help ? `<span class="ep-help">${h(help)}</span>` : ''}</div>`;
  const mark = { pass: ['pass', '✓', 'OK', 'success'], fail: ['fail', '✕', 'Needs fix', 'error'], warn: ['warn', '!', 'Check', 'warning'], todo: ['todo', '•', 'To check', 'neutral'] };
  const item = (c, act) => { const m = mark[c.st]; const inner = `<span class="ep-dot ep-dot-${m[0]}" aria-hidden="true">${m[1]}</span><span class="ep-list-main"><span class="ep-list-title">${h(c.title)}</span><span class="ep-list-sub">${h(c.note)}</span></span><span class="ep-badge ep-badge-${m[3]}">${m[2]}</span>`; return act ? `<button type="button" class="ep-list" data-act="${act}" data-id="${c.id}">${inner}</button>` : `<div class="ep-list">${inner}</div>`; };
  const kv = (k, v) => `<div class="row"><span class="muted">${h(k)}</span><span class="num">${h(v)}</span></div>`;
  const steps = (list) => `<div class="nums">${list.map((s, i) => `<b aria-hidden="true">${i + 1}</b><span>${h(s)}</span>`).join('')}</div>`;
  const linked = () => !!S.source;
  const URLS = { passbook: 'https://passbook.epfindia.gov.in/MemberPassBook/login', portal: 'https://unifiedportal-mem.epfindia.gov.in/memberinterface/', umang: 'https://web.umang.gov.in/', grievance: 'https://epfigms.gov.in/' };

  /* ---------- screens ---------- */
  const V = {};
  V.start = () => `<main tabindex="-1"><div class="tight"><h2 class="display">Your PF, in plain words</h2><p class="muted">Check your balance, find problems early and know how much you could withdraw.</p></div>
    <div class="ep-card ep-card-brand stack"><span class="ep-label">What happens to your data</span>
    <p class="small">Your passbook is read on this device and stays in this browser. The app has no server and sends nothing anywhere.</p>
    <p class="small">It cannot file, change or submit a claim. Your PF money cannot move from here.</p></div>
    <div class="group"><button class="ep-list" data-act="go" data-to="connect"><span class="ep-list-main"><span class="ep-list-title">I already use EPFO</span><span class="ep-list-sub">Add your passbook or balance</span></span><span class="ep-list-chev" aria-hidden="true">›</span></button>
    <button class="ep-list" data-act="go" data-to="uan"><span class="ep-list-main"><span class="ep-list-title">This is my first time</span><span class="ep-list-sub">Find and activate your UAN</span></span><span class="ep-list-chev" aria-hidden="true">›</span></button></div>
    <p class="small muted">We're not EPFO. We never ask for your EPFO password, OTP or Aadhaar number.</p></main>
    <div class="foot">${link('Add my PF account', '#connect')}${btn('Look around with sample data', 'sample', 'ghost')}</div>`;

  V.connect = () => `${top('Add your PF account', linked() ? 'home' : 'start')}<main tabindex="-1">
    <div class="tight"><h2 class="h1">Add your passbook</h2><p class="muted">This gives you everything: balance, each month's deposit and your old jobs.</p></div>
    ${steps(['Open the official EPFO passbook site and sign in there.', 'Pick a member ID and a year, then download the passbook PDF. Do this for each year and each job you want to see.', 'Come back and choose the files here.'])}
    ${link('Open EPFO passbook site', URLS.passbook, 'secondary')}
    <label class="drop" id="drop">${ico('file')}<span class="ep-list-title">Choose passbook PDFs</span><span class="small muted">You can pick several at once</span><input class="vh" type="file" id="pdf" accept="application/pdf,.pdf" multiple></label>
    <div id="up" aria-live="polite">${uploadMsg || ''}</div>
    ${lockedFile ? `<div class="ep-card stack">${field('pdfpw', `Password for ${lockedFile.name}`, '', 'This is the password of the PDF file, not your EPFO password.', 'type="password" autocomplete="off"')}${btn('Open file', 'unlock')}</div>` : ''}
    <div class="stack"><h2 class="h2">No passbook with you?</h2><div class="group">
    <button class="ep-list" data-act="go" data-to="sms"><span class="ep-dot ep-dot-todo">${ico('sms')}</span><span class="ep-list-main"><span class="ep-list-title">Use the balance SMS</span><span class="ep-list-sub">EPFO texts you today's balance</span></span><span class="ep-list-chev" aria-hidden="true">›</span></button>
    <button class="ep-list" data-act="go" data-to="manual"><span class="ep-dot ep-dot-todo">${ico('edit')}</span><span class="ep-list-main"><span class="ep-list-title">Type my balance</span><span class="ep-list-sub">From UMANG or your last statement</span></span><span class="ep-list-chev" aria-hidden="true">›</span></button></div></div></main>`;

  V.sms = () => `${top('Balance by SMS', 'connect')}<main tabindex="-1">
    <div class="stack"><p>Send this from the mobile number linked to your UAN.</p><div class="ep-card stack">${kv('Message', 'EPFOHO UAN ENG')}${kv('Send to', '7738299899')}</div>
    <a class="ep-btn ep-btn-secondary ep-btn-block" href="sms:7738299899?body=EPFOHO%20UAN%20ENG">Open my SMS app</a><p class="small muted">Or give a missed call to 9966044425 from the same number. Your operator may charge for the SMS.</p></div>
    <div class="ep-field"><label class="ep-label" for="smst">Paste EPFO's reply here</label><textarea class="ep-input" id="smst" placeholder="Dear member, your passbook balance…">${h(smsText)}</textarea></div><div id="err"></div></main><div class="foot">${btn('Read the message', 'readsms')}</div>`;

  V.manual = () => `${top('Check the details', 'connect')}<main tabindex="-1"><p class="muted">${pending?.from === 'sms' ? 'This is what we read from the SMS. Correct anything that is wrong.' : 'Copy the numbers from UMANG or your last passbook.'}</p>
    ${field('bal', 'PF balance (Rs)', pending?.balance ? Math.round(pending.balance).toLocaleString('en-IN') : '', 'Employee and employer share together', 'inputmode="numeric" autocomplete="off"')}
    ${field('last', 'Last monthly deposit (Rs), if you know it', pending?.last ? Math.round(pending.last).toLocaleString('en-IN') : '', '', 'inputmode="numeric" autocomplete="off"')}
    ${field('mon', 'Month of that deposit', pending?.month || '', '', 'type="month"')}
    ${field('svc', 'Total months in PF jobs', S.answers.months || '', 'Count every PF job, for example 30', 'inputmode="numeric" autocomplete="off"')}<div id="err"></div></main><div class="foot">${btn('Save and continue', 'savemanual')}</div>`;

  V.home = () => { const F = facts(), C = checks(F), ok = C.filter((c) => c.st === 'pass').length, bad = C.filter((c) => c.st === 'fail' || c.st === 'warn').length;
    const ee = F.accounts.reduce((a, x) => a + x.ee, 0), er = F.accounts.reduce((a, x) => a + x.er, 0), eps = F.accounts.reduce((a, x) => a + x.eps, 0);
    return `<main tabindex="-1"><div class="row"><h2 class="h1">${F.name ? `Hi ${h(F.name.split(' ')[0].charAt(0) + F.name.split(' ')[0].slice(1).toLowerCase())}` : 'Your PF at a glance'}</h2><a class="small" href="#data">My data</a></div>
    <section class="hero" aria-label="Balance"><div class="ep-amount-label">Total PF balance</div><div class="ep-amount num">${rs(F.pf)}</div>
    ${F.accounts.length && F.pf ? `<div class="split" aria-hidden="true"><i style="flex:${ee}"></i><i style="flex:${er}"></i></div><div class="row small num"><span>You ${rs(ee)}</span><span>Employer ${rs(er)}</span></div>` : ''}
    <div class="ep-amount-note" style="margin-top:12px">${F.accounts.length ? `${F.accounts.length} PF account${F.accounts.length > 1 ? 's' : ''} · passbook of ${fmtDate(F.asOf)}` : `${S.quick?.from === 'sms' ? 'From EPFO SMS' : 'Typed by you'} · ${fmtDate(F.asOf)}`}</div></section>
    ${F.unverified.length ? alertBox('warning', 'Check these numbers', `The totals in ${F.unverified.length} passbook${F.unverified.length > 1 ? 's' : ''} do not fully add up in our reading. Compare them with your PDF.`) : ''}
    <button class="ep-card linkcard" data-act="go" data-to="health"><span class="row"><span class="ep-list-title">Account health</span><span class="ep-badge ep-badge-${bad ? 'error' : ok === C.length ? 'success' : 'neutral'}">${bad ? `${bad} to fix` : ok === C.length ? 'All good' : `${C.length - ok} to check`}</span></span><span class="ep-progress" style="display:block"><span style="width:${(ok / C.length) * 100}%"></span></span><span class="small muted">${ok} of ${C.length} checks passed. Fix the rest before you withdraw.</span></button>
    <div class="tiles">${[['withdraw', 'Withdraw', 'out'], ['passbook', 'Passbook', 'book'], ['transfer', 'Transfer old PF', 'swap'], ['nominee', 'Nominee', 'people']].map(([r, l, i]) => `<button class="tile" data-act="go" data-to="${r}">${ico(i)}<span>${l}</span></button>`).join('')}</div>
    ${eps ? `<div class="ep-card tight"><span class="ep-label">Pension (EPS) paid in so far</span><span class="h2 num">${rs(eps)}</span><span class="small muted">Kept separately for your pension. It is not part of your PF balance.</span></div>` : ''}
    ${alertBox('info', 'New rule approved, not in force yet', `The part you must keep may drop from ${RULES.minBalancePct}% to ${RULES.pending.minBalancePct}%. We use ${RULES.minBalancePct}% until it is notified.`)}</main>${nav('home')}`; };

  V.health = () => { const F = facts(), C = checks(F), ok = C.filter((c) => c.st === 'pass').length, bad = C.find((c) => c.st === 'fail') || C.find((c) => c.st === 'todo') || C.find((c) => c.st === 'warn');
    return `${top('Account health', 'home')}<main tabindex="-1">${prog(ok, C.length, `${ok} of ${C.length} checks passed`)}<div class="group">${C.map((c) => item(c, 'check')).join('')}</div>
    ${alertBox('info', 'Why this matters', 'Many PF claims are returned because names, birth dates or bank details do not match. Fixing them first saves weeks.')}
    <p class="small muted">Deposits come from your passbook. The other checks use your answers, because EPFO does not let apps read your KYC.</p></main>
    ${bad ? `<div class="foot">${btn(bad.st === 'todo' ? `Check next: ${bad.title}` : `Fix: ${bad.title}`, 'check', 'primary', `data-id="${bad.id}"`)}</div>` : ''}`; };

  const MSG = {
    name: (F) => `Hello,\n\nMy name in EPFO does not match my Aadhaar, so my PF claims can be rejected.\n\nIn EPFO: ${F.name || '[name in EPFO]'}\nIn Aadhaar: ${S.answers.aadhaarName || '[name in Aadhaar]'}\n\nI am raising a joint declaration on the EPFO member portal to correct it. Please approve it from the employer login.\n\nThank you.`,
    dob: (F) => `Hello,\n\nMy date of birth in EPFO${F.dob ? ` (${fmtDate(F.dob)})` : ''} does not match my Aadhaar. I am raising a joint declaration on the EPFO member portal to correct it. Please approve it from the employer login.\n\nThank you.`,
    bank: () => 'Hello,\n\nI have added my bank account under KYC on the EPFO member portal and it is still pending. Please approve it from the employer login so that EPFO can pay into it.\n\nThank you.',
    exit: (F) => `Hello,\n\nI worked at ${F.accounts[1]?.estab || '[company]'}${F.accounts[1]?.months.length ? ` and my last PF deposit was for ${fmtMonth(F.accounts[1].months.at(-1))}` : ''}. My date of exit is not marked in EPFO, so I cannot move my PF. Please mark it from the employer login.\n\nMy last working day was: [date]\n\nThank you.`,
    gaps: (F) => `Hello,\n\nMy EPFO passbook has no PF deposit for ${F.gaps.map(fmtMonth).join(', ')}. Please check whether these were deposited and share the challan details.\n\nThank you.`,
  };
  const FIX = {
    name: ['Compare the two names letter by letter, including initials and spaces.', 'Open the member portal and raise a joint declaration for your name.', 'Send the message below to HR so they approve it.'],
    dob: ['Check which record is wrong: EPFO or Aadhaar.', 'Raise a joint declaration for your birth date on the member portal.', 'Send the message below to HR so they approve it.'],
    bank: ['On the member portal open Manage, then KYC.', 'Add your account number and the current IFSC. The account must be in your name.', 'If it stays pending, send HR the message below.'],
    kyc: ['On the member portal open Manage, then KYC.', 'Add whichever of Aadhaar and PAN is missing.', 'Wait until both show as verified before you withdraw.'],
    mobile: ['Visit an Aadhaar centre to link your current mobile number.', 'It has to be done in person. Take your Aadhaar with you.'],
    exit: ['On the member portal open View, then Service History.', 'If the exit date is empty for your old job, send that employer the message below.', 'If they do not reply, raise a grievance with EPFO.'],
    gaps: ['Check your payslips for those months. A deduction with no deposit is a problem.', 'A break between jobs or unpaid leave can also explain it.', 'Send HR the message below.'],
  };
  const ASK = { dob: 'Is the birth date in EPFO the same as in your Aadhaar?', bank: 'Does your bank account show as verified in EPFO?', kyc: 'Do Aadhaar and PAN both show as verified in EPFO?', mobile: 'Do you have the phone number linked to your Aadhaar?', exit: 'Does your old job show an exit date in Service History?' };
  let checkId = 'name';
  V.check = () => { const F = facts(), c = checks(F).find((x) => x.id === checkId) || checks(F)[0], A = S.answers, id = c.id, showFix = c.st === 'fail' || c.st === 'warn';
    return `${top(c.title, 'health')}<main tabindex="-1"><div class="group">${item(c)}</div>
    ${id === 'name' ? (F.name ? `${field('aname', 'Your name exactly as on Aadhaar', A.aadhaarName || '', 'Only the name. Do not type your Aadhaar number.', 'autocomplete="off" autocapitalize="characters"')}${btn('Compare names', 'cmpname', 'secondary')}` : `<p>Add a passbook first. It carries the name EPFO has for you.</p>${link('Add passbook', '#connect', 'secondary')}`) : ''}
    ${ASK[id] ? `<div><p class="h2">${ASK[id]}</p><div class="yn" role="group" aria-label="Answer">${[['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']].map(([v, l]) => `<button class="ep-chip" data-act="answer" data-id="${id}" data-v="${v}" aria-pressed="${A[id] === v}">${l}</button>`).join('')}</div></div>` : ''}
    ${showFix ? `<div class="stack"><h2 class="h2">How to fix it</h2>${steps(FIX[id])}</div>${MSG[id] ? `<div class="stack"><h2 class="h2">Message for HR</h2><div class="pre" id="msg">${h(MSG[id](F))}</div>${btn('Copy message', 'copymsg', 'secondary')}</div>` : ''}` : ''}
    ${ASK[id] || showFix ? link('Open member portal', URLS.portal, 'ghost') : ''}</main><div class="foot">${link('Done', '#health')}</div>`; };

  let openBook = null;
  V.passbook = () => { const F = facts();
    if (!F.accounts.length) return `${top('Passbook', 'home')}<main tabindex="-1"><h2 class="h2">No passbook added yet</h2><p class="muted">You added only a balance. Add the PDF to see each month.</p>${link('Add passbook', '#connect')}</main>`;
    return `${top('Passbook', 'home')}<main tabindex="-1">${F.accounts.map((a) => `<section class="stack"><div class="tight"><h2 class="h2">${h(a.estab || 'PF account')}</h2><span class="small muted">${h(a.id)} · ${rs(a.pf)}</span></div>
      ${[...a.list].reverse().map((b) => { const k = b.memberId + b.fy, op = openBook === k || (openBook === null && a === F.cur && b === a.list.at(-1));
        const s = b.contributions || { ee: 0, er: 0, eps: 0 };
        return `<div class="group"><button class="ep-list" data-act="year" data-k="${h(k)}" aria-expanded="${op}"><span class="ep-list-main"><span class="ep-list-title">${b.fy ?? '?'}-${String((b.fy ?? 0) + 1).slice(-2)}</span><span class="ep-list-sub">${b.verified ? 'Matches the totals printed by EPFO' : h(b.issues[0] || 'Could not check the totals')}</span></span><span class="num ep-list-title">${rs((b.closing?.ee || 0) + (b.closing?.er || 0))}</span><span class="ep-list-chev" aria-hidden="true">${op ? '⌃' : '⌄'}</span></button>
        ${op ? `<div style="padding:4px 12px 12px"><table><thead><tr><th scope="col">Month</th><th scope="col">You</th><th scope="col">Employer</th><th scope="col">Pension</th></tr></thead><tbody>${b.opening ? `<tr><td>Opening</td><td>${b.opening.ee.toLocaleString('en-IN')}</td><td>${b.opening.er.toLocaleString('en-IN')}</td><td>${b.opening.eps.toLocaleString('en-IN')}</td></tr>` : ''}${b.rows.map((r) => `<tr><td>${r.kind === 'in' ? fmtMonth(r.month) || fmtDate(r.date) : r.kind === 'out' ? 'Withdrawn ' + fmtDate(r.date) : 'Moved in ' + fmtDate(r.date)}</td>${['ee', 'er', 'eps'].map((c) => `<td>${r.kind === 'out' && r[c] ? '−' : ''}${Math.abs(r[c]).toLocaleString('en-IN')}</td>`).join('')}</tr>`).join('')}${b.interest ? `<tr><td>Interest</td>${['ee', 'er', 'eps'].map((c) => `<td>${b.interest[c].toLocaleString('en-IN')}</td>`).join('')}</tr>` : ''}</tbody>${b.closing ? `<tfoot><tr><td>Closing</td>${['ee', 'er', 'eps'].map((c) => `<td>${b.closing[c].toLocaleString('en-IN')}</td>`).join('')}</tr></tfoot>` : ''}</table>${b.contributions ? `<p class="small muted" style="margin-top:8px">Paid in this year: ${rs(s.ee + s.er)}</p>` : ''}</div>` : ''}</div>`; }).join('')}</section>`).join('')}${link('Add more passbooks', '#connect', 'secondary')}</main>`; };

  V.withdraw = () => `${top('Withdraw PF', 'home')}<main tabindex="-1">${prog(1, 3, 'Step 1 of 3')}<h2 class="h1">What do you need the money for?</h2>
    <div class="stack" role="radiogroup" aria-label="Reason">${Object.entries(RULES.reasons).map(([k, r]) => `<button type="button" class="ep-option" role="radio" aria-checked="${S.plan.reason === k}" data-act="reason" data-id="${k}"><span class="ep-radio" aria-hidden="true"></span><span><span class="ep-list-title">${h(r.label)}</span><span class="ep-list-sub">${h(r.hint)}${r.cap ? `. Up to ${r.cap} times ${r.per}.` : ''}</span></span></button>`).join('')}</div>
    <div class="ep-field"><label class="ep-label" for="exitm">Left your job? Choose the month you left</label><input class="ep-input" type="month" id="exitm" value="${h(S.answers.exitMonth || '')}" max="${local().slice(0, 7)}"><span class="ep-help">Leave empty if you are working in a PF job.</span></div>
    <p class="small muted">Rules as of Dec 2026. You need ${RULES.minMonths} months of PF membership for a partial withdrawal. Essential needs covers illness, education and marriage.</p></main><div class="foot">${btn('Continue', 'toamount')}</div>`;

  function calc() { const F = facts(), used = +(S.answers['used_' + S.plan.reason] || 0); const ex = S.answers.exitMonth ? mIdx(local().slice(0, 7)) - mIdx(S.answers.exitMonth) : null;
    return { F, used, ex, r: RULES.reasons[S.plan.reason], E: eligibility({ pf: F.pf, withdrawn: F.withdrawn, months: F.months, reason: S.plan.reason, used, monthsSinceExit: ex }) }; }

  V.amount = () => { const { F, used, ex, r, E } = calc(), amt = digits(S.plan.amount), quick = [10000, 50000, 100000].filter((x) => x < E.max).slice(-2);
    return `${top('Withdraw PF', 'withdraw')}<main tabindex="-1">${prog(2, 3, 'Step 2 of 3')}
    ${E.ok ? `<div class="ep-card ep-card-brand"><div class="ep-amount-label">You could withdraw up to</div><div class="ep-amount num">${rs(E.max)}</div><div class="ep-amount-note">${E.full ? 'It has been 12 months since you left, so the full balance opens up.' : `${h(r.label)} · ${rs(E.keep)} (${RULES.minBalancePct}%) stays and keeps earning interest`}</div></div>
    <div class="stack">${field('amt', 'How much do you need?', S.plan.amount, '', 'inputmode="numeric" autocomplete="off"')}<div class="ep-chips" role="group" aria-label="Quick amounts">${quick.map((q) => `<button class="ep-chip" data-act="quick" data-v="${q}" aria-pressed="${amt === q}">${rs(q)}</button>`).join('')}<button class="ep-chip" data-act="quick" data-v="${E.max}" aria-pressed="${amt === E.max}">Max</button></div><div id="err"></div></div>` : `<div>${alertBox('warning', 'Not possible right now', E.why.join(' '))}</div>`}
    <div class="ep-card stack"><span class="ep-label">Check these two</span>${field('mths', 'Total months in PF jobs', F.months || '', F.accounts.length ? `We counted ${F.seenMonths} month${F.seenMonths === 1 ? '' : 's'} in your passbooks.${F.partial ? ' You have older years that are not added, so the real number is higher.' : ''}` : 'Count every PF job.', 'inputmode="numeric" autocomplete="off"')}
    ${r.cap && !E.full ? field('used', `Times already used for ${r.label.toLowerCase()} since 29 Jun 2026`, used || '', `Limit: ${r.cap} times ${r.per}`, 'inputmode="numeric" autocomplete="off" placeholder="0"') : ''}${btn('Update', 'recalc', 'secondary')}</div>
    <div class="ep-card stack"><span class="ep-label">Good to know</span>${kv('Tax', F.months >= RULES.taxFreeMonths ? 'Usually none after 5 years' : 'May be taxed before 5 years')}${F.months < RULES.taxFreeMonths ? `<p class="small muted">EPFO may cut tax (TDS) when a taxable withdrawal is ${rs(RULES.tdsThreshold)} or more. Keep your PAN linked.</p>` : ''}${kv('Pension (EPS)', E.full ? 'Separate claim' : 'Not touched')}${F.accounts.length > 1 ? `<p class="small muted">This total covers ${F.accounts.length} accounts. Move old PF to your current account first to use it all.</p>` : ''}${ex !== null && !E.full ? `<p class="small muted">After leaving, the full balance opens up at 12 months. A 2-month rule is approved but not in force.</p>` : ''}</div></main>
    <div class="foot">${E.ok ? btn('Review', 'toreview') : link('Pick another reason', '#withdraw', 'secondary')}</div>`; };

  V.review = () => { const { F, r, E } = calc(), C = checks(F), open = C.filter((c) => c.st !== 'pass'), amt = digits(S.plan.amount);
    if (!E.ok || amt < RULES.minWithdrawal || amt > E.max) return V.amount();
    return `${top('Review and check', 'amount')}<main tabindex="-1">${prog(3, 3, 'Step 3 of 3')}<div class="ep-card stack">${kv('Amount', rs(amt))}${kv('Reason', E.full ? 'Left the job, full balance' : r.group === r.label ? r.label : `${r.group}: ${r.label.toLowerCase()}`)}${kv('Left in PF', rs(F.pf - amt))}${kv('Rules checked', fmtDate(RULES.checkedOn))}</div>
    <div class="stack"><h2 class="h2">Pre-flight checks</h2><div class="group">${item({ id: 'm', title: `${RULES.minMonths} months of membership`, note: `You have ${F.months}`, st: F.months >= RULES.minMonths || S.answers.exitMonth ? 'pass' : 'fail' })}${C.map((c) => item(c, 'check')).join('')}</div></div>
    ${open.length ? alertBox('warning', `${open.length} check${open.length > 1 ? 's' : ''} still open`, 'A claim filed now could be returned. Clear these first.') : alertBox('success', 'Nothing blocks this claim', 'Every check we can make has passed.')}
    ${alertBox('info', 'Your PF is safe', 'This app stops here. It cannot file the claim, so no money leaves your account.')}</main><div class="foot">${btn('Save this plan', 'saveplan')}</div>`; };

  const CL = [['submitted', 'Claim submitted'], ['process', 'Being checked by EPFO'], ['approved', 'Approved for payment'], ['paid', 'Money in your bank']];
  V.track = () => { const c = S.claim, p = S.saved;
    const plan = p ? `<div class="ep-card stack"><div class="row"><span class="ep-label">Saved plan</span><span class="ep-badge ep-badge-neutral">Not filed</span></div>${kv(p.reason, rs(p.amount))}<p class="small muted">Saved ${fmtDate(p.on)}. Nothing was sent to EPFO.</p>${btn('Remove plan', 'delplan', 'ghost')}</div>` : '';
    if (!c) return `${top('Claim status')}<main tabindex="-1">${plan}<div class="tight"><h2 class="h2">Track a claim you filed on EPFO</h2><p class="muted">EPFO does not share live status with apps. Add your claim here, update it from the member portal, and we will watch the days.</p></div>
      ${field('cdate', 'Date you filed it', '', '', `type="date" max="${local()}"`)}${field('camt', 'Amount (Rs)', '', '', 'inputmode="numeric" autocomplete="off"')}<div id="err"></div>${btn('Start tracking', 'addclaim')}<a class="small" href="#returned">My claim was returned. What does the reason mean?</a></main>${nav('track')}`;
    const at = CL.findIndex((x) => x[0] === c.status), days = Math.max(0, Math.round((new Date(local()) - new Date(c.date)) / 864e5)), late = c.status !== 'paid' && days > RULES.settleDays;
    return `${top('Claim status')}<main tabindex="-1"><div class="ep-card stack"><div class="row"><span class="h2 num">${rs(c.amount)}</span><span class="ep-badge ep-badge-${c.status === 'paid' ? 'success' : late ? 'warning' : 'info'}">${c.status === 'paid' ? 'Paid' : late ? 'Taking long' : 'In progress'}</span></div><span class="small muted">Filed ${fmtDate(c.date)} · day ${days} of ${RULES.settleDays}</span></div>
      <ol class="ep-steps">${CL.map(([k, l], i) => { const st = i < at || c.status === 'paid' ? 'done' : i === at ? 'current' : 'todo'; return `<li class="ep-step ep-step-${st}" ${st === 'current' ? 'aria-current="step"' : ''}><span class="ep-step-mark" aria-hidden="true">${st === 'done' ? '✓' : ''}</span><div><div class="ep-step-title">${l}</div><div class="ep-step-meta">${c.log[k] ? `You updated this on ${fmtDate(c.log[k])}` : ''}</div></div></li>`; }).join('')}</ol>
      ${late ? alertBox('warning', 'Past 20 days', 'EPFO should settle a complete claim within 20 days. You can raise a grievance now.') + link('Raise a grievance', URLS.grievance, 'secondary') : ''}
      <div class="stack"><h2 class="h2">What does EPFO show now?</h2><div class="ep-chips">${CL.map(([k, l]) => `<button class="ep-chip" data-act="status" data-v="${k}" aria-pressed="${c.status === k}">${l}</button>`).join('')}<button class="ep-chip" data-act="go" data-to="returned">Returned or rejected</button></div>${link('Check on the member portal', URLS.portal, 'ghost')}</div>${btn('Remove this claim', 'delclaim', 'ghost')}${plan}</main>${nav('track')}`; };

  let rej = '', rejHit;
  V.returned = () => `${top('Claim returned', 'track')}<main tabindex="-1">${alertBox('info', 'No money was lost', 'A returned claim does not change your balance. Fix the cause and file again.')}
    <div class="ep-field"><label class="ep-label" for="rej">What did EPFO say?</label><textarea class="ep-input" id="rej" placeholder="Paste or type the rejection reason">${h(rej)}</textarea></div>${btn('Explain it', 'explain', 'secondary')}
    ${rejHit === null ? alertBox('warning', 'We do not know this one yet', 'Pick the closest match below, or ask EPFO through a grievance.') : ''}
    ${rejHit ? `<div class="stack" id="why"><h2 class="h2">${h(rejHit.title)}</h2><p>${h(rejHit.means)}</p><h3 class="ep-label">How to fix it</h3>${steps(rejHit.fix)}${link('Open account health', '#health', 'secondary')}</div>` : ''}
    <div class="stack"><h2 class="h2">Common reasons</h2><div class="ep-chips">${REJECTIONS.map((r) => `<button class="ep-chip" data-act="rejpick" data-id="${r.id}" aria-pressed="${rejHit?.id === r.id}">${h(r.title)}</button>`).join('')}</div></div></main>`;

  const guide = (title, back, intro, st, extra = '', foot = '') => `${top(title, back)}<main tabindex="-1"><p>${h(intro)}</p>${steps(st)}<p class="small muted">EPFO changes its menus often, so a name may differ slightly.</p>${extra}</main>${foot ? `<div class="foot">${foot}</div>` : ''}`;
  V.transfer = () => { const F = facts(), old = F.accounts.slice(1).filter((a) => a.pf > 0);
    return guide('Transfer old PF', 'home', old.length ? `You have ${rs(old.reduce((a, x) => a + x.pf, 0))} in ${old.length} old account${old.length > 1 ? 's' : ''}. Moving it keeps your service years together.` : 'If you had a PF job before, move that balance to your current account. It keeps your service years together.', ['Make sure your old job shows an exit date in Service History.', 'On the member portal open Online Services, then One Member One EPF Account.', 'Choose the old member ID and one employer to approve the request.', 'Confirm with the OTP on the official site.'], old.length ? `<div class="group">${old.map((a) => `<div class="ep-list"><span class="ep-list-main"><span class="ep-list-title">${h(a.estab || 'Old account')}</span><span class="ep-list-sub">${h(a.id)}</span></span><span class="num ep-list-title">${rs(a.pf)}</span></div>`).join('')}</div>` : '<p class="small muted">Add passbooks from old jobs and they will be listed here.</p>', link('Open member portal', URLS.portal, 'secondary')); };
  V.nominee = () => guide('Nominee', 'home', 'A nominee can receive your PF, pension and insurance without a long process if something happens to you.', ['Keep your nominee\'s Aadhaar, photo and bank details ready.', 'On the member portal open Manage, then E-Nomination.', 'Add your family members and the share for each.', 'E-sign with your Aadhaar OTP. The nomination counts only after this step.'], alertBox('info', 'After marriage', 'Marriage usually cancels an older nomination, so file a new one.'), link('Open member portal', URLS.portal, 'secondary'));
  V.uan = () => guide('Set up your PF account', linked() ? 'help' : 'start', 'Your UAN is the 12-digit number on your payslip. One UAN stays with you through every job.', ['Look for UAN on your payslip, or ask HR.', 'Install UMANG and sign in with your mobile number.', 'In UMANG open EPFO and choose UAN activation. It uses a face check with Aadhaar.', 'Sit in good light, remove glasses or a mask, and keep your Aadhaar-linked phone with you.', 'After activation, set a password on the member portal and download your passbook.'], '', link('Open UMANG', URLS.umang, 'secondary') + link('I have my passbook', '#connect'));
  V.help = () => `${top('Help')}<main tabindex="-1"><div class="group">${[['uan', 'Find or activate my UAN', 'First time with EPFO'], ['connect', 'Add or update my passbook', 'PDF, SMS or by hand'], ['returned', 'My claim was returned', 'What the reason means and how to fix it'], ['transfer', 'Move PF from an old job', 'One Member One EPF Account'], ['data', 'My data', 'See or delete what is saved here']].map(([r, t, s]) => `<button class="ep-list" data-act="go" data-to="${r}"><span class="ep-list-main"><span class="ep-list-title">${t}</span><span class="ep-list-sub">${s}</span></span><span class="ep-list-chev" aria-hidden="true">›</span></button>`).join('')}</div>
    <div class="ep-card stack"><span class="ep-label">Official EPFO contacts</span>${kv('Helpline', '14470')}${kv('Balance by missed call', '9966044425')}${kv('Balance by SMS', '7738299899')}<a href="${URLS.grievance}" target="_blank" rel="noopener noreferrer">Raise a grievance (EPFiGMS)</a></div>
    ${alertBox('warning', 'Never share these', 'EPFO will not call you for your password, OTP, PAN or bank details. Neither will we.')}<p class="small muted">EPFO Simplifier is not part of EPFO. Amounts are estimates from published rules. EPFO decides every claim.</p></main>${nav('help')}`;
  let sure = false;
  V.data = () => `${top('My data', linked() ? 'home' : 'start')}<main tabindex="-1"><div class="ep-card stack">${kv('Source', { passbook: 'Your passbook PDFs', sms: 'EPFO SMS', manual: 'Typed by you', sample: 'Sample data' }[S.source] || 'Nothing added')}${kv('Passbook years', S.books.length)}${kv('Saved in', canSave ? 'This browser only' : 'Not saved, lost on close')}</div>
    <p>We keep the numbers from your passbook and the last 4 digits of your UAN and member ID. The PDF, your full UAN and any password are not kept.</p>${link('Add or update passbook', '#connect', 'secondary')}
    ${sure ? `<div class="ep-card stack"><p>Delete everything saved in this browser? Your EPFO account is not affected.</p>${btn('Yes, delete it', 'wipe', 'secondary danger')}${btn('Keep it', 'nowipe', 'ghost')}</div>` : btn('Delete my data', 'askwipe', 'secondary danger')}</main>`;

  /* ---------- PDF ---------- */
  let pdfReady;
  const script = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.append(s); });
  const loadPdf = () => (pdfReady ||= script('vendor/pdf.min.js').then(() => script('vendor/pdf.worker.min.js')).catch((e) => { pdfReady = null; throw e; }));
  async function linesOf(file, password) {
    await loadPdf();
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), password, isEvalSupported: false }).promise;
    const out = [];
    for (let i = 1; i <= doc.numPages; i++) out.push(...PFParser.itemsToLines((await (await doc.getPage(i)).getTextContent()).items));
    doc.destroy(); return out;
  }
  const mergeBooks = (books) => { if (S.source === 'sample') S = fresh(); for (const b of books) { S.books = S.books.filter((o) => !(o.memberId === b.memberId && o.fy === b.fy)); S.books.push(b); } S.source = 'passbook'; S.quick = null; delete S.answers.months; save(); };
  async function readFiles(files, password) {
    lockedFile = null; const bad = []; let n = 0;
    const show = (m) => { uploadMsg = m; if ($('#up')) $('#up').innerHTML = m; };
    show('<p class="muted">Reading your passbook on this device…</p>');
    for (const f of files) {
      try {
        const lines = await linesOf(f, password), books = PFParser.parsePassbook(lines);
        if (books.length) { mergeBooks(books); n += books.length; }
        else bad.push([f.name, lines.length < 3 ? 'This PDF is a picture, so its text cannot be read. Download it again from the passbook site, or type your balance.' : 'This does not look like an EPFO passbook.']);
      } catch (e) {
        if (e && e.name === 'PasswordException') { lockedFile = f; if (password) bad.push([f.name, 'That password did not open the file.']); } else bad.push([f.name, 'This file could not be opened. Download it again and retry.']);
      }
    }
    uploadMsg = bad.map(([a, b]) => alertBox('error', a, b)).join('') || '';
    if (n && !bad.length && !lockedFile) { uploadMsg = null; toast(`${n} passbook year${n > 1 ? 's' : ''} added`); go('home'); }
    else { if (n) uploadMsg += alertBox('success', `${n} passbook year${n > 1 ? 's' : ''} added`, 'The other files need a look.') + link('See my PF', '#home', 'secondary'); render(false); }
  }

  /* ---------- actions ---------- */
  const err = (m) => { const e = $('#err'); if (e) e.innerHTML = `<p class="ep-help-error small" role="alert">${h(m)}</p>`; };
  let tt; const toast = (m) => { $('#toast').textContent = m; clearTimeout(tt); tt = setTimeout(() => ($('#toast').textContent = ''), 3000); };
  const go = (r) => { if (location.hash === '#' + r) render(); else if (EMBED) location.replace('#' + r); else location.hash = r; };
  const redraw = () => { save(); render(false); };
  const act = {
    go: (d) => go(d.to),
    sample: () => { S = { ...fresh(), source: 'sample', books: PFParser.parsePassbook(PFSample), answers: { aadhaarName: 'Rahul Patil', dob: 'yes', bank: 'yes', kyc: 'yes', mobile: 'yes', exit: 'no' } }; save(); go('home'); },
    endsample: () => { S = fresh(); save(); go('connect'); },
    unlock: () => { const f = lockedFile, p = $('#pdfpw').value; if (f) readFiles([f], p); },
    readsms: () => { smsText = $('#smst').value; const r = PFParser.parseSms(smsText); if (r.balance === null) return err('We could not find a balance in that message. Paste the whole SMS, or go back and type the balance.'); pending = { ...r, from: 'sms' }; smsText = ''; go('manual'); },
    savemanual: () => { const b = digits($('#bal').value), m = digits($('#svc').value); if (!b) return err('Enter your PF balance.'); if (!m) return err('Enter your total months in PF jobs. We need it to check the rules.'); const from = pending?.from || 'manual'; if (S.source === 'sample') S = fresh(); S.books = []; S.quick = { balance: b, last: digits($('#last').value) || null, month: $('#mon').value || null, asOf: local(), from }; S.source = from; S.answers.months = m; pending = null; save(); go('home'); },
    check: (d) => { checkId = d.id; go('check'); },
    cmpname: () => { S.answers.aadhaarName = $('#aname').value.trim(); redraw(); },
    answer: (d) => { S.answers[d.id] = d.v; redraw(); },
    copymsg: async () => { try { await navigator.clipboard.writeText($('#msg').textContent); toast('Message copied'); } catch { const r = document.createRange(); r.selectNodeContents($('#msg')); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Selected. Copy it from your menu.'); } },
    year: (d, el) => { openBook = el.getAttribute('aria-expanded') === 'true' ? '' : d.k; render(false); },
    reason: (d) => { S.answers.exitMonth = $('#exitm').value; S.plan.reason = d.id; redraw(); },
    toamount: () => { S.answers.exitMonth = $('#exitm').value; save(); go('amount'); },
    quick: (d) => { S.plan.amount = Number(d.v).toLocaleString('en-IN'); redraw(); },
    recalc: () => { const m = digits($('#mths').value); if (m) S.answers.months = m; else delete S.answers.months; if ($('#used')) S.answers['used_' + S.plan.reason] = digits($('#used').value); if ($('#amt')) S.plan.amount = $('#amt').value; redraw(); toast('Updated'); },
    toreview: () => { S.plan.amount = $('#amt').value; const m = digits($('#mths').value); if (m && m !== facts().months) S.answers.months = m; if ($('#used')) S.answers['used_' + S.plan.reason] = digits($('#used').value); save(); const { E } = calc(), a = digits(S.plan.amount); if (!E.ok) return render(false); if (a < RULES.minWithdrawal) return err('Enter at least Rs 1,000.'); if (a > E.max) return err(`The most you could withdraw is ${rs(E.max)}.`); go('review'); },
    saveplan: () => { const { r, E } = calc(); S.saved = { reason: E.full ? 'Full balance' : r.label, amount: digits(S.plan.amount), on: local() }; save(); toast('Plan saved. Nothing was filed.'); go('track'); },
    delplan: () => { S.saved = null; redraw(); },
    addclaim: () => { const d = $('#cdate').value, a = digits($('#camt').value); if (!d || d > local()) return err('Choose the date you filed the claim.'); if (!a) return err('Enter the amount.'); S.claim = { date: d, amount: a, status: 'submitted', log: { submitted: local() } }; redraw(); },
    status: (d) => { S.claim.status = d.v; const at = CL.findIndex((x) => x[0] === d.v); CL.forEach(([k], i) => { if (i > at) delete S.claim.log[k]; }); S.claim.log[d.v] = local(); redraw(); },
    delclaim: () => { S.claim = null; redraw(); },
    explain: () => { rej = $('#rej').value; if (!rej.trim()) return; rejHit = explainRejection(rej); render(false); $('#why')?.scrollIntoView({ block: 'center' }); },
    rejpick: (d) => { rej = $('#rej').value; rejHit = REJECTIONS.find((r) => r.id === d.id); render(false); $('#why')?.scrollIntoView({ block: 'center' }); },
    askwipe: () => { sure = true; render(false); }, nowipe: () => { sure = false; render(false); },
    wipe: () => { S = fresh(); sure = false; try { localStorage.removeItem(KEY); } catch {} toast('Deleted'); go('start'); },
  };

  /* ---------- router ---------- */
  const OPEN = ['start', 'connect', 'sms', 'manual', 'uan', 'data', 'returned', 'help'];
  function render(move = true) {
    let r = location.hash.slice(1); if (!V[r]) r = linked() ? 'home' : 'start'; if (!linked() && !OPEN.includes(r)) r = 'start';
    const y = scrollY;
    $('#app').innerHTML = (S.source === 'sample' && !['start', 'connect', 'sms', 'manual'].includes(r) ? '<div class="trial">Sample data, not a real account. <a href="#connect">Use mine</a></div>' : '') + V[r]();
    document.title = 'EPFO Simplifier';
    if (move) { scrollTo(0, 0); $('main')?.focus({ preventScroll: true }); } else scrollTo(0, y);
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && act[b.dataset.act]) act[b.dataset.act](b.dataset, b); });
  document.addEventListener('change', (e) => { if (e.target.id === 'pdf' && e.target.files.length) readFiles([...e.target.files]); });
  document.addEventListener('dragover', (e) => { e.preventDefault(); $('#drop')?.classList.add('over'); });
  document.addEventListener('dragleave', () => $('#drop')?.classList.remove('over'));
  document.addEventListener('drop', (e) => { e.preventDefault(); $('#drop')?.classList.remove('over'); const f = [...(e.dataTransfer?.files || [])]; if (f.length && $('#drop')) readFiles(f); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'pdfpw') act.unlock(); });
  addEventListener('hashchange', () => { sure = false; render(); });

  /* ---------- case study scenes: the parent page sends { vp: name } ---------- */
  const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return local(d); };
  const scene = (name) => {
    const clean = { aadhaarName: 'Rahul S Patil', exit: 'yes' };
    S = { ...fresh(), source: 'sample', books: PFParser.parsePassbook(PFSample), answers: { aadhaarName: 'Rahul Patil', dob: 'yes', bank: 'yes', kyc: 'yes', mobile: 'yes', exit: 'no' } };
    rej = ''; rejHit = undefined; openBook = null; sure = false; uploadMsg = null; lockedFile = null; smsText = ''; pending = null;
    const plan = { reason: 'illness', amount: '1,00,000' };
    let to = name;
    if (name === 'start' || name === 'sms') S = fresh();
    if (name === 'sms') smsText = 'Dear XXXXXXXX4321, your passbook balance against MH/BAN/00222/000/0002222 is Rs. 1,62,600/-. Contribution of Rs. 3,600/- for due month 11-2026 has been received.';
    if (name === 'badpdf') { S = fresh(); uploadMsg = alertBox('error', 'scan.pdf', 'This PDF is a picture, so its text cannot be read. Download it again from the passbook site, or type your balance.'); to = 'connect'; }
    if (name === 'checkname') { checkId = 'name'; to = 'check'; }
    if (name === 'checkexit') { checkId = 'exit'; to = 'check'; }
    if (name === 'amount' || name === 'review') S.plan = plan;
    if (name === 'reviewok') { S.plan = plan; Object.assign(S.answers, clean); to = 'review'; }
    if (name === 'healthok') { Object.assign(S.answers, clean); to = 'health'; }
    if (name === 'claim') { S.claim = { date: ago(3), amount: 100000, status: 'process', log: { submitted: ago(3), process: ago(2) } }; to = 'track'; }
    if (name === 'late') { S.claim = { date: ago(24), amount: 100000, status: 'process', log: { submitted: ago(24), process: ago(22) } }; to = 'track'; }
    if (name === 'explained') { rej = 'MEMBER NAME DIFFERS IN BANK A/C'; rejHit = explainRejection(rej); to = 'returned'; }
    if (name === 'unknown') { rej = 'REFER TO OFFICE NOTE 7B'; rejHit = explainRejection(rej); to = 'returned'; }
    if (name === 'short') { S = { ...fresh(), source: 'manual', quick: { balance: 38400, last: 3600, month: null, asOf: local(), from: 'manual' }, answers: { months: 8 }, plan: { reason: 'illness', amount: '' } }; to = 'amount'; }
    if (name === 'mismatch') { S.books[S.books.length - 1].verified = false; S.books[S.books.length - 1].issues = ['The closing balance does not match the rows']; to = 'home'; }
    if (V[to]) { if (location.hash !== '#' + to) location.replace('#' + to); render(); }
  };
  if (EMBED) {
    addEventListener('message', (e) => { if (e.source !== parent || !e.data) return; if (typeof e.data.vp === 'string') scene(e.data.vp); else if (e.data.vpPing) parent.postMessage({ vpReady: 1 }, '*'); });
    scene(location.hash.slice(1) || 'start');
    parent.postMessage({ vpReady: 1 }, '*');
  } else render();
})();
