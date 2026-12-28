import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { terrainField } from '../world/terrain';
import { addHallFrame, addHallSteps, DOOR_HEIGHT, DOOR_WIDTH, HALL_LAYOUTS, hallShell } from './hallEntrances';
import { createSignboard } from './signage';
import { addFoundationSkirt, buildConformingBoxStrip, evalPitchAlongX, localToWorld } from './terrainHelpers';
import { LandmarkModule } from './types';

/**
 * Create the iconic outward-flaring inverted-trapezoid cantilevered bronze canopy of Zhucheng Museum
 * (strictly verified CCW outward normals; wider at the top eaves than at the soffit base!).
 */
function createFlaredMuseumCanopy(
  botW: number,
  botD: number,
  topW: number,
  topD: number,
  height: number,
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
  const idx: number[] = [];
  let v = 0;
  const quad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
  ) => {
    pos.push(...p0, ...p1, ...p2, ...p3);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    v += 4;
  };

  // Outward-facing sloped sides
  quad(b3, b2, t2, t3); // South (+Z)
  quad(b1, b0, t0, t1); // North (-Z)
  quad(b2, b1, t1, t2); // East (+X)
  quad(b0, b3, t3, t0); // West (-X)
  // Top flat bronze roof deck (+Y)
  quad(t3, t2, t1, t0);
  // Underside soffit (-Y)
  quad(b0, b1, b2, b3);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Five-globe ornate Magnolia Bridge Lamp (白玉兰五球华灯, matching 潍河公园西边往南看诸城博物馆.jpg!) */
function createMagnoliaBridgeLamp(
  poleMat: THREE.Material,
  bulbMat: THREE.Material,
  glowMat: THREE.Material,
  deckPitch = 0,
): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.6, 8), poleMat);
  pole.position.y = 3.8;
  pole.castShadow = true;
  g.add(pole);

  const centerBulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), bulbMat);
  centerBulb.position.y = 7.95;
  g.add(centerBulb);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.3, 6), poleMat);
    arm.position.set(Math.cos(a) * 0.56, 7.22, Math.sin(a) * 0.56);
    arm.rotation.z = -Math.cos(a) * 0.92;
    arm.rotation.x = Math.sin(a) * 0.92;
    g.add(arm);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), bulbMat);
    orb.position.set(Math.cos(a) * 1.1, 7.52, Math.sin(a) * 1.1);
    g.add(orb);
  }

  const poolGeo = new THREE.PlaneGeometry(11.0, 11.0);
  poolGeo.rotateX(-Math.PI * 0.5);
  const pool = new THREE.Mesh(poolGeo, glowMat);
  pool.position.y = 0.07;
  pool.rotation.z = deckPitch;
  pool.userData.nonCollidable = true;
  g.add(pool);

  return g;
}

/**
 * 文化核心地标：诸城博物馆 + 和平北街跨潍河拱桥与潍河橡胶坝（Phase 7 实拍高精度重建）
 * 严格对标 refs/未分类实拍图/潍河公园/ 3 张诸城博物馆日/夜实拍与真实 OSM 轮廓：
 * - 诸城博物馆主馆（精确贴合 OSM 107m×84m 轮廓 @ -498.8, -1988.1）：
 *   标志性倒梯形大悬挑青铜韵巨型屋檐（夜晚檐底暖金洗墙泛光）、古典纵肋石材立面与玻璃幕墙、金色「诸城博物馆」正立面大字、宽大礼仪台阶
 * - 和平北街跨潍河多孔拱桥（精确对齐 OSM 双幅桥线）：
 *   连续多孔混凝土空腹拱桥跨、汉白玉雕花栏杆、标志性五球白玉兰华灯（同步在 waterPhysics.ts 登记刚性桥面）
 * - 潍河橡胶坝与东岸风帆水景管理楼：
 *   弧形白色混凝土溢流闸墩 + 实时动态起伏泛白瀑布跌水帘（updateTime 动画）+ 夜景暖光风帆构筑物
 */
