// The arithmetic of statutory-interest, checked against values worked outside it.
//
//   node statutory-interest/tests/core.mjs
//
// The compounding (monthly rests under section 16 of the MSMED Act, and
// quarterly or yearly rests) is compared with an independent Python version
// in tests/make_reference.py, row by row. Constant-rate cases are checked
// against the closed form P((1 + r/12)^n - 1). The start of interest under
// the MSMED Act, the three periods of section 34 CPC and the two bases of
// post-award interest under section 31(7) of the Arbitration Act are worked
// by hand. The page uses JavaScript Dates, which carry a time zone, so the
// same cases are run in three time zones and must agree to the paisa.

import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8');
const m = html.match(/<script id="core">([\s\S]*?)<\/script>/);
if (!m) { console.error('FAIL: no <script id="core"> in statutory-interest/index.html'); process.exit(1); }
const mod = { exports: {} };
new Function('module', m[1])(mod);
const S = mod.exports;
const ref = JSON.parse(fs.readFileSync(path.join(here, 'reference.json'), 'utf8'));

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const bank = S.parseRates('2025-06-06 5.75\n2025-12-05 5.50\n2026-10-07 5.75').rows;
const cases = () => ({
  msmed: (() => { const { start } = S.msmedStart('2025-10-01', 45); return { start: iso(start), ...S.compoundMonthly(500000, d => 3 * S.rateOn(bank, d), start, '2026-09-01') }; })(),
  msmed_change: S.compoundMonthly(500000, d => 3 * S.rateOn(bank, d), new Date('2026-06-20T00:00:00'), '2027-02-03T00:00:00'),
  month_end: S.compoundMonthly(100000, 18, new Date('2027-12-31T00:00:00'), '2028-07-15T00:00:00'),
  quarterly: S.compoundPeriodic(100000, 12, '2024-01-01T00:00:00', '2026-09-01T00:00:00', 3),
  yearly: S.compoundPeriodic(100000, 12, '2024-01-01T00:00:00', '2026-09-01T00:00:00', 12),
});
const flat = c => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, { start: v.start, total: v.total, rows: v.rows.map(r => ({ from: iso(new Date(r.from)), to: iso(new Date(r.to)), days: r.days, int: r.int, rate: r.rate })) }]));

if (process.argv[2] === '--emit') { console.log(JSON.stringify(flat(cases()))); process.exit(0); }

let checks = 0; const errors = [];
const ok = (name, cond, detail = '') => { checks++; if (!cond) errors.push(`${name}${detail ? ': ' + detail : ''}`); };
const near = (name, got, want, tol = 1e-6) => ok(name, Math.abs(got - want) <= tol, `got ${got}, want ${want}`);

// ---- compounding, against Python, row by row
const got = flat(cases());
for (const k of Object.keys(ref)) {
  const g = got[k], r = ref[k];
  ok(`${k}: number of rests`, g.rows.length === r.rows.length, `got ${g.rows.length}, want ${r.rows.length}`);
  r.rows.forEach((w, i) => {
    const h = g.rows[i] || {};
    ok(`${k} row ${i}: dates`, h.from === w.from && h.to === w.to, `got ${h.from} to ${h.to}, want ${w.from} to ${w.to}`);
    ok(`${k} row ${i}: days`, h.days === w.days, `got ${h.days}, want ${w.days}`);
    if (h.rate != null) near(`${k} row ${i}: rate`, h.rate, w.rate, 1e-12);
    near(`${k} row ${i}: interest`, h.int, w.int);
  });
  near(`${k}: total interest`, g.total, r.total);
}
ok('MSMED: interest runs from 16 November 2025', got.msmed.start === '2025-11-16', got.msmed.start);
ok('the bank rate change of 7 October 2026 is picked up at the next rest', got.msmed_change.rows.some(r => r.rate === 17.25) && got.msmed_change.rows.some(r => r.rate === 16.5));

// ---- the same cases in three time zones
for (const tz of ['UTC', 'Asia/Kolkata', 'America/New_York']) {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--emit'], { env: { ...process.env, TZ: tz }, encoding: 'utf8' });
  let other = null; try { other = JSON.parse(r.stdout); } catch (e) { /* reported below */ }
  ok(`time zone ${tz}: the page's dates and figures agree`, other && JSON.stringify(other) === JSON.stringify(flat(cases())), r.stderr || 'outputs differ');
}

