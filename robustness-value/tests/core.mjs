// The arithmetic of robustness-value, checked against values worked outside it.
//
//   node robustness-value/tests/core.mjs
//
// The Darfur numbers are the ones Cinelli and Hazlett (2020) print: a
// robustness value of 13.9%, 7.6% at the 5% level, and a partial R2 of 2.2%.
// The longer decimals were computed in Python with scipy's t quantile, from
// the formulas in the paper, in a separate implementation. The adjusted
// estimate for a confounder as strong as "female" is the paper's 0.0752.
//
// The India example, a regression across NFHS-6 state averages, is refitted
// here from data/nfhs6-states.csv and held to statsmodels and PySensemakr.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8');
const m = html.match(/<script id="core">([\s\S]*?)<\/script>/);
if (!m) { console.error('FAIL: no <script id="core"> in robustness-value/index.html'); process.exit(1); }
const mod = { exports: {} };
new Function('module', m[1])(mod);
const X = mod.exports;

let checks = 0; const errors = [];
const ok = (name, cond, detail = '') => { checks++; if (!cond) errors.push(`${name}${detail ? ': ' + detail : ''}`); };
const near = (name, got, want, tol = 1e-9) => ok(name, got != null && Math.abs(got - want) <= tol, `got ${got}, want ${want}`);

const est = 0.09731582, se = 0.02325654, df = 783, t = est / se;
// ---- Student's t against scipy
near('t critical, 5%, 5 df', X.tCrit(0.05, 5), 2.5705818356363146, 1e-9);
near('t critical, 1%, 30 df', X.tCrit(0.01, 30), 2.7499956535672254, 1e-9);
near('t critical, 10%, 2 df', X.tCrit(0.10, 2), 2.9199855803537242, 1e-9);
near('t critical, 5%, 1000 df', X.tCrit(0.05, 1000), 1.9623390808264083, 1e-9);
near('t critical, 5%, 782 df', X.tCrit(0.05, 782), 1.9630022003282486, 1e-9);
near('two-sided p of t = 2.1 on 17 df', X.tTwoSided(2.1, 17), 0.05095984722913399, 1e-12);
// ---- Darfur
const s = X.summary(est, se, df, 1, 0.05);
near('Darfur: t', s.t, 4.184449621482817, 1e-12);
near('Darfur: partial R2', s.r2yd, 0.02187308962581913, 1e-14);
near('Darfur: robustness value', s.rv, 0.13877634274242298, 1e-14);
near('Darfur: robustness value at 5%', s.rva, 0.07625795356024134, 1e-10);
ok('Darfur: the paper prints 13.9%, 7.6% and 2.2%', (s.rv * 100).toFixed(1) === '13.9' && (s.rva * 100).toFixed(1) === '7.6' && (s.r2yd * 100).toFixed(1) === '2.2');
// Half of the estimate needs a weaker confounder.
near('Darfur: q = 0.5', X.rv(t, df, 0.5, 1), 0.07202696977532051, 1e-14);
near('Darfur: q = 0.5 at 5%', X.rv(t, df, 0.5, 0.05), 0.004562754351932203, 1e-10);
// The sign of the estimate does not matter.
near('a negative estimate has the same value', X.rv(-t, df, 1, 1), s.rv, 1e-15);
// An estimate that is not significant has a robustness value of zero at alpha.
ok('insignificant: zero at alpha', X.rv(1.5, 100, 1, 0.05) === 0);
ok('insignificant: positive for the point estimate', X.rv(1.5, 100, 1, 1) > 0);
// A very precise estimate, where the bound on the treatment side alone binds.
near('extreme: the second branch', X.rv(400, 50, 1, 0.05), 0.9996618506166206, 1e-12);
// ---- a confounder of given strength: the paper's row for 1x female
const a = X.adjust(est, se, df, 0.0091648, 0.1246391, 0.05);
near('adjusted estimate', a.est, 0.07521980690092721, 1e-12);
near('adjusted standard error', a.se, 0.021873358246533414, 1e-14);
near('adjusted t', a.t, 3.438877837281725, 1e-10);
ok('adjusted estimate is the 0.0752 the paper prints', a.est.toFixed(4) === '0.0752' && a.se.toFixed(4) === '0.0219');
near('interval is estimate plus and minus t critical times se', a.hi - a.lo, 2 * 1.9630022003282486 * a.se, 1e-9);
// A negative estimate is pulled toward zero from below.
near('negative estimate shrinks toward zero', X.adjust(-est, se, df, 0.0091648, 0.1246391).est, -0.07521980690092721, 1e-12);
ok('no confounder, no bias', X.adjust(est, se, df, 0, 0).bias === 0);
ok('a strength of one with the treatment is refused', X.adjust(est, se, df, 1, 0.1) === null);
// ---- bounds from a covariate, against a second implementation in Python
let b = X.bound(0.02, 0.1, 2, 3);
near('bound with the treatment', b.r2dz, 0.04081632653061225, 1e-15);
near('bound with the outcome', b.r2yz, 0.344945053355966, 1e-13);
b = X.bound(0.0090815, 0.109032, 1, 1);
ok('female, once as strong: the paper prints 0.9% and 12.5%', (b.r2dz * 100).toFixed(1) === '0.9' && (b.r2yz * 100).toFixed(1) === '12.5');
ok('a bound above one is capped', X.bound(0.3, 0.6, 1, 3).capped === true && X.bound(0.3, 0.6, 1, 3).r2yz === 1);
ok('an impossible comparison is refused', !!X.bound(0.6, 0.1, 2, 1).error);
near('partial R2 from t', X.partialR2(2, 96), 0.04, 1e-15);

