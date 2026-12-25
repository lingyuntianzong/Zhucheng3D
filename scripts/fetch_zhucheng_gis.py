"""
Fetch open-source GIS data for Zhucheng (诸城):
1. OpenStreetMap via Overpass API: roads, waterways/lakes, parks/green spaces, existing OSM buildings.
2. Open Global Building Footprints (attempt Microsoft Global ML Building Footprints quadkey tile
   with strict timeout; automatically fall back to OSM + procedural road-aligned infill if unavailable).
"""
import csv
import gzip
import io
import json
import math
import os
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from config import BBOX

CACHE_DIR = Path(__file__).parent / "cache"
CACHE_DIR.mkdir(parents=True, exist_ok=True)

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
]


def http_post(url: str, data_bytes: bytes, timeout: int = 90) -> bytes:
    req = urllib.request.Request(
        url,
        data=data_bytes,
        headers={
            "User-Agent": "Zhucheng3D-GIS-Pipeline/1.0 (Open-Source Stylized City MVP)",
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def http_get(url: str, timeout: int = 25) -> bytes:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Zhucheng3D-GIS-Pipeline/1.0"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def fetch_osm_data(force: bool = False) -> Path:
    out_path = CACHE_DIR / "osm_raw.json"
    if out_path.exists() and not force:
        print(f"[OSM] Using cached {out_path} ({out_path.stat().st_size / 1024:.1f} KB)")
        return out_path

    s, w, n, e = BBOX["lat_min"], BBOX["lon_min"], BBOX["lat_max"], BBOX["lon_max"]
    bbox_str = f"{s},{w},{n},{e}"

    query = f"""
[out:json][timeout:90];
(
  way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|residential|unclassified|living_street)$"]({bbox_str});
  way["natural"="water"]({bbox_str});
  relation["natural"="water"]({bbox_str});
  way["waterway"~"^(river|canal|stream|riverbank)$"]({bbox_str});
  relation["waterway"="riverbank"]({bbox_str});
  way["landuse"~"^(reservoir|basin|grass|forest|meadow|recreation_ground|village_green)$"]({bbox_str});
  way["leisure"~"^(park|garden|pitch|nature_reserve)$"]({bbox_str});
  relation["leisure"="park"]({bbox_str});
  way["building"]({bbox_str});
  relation["building"]({bbox_str});
);
out body;
>;
out skel qt;
""".strip()

    payload = ("data=" + urllib.parse.quote(query)).encode("utf-8")
    last_err = None
    for endpoint in OVERPASS_ENDPOINTS:
        try:
            print(f"[OSM] Querying {endpoint} for bbox ({bbox_str}) ...")
            t0 = time.time()
            raw = http_post(endpoint, payload, timeout=100)
            parsed = json.loads(raw.decode("utf-8"))
            elements = parsed.get("elements", [])
            print(f"[OSM] Success in {time.time() - t0:.1f}s: {len(elements)} elements")
            out_path.write_bytes(raw)
            return out_path
        except Exception as exc:
            last_err = exc
            print(f"[OSM] Endpoint {endpoint} failed: {exc}")

    raise RuntimeError(f"All Overpass endpoints failed. Last error: {last_err}")


def latlon_to_quadkey(lat: float, lon: float, zoom: int = 9) -> str:
    """Compute Bing Maps QuadKey for Microsoft Global ML Building Footprints."""
    lat = max(-85.05112878, min(85.05112878, lat))
    sin_lat = math.sin(math.radians(lat))
    x = int(((lon + 180.0) / 360.0) * (1 << zoom))
    y = int((0.5 - math.log((1 + sin_lat) / (1 - sin_lat)) / (4 * math.pi)) * (1 << zoom))
    qk = []
    for i in range(zoom, 0, -1):
        digit = 0
        mask = 1 << (i - 1)
        if x & mask:
            digit += 1
        if y & mask:
            digit += 2
        qk.append(str(digit))
    return "".join(qk)


def try_fetch_ms_buildings(force: bool = False) -> Path | None:
    """
    Attempt to fetch open Microsoft Global ML Building Footprints for Zhucheng's zoom-9 quadkey.
    Strict timeout & size guard: if unavailable or too large, returns None so pipeline gracefully
    falls back to OSM + procedural road-aligned urban infill.
    """
    out_path = CACHE_DIR / "global_buildings.json"
    if out_path.exists() and not force:
        print(f"[Buildings] Using cached {out_path} ({out_path.stat().st_size / 1024:.1f} KB)")
        return out_path

    center_lat = (BBOX["lat_min"] + BBOX["lat_max"]) / 2
    center_lon = (BBOX["lon_min"] + BBOX["lon_max"]) / 2
    qks = {
        latlon_to_quadkey(BBOX["lat_min"], BBOX["lon_min"], 9),
        latlon_to_quadkey(BBOX["lat_max"], BBOX["lon_max"], 9),
        latlon_to_quadkey(center_lat, center_lon, 9),
    }
    print(f"[Buildings] Checking Microsoft Global ML Building Footprints for quadkeys {sorted(qks)} ...")

    index_url = "https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv"
    try:
        raw_csv = http_get(index_url, timeout=20).decode("utf-8", errors="ignore")
    except Exception as exc:
        print(f"[Buildings] Global index unreachable ({exc}); will use OSM + procedural infill.")
        return None

    matched_urls: list[tuple[str, str]] = []
    reader = csv.DictReader(io.StringIO(raw_csv))
    for row in reader:
        qk = (row.get("QuadKey") or "").strip()
        if qk in qks:
            url = (row.get("Url") or "").strip()
            loc = (row.get("Location") or "").strip()
            if url:
                matched_urls.append((loc, url))

    if not matched_urls:
        print("[Buildings] No matching quadkey tile found in MS Global Buildings index; falling back.")
        return None

    s, w, n, e = BBOX["lat_min"], BBOX["lon_min"], BBOX["lat_max"], BBOX["lon_max"]
    collected = []

    for loc, url in matched_urls[:2]:
        try:
            print(f"[Buildings] Streaming {loc} tile: {url} ...")
            req = urllib.request.Request(url, headers={"User-Agent": "Zhucheng3D-GIS-Pipeline/1.0"})
            with urllib.request.urlopen(req, timeout=35) as resp:
                content_len = resp.headers.get("Content-Length")
                if content_len and int(content_len) > 45 * 1024 * 1024:
                    print(f"[Buildings] Tile too large ({int(content_len)/1024/1024:.1f} MB > 45 MB guard); skipping.")
                    continue
                gz_bytes = resp.read()
            with gzip.GzipFile(fileobj=io.BytesIO(gz_bytes)) as gz:
                for line in gz:
                    if not line.strip():
                        continue
                    feat = json.loads(line)
                    geom = feat.get("geometry") or {}
                    if geom.get("type") != "Polygon":
                        continue
                    ring = (geom.get("coordinates") or [[]])[0]
                    if len(ring) < 4:
                        continue
                    # Quick BBox test on first vertex
                    lon0, lat0 = ring[0][0], ring[0][1]
                    if s <= lat0 <= n and w <= lon0 <= e:
                        props = feat.get("properties") or {}
                        h = props.get("height")
                        collected.append({
                            "ring": ring,
                            "height": float(h) if (h is not None and float(h) > 0) else None,
                            "source": "ms_buildings",
                        })
        except Exception as exc:
            print(f"[Buildings] Failed reading tile {url}: {exc}")

    if collected:
        out_path.write_text(json.dumps(collected), encoding="utf-8")
        print(f"[Buildings] Extracted {len(collected)} global building footprints inside Zhucheng BBox!")
        return out_path

    print("[Buildings] 0 footprints extracted from global tiles; falling back to OSM + procedural infill.")
    return None


def main():
    force = "--force" in sys.argv
    fetch_osm_data(force=force)
    try_fetch_ms_buildings(force=force)
    print("[Fetch] Done.")


if __name__ == "__main__":
    main()
