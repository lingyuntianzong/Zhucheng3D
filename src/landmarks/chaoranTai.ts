import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { terrainField } from '../world/terrain';
import { addHallFrame, DOOR_HEIGHT, DOOR_WIDTH, HALL_LAYOUTS, hallShell } from './hallEntrances';
import { createSignboard } from './signage';
import { addFoundationSkirt, localToWorld } from './terrainHelpers';
import { LandmarkModule } from './types';

/**
 * Build a true trapezoidal battered (sloped) masonry wall block from y=0 to y=height
 * with verified CCW outward normals and world-metric UV tiling.
 */
function createBatteredBoxGeometry(
  botW: number,
  botD: number,
  topW: number,
  topD: number,
  height: number,
  tileMeters = 5.5,
): THREE.BufferGeometry {
  const bw = botW * 0.5;
  const bd = botD * 0.5;
  const tw = topW * 0.5;
  const td = topD * 0.5;

  const b0: [number, number, number] = [-bw, 0, -bd];
  const b1: [number, number, number] = [bw, 0, -bd];
  const b2: [number, number, number] = [bw, 0, bd];
  const b3: [number, number, number] = [-bw, 0, bd];

  const t0: [number, number, number] = [-tw, height, -td];
  const t1: [number, number, number] = [tw, height, -td];
  const t2: [number, number, number] = [tw, height, td];
  const t3: [number, number, number] = [-tw, height, td];

  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  let v = 0;

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    uScale: number,
    vScale: number,
  ) => {
    pos.push(...p0, ...p1, ...p2, ...p3);
    uvs.push(0, 0, uScale, 0, uScale, vScale, 0, vScale);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    v += 4;
  };

  // South (+Z), North (-Z), East (+X), West (-X), Top (+Y) — all CCW outward
  pushQuad(b3, b2, t2, t3, botW / tileMeters, height / tileMeters);
  pushQuad(b1, b0, t0, t1, botW / tileMeters, height / tileMeters);
  pushQuad(b2, b1, t1, t2, botD / tileMeters, height / tileMeters);
  pushQuad(b0, b3, t3, t0, botD / tileMeters, height / tileMeters);
  pushQuad(t3, t2, t1, t0, topW / tileMeters, topD / tileMeters);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Procedural 512x512 weathered Chinese blue-grey ancient brick masonry texture */
function createAncientBrickTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#8b8e92';
  ctx.fillRect(0, 0, size, size);

  const rows = 24;
  const cols = 10;
  const rh = size / rows;
  const cw = size / cols;
  const tones = ['#7d8289', '#888d93', '#73787f', '#92969b', '#6d7279', '#83878c'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const bx = col * cw + offset;
      const by = r * rh;
      const h = ((r * 31 + col * 17 + 7) & 0xff) % tones.length;
      ctx.fillStyle = tones[h];
      ctx.fillRect(bx + 1.5, by + 1.5, cw - 3, rh - 2.6);

      // Subtle brick top highlight & lower mortar shadow
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(bx + 1.5, by + 1.5, cw - 3, 2);
      ctx.fillStyle = 'rgba(20,24,30,0.12)';
      ctx.fillRect(bx + 1.5, by + rh - 3, cw - 3, 2);
    }
  }

  // Subtle vertical weathering streaks
  for (let i = 0; i < 42; i++) {
    const sx = (i * 59) % size;
    const sw = 4 + (i % 9);
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, 'rgba(42,46,52,0.12)');
    g.addColorStop(0.5, 'rgba(42,46,52,0.02)');
    g.addColorStop(1, 'rgba(38,42,46,0.16)');
    ctx.fillStyle = g;
    ctx.fillRect(sx, 0, sw, size);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Procedural granite forecourt square paver texture */
function createPlazaTileTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#dcd7cf';
  ctx.fillRect(0, 0, 256, 256);

  const step = 32;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const shade = ((x * 7 + y * 13) % 11) - 5;
      ctx.fillStyle = `rgb(${216 + shade}, ${212 + shade}, ${204 + shade})`;
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Vertical carved white marble tablet ("超然台" 竖排题字石匾) matching real street view */
function createVerticalMarblePlaque(): { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial } {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#ece9e2';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle carved marble bevel frame
  ctx.strokeStyle = '#bcb7ad';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 232, 488);
  ctx.strokeStyle = '#d3cfc6';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 208, 464);

  // Crisp traditional vertical calligraphy
  ctx.fillStyle = '#2d2b28';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 108px "KaiTi", "STKaiti", "SimSun", serif';
  ctx.fillText('超', 128, 125);
  ctx.fillText('然', 128, 258);
  ctx.fillText('台', 128, 392);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.62,
    metalness: 0.04,
    emissive: new THREE.Color('#fff2d6'),
    emissiveMap: tex,
    emissiveIntensity: 0.05,
  });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xd6d2c9, roughness: 0.75 });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 3.3, 0.24),
    [sideMat, sideMat, sideMat, sideMat, frontMat, frontMat],
  );
  mesh.castShadow = true;
  return { mesh, mat: frontMat };
}