// ---- India: NFHS-6 state averages
// Refit the regressions from data/nfhs6-states.csv here, with a small least
// squares written for the test, and hold them to statsmodels and PySensemakr
// (nfhs6-reference.json). Then hold the page's example to the fit.
const R = JSON.parse(fs.readFileSync(path.join(here, 'nfhs6-reference.json'), 'utf8'));
const lines = fs.readFileSync(path.join(here, '..', 'data', 'nfhs6-states.csv'), 'utf8').trim().split('\n');
const head = lines[0].split(','), rows = lines.slice(1).map(l => l.split(','));
const col = n => rows.map(r => +r[head.indexOf(n)]);
ok('34 states and union territories, none missing', rows.length === 34 && rows.every(r => r.length === 5 && r.slice(1).every(v => v !== '' && isFinite(+v))));
function ols(y, Xs) {
  const n = y.length, k = Xs.length + 1, X = y.map((_, i) => [1, ...Xs.map(x => x[i])]);
  const A = Array.from({ length: k }, (_, a) => Array.from({ length: k }, (_, b) => X.reduce((s, r) => s + r[a] * r[b], 0)));
  const inv = A.map((r, i) => [...r, ...r.map((_, j) => +(i === j))]);
  for (let c = 0; c < k; c++) { let p = c; for (let r = c + 1; r < k; r++) if (Math.abs(inv[r][c]) > Math.abs(inv[p][c])) p = r; [inv[c], inv[p]] = [inv[p], inv[c]];
    const d = inv[c][c]; inv[c] = inv[c].map(v => v / d); for (let r = 0; r < k; r++) if (r !== c) { const f = inv[r][c]; inv[r] = inv[r].map((v, j) => v - f * inv[c][j]); } }
  const Ai = inv.map(r => r.slice(k)), Xy = Array.from({ length: k }, (_, a) => X.reduce((s, r, i) => s + r[a] * y[i], 0));
  const b = Ai.map(r => r.reduce((s, v, j) => s + v * Xy[j], 0));
  const e = y.map((v, i) => v - X[i].reduce((s, x, j) => s + x * b[j], 0)), df = n - k, s2 = e.reduce((s, v) => s + v * v, 0) / df;
  const se = Ai.map((r, j) => Math.sqrt(s2 * r[j])); return { b, se, t: b.map((v, j) => v / se[j]), df };
}
const Y = col('stunted'), D = col('women_10yrs_school'), W = col('improved_water'), C = col('mpce_rural').map(Math.log);
const main = ols(Y, [D, W]), side = ols(D, [W]), long = ols(Y, [D, W, C]), dLong = ols(D, [W, C]);
near('India: estimate against statsmodels', main.b[1], R.est, 1e-10);
near('India: standard error against statsmodels', main.se[1], R.se, 1e-10);
ok('India: 31 residual degrees of freedom', main.df === R.df && main.df === 31);
near('India: water in the main regression', main.t[2], R.tY, 1e-9);
near('India: water in the regression of schooling', side.t[1], R.tD, 1e-9);
const E = X.EXAMPLES.india;
near('India: the page\'s coefficient is the fit, to 8 digits', E.est, R.est, 5e-9);
near('India: the page\'s standard error is the fit, to 8 digits', E.se, R.se, 5e-9);
ok('India: the page\'s degrees of freedom', E.df === R.df && E.dfD === R.dfD);
near('India: the page\'s t for water, treatment side', E.tD, R.tD, 5e-5);
near('India: the page\'s t for water, outcome side', E.tY, R.tY, 5e-5);
const si = X.summary(R.est, R.se, R.df, 1, 0.05);
near('India: partial R2 against PySensemakr', si.r2yd, R.r2yd, 1e-12);
near('India: robustness value against the closed form', si.rv, R.rv, 1e-12);
near('India: robustness value at 5% against PySensemakr', si.rva, R.rva, 1e-9);
for (const k of [1, 2, 3]) {
  const rb = R.bounds[k], bb = X.bound(X.partialR2(R.tD, R.dfD), X.partialR2(R.tY, R.df), k, k), aa = X.adjust(R.est, R.se, R.df, bb.r2dz, bb.r2yz, 0.05);
  near(`India, ${k}x water: bound with the treatment`, bb.r2dz, rb.r2dz, 1e-12);
  near(`India, ${k}x water: bound with the outcome`, bb.r2yz, rb.r2yz, 1e-12);
  near(`India, ${k}x water: adjusted estimate`, aa.est, rb.est, 1e-10);
  near(`India, ${k}x water: adjusted standard error`, aa.se, rb.se, 1e-10);
  near(`India, ${k}x water: adjusted t`, aa.t, rb.t, 1e-8);
}
// What the page says on screen, from the page's own rounded inputs.
const sp = X.summary(E.est, E.se, E.df, 1, 0.05), bp = X.bound(X.partialR2(E.tD, E.dfD), X.partialR2(E.tY, E.df), 1, 1);
ok('India: the page shows 45.6% and 21.7%', (sp.rv * 100).toFixed(1) === '45.6' && (sp.rva * 100).toFixed(1) === '21.7', `${sp.rv} ${sp.rva}`);
ok('India: the note says water explains 5.4% and 4.2%', html.includes('explains 5.4% of the variation in schooling and 4.2%') && (X.partialR2(E.tD, E.dfD) * 100).toFixed(1) === '5.4' && (X.partialR2(E.tY, E.df) * 100).toFixed(1) === '4.2');
ok('India: a confounder as strong as water leaves the estimate significant', Math.abs(X.adjust(E.est, E.se, E.df, bp.r2dz, bp.r2yz).t) > X.tCrit(0.05, E.df - 1));
// Consumption, the left-out variable. With one omitted variable the bias
// formula is exact, so a confounder of consumption's two strengths must give
// the long regression's estimate and standard error.
near('India: long regression against statsmodels', long.b[1], R.consumption.est, 1e-10);
near('India: long regression standard error against statsmodels', long.se[1], R.consumption.se, 1e-10);
const r2dzC = X.partialR2(dLong.t[2], dLong.df), r2yzC = X.partialR2(long.t[3], long.df);
near('India: consumption\'s strength with schooling', r2dzC, R.consumption.r2dz, 1e-12);
near('India: consumption\'s strength with stunting', r2yzC, R.consumption.r2yz, 1e-12);
const ac = X.adjust(R.est, R.se, R.df, r2dzC, r2yzC);
near('India: the bias formula gives the long estimate', ac.est, long.b[1], 1e-10);
near('India: and the long standard error', ac.se, long.se[1], 1e-10);
ok('India: the note quotes consumption as printed', html.includes('50.3%') && html.includes('13.8%') && html.includes('\\u22120.084') && html.includes('\\u22121.02')
  && (r2dzC * 100).toFixed(1) === '50.3' && (r2yzC * 100).toFixed(1) === '13.8' && long.b[1].toFixed(3) === '-0.084' && long.t[1].toFixed(2) === '-1.02');
ok('India: "more than nine times" as strong with schooling', html.includes('more than nine times') && r2dzC / X.partialR2(E.tD, E.dfD) > 9 && r2dzC / X.partialR2(E.tD, E.dfD) < 10);
ok('the page opens on India', /\nloadEx\('india'\);/.test(html));
ok('Darfur stays the second example', X.EXAMPLES.darfur.est === est && X.EXAMPLES.darfur.se === se && X.EXAMPLES.darfur.df === df);

if (errors.length) { console.error(`FAIL: ${errors.length} of ${checks} checks`); for (const e of errors) console.error('  ' + e); process.exit(1); }
console.log(`OK: ${checks} checks on robustness-value.`);
