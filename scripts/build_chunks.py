"""
Build chunked local-metric JSON dataset for Zhucheng 3D from fetched open-source GIS data.

Outputs:
  public/data/manifest.json        - Origin, BBox, chunk index, road-snapped anchors, minimap overlay
  public/data/chunks/chunk_X_Z.json - Per-chunk roads, water polygons, waterways, parks, buildings
"""
import json
import math
import random
from collections import defaultdict
from pathlib import Path

from config import ANCHORS, BBOX, CHUNK_SIZE, ORIGIN_LAT, ORIGIN_LON, wgs84_to_local

SCRIPT_DIR = Path(__file__).parent
CACHE_DIR = SCRIPT_DIR / "cache"
OUT_DIR = SCRIPT_DIR.parent / "public" / "data"
CHUNKS_DIR = OUT_DIR / "chunks"

ROAD_TIER_SPEC = {
    "motorway": ("arterial", 16.0, 4),
    "motorway_link": ("arterial", 11.0, 2),
    "trunk": ("arterial", 16.0, 4),
    "trunk_link": ("arterial", 11.0, 2),
    "primary": ("arterial", 15.0, 4),
    "primary_link": ("arterial", 10.0, 2),
    "secondary": ("secondary", 12.0, 4),
    "secondary_link": ("secondary", 9.0, 2),
    "tertiary": ("collector", 9.5, 2),
    "tertiary_link": ("collector", 8.0, 2),
    "residential": ("local", 7.0, 2),
    "unclassified": ("local", 7.0, 2),
    "living_street": ("local", 6.0, 2),
}


def chunk_coords(x: float, z: float) -> tuple[int, int]:
    return int(math.floor(x / CHUNK_SIZE)), int(math.floor(z / CHUNK_SIZE))


def dist_sq(ax: float, az: float, bx: float, bz: float) -> float:
    return (ax - bx) ** 2 + (az - bz) ** 2


def simplify_polyline(pts: list[tuple[float, float]], min_dist: float = 1.8) -> list[list[float]]:
    if len(pts) <= 2:
        return [[round(p[0], 2), round(p[1], 2)] for p in pts]
    out = [pts[0]]
    min_sq = min_dist * min_dist
    for p in pts[1:-1]:
        if dist_sq(p[0], p[1], out[-1][0], out[-1][1]) >= min_sq:
            out.append(p)
    if dist_sq(pts[-1][0], pts[-1][1], out[-1][0], out[-1][1]) >= 0.25 or len(out) == 1:
        out.append(pts[-1])
    return [[round(p[0], 2), round(p[1], 2)] for p in out]


def polygon_area_signed(pts: list[tuple[float, float]]) -> float:
    a = 0.0
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % n]
        a += x1 * y2 - x2 * y1
    return 0.5 * a


def polygon_bbox(pts: list[tuple[float, float]]) -> tuple[float, float, float, float]:
    xs = [p[0] for p in pts]
    zs = [p[1] for p in pts]
    return min(xs), min(zs), max(xs), max(zs)


def point_in_polygon(px: float, pz: float, poly: list[tuple[float, float]]) -> bool:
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


def oriented_box_from_ring(pts: list[tuple[float, float]]) -> tuple[float, float, float, float, float]:
    """Fit a compact oriented bounding box (cx, cz, width, depth, rotY) aligned to longest edge."""
    if len(pts) > 1 and dist_sq(pts[0][0], pts[0][1], pts[-1][0], pts[-1][1]) < 0.01:
        pts = pts[:-1]
    if len(pts) < 3:
        return 0.0, 0.0, 0.0, 0.0, 0.0

    # Find longest edge for primary orientation
    best_len_sq = -1.0
    best_ang = 0.0
    n = len(pts)
    for i in range(n):
        ax, az = pts[i]
        bx, bz = pts[(i + 1) % n]
        dx, dz = bx - ax, bz - az
        lsq = dx * dx + dz * dz
        if lsq > best_len_sq:
            best_len_sq = lsq
            best_ang = math.atan2(dz, dx)

    cos_a = math.cos(-best_ang)
    sin_a = math.sin(-best_ang)

    min_u = min_v = float("inf")
    max_u = max_v = float("-inf")
    for x, z in pts:
        u = x * cos_a - z * sin_a
        v = x * sin_a + z * cos_a
        if u < min_u:
            min_u = u
        if u > max_u:
            max_u = u
        if v < min_v:
            min_v = v
        if v > max_v:
            max_v = v

    w = max_u - min_u
    d = max_v - min_v
    cu = 0.5 * (min_u + max_u)
    cv = 0.5 * (min_v + max_v)
    cos_b = math.cos(best_ang)
    sin_b = math.sin(best_ang)
    cx = cu * cos_b - cv * sin_b
    cz = cu * sin_b + cv * cos_b
    # In Three.js, rotating a box around Y by rotY maps local +X to (cos(rotY), 0, -sin(rotY))
    rot_y = -best_ang
    return cx, cz, w, d, rot_y


