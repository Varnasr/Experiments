// Tests for the arithmetic in compensation-calculator/index.html (<script id="core">).
// The reference values are the two Supreme Court judgments the page applies:
//   Sarla Verma v Delhi Transport Corporation (2009) 6 SCC 121: the multiplier table
//     (para 42), the deductions for personal expenses (paras 30 to 32), and its own award
//     (para 25: Rs 57,658 a year x 15 = Rs 8,64,870).
//   National Insurance Co. v Pranay Sethi (2017) 16 SCC 680, conclusions (iii) to (viii):
//     future prospects by age and kind of income; Rs 15,000, Rs 40,000 and Rs 15,000 for
//     estate, consortium and funeral, enhanced 10% every three years.
// Run: node compensation-calculator/tests/core.mjs
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, '..', 'index.html'), 'utf8');
const m = html.match(/<script id="core">([\s\S]*?)<\/script>/);
if (!m) { console.error('no <script id="core"> block'); process.exit(1); }
const mod = { exports: {} };
new Function('module', m[1])(mod);
const C = mod.exports;

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL', msg); } };
const near = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, expected ${b} (tol ${tol})`);

const base = { age: 38, monthly: 25000, tax: 0, job: 'perm', marital: 'married', deps: 3,
  dClaim: '2024-06-01', dAward: '2025-06-01', consortium: 'each', dedFrac: null, multOverride: null, rate: 0.075 };
const run = o => C.award({ ...base, ...o });

if (process.argv.includes('--emit')) {
  // Used below to compare time zones: print every date-dependent result.
  const days = ['2017-10-30','2017-10-31','2020-10-30','2020-10-31','2020-11-01','2023-10-30','2023-10-31','2024-02-29','2026-10-30','2026-10-31','2026-12-24'];
  const r = days.map(d => [C.enhancement(d).steps, run({ dAward: d, dClaim: '2017-06-01' }).days]);
  console.log(JSON.stringify(r));
  process.exit(0);
}

// Sarla Verma para 42: 18 for 15 to 25, then down one every five years to 13 at 46 to 50,
// then down two: 11, 9, 7 and 5 for 66 to 70. Nothing above 70.
const table = [[15,25,18],[26,30,17],[31,35,16],[36,40,15],[41,45,14],[46,50,13],[51,55,11],[56,60,9],[61,65,7],[66,70,5]];
for (const [lo, hi, mult] of table) for (let a = lo; a <= hi; a++) ok(C.multiplier(a) === mult, `multiplier(${a}) = ${mult}`);
ok(C.multiplier(71) === null, 'no multiplier above 70');
ok(C.multiplier(85) === null, 'no multiplier at 85');

// Pranay Sethi (iii) and (iv): permanent 50 / 30 / 15, self-employed or fixed 40 / 25 / 10.
const fpCases = [[39,0.5,0.4],[40,0.3,0.25],[50,0.3,0.25],[51,0.15,0.10],[60,0.15,0.10],[61,0,0],[25,0.5,0.4]];
for (const [a, perm, self] of fpCases) {
  ok(C.prospects('perm', a) === perm, `permanent job at ${a}: ${perm}`);
  ok(C.prospects('self', a) === self, `self-employed at ${a}: ${self}`);
  ok(C.prospects('none', a) === self, `notional income at ${a} treated as fixed: ${self}`);
}

// Sarla Verma paras 30 and 31.
ok(C.deduction('bachelor', 2).f === 0.5, 'unmarried: one-half');
ok(C.deduction('bachelor', 6).f === 0.5, 'unmarried with a large family: one-half by default');
for (const [d, f] of [[1,1/3],[2,1/3],[3,1/3],[4,0.25],[6,0.25],[7,0.2],[10,0.2]])
  ok(Math.abs(C.deduction('married', d).f - f) < 1e-12, `married with ${d} dependants: ${f}`);

// Pranay Sethi (viii): 10% every three years from 31 October 2017.
const enh = [['2017-01-01',0],['2017-10-31',0],['2020-10-30',0],['2020-10-31',1],['2023-10-30',1],['2023-10-31',2],['2026-10-30',2],['2026-10-31',3],['2029-10-31',4],['not a date',0]];
for (const [d, s] of enh) ok(C.enhancement(d).steps === s, `enhancement steps on ${d}: ${s}`);
for (const [d, estate, cons] of [['2018-01-01',15000,40000],['2021-01-01',16500,44000],['2024-01-01',18150,48400],['2027-01-01',19965,53240]]) {
  const r = run({ dAward: d, dClaim: '2017-01-01' });
  near(r.estate, estate, 0.005, `loss of estate on ${d}`);
  near(r.funeral, estate, 0.005, `funeral expenses on ${d}`);
  near(r.consUnit, cons, 0.005, `consortium per dependant on ${d}`);
}

// Sarla Verma's own award (para 25): Rs 4,004 a month, 50% for future prospects, one-fifth
// deducted (seven dependants), multiplier 15 at 38. The judgment rounds the multiplicand to
// Rs 57,658 before multiplying; the page does not round, so the dependency is Rs 864,864.
const sv = run({ monthly: 4004, age: 38, job: 'perm', marital: 'married', deps: 7, dAward: '2009-04-15', dClaim: '2009-04-15' });
near(sv.withFp, 72072, 1e-9, 'Sarla Verma: income with prospects');
ok(Math.round(sv.multiplicand) === 57658, `Sarla Verma: multiplicand rounds to Rs 57,658 (got ${sv.multiplicand})`);
ok(sv.mult === 15, 'Sarla Verma: multiplier 15');
near(sv.dependency, 57657.6 * 15, 1e-6, 'Sarla Verma: dependency on the unrounded multiplicand');
near(sv.dependency, 864870, 15, 'Sarla Verma: dependency within the judgment\'s rounding of Rs 8,64,870');
ok(sv.enh.steps === 0, 'Sarla Verma: no enhancement before 2017');

// The default case worked by hand: Rs 25,000 a month at 38, permanent, married, 3 dependants,
// award 1 June 2025 (two enhancements), 365 days from claim at 7.5%.
const d = run({});
near(d.net, 300000, 1e-9, 'default: annual income');
near(d.withFp, 450000, 1e-9, 'default: with 50% prospects');
near(d.multiplicand, 300000, 1e-6, 'default: less one-third');
near(d.dependency, 4500000, 1e-6, 'default: x 15');
near(d.consortium, 3 * 48400, 1e-6, 'default: consortium to each of 3 dependants');
near(d.total, 4500000 + 18150 * 2 + 3 * 48400, 1e-6, 'default: total');
ok(d.days === 365, `default: 365 days from claim to award (got ${d.days})`);
near(d.interest, d.total * 0.075, 1e-6, 'default: one year of simple interest');

// Options and edges.
near(run({ consortium: 'one' }).consortium, 48400, 1e-6, 'consortium once, in total');
near(run({ tax: 60000 }).net, 240000, 1e-9, 'income net of tax');
ok(run({ monthly: 1000, tax: 50000 }).net === 0, 'tax larger than income gives zero, never negative');
near(run({ dedFrac: 0.5 }).multiplicand, 225000, 1e-6, 'deduction chosen by hand');
near(run({ multOverride: 12 }).dependency, 300000 * 12, 1e-6, 'multiplier entered by hand');
ok(run({ age: 75 }).dependency === 0 && run({ age: 75 }).mult === null, 'above 70 with no multiplier entered: no dependency');
ok(run({ deps: 0 }).deps === 1, 'dependants never below one');
ok(run({ dClaim: '2026-01-01', dAward: '2025-01-01' }).interest === 0, 'award before claim: no interest');
ok(run({ dAward: '2024-06-02', dClaim: '2024-06-01' }).days === 1, 'one day of interest');

// The same dates give the same answers in every time zone.
const emit = tz => execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--emit'], { env: { ...process.env, TZ: tz } }).toString().trim();
const zones = ['UTC', 'Asia/Kolkata', 'America/New_York', 'Pacific/Auckland'].map(emit);
ok(zones.every(z => z === zones[0]), `time zones agree: ${zones.join(' | ')}`);
ok(JSON.stringify(JSON.parse(zones[0]).map(x => x[0])) === JSON.stringify([0,0,0,1,1,1,2,2,2,3,3]), `enhancement steps across the boundary dates: ${zones[0]}`);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
