// The arithmetic of cost-benefit, checked against values worked outside it.
//
//   node cost-benefit/tests/core.mjs
//
// The page's example programme is rebuilt in Python from the same item
// definitions and discounted with numpy-financial (tests/make_reference.py):
// the yearly flows, the present values, NPV, the benefit-cost ratio, the IRR,
// the discounted payback year and the cost per outcome. An annuity and a
// two-root cash flow are worked by hand, and the triangular draws used by the
// Monte Carlo are checked against the distribution's own mean and median.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8');
const m = html.match(/<script id="core">([\s\S]*?)<\/script>/);
if (!m) { console.error('FAIL: no <script id="core"> in cost-benefit/index.html'); process.exit(1); }
const mod = { exports: {} };
new Function('module', m[1])(mod);
const C = mod.exports;
const ref = JSON.parse(fs.readFileSync(path.join(here, 'reference.json'), 'utf8'));

let checks = 0; const errors = [];
const ok = (name, cond, detail = '') => { checks++; if (!cond) errors.push(`${name}${detail ? ': ' + detail : ''}`); };
const near = (name, got, want, tol = 1e-9) => ok(name, Math.abs(got - want) <= tol, `got ${got}, want ${want}`);
const vec = (name, got, want, tol = 1e-9) => want.forEach((w, i) => near(`${name} [year ${i}]`, got[i], w, tol));

// ---- the example programme, against numpy-financial
{
  const f = C.flowsFor({ T: ref.T, items: ref.items }, null);
  vec('costs', f.cost, ref.cost); vec('benefits', f.ben, ref.ben); vec('outcomes', f.out, ref.out);
  const k = C.metrics(f, ref.r);
  near('PV of costs', k.pc, ref.pc); near('PV of benefits', k.pb, ref.pb); near('NPV', k.npv, ref.npv);
  near('benefit-cost ratio', k.bcr, ref.bcr); near('IRR', k.irr, ref.irr, 1e-9);
  ok('discounted payback year', k.payback === ref.payback, `got ${k.payback}, want ${ref.payback}`);
  near('cost per outcome, undiscounted outcomes', k.cpo, ref.cpo); near('cost per outcome, discounted outcomes', k.cpoD, ref.cpoD);
  near('NPV at the IRR is zero', C.metrics(f, k.irr).npv, 0, 1e-6);
}

// ---- by hand
{
  // 100 now, repaid by 30 a year for five years: NPV at 10% is
  // -100 + 30 (1 - 1.1^-5) / 0.1.
  const f = { cost: [100, 0, 0, 0, 0, 0], ben: [0, 30, 30, 30, 30, 30], out: [0, 0, 0, 0, 0, 0] };
  const k = C.metrics(f, 0.10);
  near('annuity: NPV by the closed form', k.npv, -100 + 30 * (1 - Math.pow(1.1, -5)) / 0.1, 1e-9);
  near('annuity: NPV against numpy-financial', k.npv, ref.annuity.npv10, 1e-9);
  near('annuity: IRR against numpy-financial', k.irr, ref.annuity.irr, 1e-9);
  ok('annuity: one change of sign', k.signChanges === 1);
  // Discounted, the first four repayments come to 95.10, so it pays back in year 5.
  ok('annuity: pays back in year 5 at 10%', k.payback === 5, `got ${k.payback}`);
  ok('annuity: no outcomes means no cost per outcome', Number.isNaN(k.cpo));
  // At a rate of zero, discounting does nothing.
  near('rate zero: NPV is the plain sum', C.metrics(f, 0).npv, 50, 1e-12);
  // -100, +230, -132 has IRRs of 10% and 20%. The page reports no single IRR
  // for it and says the flows change sign twice; it must not report one root
  // as though it were the answer.
  const g = { cost: [100, 0, 132], ben: [0, 230, 0], out: [0, 0, 0] }, h = C.metrics(g, 0.15);
  near('two roots: 10% is a root', C.pv([-100, 230, -132], 0.1), 0, 1e-9); near('two roots: 20% is a root', C.pv([-100, 230, -132], 0.2), 0, 1e-9);
  ok('two roots: the sign changes are counted', h.signChanges === 2);
  ok('two roots: no single IRR is reported', h.irr === null, `got ${h.irr}`);
  // All benefits, no costs: no IRR and no ratio.
  const z = C.metrics({ cost: [0, 0], ben: [5, 5], out: [0, 0] }, 0.1);
  ok('no costs: no IRR', z.irr === null); ok('no costs: no ratio', Number.isNaN(z.bcr));
}

// ---- flows: windows and growth
{
  const f = C.flowsFor({ T: 5, items: [{ kind: 'ben', amt: 10, y0: 2, y1: 8, g: 0.1 }, { kind: 'cost', amt: 4, y0: -3, y1: 1, g: 0 }] }, null);
  vec('a stream starting in year 2 grows from its own first year', f.ben, [0, 0, 10, 11, 12.100000000000001]);
  vec('a stream is cut to the horizon at both ends', f.cost, [4, 4, 0, 0, 0]);
  const d = C.flowsFor({ T: 3, items: [{ kind: 'cost', amt: 1, lo: 0, hi: 2, y0: 0, y1: 2, g: 0 }] }, () => 7);
  vec('a draw replaces the amount', d.cost, [7, 7, 7]);
}

// ---- the triangular draws
{
  let s = 1; const rng = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const N = 200000, xs = []; for (let i = 0; i < N; i++) xs.push(C.tri(rng, 40, 95, 150));
  const mean = xs.reduce((a, b) => a + b, 0) / N; xs.sort((a, b) => a - b);
  near('triangular mean is (lo + mode + hi) / 3', mean, (40 + 95 + 150) / 3, 0.3);
  // Mode 95 is at or below the midpoint 95, so the median is hi - sqrt((hi-lo)(hi-mode)/2).
  near('triangular median', xs[N / 2], 150 - Math.sqrt(110 * 55 / 2), 0.4);
  // An asymmetric range, so that the branch at the mode matters.
  const ys = []; for (let i = 0; i < N; i++) ys.push(C.tri(rng, 0, 10, 100)); ys.sort((a, b) => a - b);
  near('skewed triangular mean', ys.reduce((a, b) => a + b, 0) / N, 110 / 3, 0.3);
  near('skewed triangular median', ys[N / 2], 100 - Math.sqrt(100 * 90 / 2), 0.4);
  near('skewed triangular: share below the mode is (mode - lo) / (hi - lo)', ys.findIndex(v => v > 10) / N, 0.1, 0.004);
  ok('triangular draws stay inside the range', xs[0] >= 40 && xs[N - 1] <= 150);
  ok('a range of zero returns the mode', C.tri(rng, 5, 5, 5) === 5);
}

console.log(errors.length ? errors.map(e => 'FAIL: ' + e).join('\n') : `PASS: ${checks} checks`);
process.exit(errors.length ? 1 : 0);