def assemble_relation_rings(member_ways: list[list[int]], way_nodes: dict[int, list[int]]) -> list[list[int]]:
    """Stitch OSM multipolygon outer ways into closed node-id rings."""
    segments = []
    for wid in member_ways:
        nds = way_nodes.get(wid)
        if nds and len(nds) >= 2:
            segments.append(list(nds))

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


def has_explicit_height(tags: dict) -> bool:
    """True when OSM tags already carry a surveyed/entered height or level count."""
    if tags.get("height") or tags.get("building:height"):
        return True
    if tags.get("building:levels"):
        try:
            float(str(tags["building:levels"]).strip().split()[0])
            return True
        except ValueError:
            return False
    return False


def parse_height(tags: dict, area: float, cx: float, cz: float, rng: random.Random) -> float:
    raw_h = tags.get("height") or tags.get("building:height")
    if raw_h:
        try:
            val = float(str(raw_h).replace("m", "").strip().split()[0])
            if 2.5 <= val <= 180.0:
                return val
        except ValueError:
            pass
    raw_lv = tags.get("building:levels")
    if raw_lv:
        try:
            lv = float(str(raw_lv).strip().split()[0])
            if 1 <= lv <= 45:
                return lv * 3.2 + 1.2
        except ValueError:
            pass

    btype = tags.get("building", "yes")
    dist_center = math.hypot(cx, cz)
    if btype in ("industrial", "warehouse", "factory"):
        return rng.uniform(7.5, 13.5)
    if btype in ("school", "college", "university", "public", "civic", "hospital"):
        return rng.uniform(12.0, 21.0)
    if btype in ("commercial", "retail", "office", "hotel"):
        return rng.uniform(14.0, 34.0) if dist_center < 2200 else rng.uniform(10.0, 22.0)
    if btype in ("apartments", "residential"):
        if area > 450:
            return rng.uniform(18.0, 42.0)
        return rng.uniform(10.0, 24.0)
    # Generic building
    if area > 1200:
        return rng.uniform(10.0, 20.0)
    if dist_center < 1800:
        return rng.uniform(11.0, 28.0)
    if dist_center < 3400:
        return rng.uniform(8.5, 22.0)
    return rng.uniform(6.5, 15.0)


def classify_building_style(tags: dict, cx: float, cz: float, height: float) -> int:
    """
    Return palette style index:
      0: Warm ivory / cream urban residential
      1: Soft sandstone / apricot mid-rise
      2: Cool slate-blue / glass commercial & office
      3: Clean academic / civic light concrete (campus / public)
      4: Industrial muted teal-grey (development zone)
      5: Terracotta / warm accent residential (lakeside / old town)
    """
    btype = tags.get("building", "yes")
    if btype in ("industrial", "warehouse", "factory"):
        return 4
    if btype in ("school", "college", "university", "civic", "public", "hospital"):
        return 3
    if btype in ("commercial", "office", "hotel", "retail"):
        return 2
    if cz < -3200:  # Northern economic development zone / college area
        return 4 if height < 14 else 3
    if cz > 1800:  # Southern Fengxiang Lakeside residential area
        return 5 if height < 20 else 0
    if height >= 26:
        return 2
    if math.hypot(cx, cz) < 1600:
        return 1
    return 0


