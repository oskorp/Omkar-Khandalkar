/* Reads an official EPFO passbook PDF (or balance SMS) on the device.
   Nothing here talks to a network. Works on plain text lines so it can be tested in Node. */
(function (root) {
  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const num = (s) => Number(String(s).replace(/,/g, ''));
  const ym = (y, m) => `${y}-${String(m).padStart(2, '0')}`;
  const isoDate = (s) => { const [d, m, y] = s.split(/[-/]/); return `${y}-${m}-${d}`; };

  // Numbers at the end of a line, left to right.
  function tailNumbers(line) {
    const out = [];
    const t = line.trim().split(/\s+/);
    while (t.length && /^-?\d[\d,]*(\.\d+)?$/.test(t[t.length - 1])) out.unshift(t.pop());
    return out;
  }
  const triple = (n) => ({ ee: n[0], er: n[1], eps: n[2] });
  const last3 = (line) => {
    const n = tailNumbers(line).map(num);
    return n.length >= 3 ? triple(n.slice(-3)) : null;
  };

  // pdf.js text items -> visual lines, top to bottom. Table cells that wrap onto a second
  // or third line are folded back into the row that carries the amounts.
  const isNum = (s) => /^-?\d[\d,]*(\.\d+)?$/.test(s.trim());
  function itemsToLines(items) {
    let rows = [];
    for (const it of items) {
      if (!it.str || !it.str.trim()) continue;
      const x = it.transform[4], y = it.transform[5], size = Math.abs(it.height || it.transform[3]) || 10;
      let row = rows.find((r) => Math.abs(r.y - y) <= 2.5);
      if (!row) rows.push((row = { y, size, items: [] }));
      row.size = Math.max(row.size, size);
      row.items.push({ x, y, w: it.width || 0, s: it.str });
    }
    for (const r of rows) {
      r.items.sort((a, b) => a.x - b.x);
      let i = r.items.length;
      while (i > 0 && r.items[i - 1].s.trim().split(/\s+/).every(isNum)) i--;
      r.amounts = r.items.slice(i);
      r.anchor = r.amounts.reduce((n, a) => n + a.s.trim().split(/\s+/).length, 0) >= 3;
    }
    const anchors = rows.filter((r) => r.anchor);
    rows = rows.filter((r) => {
      if (r.anchor) return true;
      const a = anchors.filter((q) => Math.abs(q.y - r.y) <= 1.4 * r.size).sort((p, q) => Math.abs(p.y - r.y) - Math.abs(q.y - r.y))[0];
      if (!a || r.items.some((i) => i.x + i.w > a.amounts[0].x)) return true;
      a.items.push(...r.items); a.wrapped = true;
      return false;
    });
    rows.sort((a, b) => b.y - a.y);
    return rows.map((r) => {
      let cells = r.items;
      if (r.wrapped) {
        const cols = [];
        for (const i of [...cells].sort((p, q) => p.x - q.x)) {
          const c = cols.find((k) => i.x < k.end - 1);
          if (c) { c.parts.push(i); c.end = Math.max(c.end, i.x + i.w); } else cols.push({ x: i.x, end: i.x + i.w, parts: [i] });
        }
        cells = cols.map((c) => {
          c.parts.sort((p, q) => (Math.abs(q.y - p.y) > 2.5 ? q.y - p.y : p.x - q.x));
          return { x: c.x, w: c.end - c.x, s: c.parts.reduce((t, i) => t + (!t || /[-/]$/.test(t) ? '' : ' ') + i.s.trim(), '') };
        });
      }
      let s = '', end = null;
      for (const i of cells) {
        s += (end === null || i.x - end < 0.8 ? '' : ' ') + i.s;
        end = i.x + i.w;
      }
      return s.replace(/\s+/g, ' ').trim();
    });
  }

  const maskId = (id) => (id ? id.slice(0, 5) + '…' + id.slice(-4) : '');

  function blankBook(head, fy) {
    return { ...head, fy, rows: [], opening: null, interest: null, contributions: null, transferIn: null, withdrawals: null, closing: null, closingDate: null, printedOn: null, issues: [] };
  }

  function parsePassbook(lines) {
    const head = { memberId: '', estab: '', name: '', dob: '', uanLast4: '' };
    const books = [];
    let book = null, wdLayout = false;

    for (const line of lines) {
      let m;
      if ((m = line.match(/Financial Year\s*[-:]?\s*(\d{4})\s*-\s*(\d{2,4})/i))) {
        const fy = Number(m[1]);
        if (!book || (book.fy !== fy && book.fy !== null)) { book = blankBook(head, fy); books.push(book); }
        else if (book.fy === null) book.fy = fy;
      }
      if ((m = line.match(/\b([A-Z]{5}\d{17})\b\s*\/?\s*(.*)$/))) {
        const id = maskId(m[1]);
        if (book && book.memberId && book.memberId !== id && (book.rows.length || book.closing)) { book = blankBook({ ...head, memberId: '' }, book.fy); books.push(book); }
        head.memberId = id;
        const nm = m[2].replace(/[^A-Za-z .']/g, ' ').replace(/\s+/g, ' ').trim();
        if (nm) head.name = nm;
      } else if ((m = line.match(/\b([A-Z]{5}\d{10})\b\s*\/?\s*(.*)$/))) {
        if (m[2].trim()) head.estab = m[2].trim();
      }
      if ((m = line.match(/Date of Birth\D*(\d{2}[-/]\d{2}[-/]\d{4})/i))) head.dob = isoDate(m[1]);
      if ((m = line.match(/\bUAN\b\D*(\d{12})\b/i))) head.uanLast4 = m[1].slice(-4);
      if (book) for (const k of Object.keys(head)) if (!book[k]) book[k] = head[k];
      if (/withdrawal/i.test(line) && /deposit/i.test(line)) wdLayout = true;

      const ensure = () => { if (!book) { book = blankBook(head, null); books.push(book); } return book; };

      if (/OB\s+Int/i.test(line)) { const t = last3(line); if (t) ensure().opening = t; continue; }
      if (/^(.*\s)?Int\.?\s*Updated/i.test(line)) { const t = last3(line); if (t) ensure().interest = t; continue; }
      if (/Total Contributions/i.test(line)) { const t = last3(line); if (t) ensure().contributions = t; continue; }
      if (/Total Transfer/i.test(line)) { const t = last3(line); if (t) ensure().transferIn = t; continue; }
      if (/Total Withdrawals/i.test(line)) { const t = last3(line); if (t) ensure().withdrawals = t; continue; }
      if ((m = line.match(/Closing Balance(?:\s+as on\s+(\d{2}[-/]\d{2}[-/]\d{4}))?/i))) {
        const t = last3(line);
        if (t) { ensure().closing = t; if (m[1]) book.closingDate = isoDate(m[1]); }
        continue;
      }
      if ((m = line.match(/Printed On\D*(\d{2}[-/]\d{2}[-/]\d{4})/i))) { const d = isoDate(m[1]); books.forEach((b) => (b.printedOn = b.printedOn || d)); continue; }

      m = line.match(/(?:([A-Za-z]{3})[-\s](\d{4})\s+)?(\d{2}[-/]\d{2}[-/]\d{4})\s+(CR|DR)\b\s*(.*)$/);
      if (m) {
        const n = tailNumbers(m[5]).map(num);
        if (n.length < 3) continue;
        const text = m[5];
        const isTransfer = /transfer|vdr|\bTI\b/i.test(text);
        let month = m[1] && MONTHS[m[1].toLowerCase()] ? ym(m[2], MONTHS[m[1].toLowerCase()]) : null;
        const due = text.match(/Month\D*(\d{2})(\d{4})\b/i);
        if (!month && due) month = ym(due[2], due[1]);
        let amt = triple(n.slice(-3)), kind = m[4] === 'DR' ? 'out' : isTransfer ? 'transfer' : 'in';
        if (wdLayout && n.length >= 5) { const f = n.slice(-5); amt = kind === 'out' ? { ee: f[2], er: f[3], eps: f[4] } : { ee: f[0], er: f[1], eps: f[4] }; }
        ensure().rows.push({ date: isoDate(m[3]), month, kind, ...amt });
      }
    }
    for (const b of books) check(b);
    return books.filter((b) => b.closing || b.rows.length);
  }

  // The passbook prints its own totals. Use them to prove we read the file correctly.
  function check(b) {
    const cols = ['ee', 'er', 'eps'];
    const zero = { ee: 0, er: 0, eps: 0 };
    const sum = (kind) => b.rows.filter((r) => r.kind === kind).reduce((a, r) => (cols.forEach((c) => (a[c] += Math.abs(r[c]))), a), { ...zero });
    if (!b.closing) b.issues.push('No closing balance line found');
    if (!b.memberId) b.issues.push('No member ID found');
    if (b.fy === null) b.issues.push('No financial year found');
    const near = (x, y) => Math.abs(x - y) <= 2;
    if (b.contributions) { const s = sum('in'); if (!cols.every((c) => near(s[c], b.contributions[c]))) b.issues.push('Monthly rows do not add up to the printed total'); }
    if (b.closing && b.opening) {
      const o = b.opening, c = b.contributions || sum('in'), t = b.transferIn || sum('transfer'), i = b.interest || zero, w = b.withdrawals || sum('out');
      if (!['ee', 'er'].every((k) => near(o[k] + c[k] + t[k] + i[k] - Math.abs(w[k]), b.closing[k]))) b.issues.push('Opening balance and entries do not add up to the closing balance');
    }
    b.verified = b.issues.length === 0 && !!b.opening && !!b.contributions;
  }

  function parseSms(text) {
    const t = String(text).replace(/\s+/g, ' ');
    const money = '(?:Rs\\.?|INR|₹)\\s*([\\d,]+(?:\\.\\d+)?)';
    const grab = (re) => { const m = t.match(re); return m ? num(m[1]) : null; };
    const balance = grab(new RegExp('balance.*?' + money, 'i'));
    const last = grab(new RegExp('contribution.*?' + money, 'i'));
    const mm = t.match(/(?:due[- ]?month|month)\D{0,6}(\d{2})[-/ ]?(\d{4})/i) || t.match(/\b(0[1-9]|1[0-2])[-/](20\d{2})\b/);
    return { balance, last, month: mm && +mm[1] >= 1 && +mm[1] <= 12 ? ym(mm[2], +mm[1]) : null };
  }

  const api = { parsePassbook, parseSms, itemsToLines, tailNumbers };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PFParser = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
