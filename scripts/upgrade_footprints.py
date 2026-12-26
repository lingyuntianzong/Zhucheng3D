"""
Upgrade existing public/data/chunks/*.json in-place WITHOUT losing any GBA real building heights:
1. Reads full Phase-2 OSM building footprints from scripts/cache/osm_raw.json.
2. Matches each real OSM polygon footprint to its existing chunk building to preserve 100% of
   matched GlobalBuildingAtlas (GBA) real heights.
3. Stores real multi-vertex OSM footprints in chunk["buildingPolys"] for true ExtrudeGeometry
   rendering (L-shapes, U-shapes, courtyards, factories — zero bounding-box clipping!).
4. Runs exact 2D Separating Axis Theorem (SAT) OBB-vs-OBB & OBB-vs-polygon collision filtering
   across remaining procedural buildings so NO two buildings overlap anywhere in Zhucheng.
"""
import json
import math
from collections import defaultdict
from pathlib import Path

from config import CHUNK_SIZE, wgs84_to_local

SCRIPT_DIR = Path(__file__).parent
CACHE_DIR = SCRIPT_DIR / "cache"
CHUNKS_DIR = SCRIPT_DIR.parent / "public" / "data" / "chunks"
MANIFEST_PATH = SCRIPT_DIR.parent / "public" / "data" / "manifest.json"


def chunk_coords(x: float, z: float) -> tuple[int, int]:
    return int(math.floor(x / CHUNK_SIZE)), int(math.floor(z / CHUNK_SIZE))


def dist_sq(ax: float, az: float, bx: float, bz: float) -> float:
    return (ax - bx) ** 2 + (az - bz) ** 2


def polygon_area_signed(pts: list[tuple[float, float]]) -> float:
    a = 0.0
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % n]
        a += x1 * y2 - x2 * y1
    return 0.5 * a


def simplify_ring(pts: list[tuple[float, float]], min_dist: float = 0.8) -> list[list[float]]:
    if len(pts) > 1 and dist_sq(pts[0][0], pts[0][1], pts[-1][0], pts[-1][1]) < 0.05:
        pts = pts[:-1]
    if len(pts) < 3:
        return []
    out = [pts[0]]
    min_sq = min_dist * min_dist
    for p in pts[1:]:
        if dist_sq(p[0], p[1], out[-1][0], out[-1][1]) >= min_sq:
            out.append(p)
    if len(out) >= 3 and dist_sq(out[0][0], out[0][1], out[-1][0], out[-1][1]) < min_sq:
        out.pop()
    if len(out) < 3:
        return []
    # Ensure CCW in (x, -z) == CW in (x, z) (negative signed area in (x, z))
    if polygon_area_signed(out) > 0:
        out.reverse()
    return [[round(p[0], 2), round(p[1], 2)] for p in out]


def obb_corners(cx: float, cz: float, w: float, d: float, rot_y: float, pad: float = 0.5) -> list[tuple[float, float]]:
    """Return 4 world (x, z) corners of an OBB rotated by rot_y around Three.js +Y."""
    hw = w * 0.5 + pad
    hd = d * 0.5 + pad
    # Three.js rotation around +Y maps local (lx, lz) to (lx*cos + lz*sin, -lx*sin + lz*cos)
    c = math.cos(rot_y)
    s = math.sin(rot_y)
    return [
        (cx + (-hw) * c + (-hd) * s, cz - (-hw) * s + (-hd) * c),
        (cx + (hw) * c + (-hd) * s, cz - (hw) * s + (-hd) * c),
        (cx + (hw) * c + (hd) * s, cz - (hw) * s + (hd) * c),
        (cx + (-hw) * c + (hd) * s, cz - (-hw) * s + (hd) * c),
    ]


def poly_bbox(pts: list[tuple[float, float]]) -> tuple[float, float, float, float]:
    xs = [p[0] for p in pts]
    zs = [p[1] for p in pts]
    return min(xs), min(zs), max(xs), max(zs)


