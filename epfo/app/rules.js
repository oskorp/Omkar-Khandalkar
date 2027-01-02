/* EPF withdrawal rules as data. When a rule changes, change it here only.
   Source: EPF Scheme, 2026 (G.S.R. 525(E), in force 29 Jun 2026), paras 46-49, read through
   published summaries (Taxmann, NidhiSetu). Check against the gazette before a public launch. */
(function (root) {
  const RULES = {
    checkedOn: '2026-12-26',
    schemeStart: '2026-06-29',
    minBalancePct: 25,          // para 46(1)
    minWithdrawal: 1000,        // para 46
    minMonths: 12,              // paras 46-47
    fullExitWaitMonths: 12,     // para 49(2)
    settleDays: 20,             // para 42
    tdsThreshold: 50000,
    taxFreeMonths: 60,
    pending: { minBalancePct: 10, fullExitWaitMonths: 2, note: 'Approved by the EPFO board on 19 Nov 2026, not notified yet' },
    reasons: {
      illness:   { group: 'Essential needs', label: 'Illness', hint: 'You or your family', cap: null },
      education: { group: 'Essential needs', label: 'Education', hint: 'You or your family', cap: 10, per: 'in total' },
      marriage:  { group: 'Essential needs', label: 'Marriage', hint: 'You or your family', cap: 5, per: 'in total' },
      housing:   { group: 'Housing', label: 'Housing', hint: 'Buy, build or repair a home, or repay a home loan', cap: 5, per: 'in total' },
      special:   { group: 'Special circumstances', label: 'Special circumstances', hint: 'You do not have to give a reason', cap: 2, per: 'each financial year' },
    },
  };

  // pf = employee + employer balance. withdrawn = money already taken out since the 2026 Scheme began.
  function eligibility({ pf, withdrawn = 0, months, reason, used = 0, monthsSinceExit = null }) {
    const r = RULES.reasons[reason];
    const left = monthsSinceExit !== null;
    if (left && monthsSinceExit >= RULES.fullExitWaitMonths) return { ok: true, full: true, max: Math.floor(pf), keep: 0, why: [] };
    const keep = Math.ceil(((pf + withdrawn) * RULES.minBalancePct) / 100);
    const max = Math.max(0, Math.floor(pf - keep));
    const why = [];
    if (months < RULES.minMonths && !left) why.push(`You need ${RULES.minMonths} months of PF membership. You have ${months}.`);
    if (r && r.cap && used >= r.cap) why.push(`${r.label} can be used ${r.cap} times ${r.per}. You have used all of them.`);
    if (max < RULES.minWithdrawal) why.push('The smallest withdrawal is Rs 1,000 and your available amount is below that.');
    return { ok: why.length === 0, full: false, max, keep, why };
  }

  const clean = (s) => String(s || '').toUpperCase().replace(/\b(MR|MRS|MS|SHRI|SMT|KUM)\b\.?/g, ' ').replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim();
  function compareNames(a, b) {
    const x = clean(a), y = clean(b);
    if (!x || !y) return 'unknown';
    if (x === y) return 'match';
    const s = (v) => v.split(' ').sort().join(' ');
    if (s(x) === s(y) || x.replace(/ /g, '') === y.replace(/ /g, '')) return 'close';
    return 'different';
  }

  const REJECTIONS = [
    { id: 'name', test: /name|father|gender|dob|date of birth|mismatch|differ/i, title: 'Your details do not match', means: 'The name, birth date or gender EPFO holds is not the same as your Aadhaar or bank record.', fix: ['Compare your EPFO name and birth date with your Aadhaar, letter by letter.', 'Ask for a correction (joint declaration) on the EPFO member portal. Your employer may need to approve it.', 'File again only after the corrected details show in your EPFO profile.'] },
    { id: 'bank', test: /bank|cheque|passbook|ifsc|account n/i, title: 'Your bank account is not ready', means: 'EPFO could not confirm that the bank account is yours, or the IFSC or account number is wrong or old.', fix: ['Check the account number and IFSC in your EPFO KYC page. Merged banks have new IFSC codes.', 'Make sure the account is in your own name and shows as verified.', 'If a cheque photo was asked for, it must be clear and show your printed name.'] },
    { id: 'exit', test: /exit|leaving|doe|service (detail|overlap)|overlap|date of joining/i, title: 'Your job dates are missing or wrong', means: 'Your old employer has not marked the day you left, or the dates of two jobs overlap.', fix: ['Open Service History on the member portal and find the job with no exit date.', 'Ask that employer to mark the date. Our HR message in Account health is ready to send.', 'If they do not reply, raise a grievance with EPFO.'] },
    { id: 'kyc', test: /kyc|aadhaar|pan\b|uid|seeded|not verified/i, title: 'Your KYC is not complete', means: 'Aadhaar, PAN or bank details are missing or still waiting for approval.', fix: ['Check that Aadhaar, PAN and bank all show as verified on the member portal.', 'Ask your employer to approve anything that is pending.', 'File again after all three show as verified.'] },
    { id: 'service', test: /eligib|service|month|less than|not completed|membership/i, title: 'EPFO says you do not qualify yet', means: 'Your months of service, or the reason you picked, did not meet the rule for this claim.', fix: ['Check your months of service in this app.', 'If you worked elsewhere before, move that old PF to your current account so the service counts.', 'Pick the reason again using our amount check.'] },
    { id: 'duplicate', test: /already|duplicate|settled|pending claim|multiple/i, title: 'There is already another claim', means: 'EPFO has a claim that is still open, or one that was already paid.', fix: ['Look at Track Claim Status on the member portal for an older claim.', 'Wait for that one to finish before you file again.'] },
  ];
  const explainRejection = (text) => REJECTIONS.find((r) => r.test.test(text)) || null;

  const api = { RULES, eligibility, compareNames, explainRejection, REJECTIONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PFRules = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