class SpatialHash:
    """Fast 2D grid spatial hash for collision-free procedural building infill."""

    def __init__(self, cell_size: float = 32.0):
        self.cell = cell_size
        self.grid: dict[tuple[int, int], list[tuple[float, float, float]]] = defaultdict(list)

    def add(self, x: float, z: float, radius: float):
        c = self.cell
        min_gx = int(math.floor((x - radius) / c))
        max_gx = int(math.floor((x + radius) / c))
        min_gz = int(math.floor((z - radius) / c))
        max_gz = int(math.floor((z + radius) / c))
        for gx in range(min_gx, max_gx + 1):
            for gz in range(min_gz, max_gz + 1):
                self.grid[(gx, gz)].append((x, z, radius))

    def add_polyline(self, pts: list[list[float]], half_width: float):
        step = max(6.0, half_width * 0.9)
        for i in range(len(pts) - 1):
            ax, az = pts[i]
            bx, bz = pts[i + 1]
            seg_len = math.hypot(bx - ax, bz - az)
            steps = max(1, int(math.ceil(seg_len / step)))
            for s in range(steps + 1):
                t = s / steps
                self.add(ax + (bx - ax) * t, az + (bz - az) * t, half_width)

    def overlaps(self, x: float, z: float, radius: float) -> bool:
        c = self.cell
        min_gx = int(math.floor((x - radius) / c))
        max_gx = int(math.floor((x + radius) / c))
        min_gz = int(math.floor((z - radius) / c))
        max_gz = int(math.floor((z + radius) / c))
        for gx in range(min_gx, max_gx + 1):
            for gz in range(min_gz, max_gz + 1):
                for ox, oz, orad in self.grid.get((gx, gz), ()):
                    rr = radius + orad
                    if (x - ox) ** 2 + (z - oz) ** 2 < rr * rr:
                        return True
        return False


def snap_anchor_to_road(ax: float, az: float, roads: list[dict]) -> dict:
    """Find nearest major drivable road point to anchor and return mid-segment spawn + road-aligned yaw."""
    best_score = float("inf")
    best_pose = {"x": ax, "z": az, "yaw": 0.0, "roadName": "城市道路"}

    # Prefer arterial/secondary/collector avenues over tiny local cul-de-sacs
    tier_weight = {
        "secondary": 0.55,
        "collector": 0.62,
        "arterial": 0.65,
        "local": 1.35,
    }

    for road in roads:
        pts = road["pts"]
        weight = tier_weight.get(road["tier"], 1.0)
        if road.get("name"):
            weight *= 0.85
        for i in range(len(pts) - 1):
            x1, z1 = pts[i]
            x2, z2 = pts[i + 1]
            dx, dz = x2 - x1, z2 - z1
            seg_len = math.hypot(dx, dz)
            if seg_len < 18.0:
                continue
            # Keep spawn safely mid-segment so car never spawns off a dead-end tip
            t = max(0.2, min(0.8, ((ax - x1) * dx + (az - z1) * dz) / (seg_len * seg_len)))
            px = x1 + dx * t
            pz = z1 + dz * t
            score = math.hypot(px - ax, pz - az) * weight
            if score < best_score:
                best_score = score
                # Forward vector in Three.js for yaw=0 is (0, 0, -1):
                # forward = (-sin(yaw), 0, -cos(yaw)) => yaw = atan2(-dx, -dz)
                yaw = math.atan2(-dx, -dz)
                best_pose = {
                    "x": round(px, 2),
                    "z": round(pz, 2),
                    "yaw": round(yaw, 4),
                    "roadName": road.get("name") or "诸城主干道",
                }
    return best_pose