def sat_convex_overlap(poly_a: list[tuple[float, float]], poly_b: list[tuple[float, float]]) -> bool:
    """2D Separating Axis Theorem overlap test for two convex polygons (OBB vs OBB)."""
    for poly in (poly_a, poly_b):
        n = len(poly)
        for i in range(n):
            p1 = poly[i]
            p2 = poly[(i + 1) % n]
            ax = -(p2[1] - p1[1])
            az = p2[0] - p1[0]
            if ax == 0.0 and az == 0.0:
                continue
            min_a = max_a = poly_a[0][0] * ax + poly_a[0][1] * az
            for x, z in poly_a[1:]:
                proj = x * ax + z * az
                if proj < min_a:
                    min_a = proj
                elif proj > max_a:
                    max_a = proj
            min_b = max_b = poly_b[0][0] * ax + poly_b[0][1] * az
            for x, z in poly_b[1:]:
                proj = x * ax + z * az
                if proj < min_b:
                    min_b = proj
                elif proj > max_b:
                    max_b = proj
            if max_a <= min_b or max_b <= min_a:
                return False
    return True


def point_in_poly(px: float, pz: float, poly: list[tuple[float, float]]) -> bool:
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, zi = poly[i]
        xj, zj = poly[j]
        if ((zi > pz) != (zj > pz)) and (px < (xj - xi) * (pz - zi) / ((zj - zi) or 1e-9) + xi):
            inside = not inside
        j = i
    return inside


def obb_overlaps_polygon(obb: list[tuple[float, float]], poly: list[tuple[float, float]]) -> bool:
    """Check if an OBB overlaps an arbitrary (possibly concave L/U-shaped) OSM building polygon."""
    a0, b0, a1, b1 = poly_bbox(obb)
    c0, d0, c1, d1 = poly_bbox(poly)
    if a1 < c0 or c1 < a0 or b1 < d0 or d1 < b0:
        return False
    # Check any OBB corner or center inside polygon
    cx = sum(p[0] for p in obb) * 0.25
    cz = sum(p[1] for p in obb) * 0.25
    for px, pz in obb + [(cx, cz)]:
        if point_in_poly(px, pz, poly):
            return True
    # Check any polygon vertex inside OBB
    for px, pz in poly:
        if point_in_poly(px, pz, obb):
            return True
    # Check edge intersections
    def ccw(p1, p2, p3):
        return (p3[1] - p1[1]) * (p2[0] - p1[0]) > (p2[1] - p1[1]) * (p3[0] - p1[0])

    def seg_inter(p1, p2, p3, p4):
        return ccw(p1, p3, p4) != ccw(p2, p3, p4) and ccw(p1, p2, p3) != ccw(p1, p2, p4)

    n_o = len(obb)
    n_p = len(poly)
    for i in range(n_o):
        o1, o2 = obb[i], obb[(i + 1) % n_o]
        for j in range(n_p):
            p1, p2 = poly[j], poly[(j + 1) % n_p]
            if seg_inter(o1, o2, p1, p2):
                return True
    return False


def assemble_relation_rings(member_ways: list[int], way_nodes: dict[int, list[int]]) -> list[list[int]]:
    segments = [list(way_nodes[wid]) for wid in member_ways if wid in way_nodes and len(way_nodes[wid]) >= 2]
    rings = []
    while segments:
        ring = segments.pop(0)
        changed = True
        while changed and ring[0] != ring[-1]:
            changed = False
            for idx, seg in enumerate(segments):
                if seg[0] == ring[-1]:
                    ring.extend(seg[1:])
                    segments.pop(idx)
                    changed = True
                    break
                elif seg[-1] == ring[-1]:
                    ring.extend(reversed(seg[:-1]))
                    segments.pop(idx)
                    changed = True
                    break
                elif seg[-1] == ring[0]:
                    ring = seg[:-1] + ring
                    segments.pop(idx)
                    changed = True
                    break
                elif seg[0] == ring[0]:
                    ring = list(reversed(seg[1:])) + ring
                    segments.pop(idx)
                    changed = True
                    break
        if len(ring) >= 4:
            rings.append(ring)
    return rings


