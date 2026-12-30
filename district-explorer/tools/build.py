"""Write data.js from the CSV files in data/.

    python3 district-explorer/tools/build.py

The page reads data.js. The CSV files are the record, and tests/core.mjs fails
if the two differ.
"""
import csv
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATES = {'uttar-pradesh': 'Uttar Pradesh', 'punjab': 'Punjab'}


def rows(name):
    with open(os.path.join(ROOT, 'data', name), encoding='utf-8') as fh:
        return list(csv.DictReader(fh))


def main():
    data = {'indicators': [], 'bench': {}, 'states': {}, 'stateOnly': []}
    for r in rows('indicators.csv'):
        data['indicators'].append({
            'code': r['code'], 'survey': r['survey'], 'theme': r['theme'], 'label': r['label'],
            'unit': r['unit'], 'dir': int(r['direction']), 'youth': int(r['youth'])})
    for r in rows('benchmarks.csv'):
        data['bench'].setdefault(r['code'], {})[r['area']] = [r['value'], r['earlier']]
    for key, name in STATES.items():
        districts = {}
        for r in rows(f'{key}.csv'):
            districts.setdefault(r['district'], {})[r['code']] = [
                r['value'], r['earlier'], int(r['small_sample'])]
        data['states'][key] = {'name': name, 'districts': districts, 'samples': {}}
    for r in rows('uttar-pradesh-samples.csv'):
        data['states']['uttar-pradesh']['samples'][r['district']] = [
            int(r['households']), int(r['women']), int(r['men'])]
    for r in rows('state-only.csv'):
        data['stateOnly'].append([r['number'], r['label'], r['area'], r['value'], r['earlier']])
    with open(os.path.join(ROOT, 'data.js'), 'w', encoding='utf-8', newline='') as fh:
        fh.write('window.DISTRICT_DATA = ')
        json.dump(data, fh, ensure_ascii=False, separators=(',', ':'))
        fh.write(';\n')


if __name__ == '__main__':
    main()
