/**
 * Fetch real 1-arcsecond (~30m) Skadi DEM elevation tiles (N35E119 & N36E119)
 * from AWS Mapzen public dataset (s3://elevation-tiles-prod/skadi/) and bake a
 * compact local elevation heightfield covering Zhucheng 3D's exact bounds into
 * public/data/elevation.json!
 */
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';

const manifest = JSON.parse(fs.readFileSync('public/data/manifest.json', 'utf8'));
const ORIGIN_LAT = manifest.origin.lat; // 36.0
const ORIGIN_LON = manifest.origin.lon; // 119.405
const METERS_PER_DEG_LAT = 111132.92;
const METERS_PER_DEG_LON = 111319.49 * Math.cos((ORIGIN_LAT * Math.PI) / 180);

const CACHE_DIR = path.join('scripts', 'cache', 'dem');
fs.mkdirSync(CACHE_DIR, { recursive: true });

async function getHgtTile(tileName) {
  const folder = tileName.slice(0, 3); // N35 or N36
  const cached = path.join(CACHE_DIR, `${tileName}.hgt`);
  if (fs.existsSync(cached)) {
    console.log(`[DEM] Using cached ${cached}`);
    return fs.readFileSync(cached);
  }
  const url = `https://s3.amazonaws.com/elevation-tiles-prod/skadi/${folder}/${tileName}.hgt.gz`;
  console.log(`[DEM] Downloading ${url} ...`);
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Failed to fetch ${url}: HTTP ${resp.status}`);
  const gz = Buffer.from(await resp.arrayBuffer());
  const raw = zlib.gunzipSync(gz);
  fs.writeFileSync(cached, raw);
  console.log(`[DEM] Saved ${cached} (${(raw.length / 1024 / 1024).toFixed(2)} MB)`);
  return raw;
}

function sampleTile(buf, lat, lon, tileLat, tileLon) {
  // Standard SRTM1 / Skadi 1-arcsecond HGT: 3601 x 3601 big-endian int16
  const N = Math.round(Math.sqrt(buf.length / 2));
  const rowF = (tileLat + 1 - lat) * (N - 1);
  const colF = (lon - tileLon) * (N - 1);
  const r0 = Math.max(0, Math.min(N - 2, Math.floor(rowF)));
  const c0 = Math.max(0, Math.min(N - 2, Math.floor(colF)));
  const fr = rowF - r0;
  const fc = colF - c0;

  const read = (r, c) => {
    const val = buf.readInt16BE((r * N + c) * 2);
    return val === -32768 ? 60 : val;
  };
  const h00 = read(r0, c0);
  const h01 = read(r0, c0 + 1);
  const h10 = read(r0 + 1, c0);
  const h11 = read(r0 + 1, c0 + 1);
  return (h00 * (1 - fc) + h01 * fc) * (1 - fr) + (h10 * (1 - fc) + h11 * fc) * fr;
}

async function main() {
  const [buf35, buf36] = await Promise.all([getHgtTile('N35E119'), getHgtTile('N36E119')]);
  const sampleLatLon = (lat, lon) =>
    lat < 36.0 ? sampleTile(buf35, lat, lon, 35, 119) : sampleTile(buf36, lat, lon, 36, 119);

  // Sample Zhucheng local grid covering full boundsLocal with 600m buffer at 60m resolution (~170 x 260 grid -> ultra compact!)
  const b = manifest.boundsLocal;
  const minX = Math.floor((b.minX - 600) / 60) * 60;
  const maxX = Math.ceil((b.maxX + 600) / 60) * 60;
  const minZ = Math.floor((b.minZ - 600) / 60) * 60;
  const maxZ = Math.ceil((b.maxZ + 600) / 60) * 60;
  const step = 60;
  const cols = Math.round((maxX - minX) / step) + 1;
  const rows = Math.round((maxZ - minZ) / step) + 1;

  // Compute reference datum at Cangwan Park (-286, 819) so Cangwan Park sits smoothly near y = 0.0
  const cangwanLat = ORIGIN_LAT - 819 / METERS_PER_DEG_LAT;
  const cangwanLon = ORIGIN_LON + (-286) / METERS_PER_DEG_LON;
  const rawCangwanElev = sampleLatLon(cangwanLat, cangwanLon);

  const rawGrid = new Float32Array(cols * rows);
  let minE = Infinity, maxE = -Infinity;
  for (let r = 0; r < rows; r++) {
    const z = minZ + r * step;
    const lat = ORIGIN_LAT - z / METERS_PER_DEG_LAT;
    for (let c = 0; c < cols; c++) {
      const x = minX + c * step;
      const lon = ORIGIN_LON + x / METERS_PER_DEG_LON;
      const h = sampleLatLon(lat, lon);
      rawGrid[r * cols + c] = h;
      if (h < minE) minE = h;
      if (h > maxE) maxE = h;
    }
  }

  // One gentle 3x3 Gaussian-like smoothing pass to remove 30m quantization staircase artifacts while keeping real hills/valleys!
  const smooth = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0, wSum = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const rr = Math.max(0, Math.min(rows - 1, r + dr));
          const cc = Math.max(0, Math.min(cols - 1, c + dc));
          const w = dr === 0 && dc === 0 ? 4 : dr === 0 || dc === 0 ? 2 : 1;
          sum += rawGrid[rr * cols + cc] * w;
          wSum += w;
        }
      }
      smooth[r * cols + c] = sum / wSum;
    }
  }

  // Store elevations in decimeters (int = round((elev - datum) * 10)) for tiny JSON payload!
  const datum = Math.round(rawCangwanElev * 10) / 10;
  const heightsDm = Array.from(smooth, (v) => Math.round((v - datum) * 10));

  const out = {
    source: 'Skadi DEM 1-arcsecond (AWS Mapzen elevation-tiles-prod N35E119 + N36E119)',
    datumMetersASL: datum,
    minX,
    minZ,
    step,
    cols,
    rows,
    minRelMeters: +(minE - datum).toFixed(1),
    maxRelMeters: +(maxE - datum).toFixed(1),
    heightsDm,
  };

  fs.writeFileSync('public/data/elevation.json', JSON.stringify(out));
  console.log(`[DEM] Baked public/data/elevation.json (${cols}x${rows}, ${(fs.statSync('public/data/elevation.json').size / 1024).toFixed(1)} KB)`);
  console.log(`[DEM] Absolute range: ${minE.toFixed(1)}m .. ${maxE.toFixed(1)}m ASL | Datum (Cangwan): ${datum}m ASL`);
  console.log('[DEM] Anchor real elevations (ASL / relative to Cangwan):');
  for (const a of manifest.anchors) {
    const e = sampleLatLon(a.lat, a.lon);
    console.log(`  ${a.id.padEnd(22)} (${a.name}): ${e.toFixed(1)}m ASL  (rel ${(e - datum >= 0 ? '+' : '')}${(e - datum).toFixed(1)}m)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
