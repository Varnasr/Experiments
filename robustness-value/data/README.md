# The India example

`nfhs6-states.csv` holds one row for each of the 34 states and union territories
that have all four figures:

| column | what it is | source |
|---|---|---|
| `stunted` | children under five who are stunted, % | NFHS-6 (2023-24) state fact sheets |
| `women_10yrs_school` | women aged 15 to 49 with ten or more years of schooling, % | NFHS-6 (2023-24) |
| `improved_water` | population in households with an improved drinking-water source, % | NFHS-6 (2023-24) |
| `mpce_rural` | rural monthly consumption per person, rupees, without imputation | HCES 2023-24 (MoSPI) |

The rows were copied from `data/interactive-data.json` in Varnasr/how-india-lives
at commit 618c11c, where the NFHS-6 figures were read from the compendium of
May 2026 (retrieved 19 October 2026) and the consumption figures from MoSPI's
API (retrieved 23 September 2026). That repository's `CLAUDE.md` records how
the NFHS-6 sheets were read and checked; 13 of the compendium's 36 sheets were
read by OCR. NFHS-6 is provisional.

The page's example is the ordinary least squares regression

    stunted ~ women_10yrs_school + improved_water

with 31 residual degrees of freedom. `mpce_rural` is not in it: it is the
variable left out, entered as its logarithm when the page says what adding it
does. `tests/core.mjs` refits both regressions from this file and checks them
against statsmodels and PySensemakr.

These are state averages. A regression on them describes states and says
nothing about individual mothers and children.