export const zhuchengMuseumLandmark: LandmarkModule = {
  id: 'zhucheng_museum',
  name: '诸城博物馆',
  excludeRadius: 112,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_zhucheng_museum';
    root.position.set(anchor.x, 0, anchor.z);

    const anchorY = terrainField.getHeight(anchor.x, anchor.z);

    const signMats: THREE.MeshStandardMaterial[] = [];
    const eaveGlowMats: THREE.MeshStandardMaterial[] = [];
    const glassMats: THREE.MeshStandardMaterial[] = [];
    const foamStrips: THREE.Mesh[] = [];

    const graniteMat = new THREE.MeshStandardMaterial({ color: 0xd6d2c8, roughness: 0.84 });
    const paleStoneMat = new THREE.MeshStandardMaterial({ color: 0xe4dfd5, roughness: 0.78 });
    const warmBronzeMat = new THREE.MeshStandardMaterial({ color: 0x6f675b, roughness: 0.48, metalness: 0.36 });
    const roofCapMat = new THREE.MeshStandardMaterial({ color: 0x565047, roughness: 0.52, metalness: 0.42 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xc2c6ca, roughness: 0.86 });
    const railStoneMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d6, roughness: 0.76 });
    const whitePoleMat = new THREE.MeshStandardMaterial({ color: 0xeff3f7, roughness: 0.38, metalness: 0.3 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x73543d, roughness: 0.94 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x4b9e56, roughness: 0.84 });
    const foliageHiMat = new THREE.MeshStandardMaterial({ color: 0x72c56b, roughness: 0.82 });

    const eaveUplightMat = new THREE.MeshStandardMaterial({
      color: 0xe8d9b8,
      emissive: new THREE.Color(0xffc864),
      emissiveIntensity: 0.08,
      roughness: 0.6,
    });
    eaveGlowMats.push(eaveUplightMat);

    const curtainGlassMat = new THREE.MeshStandardMaterial({
      color: 0x486985,
      roughness: 0.2,
      metalness: 0.42,
      emissive: new THREE.Color(0xffdfa0),
      emissiveIntensity: 0.0,
    });
    glassMats.push(curtainGlassMat);

    const sailWarmMat = new THREE.MeshStandardMaterial({
      color: 0xf4e3c4,
      emissive: new THREE.Color(0xffaa44),
      emissiveIntensity: 0.14,
      roughness: 0.42,
    });
    eaveGlowMats.push(sailWarmMat);

    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff6df,
      emissive: new THREE.Color(0xffd27a),
      emissiveIntensity: 0.14,
      roughness: 0.28,
    });
    const lampGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // ---------------- 1. Monumental Zhucheng Museum Main Hall (aligned to exact OSM 107m×84m footprint!) ----------------
    const hall = new THREE.Group();
    // Exact OSM building orientation (-7.2° so north facade faces Weihe River & Heping Bridge!)
    const entry = HALL_LAYOUTS.museum;
    hall.rotation.y = entry.rotation;

    // Wide ceremonial granite plinth deepened to 1.8m skirt (top strictly at -0.06 so local roads stay crisp!)
    const apron = new THREE.Mesh(new THREE.BoxGeometry(108, 1.8, 86), graniteMat);
    apron.position.y = -0.96;
    apron.receiveShadow = true;
    hall.add(apron);

    // Raised ceremonial podium platform & grand northern approach steps facing Weihe River
    const podium = new THREE.Mesh(new THREE.BoxGeometry(94, 1.5, 68), graniteMat);
    podium.position.y = 0.75;
    podium.castShadow = true;
    podium.receiveShadow = true;
    hall.add(podium);

    const northSteps = new THREE.Group();
    northSteps.rotation.y = entry.yaw;
    addHallSteps(northSteps, paleStoneMat, 1.48, 34, 42, 8, 0.65, 1);
    hall.add(northSteps);

    // Main stone-and-glass exhibition body (84m × 12.8m × 56m)
    const bodyW = 84;
    const bodyH = 12.8;
    const bodyD = -2 * entry.z;
    const lintelY = entry.y + DOOR_HEIGHT;
    const body = new THREE.Mesh(hallShell(bodyW, bodyH, bodyD, DOOR_WIDTH, lintelY - 1.5), paleStoneMat);
    body.rotation.y = entry.yaw;
    body.position.y = 1.5 + bodyH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    hall.add(body);
    addHallFrame(hall, entry, warmBronzeMat);

    // Recessed dark-glass central atrium bays on North (riverfront) & South (entry) facades
    for (const sz of [-1, 1]) {
      const north = sz < 0;
      const glassGeo = north
        ? hallShell(46, 10.6, 0.6, DOOR_WIDTH, lintelY - 1.9, 'front')
        : new THREE.BoxGeometry(46, 10.6, 0.6);
      const glassBay = new THREE.Mesh(glassGeo, curtainGlassMat);
      if (north) glassBay.rotation.y = entry.yaw;
      glassBay.position.set(0, 7.2, sz * (bodyD * 0.5 + 0.05));
      hall.add(glassBay);

      // Rhythmic vertical limestone colonnade fins (classical bronze-ding architectural rhythm!)
      for (let i = -9; i <= 9; i++) {
        const base = north && i === 0 ? lintelY : 1.2;
        const top = 1.8 + bodyH;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.92, top - base, 1.2), paleStoneMat);
        fin.position.set(i * 4.3, (base + top) / 2, sz * (bodyD * 0.5 + 0.6));
        fin.castShadow = true;
        hall.add(fin);
      }
    }
    // East & West vertical stone louver fins
    for (const sx of [-1, 1]) {
      for (let i = -6; i <= 6; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(1.4, bodyH + 0.4, 0.9), paleStoneMat);
        fin.position.set(sx * (bodyW * 0.5 + 0.4), 1.5 + bodyH * 0.5, i * 4.2);
        fin.castShadow = true;
        hall.add(fin);
      }
    }

    // Warm glowing recessed clerestory & wide cantilevered soffit wash band under the huge overhanging eaves!
    const soffitBand = new THREE.Mesh(new THREE.BoxGeometry(96, 1.8, 66), eaveUplightMat);
    soffitBand.position.y = 14.95;
    hall.add(soffitBand);

    // Signature Monumental Outward-Flaring Cantilevered Bronze Canopy (108m × 74m top, 86m × 58m base!)
    const canopy = new THREE.Mesh(createFlaredMuseumCanopy(86, 58, 108, 74, 4.6), warmBronzeMat);
    canopy.position.y = 14.9;
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    hall.add(canopy);

    // Crisp crown cornice rim + subtle recessed rooftop skylight pavilion
    const crownRim = new THREE.Mesh(new THREE.BoxGeometry(108.8, 0.65, 74.8), roofCapMat);
    crownRim.position.y = 19.65;
    hall.add(crownRim);
    const roofMonitor = new THREE.Mesh(new THREE.BoxGeometry(42, 1.8, 22), roofCapMat);
    roofMonitor.position.y = 20.6;
    hall.add(roofMonitor);

    // Bold museum title plaques on both North (facing Weihe River / Park!) and South main facades
    const northSign = createSignboard('诸 城 博 物 馆', 'ZHUCHENG MUSEUM', 22.0, 2.9, '#5e5548', '#ffefbe', '#e5be6a');
    northSign.rotation.y = Math.PI;
    northSign.position.set(0, 13.6, -(bodyD * 0.5 + 1.35));
    hall.add(northSign);
    signMats.push(northSign.userData.signFrontMat);

    const southSign = createSignboard('诸 城 博 物 馆', 'ZHUCHENG MUSEUM', 22.0, 2.9, '#5e5548', '#ffefbe', '#e5be6a');
    southSign.position.set(0, 13.6, bodyD * 0.5 + 1.35);
    hall.add(southSign);
    signMats.push(southSign.userData.signFrontMat);

    // Museum landscaped evergreen/deciduous groves flanking the north riverfront lawn (matching daytime photos!)
    const dummy = new THREE.Object3D();
    const museumTrees: [number, number, number][] = [];
    for (let i = 0; i < 12; i++) {
      const tx = -46 + i * 8.4;
      if (Math.abs(tx) < 16) continue;
      museumTrees.push([tx, -41.5 + (i % 2) * 3.5, 1.05 + (i % 3) * 0.1]);
    }
    const trInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 2.6, 6), trunkMat, museumTrees.length);
    const crBase = new THREE.InstancedMesh(new THREE.SphereGeometry(1.9, 10, 8), foliageMat, museumTrees.length);
    const crTop = new THREE.InstancedMesh(new THREE.SphereGeometry(1.38, 9, 7), foliageHiMat, museumTrees.length);
    crBase.castShadow = true;
    crTop.castShadow = true;
    museumTrees.forEach(([tx, tz, sc], i) => {
      const [twx, twz] = localToWorld(anchor.x, anchor.z, hall.rotation.y, tx, tz);
      const baseY = terrainField.getLandHeight(twx, twz) - anchorY - 0.35;
      dummy.position.set(tx, baseY + 1.3 * sc, tz);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, baseY + 3.85 * sc, tz);
      dummy.scale.set(sc * 1.15, sc * 0.92, sc * 1.15);
      dummy.updateMatrix();
      crBase.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx + 0.65 * sc, baseY + 4.8 * sc, tz - 0.55 * sc);
      dummy.scale.set(sc * 0.95, sc * 0.88, sc * 0.95);
      dummy.updateMatrix();
      crTop.setMatrixAt(i, dummy.matrix);
    });
    trInst.instanceMatrix.needsUpdate = true;
    crBase.instanceMatrix.needsUpdate = true;
    crTop.instanceMatrix.needsUpdate = true;
    hall.add(trInst, crBase, crTop);

    root.add(hall);

    // ---------------- 2. Heping North St Multi-Span Concrete Arch Bridge over Weihe River ----------------
    // Exact OSM dual-carriageway bridge alignment:
    // West deck: (-678.2, -2556.9) -> (-474.3, -2201.7)
    // East deck: (-657.3, -2566.6) -> (-449.9, -2212.4)
    const brWorldX = -564.9;
    const brWorldZ = -2384.4;
    const brCenterX = brWorldX - anchor.x;
    const brCenterZ = brWorldZ - anchor.z;
    const brDx = 205.6;
    const brDz = 354.7;
    const brLen = Math.hypot(brDx, brDz); // ~410m
    // Local +X runs along the bridge from NW toward SE (toward museum)
    const brRotY = -Math.atan2(brDz, brDx);

    const brToWorld = (lx: number, lz: number): [number, number] => localToWorld(brWorldX, brWorldZ, brRotY, lx, lz);
    const evalBrY = (wx: number, wz: number): number => terrainField.getHeight(wx, wz) - anchorY;
    const brY = (lx: number, lz: number): number => {
      const [wx, wz] = brToWorld(lx, lz);
      return evalBrY(wx, wz);
    };

    const bridge = new THREE.Group();
    bridge.position.set(brCenterX, 0, brCenterZ);
    bridge.rotation.y = brRotY;

    // 7-span open-spandrel concrete arches & tapered piers submerged cleanly below bridge deck (zero road interference!)
    const spans = 7;
    const spanLen = brLen / spans;
    const halfBridgeW = 19.6;
    const brSegs = Math.max(28, Math.ceil(brLen / 14));

    // Continuous terrain/arch-conforming concrete deck fascia edge beams & carved pale-stone balustrade railings
    const railPostCount = 72;
    const postInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 1.18, 0.34), railStoneMat, railPostCount * 2);
    const slab = new THREE.Shape();
    const halfBay = brLen*.49/(railPostCount-1);
    slab.moveTo(-halfBay,0);slab.lineTo(halfBay,0);
    slab.lineTo(halfBay,.76);slab.lineTo(-halfBay,.76);slab.closePath();
    for(let i=-2;i<=2;i++){
      const hole=new THREE.Path();
      for(let j=0;j<16;j++){
        const a=-j*Math.PI/8, x=i*1.04+.39*Math.cos(a), y=.38+.245*Math.sin(a);
        if(j===0)hole.moveTo(x,y);else hole.lineTo(x,y);
      }
      hole.closePath();slab.holes.push(hole);
    }
    const panelGeo=new THREE.ExtrudeGeometry(slab,{depth:.16,bevelEnabled:false}).translate(0,0,-.08);
    const capGeo=new THREE.BoxGeometry(.43,.15,.45);
    let rpi = 0;

    for (const side of [-1, 1]) {
      const sz = side * halfBridgeW;
      const railZ = sz + side * 0.72;
      // Outer sidewalk deck strip conforming to arched bridge deck
      const edgeBeam = buildConformingBoxStrip(
        -brLen * 0.5,
        brLen * 0.5,
        brSegs,
        2.2,
        0.56,
        sz,
        -0.3,
        brToWorld,
        evalBrY,
        concreteMat,
        { castShadow: true },
      );
      bridge.add(edgeBeam);

      // Carved stone top handrail & decorative pierced panel beam
      const topRail = buildConformingBoxStrip(
        -brLen * 0.5,
        brLen * 0.5,
        brSegs,
        0.28,
        0.16,
        railZ,
        1.14,
        brToWorld,
        evalBrY,
        railStoneMat,
        { castShadow: true },
      );
      bridge.add(topRail);
      // The sunny bridge photos show daylight through oval openings.
      // One inclined panel per bay, with a continuous cap and stone feet.
      const pitch = brLen * .98 / (railPostCount - 1);
      const panels = new THREE.InstancedMesh(panelGeo,railStoneMat,railPostCount-1);
      const caps = new THREE.InstancedMesh(capGeo,railStoneMat,railPostCount);
      for(let i=0;i<railPostCount;i++){
        const px=-brLen*.49+i*pitch;
        dummy.position.set(px,brY(px,railZ)+1.24,railZ);
        dummy.rotation.set(0,0,0);
        dummy.updateMatrix();
        caps.setMatrixAt(i,dummy.matrix);
        if(i===railPostCount-1)break;
        const y0=brY(px,railZ), y1=brY(px+pitch,railZ);
        dummy.position.set(px+pitch/2,(y0+y1)/2+.11,railZ);
        dummy.rotation.z=Math.atan2(y1-y0,pitch);
        dummy.updateMatrix();
        panels.setMatrixAt(i,dummy.matrix);
      }
      bridge.add(panels,caps);

      for (let i = 0; i < railPostCount; i++) {
        const px = -brLen * 0.49 + (i / (railPostCount - 1)) * (brLen * 0.98);
        dummy.position.set(px, brY(px, railZ) + 0.62, railZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postInst.setMatrixAt(rpi++, dummy.matrix);
      }

      // Iconic Five-Globe Magnolia Bridge Lamps spaced cleanly every ~38m along both bridge sidewalks!
      for (let lx = -brLen * 0.44; lx <= brLen * 0.44; lx += 38) {
        const lz = sz - side * 0.15;
        const pitch = evalPitchAlongX(lx, lz, brToWorld, evalBrY);
        const lamp = createMagnoliaBridgeLamp(whitePoleMat, lampBulbMat, lampGlowMat, pitch);
        lamp.position.set(lx, brY(lx, lz), lz);
        bridge.add(lamp);
      }
    }
    postInst.instanceMatrix.needsUpdate = true;
    bridge.add(postInst);

    // Tapered bridge piers & graceful concrete arch ribs under each span (visible from Weihe Park water view!)
    for (let s = 0; s <= spans; s++) {
      const px = -brLen * 0.5 + s * spanLen;
      if (s > 0 && s < spans) {
        const [pwx, pwz] = brToWorld(px, 0);
        const topY = evalBrY(pwx, pwz) - 0.3;
        const botY =
          Math.min(terrainField.getWaterSurfaceY(pwx, pwz), terrainField.getTerrainMeshHeight(pwx, pwz)) -
          3.2 -
          anchorY;
        const pierH = Math.max(4.4, topY - botY);
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.55, pierH, 8), concreteMat);
        pier.scale.set(1, 1, halfBridgeW * 0.68);
        pier.position.set(px, topY - pierH * 0.5, 0);
        bridge.add(pier);
      }
      if (s < spans) {
        const midX = px + spanLen * 0.5;
        // Pair of outer sculptural open-spandrel arch ribs visible from riverfront
        for (const sz of [-halfBridgeW + 0.6, halfBridgeW - 0.6]) {
          const arch = new THREE.Mesh(
            new THREE.TorusGeometry(spanLen * 0.48, 0.55, 6, 16, Math.PI),
            concreteMat,
          );
          arch.scale.set(1, 0.16, 1);
          arch.position.set(midX, brY(midX, sz) - 4.6, sz);
          arch.rotation.z = evalPitchAlongX(midX, sz, brToWorld, evalBrY);
          bridge.add(arch);
        }
      }
    }
    root.add(bridge);

    // ---------------- 3. Weihe River Rubber Dam / Weir & Warm-Lit Sail Gatehouse (matching night photo!) ----------------
    // Anchored directly onto real Weihe River water surface elevation (fixes sky-float bug!)
    const damWorldX = brWorldX + 44;
    const damWorldZ = brWorldZ - 26;
    const damWaterY = terrainField.getWaterSurfaceY(damWorldX, damWorldZ);

    const dam = new THREE.Group();
    dam.position.set(damWorldX - anchor.x, damWaterY - anchorY, damWorldZ - anchor.z);
    dam.rotation.y = brRotY;

    const damLen = 225;
    // Dark rubber-dam bladder crest across the water
    const damBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.15, damLen, 10),
      new THREE.MeshStandardMaterial({ color: 0x26313a, roughness: 0.72 }),
    );
    damBody.rotation.z = Math.PI * 0.5;
    damBody.position.set(0, -0.05, 0);
    dam.add(damBody);

    // Sculptural white curved concrete sluice piers extending -2.8m down into the riverbed!
    for (const px of [-82, -26, 30, 86]) {
      const pierFin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 6.05, 12.5), paleStoneMat);
      pierFin.position.set(px, 0.225, 0);
      pierFin.castShadow = true;
      dam.add(pierFin);
      const waveCrest = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 2.5, 12), paleStoneMat);
      waveCrest.rotation.z = Math.PI * 0.5;
      waveCrest.position.set(px, 2.7, -3.2);
      dam.add(waveCrest);
      const holeAccent = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.65, 2.7, 10),
        new THREE.MeshStandardMaterial({ color: 0x202730, roughness: 0.7 }),
      );
      holeAccent.rotation.z = Math.PI * 0.5;
      holeAccent.position.set(px, 2.7, -3.2);
      dam.add(holeAccent);
    }

    // Animated white foaming cascade waterfall strips spilling off the weir into Weihe River!
    const foamMat = new THREE.MeshStandardMaterial({
      color: 0xeaf6ff,
      emissive: new THREE.Color(0x98c4dc),
      emissiveIntensity: 0.14,
      transparent: true,
      opacity: 0.78,
      roughness: 0.35,
    });
    for (let i = 0; i < 8; i++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(24, 0.24, 3.6), foamMat);
      strip.position.set(-96 + i * 27.5, -0.02, 2.6);
      dam.add(strip);
      foamStrips.push(strip);
    }

    // Warm golden-lit riverside sail-roof dam control pavilion grounded solidly onto NE bank!
    const [ghWx, ghWz] = localToWorld(damWorldX, damWorldZ, brRotY, -damLen * 0.5 - 12, -4);
    const gateHouse = new THREE.Group();
    gateHouse.position.set(-damLen * 0.5 - 12, terrainField.getLandHeight(ghWx, ghWz) - damWaterY, -4);
    addFoundationSkirt(gateHouse, 0, 0, 16.4, 10.4, 3.2, paleStoneMat, 0.05);
    const ghBody = new THREE.Mesh(new THREE.BoxGeometry(16, 6.2, 10), sailWarmMat);
    ghBody.position.y = 3.1;
    ghBody.castShadow = true;
    gateHouse.add(ghBody);
    // Sweeping sail-frame arch ribs rising dramatically above the warm-lit pavilion
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.55, 12.5 - i * 2.2, 0.55), sailWarmMat);
      rib.position.set(4.5 - i * 4.2, 6.5 - i * 0.9, 0);
      rib.rotation.z = 0.26;
      gateHouse.add(rib);
    }
    const sailRidge = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.55, 0.55), sailWarmMat);
    sailRidge.position.set(0, 9.2, 0);
    sailRidge.rotation.z = -0.32;
    gateHouse.add(sailRidge);
    dam.add(gateHouse);

    root.add(dam);

    root.userData.eaveGlowMats = eaveGlowMats;
    root.userData.glassMats = glassMats;
    root.userData.signMats = signMats;
    root.userData.lampBulbMat = lampBulbMat;
    root.userData.lampGlowMat = lampGlowMat;
    root.userData.foamStrips = foamStrips;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const eaves = group.userData.eaveGlowMats as THREE.MeshStandardMaterial[] | undefined;
    const glass = group.userData.glassMats as THREE.MeshStandardMaterial[] | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;
    const bulb = group.userData.lampBulbMat as THREE.MeshStandardMaterial | undefined;
    const glow = group.userData.lampGlowMat as THREE.MeshBasicMaterial | undefined;

    eaves?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 2.15 : preset === 'dusk' ? 0.85 : 0.08;
    });
    glass?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 0.62 : preset === 'dusk' ? 0.25 : 0.0;
    });
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 1.15 : preset === 'dusk' ? 0.52 : 0.14;
    });
    if (bulb) bulb.emissiveIntensity = preset === 'night' ? 2.5 : preset === 'dusk' ? 0.95 : 0.14;
    if (glow) glow.opacity = preset === 'night' ? 0.42 : preset === 'dusk' ? 0.18 : 0.0;
  },

  updateTime(group: THREE.Group, elapsedSeconds: number): void {
    const strips = group.userData.foamStrips as THREE.Mesh[] | undefined;
    if (!strips) return;
    strips.forEach((s, idx) => {
      const pulse = 0.82 + 0.24 * Math.sin(elapsedSeconds * 4.4 + idx * 0.95);
      s.scale.z = pulse;
      s.position.y = -0.02 + Math.sin(elapsedSeconds * 5.2 + idx * 1.1) * 0.03;
    });
  },
};
