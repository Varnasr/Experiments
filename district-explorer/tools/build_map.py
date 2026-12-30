"""Write map.js, one SVG path per district, from district boundary GeoJSON.

    python3 district-explorer/tools/build_map.py <folder of the vardhan-maps npm package>

The boundaries are from OpenStreetMap (ODbL 1.0), as packaged in vardhan-maps
0.21.0. They are simplified here for drawing on screen and are not survey
boundaries.
"""
import glob
import json
import math
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIDTH = 1000
TOLERANCE = 0.9
ALIAS = {
    'Badaun': 'Budaun', 'Lakhimpur Kheri': 'Kheri', 'Sharavasti': 'Shrawasti',
    'Mahrajganj': 'Maharajganj', 'Sant Ravidas Nagar': 'Bhadohi',
    'Shaheed Bhagat Singh Nagar': 'Shahid Bhagat Singh Nagar',
    'Raebareli': 'Rae Bareli', 'Siddharthnagar': 'Siddharth Nagar',
}


def load(package, state):
    for name in glob.glob(os.path.join(package, 'dist', state + '-*.js')):
        with open(name, encoding='utf-8') as fh:
            text = fh.read()
        if 'districts/high/' in text[:80]:
            return json.JSONDecoder().raw_decode(text[text.index('= {') + 2:])[0]
    raise SystemExit('no boundary file for ' + state)


def simplify(points, tolerance):
    """Douglas-Peucker, without recursion."""
    if len(points) < 3:
        return points
    keep = {0, len(points) - 1}
    stack = [(0, len(points) - 1)]
    while stack:
        first, last = stack.pop()
        (ax, ay), (bx, by) = points[first], points[last]
        length = math.hypot(bx - ax, by - ay)
        far, index = 0.0, None
        for i in range(first + 1, last):
            px, py = points[i]
            if length:
                d = abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / length
            else:
                d = math.hypot(px - ax, py - ay)
            if d > far:
                far, index = d, i
        if index is not None and far > tolerance:
            keep.add(index)
            stack += [(first, index), (index, last)]
    return [points[i] for i in sorted(keep)]


def polygons(geometry):
    return [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']


def build(collection):
    lons, lats = [], []
    for feature in collection['features']:
        for polygon in polygons(feature['geometry']):
            for lon, lat in polygon[0]:
                lons.append(lon)
                lats.append(lat)
    squeeze = math.cos(math.radians((min(lats) + max(lats)) / 2))
    scale = WIDTH / ((max(lons) - min(lons)) * squeeze)
    height = math.ceil((max(lats) - min(lats)) * scale)

    def project(lon, lat):
        return ((lon - min(lons)) * squeeze * scale, (max(lats) - lat) * scale)

    paths = {}
    for feature in collection['features']:
        name = feature['properties']['name']
        name = ALIAS.get(name, name)
        parts = []
        for polygon in polygons(feature['geometry']):
            for ring in polygon:
                points = [project(*p) for p in ring]
                # A closed ring is simplified in two halves so its ends differ.
                half = len(points) // 2
                short = simplify(points[:half + 1], TOLERANCE)[:-1] + simplify(points[half:], TOLERANCE)
                if len(short) < 4:
                    continue
                parts.append('M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in short[:-1]) + 'Z')
        paths[name] = ''.join(parts)
    return {'w': WIDTH, 'h': height, 'd': dict(sorted(paths.items()))}


def main():
    package = sys.argv[1]
    data = {state: build(load(package, state)) for state in ('uttar-pradesh', 'punjab')}
    with open(os.path.join(ROOT, 'map.js'), 'w', encoding='utf-8', newline='') as fh:
        fh.write('/* District boundaries (c) OpenStreetMap contributors, ODbL 1.0, simplified. */\n')
        fh.write('window.DISTRICT_MAP = ')
        json.dump(data, fh, separators=(',', ':'))
        fh.write(';\n')


if __name__ == '__main__':
    main()
