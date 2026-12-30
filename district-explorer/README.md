# IYC District Explorer

District figures on health, education, women and children for the 75 districts
of Uttar Pradesh and the 22 districts of Punjab, set against the state and
India. An example made for the Indian Youth Congress.

## What it shows

- 93 indicators from the NFHS-6 (2023-24) district fact sheets, with the
  2019-21 value the same sheet prints.
- 26 indicators that the NFHS-6 district sheets no longer print, anaemia,
  sanitation, cooking fuel and sex ratio among them, from NFHS-5 (2019-21).
- 9 indicators printed for states and India only, such as women's paid work and
  spousal violence.

## Sources

| Figures | Source |
| --- | --- |
| Uttar Pradesh districts, NFHS-6 and NFHS-5 | IIPS district compendiums, read from a public copy at github.com/Harshmalik017/NFHS |
| Punjab districts, NFHS-6 | github.com/nabinpatra007/nfhs6-district-data-india (N. K. Patra), parsed from the IIPS fact sheets |
| Punjab districts, NFHS-5 only indicators | github.com/sthejas87/nfhs5DistrictAmenityAnalysis |
| India and states, NFHS-6 | [IIPS India and State/UT fact sheets](https://www.nfhsiips.in/nfhsuser/release-details.php) |
| India and states, NFHS-5 only indicators | github.com/pratapvardhan/NFHS-5 |

## Limits

- Punjab's NFHS-6 district figures have not been checked against the official
  Punjab compendium. 30 of them, from 12 districts, match newspaper reports.
- No change since 2019-21 is shown for rotavirus vaccination or hygienic
  menstrual protection: the two rounds do not measure the same thing.
- The district fact sheets give no confidence intervals. The page marks a gap
  only at 5 percentage points or more, and never for a small-sample figure.
- NFHS-6 results are provisional.
- No district rankings are published.

## Rebuilding

```bash
python3 district-explorer/tools/build.py   # data.js from data/*.csv
node district-explorer/tests/core.mjs
```

`tools/assemble.py` rebuilds the CSV files from the sources; its docstring
lists the inputs.
