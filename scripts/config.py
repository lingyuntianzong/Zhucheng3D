"""
Zhucheng 3D GIS Pipeline Configuration
Phase 2 Coverage: North to the Weihe River / Zhufeng area (36.0700 N),
South to Fanhua High School South-Lake Campus (35.9430 N).
"""
import math

# Local tangent-plane origin: Zhucheng urban center (near Chaoran Tai 超然台)
ORIGIN_LAT = 36.0000
ORIGIN_LON = 119.4050

# Phase 2 WGS-84 Bounding Box
# North 36.0700: covers Weihe Park, Beihuan Rd Weihe Bridge, Zhufeng Community and
#   the northern Economic Development Zone up to the G22 expressway edge.
# South 35.9430: covers Fanhua High School South-Lake Campus (35.9505) + buffer.
BBOX = {
    "lat_min": 35.9440,
    "lat_max": 36.0700,
    "lon_min": 119.3600,
    "lon_max": 119.4550,
}

# Chunk grid size in meters (1 km x 1 km)
CHUNK_SIZE = 1000.0

# Key teleport & landmark anchors (WGS-84)
ANCHORS = [
    {
        "id": "weifang_tech_college",
        "name": "潍坊市工程技师学院",
        "subtitle": "北核心锚点 · 经济开发区和平北街 / 诸冯街片区",
        "lat": 36.04335,
        "lon": 119.40365,
        "primary": True,
        "landmarkRadius": 160.0,
        "cameraPreset": {"offset": [-75, 28, 70], "lookAtOffset": [0, 10, 0]},
    },
    {
        "id": "weihe_bridge",
        "name": "潍河大桥",
        "subtitle": "跨河地标 · 北环路跨潍河 · 潍河公园北侧",
        "lat": 36.03170,
        "lon": 119.41010,
        "primary": True,
        "landmarkRadius": 150.0,
        "cameraPreset": {"offset": [-95, 26, 70], "lookAtOffset": [0, 4, 0]},
    },
    {
        "id": "weihe_park",
        "name": "潍河公园",
        "subtitle": "滨水景观 · 潍河南岸",
        "lat": 36.02593,
        "lon": 119.40465,
        "primary": False,
        "landmarkRadius": 120.0,
        "cameraPreset": {"offset": [-60, 22, 65], "lookAtOffset": [0, 6, -15]},
    },
    {
        "id": "dinosaur_park",
        "name": "恐龙公园",
        "subtitle": "城市公园 · 诸城恐龙博物馆",
        "lat": 36.01141,
        "lon": 119.38920,
        "primary": False,
        "landmarkRadius": 130.0,
        "cameraPreset": {"offset": [60, 26, 60], "lookAtOffset": [0, 8, 0]},
    },
    {
        "id": "chaoran_tai",
        "name": "超然台",
        "subtitle": "主城地标 · 诸城老城中心",
        "lat": 35.99845,
        "lon": 119.40436,
        "primary": False,
        "landmarkRadius": 130.0,
        "cameraPreset": {"offset": [55, 24, 65], "lookAtOffset": [0, 12, 0]},
    },
    {
        "id": "heping_street",
        "name": "和平街商圈",
        "subtitle": "沿街商铺 · 和平街 / 人民路商业核心",
        "lat": 35.99520,
        "lon": 119.40100,
        "primary": False,
        "landmarkRadius": 110.0,
        "cameraPreset": {"offset": [62, 22, 58], "lookAtOffset": [0, 8, 0]},
    },
    {
        "id": "fengxiang_lakeside",
        "name": "枫香湖畔",
        "subtitle": "南锚点 · 密州街道南环路 / 枫香湖东岸",
        "lat": 35.97691,
        "lon": 119.41835,
        "primary": True,
        "landmarkRadius": 140.0,
        "cameraPreset": {"offset": [-85, 24, -45], "lookAtOffset": [-20, 8, 10]},
    },
    {
        "id": "fanhua_high_school",
        "name": "繁华高中",
        "subtitle": "南湖校区 · 南湖生态区龙华街",
        "lat": 35.950534,
        "lon": 119.4263691,
        "primary": True,
        "landmarkRadius": 210.0,
        "cameraPreset": {"offset": [95, 34, 105], "lookAtOffset": [0, 10, 0]},
    },
]

METERS_PER_DEG_LAT = 111132.92
METERS_PER_DEG_LON = 111319.49 * math.cos(math.radians(ORIGIN_LAT))


def wgs84_to_local(lat: float, lon: float) -> tuple[float, float]:
    """Convert WGS-84 (lat, lon) to Three.js local meters (x=East, z=-North)."""
    x = (lon - ORIGIN_LON) * METERS_PER_DEG_LON
    z = -(lat - ORIGIN_LAT) * METERS_PER_DEG_LAT
    return round(x, 2), round(z, 2)


def local_to_wgs84(x: float, z: float) -> tuple[float, float]:
    """Inverse projection from local meters (x, z) to WGS-84 (lat, lon)."""
    lon = ORIGIN_LON + x / METERS_PER_DEG_LON
    lat = ORIGIN_LAT - z / METERS_PER_DEG_LAT
    return lat, lon
