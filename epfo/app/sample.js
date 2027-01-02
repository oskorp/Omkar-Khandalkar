/* Invented data for a made-up person, always shown under a "Sample data" banner. */
(function () {
  const lines = [];
  const f = (n) => n.toLocaleString('en-IN');
  let bal = { ee: 0, er: 0, eps: 0 };
  function year(fy, estab, id, wage, months, open) {
    const o = open || bal, ee = Math.round(wage * 0.12), eps = 1250, er = ee - eps;
    lines.push(`EPF Passbook [ Financial Year - ${fy}-${fy + 1} ]`, `Establishment ID/Name ${id.slice(0, 15)} / ${estab}`, `Member ID/Name ${id} / RAHUL S PATIL`, 'Date of Birth 14-08-1996', 'UAN 100000004321',
      `OB Int. Updated upto 31/03/${fy} ${f(o.ee)} ${f(o.er)} ${f(o.eps)}`);
    const M = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
    for (let i = 0; i < months; i++) {
      const y = i > 8 ? fy + 1 : fy, dm = ((i + 4) % 12) + 1, dy = i > 7 ? fy + 1 : fy;
      lines.push(`${M[i]}-${y} 12-${String(dm).padStart(2, '0')}-${dy} CR Cont. For Due-Month ${String(dm).padStart(2, '0')}${dy} ${f(wage)} 15,000 ${f(ee)} ${f(er)} ${f(eps)}`);
    }
    const c = { ee: ee * months, er: er * months, eps: eps * months };
    const done = fy < 2026, i = { ee: done ? Math.round((o.ee + c.ee / 2) * 0.0825) : 0, er: done ? Math.round((o.er + c.er / 2) * 0.0825) : 0 };
    bal = { ee: o.ee + c.ee + i.ee, er: o.er + c.er + i.er, eps: o.eps + c.eps };
    lines.push(`Total Contributions for the year [ ${fy} ] ${f(c.ee)} ${f(c.er)} ${f(c.eps)}`, `Total Transfer-Ins/VDRs for the year [ ${fy} ] 0 0 0`, `Total Withdrawals for the year [ ${fy} ] 0 0 0`);
    if (done) lines.push(`Int. Updated upto 31/03/${fy + 1} ${f(i.ee)} ${f(i.er)} 0`);
    lines.push(`Closing Balance as on 31/03/${fy + 1} ${f(bal.ee)} ${f(bal.er)} ${f(bal.eps)}`, 'Printed On 05-12-2026 10:00:00');
  }
  year(2022, 'OLD JOB SERVICES LTD', 'MHBAN00111110000001111', 16000, 12, { ee: 0, er: 0, eps: 0 });
  bal = { ee: 0, er: 0, eps: 0 };
  year(2024, 'NEW JOB SOFTWARE PVT LTD', 'MHBAN00222220000002222', 25000, 12);
  year(2025, 'NEW JOB SOFTWARE PVT LTD', 'MHBAN00222220000002222', 28000, 12);
  year(2026, 'NEW JOB SOFTWARE PVT LTD', 'MHBAN00222220000002222', 30000, 7);
  globalThis.PFSample = lines;
})();
