# Regression Discontinuity

Live at **https://idealogworks.foo/regression-discontinuity/**

The jump in an outcome at a threshold, estimated the way the rdrobust package
estimates it, in the browser.

## What it computes

- The MSE-optimal common bandwidth h (rdrobust's `mserd`) and the bias
  bandwidth b, by the three-step pilot procedure with its regularisation term,
  on a standardised running variable and outcome.
- The conventional estimate: the difference between two local linear
  intercepts with a triangular kernel at bandwidth h.
- The bias-corrected estimate, from a local quadratic fit at bandwidth b.
- Conventional and robust standard errors from nearest-neighbour residuals
  with three matches, and z, p and 95% intervals for all three rows.
- Estimates at 0.5 to 2 times h, binned means for a plot, and counts near the
  cutoff.

Where at least a fifth of the observations on a side share a value with
another, the pilot bandwidths are widened to cover ten distinct values, as
rdrobust's `masspoints = "adjust"` does.

## Licence

The arithmetic in `index.html` (`<script id="core">`) is a port of part of
rdrobust 2.1.1 (Python) by Sebastian Calonico, Matias D. Cattaneo, Max H.
Farrell and Rocio Titiunik, https://github.com/rdpackages/rdrobust, which is
licensed GPL-3.0. Everything in this directory is therefore licensed GPL-3.0;
see `LICENSE`. The rest of the Experiments repository remains MIT.

`lok-sabha-2019-2024.csv`, the default example, is built by
`tools/build_lok_sabha.py` from the Election Commission of India's statistical
report 33 (Constituency Wise Detailed Result) for 2019 and for 2024. The
script's docstring says where each input comes from, pins the 2019 file by
SHA-256 and lists every seat and party left out and why: Assam and Jammu and
Kashmir (redrawn), Surat (unopposed in 2024), parties that split or merged,
and independents. 982 rows from 509 seats. The rdrobust estimate of the jump
in the chance of holding the seat is -0.02 (robust 95% interval -0.22 to
0.18): no sign of a party incumbency advantage in this pair of elections.

`senate.csv` is the US Senate elections data distributed with rdrobust
(`rdrobust_RDsenate.csv`), from Cattaneo, Frandsen and Titiunik (2015), cut to
the state, year, margin and vote columns and the rows where margin and vote
are both present.

## Tests

```
node regression-discontinuity/tests/core.mjs
```

compares the page with `tests/rdrobust-reference.json`, which holds what
rdrobust 2.1.1 returns on seven data sets, with the selected bandwidths and
with three pairs of bandwidths given. Everything agrees to 1e-8. The fixtures
other than the Senate data were drawn with numpy and are described in the test.

## Where the page stops

Sharp designs only. Fuzzy and kink designs, covariates, clusters, weights,
other kernels, other polynomial orders and the other bandwidth selectors are
not ported. The density chart is not the Cattaneo, Jansson and Ma test.