/** Traditional Chinese Xieshan (歇山顶) hip-and-gable hall with dark timber colonnade & swept eaves */
function createClassicalHall(
  width: number,
  depth: number,
  wallH: number,
  roofH: number,
  timberMat: THREE.Material,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  ridgeMat: THREE.Material,
  glowMat: THREE.Material,
  main = false,
): THREE.Group {
  const g = new THREE.Group();

  // Stone podium step
  const step = new THREE.Mesh(new THREE.BoxGeometry(width + 1.6, 0.5, depth + 1.6), ridgeMat);
  step.position.y = 0.25;
  step.receiveShadow = true;
  g.add(step);

  // Inner dark-timber hall core + lattice window glow band
  const coreGeo = main
    ? hallShell(width - 1.4, wallH, depth - 1.4, DOOR_WIDTH, DOOR_HEIGHT + 0.02)
    : new THREE.BoxGeometry(width - 1.4, wallH, depth - 1.4);
  const core = new THREE.Mesh(coreGeo, wallMat);
  core.position.y = 0.5 + wallH * 0.5;
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);

  if (main) {
    // Each storey has its own lattice band. Neither wraps a horizontal slab
    // through the gallery; the lower one stops at the entrance jambs.
    for (const upper of [false, true]) {
      const glazing = new THREE.Mesh(
        hallShell(width - 1.1, 2.35, depth - 1.1, upper ? 0 : DOOR_WIDTH, 2.35, 'band'), glowMat,
      );
      glazing.position.y = upper ? 6.65 : 2.65;
      g.add(glazing);
    }
  } else {
    const windowBand = new THREE.Mesh(new THREE.BoxGeometry(width - 1.1, wallH * 0.48, depth - 1.1), glowMat);
    windowBand.position.y = 0.5 + wallH * 0.52;
    g.add(windowBand);
  }

  // Perimeter dark timber columns
  const colsX = Math.max(4, Math.round(width / 3.4));
  for (let i = 0; i <= colsX; i++) {
    const cx = -width * 0.5 + 0.35 + (i / colsX) * (width - 0.7);
    for (const sz of [-1, 1]) {
      if (main && sz > 0 && Math.abs(cx) < DOOR_WIDTH / 2 + 0.25) continue;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, wallH, 8), timberMat);
      col.position.set(cx, 0.5 + wallH * 0.5, sz * (depth * 0.5 - 0.3));
      col.castShadow = true;
      g.add(col);
    }
  }

  // Timber architrave beam & dougong bracket band
  const beamY = 0.5 + wallH;
  const architrave = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.55, depth + 0.6), timberMat);
  architrave.position.y = beamY - 0.1;
  g.add(architrave);

  // Lower flared eave skirt (4-sided hipped skirt)
  const eaveW = width + 3.6;
  const eaveD = depth + 3.2;
  const lowerH = roofH * 0.45;
  const midW = width - 1.2;
  const midD = depth * 0.52;
  const lowerRoof = new THREE.Mesh(createBatteredBoxGeometry(eaveW, eaveD, midW, midD, lowerH, 3.0), roofMat);
  lowerRoof.position.y = beamY + 0.1;
  lowerRoof.castShadow = true;
  g.add(lowerRoof);

  // Upper gable-roof section (Xieshan upper ridge)
  const upperH = roofH * 0.58;
  const upperRoof = new THREE.Mesh(
    createBatteredBoxGeometry(midW + 0.6, midD + 0.6, midW - 0.6, 0.45, upperH, 3.0),
    roofMat,
  );
  upperRoof.position.y = beamY + lowerH;
  upperRoof.castShadow = true;
  g.add(upperRoof);

  // Crisp horizontal main ridge (正脊) + upturned dragon-tail finials (吻兽)
  const ridgeY = beamY + lowerH + upperH + 0.22;
  const mainRidge = new THREE.Mesh(new THREE.BoxGeometry(midW - 0.2, 0.48, 0.42), ridgeMat);
  mainRidge.position.y = ridgeY;
  g.add(mainRidge);

  for (const sx of [-1, 1]) {
    const finial = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 0.46), ridgeMat);
    finial.position.set(sx * (midW * 0.5 - 0.25), ridgeY + 0.32, 0);
    finial.rotation.z = sx * -0.22;
    g.add(finial);
  }

  return g;
}

