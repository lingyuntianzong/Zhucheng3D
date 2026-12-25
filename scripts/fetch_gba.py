"""
Process GlobalBuildingAtlas (GBA, Zhu et al. 2025, ESSD) tiles for Zhucheng.

Inputs (download into scripts/cache/, all gitignored):
  scripts/cache/gba_odbl/e115_n40_e120_n35.geojson   GBA.ODbLPolygon tile (ODbL)  ~180 MB
      https://huggingface.co/datasets/zhu-xlab/GBA.ODbLPolygon
  scripts/cache/gba_lod1/e115_n40_e120_n35.json      GBA.LoD1 height dictionary (CC BY-NC 4.0) ~1.55 GB
      https://huggingface.co/datasets/zhu-xlab/GBA.LoD1

Output (gitignored cache consumed by build_chunks.py):
  scripts/cache/gba_buildings.json
      [{"id": "<osm way id>", "ring": [[lon, lat], ...], "height": float | null}, ...]

Notes:
  * The geojson header claims CRS84, but coordinates are clearly EPSG:3857 meters
    (same as the dataset README instructs: treat as EPSG:3857).
  * The LoD1 tile is one huge JSON object {"osm<id>CHN": {"height": .., "var": ..}}.
    We stream-scan it in chunks and keep only ids that fall inside the Zhucheng bbox.
"""
import json
import math
import re
import sys
import time
from pathlib import Path

from config import BBOX

CACHE_DIR = Path(__file__).parent / "cache"
ODBL_TILE = CACHE_DIR / "gba_odbl" / "e115_n40_e120_n35.geojson"
LOD1_TILE = CACHE_DIR / "gba_lod1" / "e115_n40_e120_n35.json"
OUT_PATH = CACHE_DIR / "gba_buildings.json"

EARTH_R = 6378137.0


def lon_to_merc_x(lon: float) -> float:
    return math.radians(lon) * EARTH_R


def lat_to_merc_y(lat: float) -> float:
    return math.log(math.tan(math.pi / 4.0 + math.radians(lat) / 2.0)) * EARTH_R


def merc_x_to_lon(x: float) -> float:
    return math.degrees(x / EARTH_R)


def merc_y_to_lat(y: float) -> float:
    return math.degrees(2.0 * math.atan(math.exp(y / EARTH_R)) - math.pi / 2.0)


PAIR_RE = re.compile(r"\[\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\]")
ID_RE = re.compile(r'"id"\s*:\s*"([^"]+)"')


def parse_odbl_tile() -> list[dict]:
    """Stream the ODbL polygon tile line by line and keep footprints inside BBOX."""
    if not ODBL_TILE.exists():
        raise FileNotFoundError(f"Missing {ODBL_TILE}; download the GBA.ODbLPolygon tile first.")

    min_x = lon_to_merc_x(BBOX["lon_min"]) - 80.0
    max_x = lon_to_merc_x(BBOX["lon_max"]) + 80.0
    min_y = lat_to_merc_y(BBOX["lat_min"]) - 80.0
    max_y = lat_to_merc_y(BBOX["lat_max"]) + 80.0

    kept: list[dict] = []
    total = 0
    t0 = time.time()
    with ODBL_TILE.open("r", encoding="utf-8", errors="ignore") as fh:
        for line in fh:
            if '"Feature"' not in line:
                continue
            total += 1
            m = ID_RE.search(line)
            if not m:
                continue
            pairs = PAIR_RE.findall(line)
            if len(pairs) < 4:
                continue
            xs = [float(p[0]) for p in pairs]
            ys = [float(p[1]) for p in pairs]
            if max(xs) < min_x or min(xs) > max_x or max(ys) < min_y or min(ys) > max_y:
                continue
            ring = [[round(merc_x_to_lon(x), 7), round(merc_y_to_lat(y), 7)] for x, y in zip(xs, ys)]
            kept.append({"id": m.group(1), "ring": ring, "height": None})
    print(f"[GBA] Scanned {total} features in {time.time() - t0:.1f}s -> {len(kept)} footprints inside bbox")
    return kept


def attach_heights(items: list[dict]) -> int:
    """Stream-scan the LoD1 dictionary for ids we kept; returns count with a height."""
    if not LOD1_TILE.exists():
        print(f"[GBA] LoD1 tile missing ({LOD1_TILE}); heights stay null.")
        return 0
    if LOD1_TILE.stat().st_size < 1_200_000_000:
        print("[GBA] LoD1 tile is still downloading (partial file); skipping height join for now.")
        return 0
    wanted = {f"osm{it['id']}CHN": it for it in items}
    pat = re.compile(rb'"(osm\d+CHN)"\s*:\s*\{\s*"height"\s*:\s*(-?[\d.eE+]+)')
    chunk_size = 16 * 1024 * 1024
    overlap = 512
    matched = 0
    t0 = time.time()
    with LOD1_TILE.open("rb") as fh:
        prev_tail = b""
        base_offset = 0
        while True:
            chunk = fh.read(chunk_size)
            if not chunk:
                break
            buf = prev_tail + chunk
            buf_start = base_offset - len(prev_tail)
            for m in pat.finditer(buf):
                key = m.group(1).decode("ascii", errors="ignore")
                if key not in wanted:
                    continue
                if buf_start + m.start() < base_offset:
                    continue  # already matched in previous window
                it = wanted[key]
                if it["height"] is None:
                    try:
                        h = float(m.group(2))
                        if 2.0 <= h <= 200.0:
                            it["height"] = round(h, 2)
                            matched += 1
                    except ValueError:
                        pass
            base_offset += len(chunk)
            prev_tail = buf[-overlap:]
    print(f"[GBA] Height join in {time.time() - t0:.1f}s: {matched}/{len(items)} footprints got a GBA height")
    return matched


def main():
    items = parse_odbl_tile()
    attach_heights(items)
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(items, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[GBA] Wrote {OUT_PATH} ({OUT_PATH.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