def main():
    osm_path = CACHE_DIR / "osm_raw.json"
    if not osm_path.exists():
        raise FileNotFoundError(f"Missing {osm_path}. Run fetch_zhucheng_gis.py first.")

    print(f"[Build] Loading {osm_path} ...")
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

    print(f"[Build] Parsed {len(nodes)} nodes, {len(ways)} ways, {len(relations)} relations")

    roads = []
    water_polys = []
    waterways = []
    parks = []
    buildings = []

    rng = random.Random(20260301)

    # Bounding limits in local meters
    min_x, max_z = wgs84_to_local(BBOX["lat_min"], BBOX["lon_min"])
    max_x, min_z = wgs84_to_local(BBOX["lat_max"], BBOX["lon_max"])

    def way_to_pts(nds: list[int]) -> list[tuple[float, float]]:
        return [nodes[nid] for nid in nds if nid in nodes]

    # 1. Process OSM ways
    for w in ways:
        tags = w.get("tags") or {}
        if not tags:
            continue
        pts = way_to_pts(w.get("nodes", []))
        if len(pts) < 2:
            continue

        hw = tags.get("highway")
        if hw in ROAD_TIER_SPEC:
            tier, width, lanes = ROAD_TIER_SPEC[hw]
            if tags.get("lanes"):
                try:
                    l_val = int(str(tags["lanes"]).split(";")[0])
                    if 1 <= l_val <= 8:
                        lanes = l_val
                        width = max(6.0, min(22.0, lanes * 3.6 + 1.5))
                except ValueError:
                    pass
            simp = simplify_polyline(pts, 2.0)
            if len(simp) >= 2:
                roads.append({
                    "id": w["id"],
                    "tier": tier,
                    "highway": hw,
                    "name": tags.get("name", ""),
                    "width": round(width, 1),
                    "lanes": lanes,
                    "oneway": tags.get("oneway") == "yes",
                    "bridge": tags.get("bridge") == "yes",
                    "pts": simp,
                })
            continue

        # Water polygons
        is_closed = len(pts) >= 4 and dist_sq(pts[0][0], pts[0][1], pts[-1][0], pts[-1][1]) < 4.0
        if (tags.get("natural") == "water" or tags.get("waterway") == "riverbank" or tags.get("landuse") in ("reservoir", "basin")) and is_closed:
            if abs(polygon_area_signed(pts)) > 120.0:
                water_polys.append({
                    "name": tags.get("name", ""),
                    "pts": simplify_polyline(pts[:-1], 2.5),
                })
            continue

        # Linear waterways (rivers/streams/canals)
        ww = tags.get("waterway")
        if ww in ("river", "canal", "stream"):
            width = 36.0 if ww == "river" else (14.0 if ww == "canal" else 6.0)
            if tags.get("name") and "潍河" in tags["name"]:
                width = 95.0
            elif tags.get("name") and "扶淇河" in tags["name"]:
                width = 32.0
            simp = simplify_polyline(pts, 3.0)
            if len(simp) >= 2:
                waterways.append({
                    "name": tags.get("name", ""),
                    "kind": ww,
                    "width": width,
                    "pts": simp,
                })
            continue

        # Parks & green spaces
        if (tags.get("leisure") in ("park", "garden", "pitch", "nature_reserve") or tags.get("landuse") in ("grass", "forest", "meadow", "recreation_ground", "village_green")) and is_closed:
            if abs(polygon_area_signed(pts)) > 200.0:
                parks.append({
                    "name": tags.get("name", ""),
                    "pts": simplify_polyline(pts[:-1], 3.0),
                })
            continue

        # OSM Buildings
        if tags.get("building") and is_closed:
            area = abs(polygon_area_signed(pts[:-1]))
            if 18.0 <= area <= 45000.0:
                cx, cz, bw, bd, rot_y = oriented_box_from_ring(pts)
                if 3.0 <= bw <= 260.0 and 3.0 <= bd <= 260.0:
                    h = parse_height(tags, area, cx, cz, rng)
                    style = classify_building_style(tags, cx, cz, h)
                    buildings.append({
                        "id": str(w["id"]),
                        "x": round(cx, 2),
                        "z": round(cz, 2),
                        "w": round(bw, 2),
                        "d": round(bd, 2),
                        "h": round(h, 2),
                        "r": round(rot_y, 3),
                        "s": style,
                        "src": "osm",
                        "h_explicit": has_explicit_height(tags),
                    })

    # 2. Process OSM multipolygon relations (critical for Fengxiang Lake & Weihe River!)
    for rel in relations:
        tags = rel.get("tags") or {}
        is_water = tags.get("natural") == "water" or tags.get("waterway") == "riverbank"
        is_park = tags.get("leisure") == "park"
        is_bldg = bool(tags.get("building"))
        if not (is_water or is_park or is_bldg):
            continue
        outer_ids = [
            m["ref"]
            for m in rel.get("members", [])
            if m.get("type") == "way" and m.get("role", "outer") in ("outer", "")
        ]
        rings = assemble_relation_rings(outer_ids, way_nodes)
        for ring in rings:
            pts = way_to_pts(ring)
            if len(pts) < 4:
                continue
            area = abs(polygon_area_signed(pts[:-1]))
            if is_water and area > 120.0:
                water_polys.append({
                    "name": tags.get("name", ""),
                    "pts": simplify_polyline(pts[:-1], 3.0),
                })
            elif is_park and area > 200.0:
                parks.append({
                    "name": tags.get("name", ""),
                    "pts": simplify_polyline(pts[:-1], 3.5),
                })
            elif is_bldg and 20.0 <= area <= 45000.0:
                cx, cz, bw, bd, rot_y = oriented_box_from_ring(pts)
                if 3.0 <= bw <= 260.0 and 3.0 <= bd <= 260.0:
                    h = parse_height(tags, area, cx, cz, rng)
                    style = classify_building_style(tags, cx, cz, h)
                    buildings.append({
                        "id": str(rel["id"]),
                        "x": round(cx, 2),
                        "z": round(cz, 2),
                        "w": round(bw, 2),
                        "d": round(bd, 2),
                        "h": round(h, 2),
                        "r": round(rot_y, 3),
                        "s": style,
                        "src": "osm",
                        "h_explicit": has_explicit_height(tags),
                    })

    osm_building_count = len(buildings)

    # 3. Build spatial hash of roads, waterways, existing buildings, and water/park bboxes
    blocker = SpatialHash(36.0)
    for r in roads:
        blocker.add_polyline(r["pts"], r["width"] * 0.5 + 5.5)
    for ww in waterways:
        blocker.add_polyline(ww["pts"], ww["width"] * 0.5 + 10.0)
    for b in buildings:
        blocker.add(b["x"], b["z"], 0.52 * math.hypot(b["w"], b["d"]) + 2.0)

    # Landmark exclusion zones (leave room for dedicated modular landmarks in src/landmarks/)
    anchor_local = []
    for a in ANCHORS:
        ax, az = wgs84_to_local(a["lat"], a["lon"])
        anchor_local.append((a, ax, az))
        if a["primary"]:
            # Reserve a clean plaza/footprint space around primary landmarks so procedural blocks don't clash
            blocker.add(ax, az, a["landmarkRadius"] * 0.45)

    # Precompute water & park polygons with bboxes for fast exclusion test
    excl_polys: list[tuple[tuple[float, float, float, float], list[tuple[float, float]]]] = []
    for poly_item in water_polys + parks:
        pts_t = [(p[0], p[1]) for p in poly_item["pts"]]
        if len(pts_t) >= 3:
            excl_polys.append((polygon_bbox(pts_t), pts_t))

    def in_excluded_area(px: float, pz: float) -> bool:
        for (bx0, bz0, bx1, bz1), poly in excl_polys:
            if bx0 - 8 <= px <= bx1 + 8 and bz0 - 8 <= pz <= bz1 + 8:
                if point_in_polygon(px, pz, poly):
                    return True
        return False

    # 4a. Join GlobalBuildingAtlas (GBA.LoD1, CC BY-NC 4.0) heights onto OSM buildings by id,
    #     and merge GBA.ODbLPolygon (ODbL) footprints that OSM Overpass did not yield.
    global_bldg_count = 0
    gba_height_count = 0
    gb_path = CACHE_DIR / "gba_buildings.json"
    if gb_path.exists():
        gb_list = json.loads(gb_path.read_text(encoding="utf-8"))
        print(f"[Build] Merging {len(gb_list)} GlobalBuildingAtlas footprints ...")
        osm_by_id = {b["id"]: b for b in buildings if b.get("id")}
        for item in gb_list:
            existing = osm_by_id.get(str(item.get("id")))
            gh = item.get("height")
            if existing is not None:
                # Respect surveyed OSM heights; otherwise adopt GBA LoD1 estimated height.
                if gh and not existing.get("h_explicit"):
                    existing["h"] = round(float(gh), 2)
                    existing["h_src"] = "gba"
                    gba_height_count += 1
                continue
            ring_ll = item["ring"]
            pts = [wgs84_to_local(p[1], p[0]) for p in ring_ll]
            if len(pts) < 4:
                continue
            area = abs(polygon_area_signed(pts[:-1]))
            if area < 20.0 or area > 30000.0:
                continue
            cx, cz, bw, bd, rot_y = oriented_box_from_ring(pts)
            rad = 0.48 * math.hypot(bw, bd)
            if bw < 3.5 or bd < 3.5 or bw > 180 or bd > 180:
                continue
            if blocker.overlaps(cx, cz, rad * 0.72) or in_excluded_area(cx, cz):
                continue
            h = gh or parse_height({}, area, cx, cz, rng)
            if gh and not (2.5 <= float(gh) <= 120.0):
                h = parse_height({}, area, cx, cz, rng)
            style = classify_building_style({}, cx, cz, h)
            buildings.append({
                "x": round(cx, 2),
                "z": round(cz, 2),
                "w": round(bw, 2),
                "d": round(bd, 2),
                "h": round(h, 2),
                "r": round(rot_y, 3),
                "s": style,
                "src": "gba_odbl",
            })
            blocker.add(cx, cz, rad + 1.5)
            global_bldg_count += 1
        print(f"[Build] GBA: +{global_bldg_count} extra footprints, {gba_height_count} OSM heights refined")

    # 4b. Legacy Microsoft Global ML footprints cache (if a tile ever becomes available)
    ms_path = CACHE_DIR / "global_buildings.json"
    if ms_path.exists():
        gb_list = json.loads(ms_path.read_text(encoding="utf-8"))
        print(f"[Build] Merging {len(gb_list)} Microsoft building footprints ...")
        for item in gb_list:
            ring_ll = item["ring"]
            pts = [wgs84_to_local(p[1], p[0]) for p in ring_ll]
            if len(pts) < 4:
                continue
            area = abs(polygon_area_signed(pts[:-1]))
            if area < 20.0 or area > 30000.0:
                continue
            cx, cz, bw, bd, rot_y = oriented_box_from_ring(pts)
            rad = 0.48 * math.hypot(bw, bd)
            if bw < 3.5 or bd < 3.5 or bw > 180 or bd > 180:
                continue
            if blocker.overlaps(cx, cz, rad * 0.72) or in_excluded_area(cx, cz):
                continue
            h = item.get("height") or parse_height({}, area, cx, cz, rng)
            style = classify_building_style({}, cx, cz, h)
            buildings.append({
                "x": round(cx, 2),
                "z": round(cz, 2),
                "w": round(bw, 2),
                "d": round(bd, 2),
                "h": round(h, 2),
                "r": round(rot_y, 3),
                "s": style,
                "src": "ms_buildings",
            })
            blocker.add(cx, cz, rad + 1.5)
            global_bldg_count += 1

    # 5. Road-aligned procedural urban infill (ensures rich skyline along Zhucheng streets even where OSM is sparse)
    proc_bldg_count = 0
    target_min_buildings = 7000
    if len(buildings) < target_min_buildings:
        print(f"[Build] Current buildings={len(buildings)} (< {target_min_buildings}); running road-aligned procedural infill ...")
        # Shuffle road order deterministically so infill distributes evenly
        infill_roads = list(roads)
        rng.shuffle(infill_roads)
        for r in infill_roads:
            pts = r["pts"]
            tier = r["tier"]
            # Distance between buildings along roadside
            spacing = 34.0 if tier == "arterial" else (28.0 if tier == "secondary" else 24.0)
            half_w = r["width"] * 0.5

            for i in range(len(pts) - 1):
                ax, az = pts[i]
                bx, bz = pts[i + 1]
                seg_len = math.hypot(bx - ax, bz - az)
                if seg_len < 16.0:
                    continue
                ux, uz = (bx - ax) / seg_len, (bz - az) / seg_len
                # Left & right unit normals
                nx, nz = -uz, ux
                rot_y = -math.atan2(uz, ux)

                num_slots = int(seg_len // spacing)
                for s_idx in range(num_slots):
                    t = (s_idx + 0.5) / max(1, num_slots)
                    px = ax + (bx - ax) * t
                    pz = az + (bz - az) * t

                    dist_center = math.hypot(px, pz)
                    # Denser in central Zhucheng, moderately spaced in outer districts
                    density = 0.78 if dist_center < 2200 else (0.62 if dist_center < 3800 else 0.45)

                    for side in (-1.0, 1.0):
                        if rng.random() > density:
                            continue

                        # Determine building dimensions by zone
                        if pz < -3000:  # North economic zone / college area
                            bw = rng.uniform(18.0, 38.0)
                            bd = rng.uniform(14.0, 26.0)
                            bh = rng.uniform(8.5, 19.0)
                        elif pz > 1800:  # South Fengxiang Lakeside area
                            bw = rng.uniform(16.0, 30.0)
                            bd = rng.uniform(12.0, 18.0)
                            bh = rng.uniform(12.0, 34.0)
                        elif dist_center < 1900:  # Downtown Zhucheng
                            bw = rng.uniform(15.0, 30.0)
                            bd = rng.uniform(12.0, 20.0)
                            bh = rng.uniform(12.0, 42.0) if rng.random() < 0.45 else rng.uniform(8.0, 20.0)
                        else:
                            bw = rng.uniform(14.0, 26.0)
                            bd = rng.uniform(11.0, 18.0)
                            bh = rng.uniform(9.0, 26.0)

                        setback = half_w + bd * 0.5 + rng.uniform(8.5, 16.0)
                        cx = px + nx * side * setback
                        cz = pz + nz * side * setback

                        if not (min_x + 40 <= cx <= max_x - 40 and min_z + 40 <= cz <= max_z - 40):
                            continue

                        rad = 0.52 * math.hypot(bw, bd)
                        if blocker.overlaps(cx, cz, rad) or in_excluded_area(cx, cz):
                            continue

                        style = classify_building_style({}, cx, cz, bh)
                        buildings.append({
                            "x": round(cx, 2),
                            "z": round(cz, 2),
                            "w": round(bw, 2),
                            "d": round(bd, 2),
                            "h": round(bh, 2),
                            "r": round(rot_y, 3),
                            "s": style,
                            "src": "procedural",
                        })
                        blocker.add(cx, cz, rad + 2.5)
                        proc_bldg_count += 1

    print(
        f"[Build] Features summary: roads={len(roads)}, waterPolys={len(water_polys)}, "
        f"waterways={len(waterways)}, parks={len(parks)}, "
        f"buildings={len(buildings)} (osm={osm_building_count}, global={global_bldg_count}, proc={proc_bldg_count})"
    )

    # 6. Compute road-snapped anchor poses
    manifest_anchors = []
    for a, ax, az in anchor_local:
        snapped = snap_anchor_to_road(ax, az, roads)
        manifest_anchors.append({
            "id": a["id"],
            "name": a["name"],
            "subtitle": a["subtitle"],
            "primary": a["primary"],
            "lat": a["lat"],
            "lon": a["lon"],
            "x": ax,
            "z": az,
            "spawn": snapped,
            "cameraPreset": a["cameraPreset"],
        })
        print(
            f"[Anchor] {a['name']}: landmark=({ax}, {az}) -> spawn=({snapped['x']}, {snapped['z']}) "
            f"yaw={snapped['yaw']} on '{snapped['roadName']}'"
        )

    # 7. Partition all features into 1000m x 1000m chunks
    chunks: dict[tuple[int, int], dict] = defaultdict(
        lambda: {"roads": [], "waterPolys": [], "waterways": [], "parks": [], "buildings": []}
    )

    def assign_polyline_to_chunks(pts: list[list[float]]) -> set[tuple[int, int]]:
        keys = set()
        for i in range(len(pts)):
            keys.add(chunk_coords(pts[i][0], pts[i][1]))
            if i + 1 < len(pts):
                mx = 0.5 * (pts[i][0] + pts[i + 1][0])
                mz = 0.5 * (pts[i][1] + pts[i + 1][1])
                keys.add(chunk_coords(mx, mz))
        return keys

    # Deduplicate road/waterway geometry by assigning to primary centroid chunk (with clean overlap check via bbox)
    # Assigning by centroid avoids duplicate meshes across chunk borders; streaming radius (>= 2 chunks = 2000m) ensures seamless continuity!
    for r in roads:
        pts = r["pts"]
        # Split long roads every ~220m so each segment belongs tightly to its local chunk
        seg_pts = [pts[0]]
        acc_len = 0.0
        for i in range(1, len(pts)):
            acc_len += math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
            seg_pts.append(pts[i])
            if acc_len >= 220.0 or i == len(pts) - 1:
                mid = seg_pts[len(seg_pts) // 2]
                ck = chunk_coords(mid[0], mid[1])
                chunks[ck]["roads"].append({
                    "tier": r["tier"],
                    "width": r["width"],
                    "lanes": r["lanes"],
                    "name": r["name"],
                    "bridge": r["bridge"],
                    "pts": seg_pts,
                })
                seg_pts = [pts[i]]
                acc_len = 0.0

    for ww in waterways:
        pts = ww["pts"]
        seg_pts = [pts[0]]
        acc_len = 0.0
        for i in range(1, len(pts)):
            acc_len += math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
            seg_pts.append(pts[i])
            if acc_len >= 260.0 or i == len(pts) - 1:
                mid = seg_pts[len(seg_pts) // 2]
                ck = chunk_coords(mid[0], mid[1])
                chunks[ck]["waterways"].append({
                    "name": ww["name"],
                    "width": ww["width"],
                    "pts": seg_pts,
                })
                seg_pts = [pts[i]]
                acc_len = 0.0

    for wp in water_polys:
        pts = wp["pts"]
        cx = sum(p[0] for p in pts) / len(pts)
        cz = sum(p[1] for p in pts) / len(pts)
        chunks[chunk_coords(cx, cz)]["waterPolys"].append(wp)

    for pk in parks:
        pts = pk["pts"]
        cx = sum(p[0] for p in pts) / len(pts)
        cz = sum(p[1] for p in pts) / len(pts)
        chunks[chunk_coords(cx, cz)]["parks"].append(pk)

    for b in buildings:
        ck = chunk_coords(b["x"], b["z"])
        # Compact array format: [x, z, w, d, h, rotY, style]
        chunks[ck]["buildings"].append([b["x"], b["z"], b["w"], b["d"], b["h"], b["r"], b["s"]])

    # 8. Write chunks and manifest
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    if CHUNKS_DIR.exists():
        for f in CHUNKS_DIR.glob("*.json"):
            f.unlink()
    CHUNKS_DIR.mkdir(parents=True, exist_ok=True)

    chunk_index = []
    for (gx, gz), cdata in sorted(chunks.items()):
        key = f"{gx}_{gz}"
        fname = f"chunk_{key}.json"
        (CHUNKS_DIR / fname).write_text(json.dumps(cdata, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        chunk_index.append({
            "gx": gx,
            "gz": gz,
            "file": f"chunks/{fname}",
            "roads": len(cdata["roads"]),
            "buildings": len(cdata["buildings"]),
        })

    # Build lightweight minimap dataset (arterial/secondary/collector roads + water polygons + waterways)
    minimap_roads = [
        {"tier": r["tier"], "pts": simplify_polyline([(p[0], p[1]) for p in r["pts"]], 14.0)}
        for r in roads
        if r["tier"] in ("arterial", "secondary", "collector")
    ]
    minimap_water = [
        simplify_polyline([(p[0], p[1]) for p in wp["pts"]], 16.0)
        for wp in water_polys
    ]
    minimap_rivers = [
        {"width": ww["width"], "pts": simplify_polyline([(p[0], p[1]) for p in ww["pts"]], 18.0)}
        for ww in waterways
    ]

    manifest = {
        "city": "诸城市 (Zhucheng, Weifang, Shandong)",
        "phase": "Phase 2 (Expanded Area + GlobalBuildingAtlas Heights + Modular Landmarks)",
        "origin": {"lat": ORIGIN_LAT, "lon": ORIGIN_LON},
        "bbox": BBOX,
        "boundsLocal": {
            "minX": round(min_x, 1),
            "maxX": round(max_x, 1),
            "minZ": round(min_z, 1),
            "maxZ": round(max_z, 1),
        },
        "chunkSize": CHUNK_SIZE,
        "elevationMode": "flat_phase1",
        "stats": {
            "chunks": len(chunk_index),
            "roads": len(roads),
            "waterPolys": len(water_polys),
            "waterways": len(waterways),
            "parks": len(parks),
            "buildingsTotal": len(buildings),
            "buildingsOsm": osm_building_count,
            "buildingsGlobal": global_bldg_count,
            "buildingsGbaHeights": gba_height_count,
            "buildingsProcedural": proc_bldg_count,
        },
        "anchors": manifest_anchors,
        "chunks": chunk_index,
        "minimap": {
            "roads": minimap_roads,
            "waterPolys": minimap_water,
            "rivers": minimap_rivers,
        },
    }

    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[Build] Wrote {manifest_path} ({manifest_path.stat().st_size / 1024:.1f} KB) and {len(chunk_index)} chunks.")


if __name__ == "__main__":
    main()