/** Iconic double-eave square corner pavilion (东角楼 · 重檐四角攒尖顶) */
function createCornerPavilion(
  timberMat: THREE.Material,
  roofMat: THREE.Material,
  ridgeMat: THREE.Material,
  glowMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const s = 6.2;

  // Base platform
  const base = new THREE.Mesh(new THREE.BoxGeometry(s + 1.0, 0.5, s + 1.0), ridgeMat);
  base.position.y = 0.25;
  g.add(base);

  // Four corner posts + mid-railing
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 3.6, 8), timberMat);
      col.position.set(sx * (s * 0.42), 2.3, sz * (s * 0.42));
      col.castShadow = true;
      g.add(col);
    }
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(s - 0.5, 0.85, s - 0.5), timberMat);
  rail.position.y = 0.92;
  g.add(rail);

  const core = new THREE.Mesh(new THREE.BoxGeometry(s - 1.6, 3.2, s - 1.6), glowMat);
  core.position.y = 2.1;
  g.add(core);

  // Lower flared square eave
  const lowerEave = new THREE.Mesh(createBatteredBoxGeometry(s + 3.0, s + 3.0, s - 1.0, s - 1.0, 1.5, 2.5), roofMat);
  lowerEave.position.y = 3.9;
  lowerEave.castShadow = true;
  g.add(lowerEave);

  // Upper clerestory neck
  const neck = new THREE.Mesh(new THREE.BoxGeometry(s - 1.9, 1.45, s - 1.9), timberMat);
  neck.position.y = 5.9;
  g.add(neck);

  // Upper steep pyramidal roof (四角攒尖顶)
  const upperRoof = new THREE.Mesh(createBatteredBoxGeometry(s + 0.8, s + 0.8, 0.35, 0.35, 2.55, 2.5), roofMat);
  upperRoof.position.y = 6.5;
  upperRoof.castShadow = true;
  g.add(upperRoof);

  // Gilded finial spire (宝顶)
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.1, 6), ridgeMat);
  spire.position.y = 9.5;
  g.add(spire);

  return g;
}

/** Traditional stone lantern (石灯笼) flanking Chaoran Tai bastion */
function createStoneLantern(stoneMat: THREE.Material, lampMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 0.55, 6), stoneMat);
  base.position.y = 0.275;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.25, 6), stoneMat);
  shaft.position.y = 1.15;
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.32, 0.28, 6), stoneMat);
  tray.position.y = 1.9;
  const box = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.55, 6), lampMat);
  box.position.y = 2.3;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.58, 6), stoneMat);
  cap.position.y = 2.82;
  g.add(base, shaft, tray, box, cap);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
}

/**
 * 主城文化地标：诸城超然台（Phase 3B 实景高精度精修版）
 * 严格对标 refs/chaoran_tai/01_satellite_top.png、02_street_front.png、03_street_context.png 与 notes.md：
 * 青灰砖石收分城台 + 浅灰条石台基 + 中央马面方台 + 东角台 + 汉白玉「超然台」竖匾 +
 * 东侧贴墙斜坡道 + 城墙垛口 + 黛青瓦歇山顶主殿与东西配殿 + 东角楼重檐四角攒尖顶 +
 * 前广场花岗岩石球、石灯笼、绿篱、高杆投光灯、北关路黑色仿古双臂路灯、公共单车桩与斑马线。
 */
