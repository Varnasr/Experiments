"""Write data/census2011-rural-districts.csv, the example frame.

Rural households in every district of Bihar, Jharkhand and Odisha, Census of
India 2011, Primary Census Abstract. Read from pca-full.csv in
github.com/pigshell/india-census-2011 at commit 68d0624, a scrape of the
Census's PCA tables. The file carries a disclaimer, so this script checks it:
it refuses to write unless the district totals of all households add to the
Census's published national figure, 24,95,01,663.

    python3 sampling-design/tools/build_frame.py path/to/pca-full.csv
"""
import csv, hashlib, sys
SHA = '054d272130a6c3fe2d89df15408df7476a6fb50d8feb97db081bca351dbc1684'
STATES = {'10': 'Bihar', '20': 'Jharkhand', '21': 'Odisha'}
src = sys.argv[1]
if hashlib.sha256(open(src, 'rb').read()).hexdigest() != SHA:
    sys.exit('pca-full.csv is not the file this frame was built from')
rows = list(csv.DictReader(open(src)))
total = sum(int(r['No_HH']) for r in rows if r['TRU'] == 'Total')
if total != 249501663:
    sys.exit(f'district totals add to {total}, not the published 249501663')
out = [(STATES[r['State']], r['Name'], int(r['No_HH'])) for r in rows if r['State'] in STATES and r['TRU'] == 'Rural']
with open('sampling-design/data/census2011-rural-districts.csv', 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['state', 'district', 'rural_households']); w.writerows(out)
print(len(out), 'districts')
