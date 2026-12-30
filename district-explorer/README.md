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

## Views

- One district: a map of the state coloured by each district's gap to the state,
  six headline measures, the largest gaps, and every measure as a dot against
  the state and India, or against the district's own 2019-21 figure.
- All districts: the same map beside one bar per district.
- State only: the figures the survey prints for states and not districts.

## Map and logo

`map.js` holds district outlines from OpenStreetMap (© OpenStreetMap
contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)), taken
from the vardhan-maps npm package 0.21.0 and simplified. The simplified outlines
are offered under the same licence. They are not survey or official boundaries.
Malerkotla (2021) has no separate figures and is left uncoloured. The logo is
the Indian Youth Congress lockup.

## Sources

| Figures | Source |
| --- | --- |
| Uttar Pradesh districts, NFHS-6 and NFHS-5 | IIPS district compendiums, read from a public copy at github.com/Harshmalik017/NFHS |
| Punjab districts, NFHS-6 | github.com/nabinpatra007/nfhs6-district-data-india (N. K. Patra), parsed from the IIPS fact sheets |
| Punjab districts, NFHS-5 only indicators | github.com/sthejas87/nfhs5DistrictAmenityAnalysis |
| India and states, NFHS-6 | [IIPS India and State/UT fact sheets](https://www.nfhsiips.in/nfhsuser/release-details.php) |
| India and states, NFHS-5 only indicators | github.com/pratapvardhan/NFHS-5 |

## Limits

- Punjab's NFHS-6 district figures (2,046 entries, blanks included) agree with
  Saket Choudhary's separate extraction of the same fact sheets
  (saket-choudhary.me/nfhs6), compared on 30 December 2026. 30 of them, from 12
  districts, also match newspaper reports. They have not been compared with the
  official PDFs.
- No change since 2019-21 is shown for rotavirus vaccination or hygienic
  menstrual protection: the two rounds do not measure the same thing.
- The district fact sheets give no confidence intervals. The page marks a gap
  only at 5 percentage points or more, and never for a small-sample figure.
- NFHS-6 results are provisional.
- No district rankings are published.

## Rebuilding

```bash
python3 district-explorer/tools/build.py   # data.js from data/*.csv
python3 district-explorer/tools/build_map.py <unpacked vardhan-maps>   # map.js
node district-explorer/tests/core.mjs
```

`tools/assemble.py` rebuilds the CSV files from the sources; its docstring
lists the inputs.
