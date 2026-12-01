// The arithmetic of poverty-inequality, checked against values worked outside it.
//
//   node poverty-inequality/tests/core.mjs
//
// Three kinds of check.
//
// 1. The measures, given an exact Lorenz curve. A Pareto distribution has a
//    closed form for its Lorenz curve, its quantiles and every measure the page
//    reports, so the page's numerical integration is compared with formulas
//    written out below, not with its own earlier output.
// 2. The two Lorenz fits of Datt (1998). Decile points generated from a known
//    General Quadratic or Beta curve must give back its parameters.
// 3. PIP. pip-reference.json holds national rows from the World Bank's
//    Poverty and Inequality Platform: decile shares, the mean, and the Gini,
//    median and poverty measures PIP computes from the survey microdata. The
//    page works from the ten shares only, so it cannot match exactly. The
//    tolerances below are what grouping costs, measured on these rows, and the
//    test fails if that cost grows.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8');
const m = html.match(/<script id="core">([\s\S]*?)<\/script>/);
if (!m) { console.error('FAIL: no <script id="core"> in poverty-inequality/index.html'); process.exit(1); }
const mod = { exports: {} };
new Function('module', m[1])(mod);
const P = mod.exports;

let checks = 0; const errors = [];
const ok = (name, cond, detail = '') => { checks++; if (!cond) errors.push(`${name}${detail ? ': ' + detail : ''}`); };
const near = (name, got, want, tol) => ok(name, Math.abs(got - want) <= tol, `got ${got}, want ${want}, tolerance ${tol}`);

// ---- 1. Pareto with minimum xm and shape a: closed forms
// y(p) = xm (1-p)^(-1/a), mean mu = a xm / (a-1), L(p) = 1 - (1-p)^(1-1/a).
const xm = 2, a = 4, mu = a * xm / (a - 1);
const pareto = { L: q => 1 - Math.pow(1 - q, 1 - 1 / a), dL: q => xm * Math.pow(1 - q, -1 / a) / mu };
const Es = k => a / (a - k) * Math.pow((a - 1) / a, k);           // E[(y/mu)^k], k < a
const mld = Math.log(a / (a - 1)) - 1 / a;
const want = {
  gini: 1 / (2 * a - 1),
  theil: 1 / (a - 1) - Math.log(a / (a - 1)),
  mld,
  a05: 1 - Math.pow(Es(0.5), 1 / 0.5),
  a1: 1 - Math.exp(-mld),
  a2: 1 - 1 / Es(-1),
  median: xm * Math.pow(2, 1 / a),
  bottom40: pareto.L(0.4),
  top10: Math.pow(0.1, 1 - 1 / a),
};
const ms = P.measures(pareto, mu);
// The page integrates on a 4,000-point midpoint grid; the heavy upper tail
// is where its error sits, so the tail-weighted measures get a wider band.
near('Pareto: Gini', ms.gini, want.gini, 2e-4);
near('Pareto: Theil T', ms.theil, want.theil, 1e-3);
near('Pareto: mean log deviation', ms.mld, want.mld, 2e-4);
near('Pareto: Atkinson 0.5', ms.a05, want.a05, 2e-4);
near('Pareto: Atkinson 1', ms.a1, want.a1, 2e-4);
near('Pareto: Atkinson 2', ms.a2, want.a2, 2e-4);
near('Pareto: median', ms.median, want.median, 1e-9);
near('Pareto: bottom 40% share', ms.bottom40, want.bottom40, 1e-12);
near('Pareto: top 10% share', ms.top10, want.top10, 1e-12);
near('Pareto: Palma ratio', ms.palma, want.top10 / want.bottom40, 1e-9);
near('Pareto: P90/P10', ms.p90p10, Math.pow(0.1 / 0.9, -1 / a), 1e-9);

for (const z of [2.5, 3, 5]) {
  const r = xm / z;
  const H = 1 - Math.pow(r, a);
  const Ey = mu * (1 - Math.pow(r, a - 1));                                    // E[y; y < z]
  const Ey2 = a * xm * xm / (a - 2) * (1 - Math.pow(r, a - 2));               // E[y^2; y < z]
  const Elny = (Math.log(xm) + 1 / a) - Math.pow(r, a) * (Math.log(z) + 1 / a); // E[ln y; y < z]
  const f = P.fgt(pareto, mu, z);
  near(`Pareto at z = ${z}: headcount`, f.H, H, 1e-9);
  near(`Pareto at z = ${z}: poverty gap`, f.P1, H - Ey / z, 1e-6);
  near(`Pareto at z = ${z}: squared gap`, f.P2, H - 2 * Ey / z + Ey2 / (z * z), 1e-6);
  near(`Pareto at z = ${z}: Watts`, f.W, H * Math.log(z) - Elny, 1e-5);
}
ok('a line below the minimum income gives no poverty', P.headcount(pareto, mu, 1.5) === 0);
ok('a line above every income in range gives a headcount of one', P.headcount({ L: q => q, dL: () => 1 }, 4, 5) === 1);

// Everyone has the same income: no inequality at all.
const flat = { L: q => q, dL: () => 1 };
const fl = P.measures(flat, 4);
near('equal incomes: Gini', fl.gini, 0, 1e-12); near('equal incomes: Theil', fl.theil, 0, 1e-12); near('equal incomes: Atkinson 2', fl.a2, 0, 1e-12);

