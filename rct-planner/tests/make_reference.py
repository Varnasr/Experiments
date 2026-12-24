"""Reference values for rct-planner/tests/core.mjs.

    python rct-planner/tests/make_reference.py   # needs statsmodels and scipy

Individual randomisation: statsmodels' TTestIndPower, which solves the
two-sample t-test with the noncentral t. The page's MDE is the closed form
(t_{1-a/2} + t_{power}) x sqrt(1/(P(1-P))) x sqrt(sigma^2 (1-R^2) / n) of
Bloom (1995) and Duflo, Glennerster and Kremer (2007, eq. 11); for a
balanced design with no covariates statsmodels' effect size is the same
quantity in SD units. Clustered designs have no statsmodels routine, so
they are computed here from the same formula with scipy's t distribution
and the design effect 1 + (m - 1) ICC, written separately from the page.
"""
import json, math
from scipy import stats
from statsmodels.stats.power import TTestIndPower

P = TTestIndPower()
out = {"ind": [], "clu": [], "bin": [], "power": []}

for N, alpha, power in [(50, .05, .8), (128, .05, .8), (200, .05, .9), (1000, .01, .8), (400, .10, .8)]:
    d = P.solve_power(nobs1=N / 2, alpha=alpha, power=power, ratio=1)
    out["ind"].append({"N": N, "alpha": alpha, "power": power, "mde": d})

for N, eff in [(50, .5), (128, .5), (200, .3), (64, .8)]:
    out["power"].append({"N": N, "effect": eff, "power": P.power(eff, N / 2, .05, ratio=1)})

def clu_mde(J, m, icc, P_, alpha, power, sigma2=1.0, r2=0.0):
    df = max(J - 2, 1)
    ta, tb = stats.t.ppf(1 - alpha / 2, df), stats.t.ppf(power, df)
    deff = 1 + (m - 1) * icc
    return (ta + tb) * math.sqrt(1 / (P_ * (1 - P_))) * math.sqrt(sigma2 * (1 - r2) * deff / (J * m))

for J, m, icc, P_ in [(10, 20, .05, .5), (40, 20, .05, .5), (60, 15, .1, .4), (30, 30, .2, .5)]:
    out["clu"].append({"J": J, "m": m, "icc": icc, "P": P_, "mde": clu_mde(J, m, icc, P_, .05, .8)})

# Binary outcome, control proportion p0: sigma^2 = p0(1-p0), with an R^2 of 0.2.
for N, p0 in [(400, .3), (1000, .1)]:
    df = N - 2
    s2 = p0 * (1 - p0)
    v = (stats.t.ppf(.975, df) + stats.t.ppf(.8, df)) * math.sqrt(4 * s2 * .8 / N)
    out["bin"].append({"N": N, "p0": p0, "r2": .2, "mde": v})

json.dump(out, open(__file__.replace("make_reference.py", "reference.json"), "w"), indent=1)
print(json.dumps(out, indent=1))