// ---- closed forms
{
  // Twelve full monthly rests at 18%: 1,00,000 x (1.015^12 - 1).
  const c = S.compoundMonthly(100000, 18, new Date('2026-03-15T00:00:00'), '2027-03-15T00:00:00');
  near('twelve monthly rests at 18%', c.total, 100000 * (Math.pow(1.015, 12) - 1), 1e-6);
  ok('twelve monthly rests leave no stub', c.rows.length === 12);
  const q = S.compoundPeriodic(100000, 12, '2026-01-01T00:00:00', '2028-01-01T00:00:00', 3);
  near('eight quarterly rests at 12%', q.total, 100000 * (Math.pow(1.03, 8) - 1), 1e-6);
  near('simple interest is P x r x days / 365', S.simple(100000, 12, 974), 100000 * 0.12 * 974 / 365, 1e-9);
  ok('974 days from 1 January 2024 to 1 September 2026', S.days('2024-01-01', '2026-09-01') === 974);
}

// ---- MSMED: when interest starts (sections 2(b), 15 and 16)
{
  // Fifteen days from acceptance on 1 October, the first day excluded
  // (General Clauses Act s.9), end on 16 October; the appointed day is the 17th.
  ok('no written agreement: interest from the appointed day', iso(S.msmedStart('2025-10-01', 15).start) === '2025-10-17');
  ok('45 days agreed: due 15 November, interest from the 16th', iso(S.msmedStart('2025-10-01', 45).due) === '2025-11-15' && iso(S.msmedStart('2025-10-01', 45).start) === '2025-11-16');
  ok('across a month end: 30 days from 20 January is due 19 February', iso(S.msmedStart('2026-01-20', 30).due) === '2026-02-19');
  near('the rate is three times the bank rate in force', 3 * S.rateOn(bank, new Date('2025-12-16T00:00:00')), 16.5, 1e-12);
  ok('no bank rate before the first in the list', S.rateOn(bank, new Date('2025-01-01T00:00:00')) === null);
  const p = S.parseRates('2026-10-07 5.75\nnot a rate\n2025-06-06, 5.75%\n2025-12-05;5.5');
  ok('rate lines are sorted and bad lines reported', p.rows.map(r => r.rate).join() === '5.75,5.5,5.75' && p.bad.length === 1 && p.bad[0] === 'not a rate');
}

// ---- section 34 CPC
{
  // Rs 10,00,000; suit 1 April 2022; decree 15 June 2025; paid 1 September 2026.
  const d = S.decree(1000000, '', '2022-04-01', '2025-06-15', '2026-09-01', 0, 6, 6, false);
  ok('decree: 1171 days from suit to decree', d.rows[0][3] === 1171); ok('decree: 443 days from decree to payment', d.rows[1][3] === 443);
  near('decree: pendente lite at 6%', d.rows[0][5], 1000000 * 0.06 * 1171 / 365, 1e-6);
  near('decree: total', d.tot, 1000000 * 0.06 * (1171 + 443) / 365, 1e-6);
  const c = S.decree(1000000, '', '2022-04-01', '2025-06-15', '2026-09-01', 0, 6, 9, false);
  ok('decree: post-decree above 6% is capped without a commercial transaction', c.capped && c.post === 6 && Math.abs(c.tot - d.tot) < 1e-9);
  const k = S.decree(1000000, '', '2022-04-01', '2025-06-15', '2026-09-01', 0, 6, 9, true);
  ok('decree: a commercial transaction may carry more', !k.capped && Math.abs(k.rows[1][5] - 1000000 * 0.09 * 443 / 365) < 1e-6);
  const b = S.decree(1000000, '2021-04-01', '2022-04-01', '2025-06-15', '2026-09-01', 12, 6, 6, false);
  ok('decree: interest before suit is a period of its own', b.rows.length === 3 && b.rows[0][3] === 365 && Math.abs(b.rows[0][5] - 120000) < 1e-6);
}

// ---- section 31(7), Arbitration Act
{
  const a = S.award(2500000, '2023-01-10', '2025-08-20', '2026-09-01', 9, 9);
  ok('award: 953 days before, 377 after', a.dPre === 953 && a.dPost === 377);
  near('award: pre-award interest on the principal', a.iPre, 2500000 * 0.09 * 953 / 365, 1e-6);
  near('award: post-award interest on the sum with pre-award interest (Hyder Consulting)', a.iPost1, (2500000 + a.iPre) * 0.09 * 377 / 365, 1e-6);
  near('award: the alternative on the principal alone', a.iPost2, 2500000 * 0.09 * 377 / 365, 1e-6);
  ok('award: no pre-award rate, no pre-award interest', S.award(2500000, '2023-01-10', '2025-08-20', '2026-09-01', 0, 9).iPre === 0);
}

console.log(errors.length ? errors.map(e => 'FAIL: ' + e).join('\n') : `PASS: ${checks} checks`);
process.exit(errors.length ? 1 : 0);