// ---- 2. Recovering Datt's parameters
const gq = { a: 0.85, b: -1.2, c: 0.45 };
const gqL = q => { const e = -(gq.a + gq.b + gq.c + 1), mm = gq.b * gq.b - 4 * gq.a, n = 2 * gq.b * e - 4 * gq.c; return -0.5 * (gq.b * q + e + Math.sqrt(mm * q * q + n * q + e * e)); };
const deciles = curve => { const L = [0, ...Array.from({ length: 9 }, (_, i) => curve((i + 1) / 10)), 1]; return L.slice(1).map((v, i) => v - L[i]); };
let F = P.fitBest(deciles(gqL));
const g = F.fits.find(x => x.short === 'GQ');
near('GQ: a recovered', g.params.a, gq.a, 1e-8); near('GQ: b recovered', g.params.b, gq.b, 1e-8); near('GQ: c recovered', g.params.c, gq.c, 1e-8);
ok('GQ: the generating curve is chosen', F.best.short === 'GQ', `chose ${F.best.short}`);

const beta = (theta, gamma, delta) => q => q - theta * Math.pow(q, gamma) * Math.pow(1 - q, delta);
F = P.fitBest(deciles(beta(0.6, 1, 0.55)));
let bb = F.fits.find(x => x.short === 'Beta');
near('Beta: theta recovered', bb.params.theta, 0.6, 1e-8); near('Beta: gamma recovered', bb.params.gamma, 1, 1e-8); near('Beta: delta recovered', bb.params.delta, 0.55, 1e-8);
ok('Beta: a valid curve is accepted', bb.valid);
ok('Beta: the generating curve is chosen', F.best.short === 'Beta', `chose ${F.best.short}`);
// With gamma below 1 the slope of the curve goes below zero near p = 0, so
// it is not a Lorenz curve. The page must still recover the parameters, see
// that the curve is invalid, and use the General Quadratic instead.
F = P.fitBest(deciles(beta(0.6, 0.92, 0.55)));
bb = F.fits.find(x => x.short === 'Beta');
near('invalid Beta: gamma recovered', bb.params.gamma, 0.92, 1e-8);
ok('invalid Beta: rejected near p = 0', !bb.valid && bb.first != null && bb.first < 0.01, `valid ${bb.valid}, first ${bb.first}`);
ok('invalid Beta: the valid General Quadratic is used', F.best.short === 'GQ' && F.best.valid);

// The validity rule on its own. With L(0) = 0 a negative slope also takes
// L below zero, so on a real curve the bound check catches it first. A curve
// whose stated slope is negative while L stays positive tests the slope rule.
ok('a negative slope is invalid on its own', P.validate({ L: q => q * q, dL: q => 2 * q - 0.1, theory: true }, [0.5], [0.25]).viol > 0);
ok('a slope that falls is invalid', P.validate({ L: q => q * q, dL: q => q < 0.5 ? 2 * q : 2 * q - 0.5, theory: true }, [0.5], [0.25]).viol > 0);
ok('a curve that fails the theoretical conditions is invalid', !P.validate({ L: q => q * q, dL: q => 2 * q, theory: false }, [0.5], [0.25]).valid);
ok('the parabola L = p^2 is a valid Lorenz curve', P.validate({ L: q => q * q, dL: q => 2 * q, theory: true }, [0.5], [0.25]).valid);

// ---- 3. Against PIP's microdata
const ref = JSON.parse(fs.readFileSync(path.join(here, 'pip-reference.json'), 'utf8'));
ok('the PIP reference holds rows', ref.rows.length >= 10);
const seen = new Set();
for (const r of ref.rows) {
  const id = `${r.country_code} ${r.reporting_year} at $${r.poverty_line}`;
  const shares = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(k => r['decile' + k]);
  const fit = P.fitBest(shares);
  const s = P.measures(fit.best, r.mean);
  const f = P.fgt(fit.best, r.mean, r.poverty_line);
  if (!seen.has(r.country_code + r.reporting_year)) {
    seen.add(r.country_code + r.reporting_year);
    near(`${id}: Gini within 0.005 of PIP`, s.gini, r.gini, 0.005);
    ok(`${id}: median within 2% of PIP`, Math.abs(s.median / r.median - 1) <= 0.02, `got ${s.median}, PIP ${r.median}`);
  }
  if (r.headcount >= 0.15 && r.headcount <= 0.85) {
    near(`${id}: headcount within 2.5 points of PIP`, f.H, r.headcount, 0.025);
    near(`${id}: poverty gap within 1 point of PIP`, f.P1, r.poverty_gap, 0.01);
  }
  // Where PIP puts the line in the poorest tenth, the page must say so.
  if (r.headcount < 0.1) ok(`${id}: a line in the poorest tenth is flagged`, P.inTail(f.H), `page headcount ${f.H}`);
}

// The warning on the page quotes Bangladesh in 2022 at $3.00. Hold the page's
// own figures to what it says.
{ const r = ref.rows.find(x => x.country_code === 'BGD' && x.reporting_year === 2022 && x.poverty_line === 3);
  const fit = P.fitBest([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(k => r['decile' + k])), f = P.fgt(fit.best, r.mean, 3);
  ok('the warning quotes the Bangladesh headcount', (100 * f.H).toFixed(1) === '6.1' && (100 * r.headcount).toFixed(1) === '5.9', `${f.H} and ${r.headcount}`);
  ok('the warning quotes the Bangladesh poverty gap', (100 * f.P1).toFixed(2) === '0.56' && (100 * r.poverty_gap).toFixed(2) === '0.97', `${f.P1} and ${r.poverty_gap}`);
  ok('the warning says the squared gap is under a third of PIP\'s', f.P2 < r.poverty_severity / 3, `${f.P2} and ${r.poverty_severity}`);
  ok('the warning text carries those figures', /6\.1%[^<]*5\.9%[^<]*0\.56%[^<]*0\.97%/.test(html)); }

if (errors.length) { console.error(`FAIL: ${errors.length} of ${checks} checks on poverty-inequality`); errors.forEach(e => console.error('  - ' + e)); process.exit(1); }
console.log(`OK: ${checks} checks on poverty-inequality.`);