def main():
    osm_path = CACHE_DIR / "osm_raw.json"
    if not osm_path.exists():
        raise FileNotFoundError(f"Missing {osm_path}. Run scripts/fetch_zhucheng_gis.py --force first.")

    print(f"[Upgrade] Reading {osm_path} ...")
    osm = json.loads(osm_path.read_text(encoding="utf-8"))
    nodes: dict[int, tuple[float, float]] = {}
    way_nodes: dict[int, list[int]] = {}
    ways = []
    relations = []
    for el in osm.get("elements", []):
        t = el["type"]
        if t == "node":
            nodes[el["id"]] = wgs84_to_local(el["lat"], el["lon"])
        elif t == "way":
            way_nodes[el["id"]] = el.get("nodes", [])
            ways.append(el)
        elif t == "relation":
            relations.append(el)

    # Extract all real OSM building polygons
    osm_polys: list[tuple[float, float, list[list[float]]]] = []

    def add_ring(nds: list[int]):
        pts = [nodes[nid] for nid in nds if nid in nodes]
        if len(pts) < 4:
            return
        if dist_sq(pts[0][0], pts[0][1], pts[-1][0], pts[-1][1]) >= 4.0:
            return
        area = abs(polygon_area_signed(pts[:-1]))
        if not (18.0 <= area <= 45000.0):
            return
        ring = simplify_ring(pts, 0.8)
        if len(ring) < 3 or len(ring) > 48:
            return
        cx = sum(p[0] for p in ring) / len(ring)
        cz = sum(p[1] for p in ring) / len(ring)
        osm_polys.append((cx, cz, ring))

    for w in ways:
        if (w.get("tags") or {}).get("building"):
            add_ring(w.get("nodes", []))
    for rel in relations:
        if (rel.get("tags") or {}).get("building"):
            outer_ids = [
                m["ref"]
                for m in rel.get("members", [])
                if m.get("type") == "way" and m.get("role", "outer") in ("outer", "")
            ]
            for r in assemble_relation_rings(outer_ids, way_nodes):
                add_ring(r)

    print(f"[Upgrade] Extracted {len(osm_polys)} real OSM multi-vertex building footprints")

    # Load all existing chunks and build spatial lookup of existing buildings (with GBA heights!)
    chunk_files = sorted(CHUNKS_DIR.glob("chunk_*.json"))
    chunk_data: dict[tuple[int, int], dict] = {}
    existing_grid: dict[tuple[int, int], list[tuple[tuple[int, int], int, list]]] = defaultdict(list)

    for cf in chunk_files:
        parts = cf.stem.split("_")
        ck = (int(parts[1]), int(parts[2]))
        data = json.loads(cf.read_text(encoding="utf-8"))
        # Clean previous buildingPolys if re-running
        data["buildingPolys"] = []
        chunk_data[ck] = data
        for idx, b in enumerate(data.get("buildings", [])):
            gx = int(math.floor(b[0] / 40.0))
            gz = int(math.floor(b[1] / 40.0))
            existing_grid[(gx, gz)].append((ck, idx, b))

    # Match each real OSM polygon to its existing chunk building (inherits GBA height & style!)
    consumed: set[tuple[tuple[int, int], int]] = set()
    poly_by_chunk: dict[tuple[int, int], list[dict]] = defaultdict(list)
    matched_polys = 0

    for cx, cz, ring in osm_polys:
        gx = int(math.floor(cx / 40.0))
        gz = int(math.floor(cz / 40.0))
        best_dist = 18.0 * 18.0
        best_match = None
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                for ck, idx, b in existing_grid.get((gx + dx, gz + dz), ()):
                    if (ck, idx) in consumed:
                        continue
                    dsq = dist_sq(cx, cz, b[0], b[1])
                    if dsq < best_dist:
                        best_dist = dsq
                        best_match = (ck, idx, b)
        if best_match is not None:
            ck, idx, b = best_match
            consumed.add((ck, idx))
            poly_by_chunk[ck].append({
                "pts": ring,
                "h": b[4],
                "s": b[6],
                "cx": round(cx, 1),
                "cz": round(cz, 1),
            })
            matched_polys += 1

    print(f"[Upgrade] Matched {matched_polys} real OSM polygons to existing GBA-height buildings")

    # Build global spatial index of all real OSM polygons for zero-clipping SAT check
    poly_grid: dict[tuple[int, int], list[list[tuple[float, float]]]] = defaultdict(list)
    for ck, plist in poly_by_chunk.items():
        for p in plist:
            pts_t = [(pt[0], pt[1]) for pt in p["pts"]]
            x0, z0, x1, z1 = poly_bbox(pts_t)
            for gx in range(int(math.floor((x0 - 2) / 50.0)), int(math.floor((x1 + 2) / 50.0)) + 1):
                for gz in range(int(math.floor((z0 - 2) / 50.0)), int(math.floor((z1 + 2) / 50.0)) + 1):
                    poly_grid[(gx, gz)].append(pts_t)

    # Filter remaining procedural OBBs with exact SAT OBB-vs-OBB and OBB-vs-OSM-polygon tests!
    obb_grid: dict[tuple[int, int], list[list[tuple[float, float]]]] = defaultdict(list)
    kept_boxes = 0
    removed_clipping = 0

    for ck, data in chunk_data.items():
        data["buildingPolys"] = poly_by_chunk.get(ck, [])
        clean_boxes = []
        for idx, b in enumerate(data.get("buildings", [])):
            if (ck, idx) in consumed:
                continue
            bx, bz, bw, bd, bh, rot_y, style = b
            corners = obb_corners(bx, bz, bw, bd, rot_y, pad=0.8)
            x0, z0, x1, z1 = poly_bbox(corners)
            gxs = range(int(math.floor(x0 / 50.0)), int(math.floor(x1 / 50.0)) + 1)
            gzs = range(int(math.floor(z0 / 50.0)), int(math.floor(z1 / 50.0)) + 1)

            clipped = False
            # Check against all real OSM polygons
            for gx in gxs:
                for gz in gzs:
                    for osm_p in poly_grid.get((gx, gz), ()):
                        if obb_overlaps_polygon(corners, osm_p):
                            clipped = True
                            break
                    if clipped:
                        break
                if clipped:
                    break

            # Check against already-kept procedural OBBs via exact 2D SAT
            if not clipped:
                for gx in gxs:
                    for gz in gzs:
                        for other_obb in obb_grid.get((gx, gz), ()):
                            if sat_convex_overlap(corners, other_obb):
                                clipped = True
                                break
                        if clipped:
                            break
                    if clipped:
                        break

            if clipped:
                removed_clipping += 1
                continue

            clean_boxes.append(b)
            kept_boxes += 1
            for gx in gxs:
                for gz in gzs:
                    obb_grid[(gx, gz)].append(corners)

        data["buildings"] = clean_boxes
        out_file = CHUNKS_DIR / f"chunk_{ck[0]}_{ck[1]}.json"
        out_file.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # Update manifest stats cleanly
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    manifest["stats"]["buildingPolys"] = matched_polys
    manifest["stats"]["buildingsProcedural"] = kept_boxes
    manifest["stats"]["buildingsTotal"] = matched_polys + kept_boxes
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(
        f"[Upgrade] Done! Real OSM polygons={matched_polys}, clean SAT-verified boxes={kept_boxes}, "
        f"removed clipping boxes={removed_clipping}"
    )


if __name__ == "__main__":
    main()
