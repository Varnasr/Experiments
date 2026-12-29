// The power arithmetic of rct-planner, checked against values worked outside it.
//
//   node rct-planner/tests/core.mjs
//
// Individual randomisation is compared with statsmodels' TTestIndPower, which
// solves the two-sample t-test with the noncentral t. The page uses the closed
// form of Bloom (1995) and Duflo, Glennerster and Kremer (2007), which takes
// central t quantiles, so its MDE sits within 0.03% of statsmodels' at 50
// units and closer above, and its power, a shifted central t, reads up to
// 0.006 low at small samples. Those two tolerances are the only loose ones in
// this file. Clustered and binary designs have no statsmodels routine; they
// are compared with the same formula written separately in Python with scipy
// (tests/make_reference.py), to 1e-6.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8');
const m = html.match(/<script id="core">([\s\S]*?)<\/script>/);
if (!m) { console.error('FAIL: no <script id="core"> in rct-planner/index.html'); process.exit(1); }
const mod = { exports: {} };
new Function('module', m[1])(mod);
const R = mod.exports;
const ref = JSON.parse(fs.readFileSync(path.join(here, 'reference.json'), 'utf8'));

let checks = 0; const errors = [];
const ok = (name, cond, detail = '') => { checks++; if (!cond) errors.push(`${name}${detail ? ': ' + detail : ''}`); };
const near = (name, got, want, tol) => ok(name, Math.abs(got - want) <= tol, `got ${got}, want ${want}`);
const rel = (name, got, want, tol) => ok(name, Math.abs(got / want - 1) <= tol, `got ${got}, want ${want}`);

const base = { type: 'cont', sd: 1, p0: .5, r2: 0, design: 'ind', P: .5, alpha: .05, power: .8, nout: 1, m: 20, icc: .05, sigma2: 1 };

// ---- distributions, against scipy
near('t quantile, 0.975 on 10 df', R.tInv(.975, 10), 2.228138851986274, 1e-9);
near('t quantile, 0.8 on 30 df', R.tInv(.8, 30), 0.8537672614712979, 1e-9);
near('t cdf, 2 on 5 df', R.tCdf(2, 5), 0.9490302605850708, 1e-9);
near('normal cdf at 1.96', R.normCdf(1.959963984540054), 0.975, 2e-7);

// ---- individual randomisation, against statsmodels
for (const r of ref.ind) rel(`MDE, N ${r.N}, alpha ${r.alpha}, power ${r.power}`, R.mde({ ...base, alpha: r.alpha, power: r.power }, r.N, null), r.mde, 3e-4);
for (const r of ref.power) near(`power, N ${r.N}, effect ${r.effect}`, R.powerFor(base, r.effect, r.N, null), r.power, 0.006);

// ---- clustered and binary designs, against the formula written in Python
for (const r of ref.clu) near(`MDE, ${r.J} clusters of ${r.m}, ICC ${r.icc}, P ${r.P}`, R.mde({ ...base, design: 'clu', m: r.m, icc: r.icc, P: r.P }, null, r.J), r.mde, 1e-6);
for (const r of ref.bin) near(`MDE, binary, N ${r.N}, p0 ${r.p0}`, R.mde({ ...base, type: 'bin', p0: r.p0, r2: r.r2, sigma2: r.p0 * (1 - r.p0) }, r.N, null), r.mde, 1e-6);

// ---- the sample size the page asks for
// The factor of two that a per-arm formula drops: d = 0.5 at 80% power needs
// 63.77 per arm in statsmodels, so 128 enrolled in all, not 64.
{
  const n = R.needUnits(base, 0.5, 1, 1);
  ok('d = 0.5 at 80% power needs 128 units in all', n === 128, `got ${n}`);
  ok('one unit fewer does not reach it', R.mde(base, n - 1, null) > 0.5);
  const a = R.needUnits(base, 0.5, 1, 0.8);
  ok('20% attrition raises enrolment to cover it', Math.floor(a * 0.8) >= 128 && Math.floor((a - 1) * 0.8) < 128, `got ${a}`);
  const c = R.needUnits(base, 0.5, 0.5, 1);
  ok('take-up gap of a half needs about four times the sample', c >= 4 * 124 && c <= 4 * 132, `got ${c}`);
  const J = R.needClusters({ ...base, design: 'clu' }, 0.3, 1);
  ok('clusters: the search returns the smallest J that reaches the target', R.mde({ ...base, design: 'clu' }, null, J) <= 0.3 && R.mde({ ...base, design: 'clu' }, null, J - 1) > 0.3, `got ${J}`);
}

// ---- properties
ok('testing three outcomes raises the MDE (Bonferroni)', R.mde({ ...base, nout: 3 }, 200, null) > R.mde(base, 200, null));
near('Bonferroni over three outcomes is alpha / 3', R.mde({ ...base, nout: 3 }, 200, null), R.mde({ ...base, alpha: .05 / 3 }, 200, null), 1e-12);
near('an R-squared of 0.36 cuts the MDE by a fifth', R.mde({ ...base, r2: .36 }, 200, null) / R.mde(base, 200, null), 0.8, 1e-12);
near('an ICC of zero makes a cluster design equal to individual randomisation of J x m with J - 2 df', R.mde({ ...base, design: 'clu', icc: 0 }, null, 30), R.mde(base, 600, null) * (R.tInv(.975, 28) + R.tInv(.8, 28)) / (R.tInv(.975, 598) + R.tInv(.8, 598)), 1e-9);
near('power at the MDE is the target power', R.powerFor(base, R.mde(base, 300, null), 300, null), 0.8, 0.002);
ok('an unbalanced split costs power', R.mde({ ...base, P: .3 }, 200, null) > R.mde(base, 200, null));

console.log(errors.length ? errors.map(e => 'FAIL: ' + e).join('\n') : `PASS: ${checks} checks`);
process.exit(errors.length ? 1 : 0);
