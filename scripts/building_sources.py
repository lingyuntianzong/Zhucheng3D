"""Check the compact ordinary-building index against the original offline OSM cache.
Never run the GIS writers. Only matched interior rings are added; no addresses, names or photos.
Usage: py -I -B scripts/building_sources.py [--write] [--history]
"""
import io
import json
import subprocess
import sys
import tarfile
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from build_chunks import oriented_box_from_ring
from upgrade_footprints import assemble_relation_rings, simplify_ring, wgs84_to_local

ROOT = HERE.parent
INDEX = ROOT / 'src/world/buildingSources.json'


def key(values):
    # Same index as boundaryKey(). All coordinates have at most three decimals.
    h = 2166136261
    for v in values:
        h = ((h ^ round(v * 1000)) * 16777619) & 0xffffffff
    result = ''
    while h:
        h, r = divmod(h, 36)
        result = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + result
    return result or '0'


def box(b):
    return (*b[:4], b[5])


def match_osm():
    raw = json.loads((HERE / 'cache/osm_raw.json').read_text('utf-8'))
    nodes, ways, rings, boxes = {}, {}, {}, {}
    for e in raw['elements']:
        if e['type'] == 'node':
            nodes[e['id']] = wgs84_to_local(e['lat'], e['lon'])
        elif e['type'] == 'way':
            ways[e['id']] = e['nodes']
    for e in raw['elements']:
        tags = e.get('tags', {})
        if not tags.get('building'):
            continue
        members = e.get('members', [])
        outers = [m['ref'] for m in members if m['type'] == 'way' and m.get('role', 'outer') in ('outer', '')]
        for ids in ([e['nodes']] if e['type'] == 'way' else assemble_relation_rings(outers, ways)):
            pts = [nodes[i] for i in ids if i in nodes]
            ring = tuple(v for pair in simplify_ring(pts) for v in pair)
            x, z, w, d, yaw = oriented_box_from_ring(pts)
            obb = (round(x, 2), round(z, 2), round(w, 2), round(d, 2), round(yaw, 3))
            kind = tags['building']
            record = {'osm': e['type'][0] + str(e['id']), 'type': kind if kind.isascii() and kind.isalpha() else 'other'}
            # Retain a bounded set of non-identifying use hints, not names or tenants.
            # A POI on another node must not leak onto the nearest polygon.
            if kind == 'yes':
                for tag, values in [('office', ('yes', 'government', 'company', 'quango')),
                                    ('tourism', ('hotel', 'museum')),
                                    ('amenity', ('bank', 'library', 'theatre', 'cinema', 'place_of_worship',
                                                 'bicycle_parking', 'toilets', 'shelter', 'police', 'restaurant',
                                                 'social_facility', 'events_venue')),
                                    ('shop', ('mall', 'supermarket', 'yes', 'wine')), ('man_made', ('tower',))]:
                    if tags.get(tag) in values:
                        record['use'] = tag + '=' + tags[tag]
                        break
            if record.get('use') == 'amenity=bicycle_parking' and tags.get('bicycle_parking') == 'shed' and tags.get('covered') == 'yes':
                if len(ring) != 8 or record['osm'] != 'w1559015236':
                    raise ValueError('Review new shelter footprint before applying the twin-span layout')
                record['bikeShed'] = True
            if tags.get('height') or tags.get('building:height'):
                raise ValueError('New explicit metre height; review the audit classification before updating')
            if 'building:levels' in tags:
                record['levels'] = int(tags['building:levels'])
            if tags.get('landuse') == 'construction':
                record['construction'] = True
            if any(m.get('role') == 'inner' for m in members):
                record['inner'] = True
                # Only associate closed courtyards with a single, unambiguous outer.
                # The offline mesh audit checks the final triangulated roof area.
                inners = [m['ref'] for m in members if m['role'] == 'inner' and m['type'] == 'way']
                if len(outers) == 1 and inners:
                    holes = []
                    for way in inners:
                        chain = ways[way]
                        if chain[0] != chain[-1]:
                            raise ValueError(f'Incomplete inner way {way}')
                        hole = simplify_ring([nodes[i] for i in chain])
                        if len(hole) < 3:
                            raise ValueError(f'Collapsed inner way {way}')
                        holes.append(hole[::-1])  # positive signed XZ: normals face void
                    record['courts'] = holes
            if ring in rings:
                prev = rings[ring]
                record = {**prev, **record, 'osm': prev['osm'] + '/' + record['osm'], 'type': 'ambiguous'}
                record.pop('courts', None)  # the two sources disagree about the hole
            rings[ring] = record
            boxes[obb] = record
    return raw['osm3s']['timestamp_osm_base'], rings, boxes


def check_history(boxes, unmatched):
    # Read the pre-upgrade package without checking it out or extracting any files.
    data = subprocess.check_output(['git', 'archive', '041e721', 'public/data/chunks', 'public/data/manifest.json'], cwd=ROOT)
    with tarfile.open(fileobj=io.BytesIO(data)) as archive:
        stats = json.load(archive.extractfile('public/data/manifest.json'))['stats']
        old = [b for f in archive if f.isfile() and '/chunks/' in f.name for b in json.load(archive.extractfile(f))['buildings']]
    previous = [tuple(b) for b in old if box(b) not in boxes]
    if len(old) - len(previous) != stats['buildingsOsm'] or len(previous) != stats['buildingsProcedural'] or Counter(previous) != Counter(unmatched):
        raise ValueError('Old package differs: review unmatched tuple provenance')
    print('041e721: matched OSM OBBs:', len(old) - len(previous), 'unchanged infill tuples:', len(previous))


def main():
    stamp, rings, boxes = match_osm()
    manifest = json.loads((ROOT / 'public/data/manifest.json').read_text('utf-8'))
    polys, obbs, unmapped = {}, {}, []
    for entry in manifest['chunks']:
        data = json.loads((ROOT / 'public/data' / entry['file']).read_text('utf-8'))
        for b in data.get('buildingPolys', []):
            ring = tuple(v for pair in b['pts'] for v in pair)
            polys[ring] = rings[ring]  # exact, ordered equality after original simplification
        for b in data['buildings']:
            if box(b) in boxes:
                obbs[box(b)] = boxes[box(b)]
            else:
                unmapped.append(tuple(b))
    if '--history' in sys.argv:
        check_history(boxes, unmapped)
    # Shared party walls can cross a chunk boundary; mark before streaming.
    edges = {}
    for ring, record in polys.items():
        points = list(zip(ring[::2], ring[1::2]))
        for i, pair in enumerate(zip(points, points[1:] + points[:1])):
            edges.setdefault(tuple(sorted(pair)), []).append((record, i))
    for owners in edges.values():
        if len(owners) > 1:
            for record, i in owners:
                record.setdefault('shared', []).append(i)
    output = {'osmBase': stamp, 'polygons': {key(r): v for r, v in polys.items()}, 'boxes': {key(r): v for r, v in obbs.items()}}
    if len(output['polygons']) != len(polys) or len(output['boxes']) != len(obbs):
        raise ValueError('Boundary key collision')
    if '--write' in sys.argv:
        INDEX.write_text(json.dumps(output, separators=(',', ':')).replace('},"', '},\n"') + '\n', encoding='utf-8')
    elif output != json.loads(INDEX.read_text('utf-8')):
        raise ValueError('Source index mismatch. Check the OSM snapshot and package before --write.')
    print(stamp, 'unique outer boundaries:', len(polys), 'OSM boxes:', len(obbs), 'other rectangles:', len(unmapped))


if __name__ == '__main__':
    main()