export const chaoranTaiLandmark: LandmarkModule = {
  id: 'chaoran_tai',
  name: '超然台',
  excludeRadius: 120,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_chaoran_tai';
    root.position.set(anchor.x, 0, anchor.z);

    // Local +Z faces south toward 北关路 (road centerline at local z ≈ +55 m)
    const entry = HALL_LAYOUTS.chaoran;
    const rotY = entry.rotation;
    root.rotation.y = rotY;

    const anchorY = terrainField.getHeight(anchor.x, anchor.z);
    const toWorld = (lx: number, lz: number): [number, number] => localToWorld(anchor.x, anchor.z, rotY, lx, lz);
    const landY = (lx: number, lz: number): number => {
      const [wx, wz] = toWorld(lx, lz);
      return terrainField.getLandHeight(wx, wz) - anchorY;
    };
    const roadY = (lx: number, lz: number): number => {
      const [wx, wz] = toWorld(lx, lz);
      return terrainField.getHeight(wx, wz) - anchorY;
    };

    const brickTex = createAncientBrickTexture();
    const brickMat = new THREE.MeshStandardMaterial({
      map: brickTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    const plinthStone = new THREE.MeshStandardMaterial({ color: 0xc9c6be, roughness: 0.9 });
    const parapetMat = new THREE.MeshStandardMaterial({
      color: 0xebedf0,
      map: brickTex,
      roughness: 0.9,
    });
    const terraceFloorMat = new THREE.MeshStandardMaterial({ color: 0xbcb8ae, roughness: 0.92 });
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x3b2822, roughness: 0.72 });
    const hallWallMat = new THREE.MeshStandardMaterial({ color: 0x563932, roughness: 0.78 });
    const roofTileMat = new THREE.MeshStandardMaterial({ color: 0x363d46, roughness: 0.64, metalness: 0.08 });
    const ridgeStoneMat = new THREE.MeshStandardMaterial({ color: 0x6f757d, roughness: 0.75 });
    const plazaMat = new THREE.MeshStandardMaterial({
      map: createPlazaTileTexture(),
      roughness: 0.9,
    });
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x39763b, roughness: 0.92 });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x5ea655, roughness: 0.94 });
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0xd0cbc2, roughness: 0.72 });
    const ironBlackMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.5, metalness: 0.55 });
    const whiteMetalMat = new THREE.MeshStandardMaterial({ color: 0xe6eaee, roughness: 0.42, metalness: 0.35 });
    const bikeRedMat = new THREE.MeshStandardMaterial({ color: 0xcf382f, roughness: 0.55 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.8 });

    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: new THREE.Color(0xffb84d),
      emissiveIntensity: 0.18,
      roughness: 0.4,
    });
    const hallGlowMat = new THREE.MeshStandardMaterial({
      color: 0x3c2c24,
      emissive: new THREE.Color(0xffbe6b),
      emissiveIntensity: 0.08,
      roughness: 0.6,
    });
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff5dc,
      emissive: new THREE.Color(0xffd27d),
      emissiveIntensity: 0.12,
      roughness: 0.3,
    });

    const signMats: THREE.MeshStandardMaterial[] = [];

    // ---------------- 1. Forecourt Plaza & Landscaping (deepened to 1.8m skirt, top strictly at -0.02) ----------------
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(116, 1.8, 34), plazaMat);
    plaza.position.set(0, -0.92, 32);
    plaza.receiveShadow = true;
    root.add(plaza);

    // Side manicured boxwood hedges & lawn beds flanking central open plaza
    for (const sx of [-1, 1]) {
      const lawn = new THREE.Mesh(new THREE.BoxGeometry(36, 0.14, 18), grassMat);
      lawn.position.set(sx * 36, -0.02, 33);
      lawn.receiveShadow = true;
      root.add(lawn);

      // Low trimmed dark-green boxwood hedge border around the lawn
      const hedgeFront = new THREE.Mesh(new THREE.BoxGeometry(36.4, 0.72, 1.4), hedgeMat);
      hedgeFront.position.set(sx * 36, 0.36, 42.2);
      hedgeFront.castShadow = true;
      hedgeFront.receiveShadow = true;
      root.add(hedgeFront);

      const hedgeInner = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.72, 18.4), hedgeMat);
      hedgeInner.position.set(sx * 18.2, 0.36, 33);
      hedgeInner.castShadow = true;
      root.add(hedgeInner);

      // North-side Beiguan Rd shrub buffer strip (grounded defensively near pad edge)
      const rhY = landY(sx * 36, 48.2);
      const roadHedge = new THREE.Mesh(new THREE.BoxGeometry(34, 1.0, 1.35), hedgeMat);
      roadHedge.position.set(sx * 36, rhY + 0.12, 48.2);
      roadHedge.castShadow = true;
      root.add(roadHedge);
    }

    // ---------------- 2. Battered Blue-Grey City Wall + Central Bastion + East Bastion ----------------
    const PLINTH_H = 1.4;
    const WALL_H = 9.4; // total terrace elevation = 10.8 m
    const TER = PLINTH_H + WALL_H;

    // Helper to place a stone plinth + battered brick tier + -1.8m buried foundation skirt
    const addWallSection = (
      cx: number,
      cz: number,
      botW: number,
      botD: number,
      batterX: number,
      batterZ: number,
    ) => {
      addFoundationSkirt(root, cx, cz, botW + 0.6, botD + 0.6, 1.8, plinthStone, 0.05);
      const plinth = new THREE.Mesh(
        createBatteredBoxGeometry(botW + 0.5, botD + 0.5, botW + 0.15, botD + 0.15, PLINTH_H, 4.0),
        plinthStone,
      );
      plinth.position.set(cx, 0, cz);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      root.add(plinth);

      const wall = new THREE.Mesh(
        createBatteredBoxGeometry(botW, botD, botW - batterX * 2, botD - batterZ * 2, WALL_H, 5.2),
        brickMat,
      );
      wall.position.set(cx, PLINTH_H, cz);
      wall.castShadow = true;
      wall.receiveShadow = true;
      root.add(wall);
    };

    // Main East-West city wall body (total ~112 m long)
    addWallSection(0, 0, 112, 23, 1.6, 1.6);

    // Central projecting bastion (马面方台 — protrudes south to z ≈ +20.2 m)
    addWallSection(0, 11.5, 42, 18.5, 1.6, 1.4);

    // East projecting corner bastion (东角台 — supports 东角楼)
    addWallSection(50.5, 8.0, 14.5, 14.5, 1.3, 1.3);

    // Clean stone paving slab on top of terrace so hall bases never z-fight
    const topDeck = new THREE.Mesh(new THREE.BoxGeometry(108, 0.12, 19.2), terraceFloorMat);
    topDeck.position.set(0, TER + 0.04, 0);
    topDeck.receiveShadow = true;
    root.add(topDeck);
    const bastionDeck = new THREE.Mesh(new THREE.BoxGeometry(38.4, 0.12, 15.2), terraceFloorMat);
    bastionDeck.position.set(0, TER + 0.04, 11.5);
    bastionDeck.receiveShadow = true;
    root.add(bastionDeck);

    // ---------------- 3. Continuous Blue-Grey Battlements (城墙垛口) ----------------
    const parapetH = 0.72;
    const merlonH = 0.88;
    const merlonCoords: { x: number; z: number; rotY: number }[] = [];

    const addBattlementRun = (x1: number, z1: number, x2: number, z2: number) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 1) return;
      const rotY = Math.atan2(-dz, dx);
      const baseWall = new THREE.Mesh(new THREE.BoxGeometry(len, parapetH, 0.56), parapetMat);
      baseWall.position.set((x1 + x2) * 0.5, TER + parapetH * 0.5, (z1 + z2) * 0.5);
      baseWall.rotation.y = rotY;
      baseWall.castShadow = true;
      root.add(baseWall);

      const count = Math.max(1, Math.floor(len / 2.65));
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        merlonCoords.push({ x: x1 + dx * t, z: z1 + dz * t, rotY });
      }
    };

    // South silhouette (west wing -> central bastion -> east wing -> east corner bastion)
    addBattlementRun(-54.2, 9.7, -19.2, 9.7);
    addBattlementRun(-19.2, 9.7, -19.2, 19.2);
    addBattlementRun(-19.2, 19.2, 19.2, 19.2);
    addBattlementRun(19.2, 19.2, 19.2, 9.7);
    addBattlementRun(19.2, 9.7, 44.6, 9.7);
    addBattlementRun(44.6, 9.7, 44.6, 13.8);
    addBattlementRun(44.6, 13.8, 56.2, 13.8);
    // East, North & West edges
    addBattlementRun(56.2, 13.8, 56.2, -9.7);
    addBattlementRun(56.2, -9.7, -54.2, -9.7);
    addBattlementRun(-54.2, -9.7, -54.2, 9.7);

    const merlonInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.55, merlonH, 0.52),
      parapetMat,
      merlonCoords.length,
    );
    merlonInst.castShadow = true;
    const dummy = new THREE.Object3D();
    merlonCoords.forEach((m, i) => {
      dummy.position.set(m.x, TER + parapetH + merlonH * 0.5, m.z);
      dummy.rotation.set(0, m.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      merlonInst.setMatrixAt(i, dummy.matrix);
    });
    merlonInst.instanceMatrix.needsUpdate = true;
    root.add(merlonInst);

    // ---------------- 4. Vertical White Marble Plaque ("超然台" 竖匾) ----------------
    // Lies flush against the battered south face of the central bastion
    const batterSlope = Math.atan2(1.4, WALL_H);
    const { mesh: marblePlaque, mat: plaqueMat } = createVerticalMarblePlaque();
    const plaqueY = PLINTH_H + WALL_H * 0.66;
    const southFaceZ = 11.5 + (9.25 - 1.4 * ((plaqueY - PLINTH_H) / WALL_H));
    marblePlaque.position.set(0, plaqueY, southFaceZ + 0.14);
    marblePlaque.rotation.x = -batterSlope;
    root.add(marblePlaque);
    signMats.push(plaqueMat);

    // ---------------- 5. East-Side Diagonal Stone Ramp (东侧贴墙斜坡道) ----------------
    // Visible on the right of the central bastion in 02_street_front.png
    const rampStartX = 43.0;
    const rampEndX = 20.0;
    const rampSpan = rampStartX - rampEndX;
    const rampAngle = Math.atan2(TER - 0.3, rampSpan);
    const rampLen = Math.hypot(rampSpan, TER - 0.3);
    const rampZ = 12.2;

    // Solid triangular masonry support wall beneath the ramp (zero floating gap!)
    const rampShape = new THREE.Shape();
    rampShape.moveTo(0, 0);
    rampShape.lineTo(rampSpan, 0);
    rampShape.lineTo(0, TER - 0.3);
    rampShape.closePath();
    const rampWallGeom = new THREE.ExtrudeGeometry(rampShape, { depth: 3.4, bevelEnabled: false });
    const rampWall = new THREE.Mesh(rampWallGeom, brickMat);
    rampWall.position.set(rampEndX, 0, rampZ - 1.7);
    rampWall.castShadow = true;
    rampWall.receiveShadow = true;
    root.add(rampWall);
    addFoundationSkirt(root, (rampStartX + rampEndX) * 0.5, rampZ, rampSpan, 3.6, 1.8, plinthStone, 0.04);

    // Sloped stone tread & parapet rail along the ramp
    const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(rampLen + 0.6, 0.32, 3.6), plinthStone);
    rampDeck.position.set((rampStartX + rampEndX) * 0.5, (TER - 0.3) * 0.5 + 0.1, rampZ);
    rampDeck.rotation.z = -rampAngle;
    rampDeck.receiveShadow = true;
    root.add(rampDeck);

    const rampCurb = new THREE.Mesh(new THREE.BoxGeometry(rampLen + 0.4, 0.95, 0.44), parapetMat);
    rampCurb.position.set((rampStartX + rampEndX) * 0.5, (TER - 0.3) * 0.5 + 0.55, rampZ + 1.6);
    rampCurb.rotation.z = -rampAngle;
    rampCurb.castShadow = true;
    root.add(rampCurb);

    // ---------------- 6. Rooftop Traditional Halls & East Corner Pavilion ----------------
    // Central main Xieshan hall (超然台正阁)
    // Grow northward, keeping the south wall and the last two granite steps
    // fixed. Leave clearance for the full-height timber gallery and its ceiling.
    const coreDepth = entry.depth + 0.6;
    const mainHall = createClassicalHall(
      22, coreDepth + 1.4, entry.height + 0.52, 4.8,
      timberMat, hallWallMat, roofTileMat, ridgeStoneMat, hallGlowMat, true,
    );
    mainHall.position.set(entry.x, TER, entry.z - coreDepth / 2);
    root.add(mainHall);
    addHallFrame(root, entry, timberMat);

    // Symmetric lower east & west side halls (东西配殿 — 3-peak classical silhouette)
    for (const sx of [-1, 1]) {
      const sideHall = createClassicalHall(9.8, 7.6, 3.1, 2.9, timberMat, hallWallMat, roofTileMat, ridgeStoneMat, hallGlowMat);
      // Keep the side eaves beyond the main hall walls and the east podium
      // behind the parapet, clear of the upper staircase and return landing.
      sideHall.position.set(sx * 17.55, TER, 4.74);
      root.add(sideHall);
    }

    // Iconic East Corner Double-Eave Pavilion (东角楼)
    const eastTower = createCornerPavilion(timberMat, roofTileMat, ridgeStoneMat, hallGlowMat);
    eastTower.position.set(50.4, TER, 7.8);
    root.add(eastTower);

    // West wing Su Dongpo Memorial Hall (苏东坡纪念馆) tucked on north-west terrace
    const museumHall = createClassicalHall(18, 9.5, 3.8, 3.4, timberMat, hallWallMat, roofTileMat, ridgeStoneMat, hallGlowMat);
    museumHall.position.set(-34, TER, -1.5);
    root.add(museumHall);

    const museumSign = createSignboard('苏东坡纪念馆', '', 7.6, 1.3, '#4f221d', '#f8e6be', '#d8b060');
    museumSign.position.set(-34, TER + 4.1, 3.5);
    root.add(museumSign);
    signMats.push(museumSign.userData.signFrontMat);

    // ---------------- 7. Forecourt Plaza Furniture (Bollards, Stone Lanterns, Floodlight, Lamps, Bikes) ----------------
    // 10 spherical granite bollards across the south entrance (exact count from 02_street_front.png)
    const bollardSphere = new THREE.SphereGeometry(0.42, 12, 10);
    const bollardBase = new THREE.CylinderGeometry(0.32, 0.38, 0.18, 10);
    for (let i = 0; i < 10; i++) {
      const bx = -13.5 + i * 3.0;
      const bz = 43.2;
      const by = landY(bx, bz);
      const disc = new THREE.Mesh(bollardBase, plinthStone);
      disc.position.set(bx, by + 0.09, bz);
      const ball = new THREE.Mesh(bollardSphere, bollardMat);
      ball.position.set(bx, by + 0.5, bz);
      ball.castShadow = true;
      root.add(disc, ball);
    }

    // Pair of traditional stone lanterns flanking the central bastion base
    for (const sx of [-1, 1]) {
      const lantern = createStoneLantern(bollardMat, lanternMat);
      lantern.position.set(sx * 22.8, landY(sx * 22.8, 23.5), 23.5);
      root.add(lantern);
    }

    // Tall white multi-head plaza floodlight mast on east lawn (visible on right of 02_street_front.png)
    const mast = new THREE.Group();
    mast.position.set(34.5, landY(34.5, 34.0), 34.0);
    const mastPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 18.5, 10), whiteMetalMat);
    mastPole.position.y = 9.25;
    mastPole.castShadow = true;
    mast.add(mastPole);
    const crownRing = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.0, 0.35, 10), whiteMetalMat);
    crownRing.position.y = 18.5;
    mast.add(crownRing);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.65), lampBulbMat);
      head.position.set(Math.cos(a) * 1.1, 18.3, Math.sin(a) * 1.1);
      head.rotation.y = -a;
      mast.add(head);
    }
    root.add(mast);

    // Antique black double-arm cast-iron street lamps along Beiguan Rd north edge (03_street_context.png)
    for (const lx of [-46, -24, 24, 46]) {
      const lamp = new THREE.Group();
      lamp.position.set(lx, landY(lx, 47.6), 47.6);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 7.6, 8), ironBlackMat);
      pole.position.y = 3.8;
      pole.castShadow = true;
      lamp.add(pole);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.9, 8), ironBlackMat);
      collar.position.y = 0.45;
      lamp.add(collar);

      const crossBar = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.1), ironBlackMat);
      crossBar.position.y = 7.45;
      lamp.add(crossBar);

      for (const ax of [-1.1, 1.1]) {
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 8), ironBlackMat);
        shade.position.set(ax, 7.32, 0);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), lampBulbMat);
        bulb.position.set(ax, 7.08, 0);
        lamp.add(shade, bulb);
      }
      root.add(lamp);
    }

    // Public bike-share dock with crisp slim red bicycles on the west sidewalk (03_street_context.png)
    const dockCount = 12;
    const dockInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.9, 0.14), whiteMetalMat, dockCount);
    const wheelInst = new THREE.InstancedMesh(new THREE.TorusGeometry(0.28, 0.045, 6, 12), ironBlackMat, 14);
    const frameInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.42, 0.92), bikeRedMat, 7);
    for (let i = 0; i < dockCount; i++) {
      const dx = -43 + i * 1.85;
      dummy.position.set(dx, landY(dx, 46.8) + 0.45, 46.8);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dockInst.setMatrixAt(i, dummy.matrix);
    }
    for (let i = 0; i < 7; i++) {
      const bx = -39 + i * 2.1;
      const by = landY(bx, 46.0);
      dummy.position.set(bx, by + 0.52, 46.0);
      dummy.rotation.set(0, 0.1, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      frameInst.setMatrixAt(i, dummy.matrix);

      dummy.rotation.set(0, Math.PI * 0.5 + 0.1, 0);
      dummy.position.set(bx - 0.04, by + 0.3, 45.65);
      dummy.updateMatrix();
      wheelInst.setMatrixAt(i * 2, dummy.matrix);
      dummy.position.set(bx + 0.04, by + 0.3, 46.35);
      dummy.updateMatrix();
      wheelInst.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    dockInst.instanceMatrix.needsUpdate = true;
    frameInst.instanceMatrix.needsUpdate = true;
    wheelInst.instanceMatrix.needsUpdate = true;
    root.add(dockInst, frameInst, wheelInst);

    // White pedestrian zebra crossing across Beiguan Rd right in front of the plaza (z ≈ +55)
    const zebraInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.65, 0.014, 5.4), stripeMat, 11);
    zebraInst.userData.nonCollidable = true;
    for (let i = 0; i < 11; i++) {
      const zx = -6.0 + i * 1.2;
      dummy.position.set(zx, roadY(zx, 54.8) + 0.044, 54.8);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      zebraInst.setMatrixAt(i, dummy.matrix);
    }
    zebraInst.instanceMatrix.needsUpdate = true;
    root.add(zebraInst);

    // ---------------- 8. Smooth Multi-Lobe Anime Trees & Slender Courtyard Poplars ----------------
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x76563e, roughness: 0.92 });
    const leafDark = new THREE.MeshStandardMaterial({ color: 0x45924f, roughness: 0.85 });
    const leafLight = new THREE.MeshStandardMaterial({ color: 0x67b864, roughness: 0.82 });

    const treeSpecs: [number, number, number, boolean][] = [
      // [x, z, scale, tallSlender]
      [-48, 25, 1.15, false],
      [-39, 32, 1.0, false],
      [-28, 26, 0.95, false],
      [-21, 36, 0.92, true],
      [20, 32, 1.05, false],
      [27, 25, 1.1, false],
      [39, 27, 1.15, false],
      [48, 33, 1.0, false],
      [28, 42, 1.05, true],
      [-32, 42, 0.95, true],
    ];

    const sphereMain = new THREE.SphereGeometry(1.75, 10, 8);
    const spherePuff = new THREE.SphereGeometry(1.28, 9, 7);
    for (const [tx, tz, sc, slender] of treeSpecs) {
      const t = new THREE.Group();
      t.position.set(tx, landY(tx, tz) - 0.35, tz);
      const trunkH = slender ? 5.2 * sc : 2.8 * sc;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * sc, 0.3 * sc, trunkH, 7), trunkMat);
      trunk.position.y = trunkH * 0.5;
      trunk.castShadow = true;
      t.add(trunk);

      if (slender) {
        for (let k = 0; k < 4; k++) {
          const puff = new THREE.Mesh(spherePuff, k % 2 === 0 ? leafDark : leafLight);
          const ang = k * 1.8;
          puff.position.set(
            Math.cos(ang) * 0.45 * sc,
            trunkH + (0.6 + k * 1.15) * sc,
            Math.sin(ang) * 0.45 * sc,
          );
          const rad = (0.85 - k * 0.11) * sc;
          puff.scale.set(rad, rad * 1.05, rad);
          puff.castShadow = true;
          t.add(puff);
        }
      } else {
        const c1 = new THREE.Mesh(sphereMain, leafDark);
        c1.position.y = trunkH + 1.1 * sc;
        c1.scale.set(1.15 * sc, 0.92 * sc, 1.15 * sc);
        c1.castShadow = true;
        t.add(c1);

        const c2 = new THREE.Mesh(spherePuff, leafLight);
        c2.position.set(0.62 * sc, c1.position.y + 0.92 * sc, 0.35 * sc);
        c2.scale.set(0.95 * sc, 0.88 * sc, 0.95 * sc);
        c2.castShadow = true;
        t.add(c2);

        const c3 = new THREE.Mesh(spherePuff, leafLight);
        c3.position.set(-0.68 * sc, c1.position.y + 0.55 * sc, -0.35 * sc);
        c3.scale.set(0.82 * sc, 0.78 * sc, 0.82 * sc);
        c3.castShadow = true;
        t.add(c3);
      }

      root.add(t);
    }

    root.userData.lanternMat = lanternMat;
    root.userData.hallGlowMat = hallGlowMat;
    root.userData.lampBulbMat = lampBulbMat;
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const lantern = group.userData.lanternMat as THREE.MeshStandardMaterial | undefined;
    const hallGlow = group.userData.hallGlowMat as THREE.MeshStandardMaterial | undefined;
    const lampBulb = group.userData.lampBulbMat as THREE.MeshStandardMaterial | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;

    if (lantern) lantern.emissiveIntensity = preset === 'night' ? 2.2 : preset === 'dusk' ? 0.95 : 0.14;
    if (hallGlow) hallGlow.emissiveIntensity = preset === 'night' ? 1.05 : preset === 'dusk' ? 0.42 : 0.06;
    if (lampBulb) lampBulb.emissiveIntensity = preset === 'night' ? 2.4 : preset === 'dusk' ? 0.85 : 0.1;
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 0.85 : preset === 'dusk' ? 0.35 : 0.06;
    });
  },
};
