import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { terrainField } from '../world/terrain';
import { createSignboard } from './signage';
import { addFoundationSkirt, buildConformingBoxStrip, localToWorld } from './terrainHelpers';
import { LandmarkModule } from './types';

/** Stylized phoenix sculpture for 凤凰广场 */
function makePhoenix(pedestalMat: THREE.Material, bodyMat: THREE.Material, accentMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.8, 2.2, 10), pedestalMat);
  ped.position.y = 1.1;
  g.add(ped);
  const ped2 = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 0.5, 10), pedestalMat);
  ped2.position.y = 2.45;
  g.add(ped2);

  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), bodyMat);
  body.scale.set(1.1, 1.5, 2.2);
  body.position.y = 5.0;
  g.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.5, 3.2, 7), bodyMat);
  neck.rotation.x = 0.45;
  neck.position.set(0, 7.1, 1.5);
  g.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 1.3), bodyMat);
  head.position.set(0, 8.7, 2.7);
  g.add(head);

  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.0, 5), accentMat);
  crest.rotation.x = -0.4;
  crest.position.set(0, 9.3, 2.2);
  g.add(crest);

  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(2.6 - i * 0.5, 0.14, 1.0), i === 0 ? accentMat : bodyMat);
      blade.position.set(sx * (1.2 + i * 0.5), 5.9 + i * 0.75, -0.5 - i * 0.3);
      blade.rotation.z = sx * (0.5 + i * 0.35);
      blade.rotation.y = sx * -0.25;
      g.add(blade);
    }
  }

  for (let i = -1; i <= 1; i++) {
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.35, 4.2 - Math.abs(i) * 0.7, 6), i === 0 ? accentMat : bodyMat);
    tail.rotation.x = -1.25;
    tail.rotation.z = i * 0.25;
    tail.position.set(i * 0.55, 6.4, -3.4);
    g.add(tail);
  }

  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
}

/**
 * 滨水景观地标：诸城潍河公园（潍河南岸，国家水利风景区）
 * 核心景区包含观光平台、演艺广场、音乐广场、凤凰广场等；本模块以凤凰雕塑广场 +
 * 圆形音乐喷泉 + 滨水木栈观光平台 + 入口标识与绿化表达。
 */
export const weiheParkLandmark: LandmarkModule = {
  id: 'weihe_park',
  name: '潍河公园',
  excludeRadius: 120,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_weihe_park';
    root.position.set(anchor.x, 0, anchor.z);

    const anchorY = terrainField.getHeight(anchor.x, anchor.z);
    const landY = (lx: number, lz: number): number =>
      terrainField.getLandHeight(anchor.x + lx, anchor.z + lz) - anchorY;

    const signMats: THREE.MeshStandardMaterial[] = [];

    const plazaMat = new THREE.MeshStandardMaterial({ color: 0xdcd8cf, roughness: 0.9 });
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xd2c8b6, roughness: 0.92 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xab7c52, roughness: 0.85 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xece8de, roughness: 0.8 });
    const pedestalMat = new THREE.MeshStandardMaterial({ color: 0xbcb6a8, roughness: 0.88 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd4502b, roughness: 0.65 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xf2b23c, roughness: 0.55, metalness: 0.15 });
    const basinMat = new THREE.MeshStandardMaterial({ color: 0x3d9fd4, roughness: 0.25, metalness: 0.12 });
    const basinRim = new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.86 });
    const jetMat = new THREE.MeshStandardMaterial({
      color: 0xdff3ff,
      emissive: new THREE.Color(0xa8dcff),
      emissiveIntensity: 0.1,
      transparent: true,
      opacity: 0.78,
      roughness: 0.3,
    });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5a41, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x58a862, roughness: 0.9, flatShading: true });

    // --- Stone-revetted circular landscaped peninsula (matches refs/weihe_bridge/02_satellite_river_context.png!)
    // Deepened 2.8m into the carved Weihe riverbed so shoreline edges never undercut or float!
    const turfMat = new THREE.MeshStandardMaterial({ color: 0x6bc070, roughness: 0.92 });
    const seawallMat = new THREE.MeshStandardMaterial({ color: 0xc8c4ba, roughness: 0.85 });
    const peninsula = new THREE.Mesh(new THREE.CylinderGeometry(116, 117.5, 2.8, 36), turfMat);
    peninsula.position.set(6, -1.43, -6);
    peninsula.receiveShadow = true;
    root.add(peninsula);

    // Granite seawall vertical coping ring + top embankment framing the peninsula shore down to riverbed
    const seawallSkirt = new THREE.Mesh(new THREE.CylinderGeometry(118.4, 119.6, 2.82, 40), seawallMat);
    seawallSkirt.position.set(6, -1.445, -6);
    seawallSkirt.receiveShadow = true;
    root.add(seawallSkirt);

    const embankmentRing = new THREE.Mesh(new THREE.RingGeometry(115.2, 118.4, 40), seawallMat);
    embankmentRing.rotation.x = -Math.PI * 0.5;
    embankmentRing.position.set(6, -0.025, -6);
    embankmentRing.receiveShadow = true;
    root.add(embankmentRing);

    // 6-segment conforming causeway land bridge (2.8m deep) connecting peninsula to west Weihe bank
    const cwGroup = new THREE.Group();
    cwGroup.position.set(-125, 0, -22);
    cwGroup.rotation.y = 0.28;
    const cwToWorld = (lx: number, lz: number): [number, number] =>
      localToWorld(anchor.x - 125, anchor.z - 22, 0.28, lx, lz);
    const causeway = buildConformingBoxStrip(
      -55,
      55,
      6,
      34,
      2.8,
      0,
      -1.43,
      cwToWorld,
      (wx, wz) => terrainField.getLandHeight(wx, wz) - anchorY,
      turfMat,
      { receiveShadow: true, castShadow: false },
    );
    cwGroup.add(causeway);
    root.add(cwGroup);

    // --- Central plaza
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(38, 38, 0.12, 28), plazaMat);
    plaza.position.set(0, -0.07, 0);
    plaza.receiveShadow = true;
    root.add(plaza);

    // --- 凤凰广场: phoenix sculpture
    const phoenix = makePhoenix(pedestalMat, bodyMat, accentMat);
    phoenix.position.set(-4, 0, 14);
    phoenix.rotation.y = 0.35;
    root.add(phoenix);

    // --- 潍河公园标志性风帆观光塔 (soaring curved illuminated steel sail-tower from 潍河公园/这张好像是恐龙公园.jpg!)
    const sailTower = new THREE.Group();
    sailTower.position.set(36, 0, 32);
    // Oriented so its sweeping broad red-orange sail rungs face west-northwest across Weihe River!
    sailTower.rotation.y = 0.85;
    const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.2, 1.6, 12), pedestalMat);
    towerBase.position.y = 0.8;
    sailTower.add(towerBase);

    const towerSteelMat = new THREE.MeshStandardMaterial({ color: 0xe6ebf0, roughness: 0.36, metalness: 0.45 });
    const sailGlowMat = new THREE.MeshStandardMaterial({
      color: 0xff9258,
      emissive: new THREE.Color(0xff6228),
      emissiveIntensity: 0.25,
      roughness: 0.35,
    });
    const curveLeft = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.2, 1.2, 0),
      new THREE.Vector3(-4.6, 11.5, 0),
      new THREE.Vector3(-3.2, 22.5, 0),
      new THREE.Vector3(-1.2, 32.0, 0),
      new THREE.Vector3(0.0, 38.5, 0),
    ]);
    const curveRight = new THREE.CatmullRomCurve3([
      new THREE.Vector3(4.2, 1.2, 0),
      new THREE.Vector3(2.8, 12.0, 0),
      new THREE.Vector3(1.6, 23.0, 0),
      new THREE.Vector3(0.6, 32.5, 0),
      new THREE.Vector3(0.0, 38.5, 0),
    ]);
    sailTower.add(
      new THREE.Mesh(new THREE.TubeGeometry(curveLeft, 24, 0.42, 8, false), towerSteelMat),
      new THREE.Mesh(new THREE.TubeGeometry(curveRight, 24, 0.42, 8, false), towerSteelMat),
    );
    // Horizontal & diagonal illuminated orange-red cross-rungs scaling up the curved sail spire!
    for (let i = 1; i <= 11; i++) {
      const t = i / 12;
      const pL = curveLeft.getPoint(t);
      const pR = curveRight.getPoint(t);
      const span = pL.distanceTo(pR);
      const rung = new THREE.Mesh(new THREE.BoxGeometry(span, 0.56, 0.52), sailGlowMat);
      rung.position.copy(pL).add(pR).multiplyScalar(0.5);
      sailTower.add(rung);
    }
    const spireTip = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.18, 4.8, 6), towerSteelMat);
    spireTip.position.y = 40.9;
    const beaconOrb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), sailGlowMat);
    beaconOrb.position.y = 43.3;
    sailTower.add(spireTip, beaconOrb);
    root.add(sailTower);
    root.userData.sailGlowMat = sailGlowMat;

    // --- 音乐喷泉: circular basin with jets
    const fountain = new THREE.Group();
    fountain.position.set(24, 0, -12);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 14.8, 0.6, 24), basinRim);
    rim.position.y = 0.12;
    rim.receiveShadow = true;
    fountain.add(rim);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(13.6, 13.6, 0.5, 24), basinMat);
    basin.position.y = 0.2;
    fountain.add(basin);

    const jetGeo = new THREE.ConeGeometry(0.46, 1, 8);
    const animatedJets: { mesh: THREE.Mesh; baseH: number; phase: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const h = i % 2 === 0 ? 4.4 : 2.8;
      const jet = new THREE.Mesh(jetGeo, jetMat);
      jet.scale.set(1, h, 1);
      jet.position.set(Math.cos(a) * 8.5, 0.4 + h * 0.5, Math.sin(a) * 8.5);
      fountain.add(jet);
      animatedJets.push({ mesh: jet, baseH: h, phase: i * 0.55 });
    }
    const centerJet = new THREE.Mesh(jetGeo, jetMat);
    centerJet.scale.set(1.6, 7.6, 1.6);
    centerJet.position.set(0, 0.4 + 3.8, 0);
    fountain.add(centerJet);
    animatedJets.push({ mesh: centerJet, baseH: 7.6, phase: 0 });
    root.add(fountain);

    // --- 观光平台: timber viewing platform + boardwalk toward the Weihe river (south-west)
    const riverDir = new THREE.Vector2(-0.44, 0.9).normalize(); // local direction toward the river
    const deckCenter = new THREE.Vector2().addScaledVector(riverDir, 104);
    const deckRot = Math.atan2(riverDir.x, riverDir.y);

    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(6, 0.1, 110), pathMat);
    boardwalk.position.set(riverDir.x * 46, -0.03, riverDir.y * 46);
    boardwalk.rotation.y = deckRot;
    boardwalk.receiveShadow = true;
    root.add(boardwalk);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(50, 0.32, 17), deckMat);
    deck.position.set(deckCenter.x, 0.1, deckCenter.y);
    deck.rotation.y = deckRot;
    deck.receiveShadow = true;
    deck.castShadow = true;
    root.add(deck);

    // Sturdy concrete/timber pilings descending -2.8m into the riverbed beneath the viewing deck
    const deckPilingGeo = new THREE.CylinderGeometry(0.28, 0.34, 2.9, 8);
    const deckPilings = new THREE.InstancedMesh(deckPilingGeo, pedestalMat, 18);
    const pilDummy = new THREE.Object3D();
    let dpi = 0;
    for (let i = 0; i < 9; i++) {
      const off = -22 + i * 5.5;
      for (const lat of [0.5, 7.6]) {
        const px = deckCenter.x + Math.sin(deckRot) * lat + Math.cos(deckRot) * off;
        const pz = deckCenter.y + Math.cos(deckRot) * lat - Math.sin(deckRot) * off;
        pilDummy.position.set(px, -1.42, pz);
        pilDummy.rotation.set(0, 0, 0);
        pilDummy.scale.set(1, 1, 1);
        pilDummy.updateMatrix();
        deckPilings.setMatrixAt(dpi++, pilDummy.matrix);
      }
    }
    deckPilings.instanceMatrix.needsUpdate = true;
    root.add(deckPilings);

    // Deck railing on the river-facing edge + two ends
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(50, 0.12, 0.16), railMat);
    railTop.position.set(deckCenter.x + Math.sin(deckRot) * 8.2, 1.05, deckCenter.y + Math.cos(deckRot) * 8.2);
    railTop.rotation.y = deckRot;
    root.add(railTop);
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(50, 0.45, 0.08), railMat);
    railMid.position.set(deckCenter.x + Math.sin(deckRot) * 8.2, 0.62, deckCenter.y + Math.cos(deckRot) * 8.2);
    railMid.rotation.y = deckRot;
    root.add(railMid);

    const railPost = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 1.0, 0.22), railMat, 13);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 13; i++) {
      const off = -24 + i * 4;
      const px = deckCenter.x + Math.sin(deckRot) * 8.2 + Math.cos(deckRot) * off;
      const pz = deckCenter.y + Math.cos(deckRot) * 8.2 - Math.sin(deckRot) * off;
      dummy.position.set(px, 0.6, pz);
      dummy.updateMatrix();
      railPost.setMatrixAt(i, dummy.matrix);
    }
    railPost.instanceMatrix.needsUpdate = true;
    root.add(railPost);

    // --- Park entrance sign facing the road (toward anchor.spawn)
    const ex = anchor.spawn.x - anchor.x;
    const ez = anchor.spawn.z - anchor.z;
    const elen = Math.hypot(ex, ez) || 1;
    const ux = ex / elen;
    const uz = ez / elen;
    const signPos = new THREE.Vector3(ux * 52, 0, uz * 52);
    const signBaseY = landY(signPos.x, signPos.z);

    const signBase = new THREE.Mesh(new THREE.BoxGeometry(14, 1.1, 1.8), pedestalMat);
    signBase.position.set(signPos.x, signBaseY + 0.55, signPos.z);
    signBase.rotation.y = Math.atan2(ux, uz);
    signBase.castShadow = true;
    root.add(signBase);
    const signSkirt = addFoundationSkirt(root, signPos.x, signPos.z, 14.2, 2.0, 1.2, pedestalMat, signBaseY + 0.04);
    signSkirt.rotation.y = Math.atan2(ux, uz);

    const sign = createSignboard('潍河公园', 'WEIHE RIVER PARK · 国家水利风景区', 12.5, 2.6, '#1f5d4a', '#fff9ec', '#f2c76a');
    sign.position.set(signPos.x + ux * 0.6, signBaseY + 2.45, signPos.z + uz * 0.6);
    sign.rotation.y = Math.atan2(ux, uz);
    root.add(sign);
    signMats.push(sign.userData.signFrontMat);

    // --- Trees (instanced), strictly on dry land (peninsula/causeway/dry shore) & clear of plaza, fountain, deck & water
    const isDryTreeSpot = (lx: number, lz: number): boolean => {
      const wx = anchor.x + lx;
      const wz = anchor.z + lz;
      if (terrainField.isInWaterBasin(wx, wz)) return false;
      // Keep 3m dry shoreline margin so trunks never hang over water
      if (
        terrainField.isInWaterBasin(wx + 3, wz) ||
        terrainField.isInWaterBasin(wx - 3, wz) ||
        terrainField.isInWaterBasin(wx, wz + 3) ||
        terrainField.isInWaterBasin(wx, wz - 3)
      ) {
        return false;
      }
      return true;
    };

    const trees: [number, number, number][] = [];
    for (let ix = 0; ix < 14; ix++) {
      for (let iz = 0; iz < 14; iz++) {
        const tx = -168 + ix * 24 + ((ix * 11 + iz * 5) % 9) - 4;
        const tz = -126 + iz * 22 + ((ix * 7 + iz * 13) % 9) - 4;
        const r = Math.hypot(tx, tz);
        if (r < 42 || r > 170) continue;
        if (Math.hypot(tx - 24, tz + 12) < 20) continue; // fountain
        if (Math.hypot(tx - 36, tz - 32) < 12) continue; // sail tower
        if (Math.hypot(tx - deckCenter.x, tz - deckCenter.y) < 26) continue; // deck
        if ((ix * 3 + iz * 7) % 3 === 0) continue;
        if (!isDryTreeSpot(tx, tz)) continue;
        trees.push([tx, tz, 0.9 + ((ix + iz * 2) % 4) * 0.07]);
        if (trees.length >= 46) break;
      }
      if (trees.length >= 46) break;
    }

    if (trees.length > 0) {
      const leafSmooth = new THREE.MeshStandardMaterial({ color: 0x4ca057, roughness: 0.84 });
      const leafSmoothHi = new THREE.MeshStandardMaterial({ color: 0x74c66d, roughness: 0.82 });
      const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.36, 2.6, 6), trunkMat, trees.length);
      const crownBase = new THREE.InstancedMesh(new THREE.SphereGeometry(1.9, 10, 8), leafSmooth, trees.length);
      const crownTop = new THREE.InstancedMesh(new THREE.SphereGeometry(1.38, 9, 7), leafSmoothHi, trees.length);
      crownBase.castShadow = true;
      crownTop.castShadow = true;
      const col = new THREE.Color();
      trees.forEach(([tx, tz, sc], i) => {
        const baseY = landY(tx, tz) - 0.35;
        dummy.position.set(tx, baseY + 1.3 * sc, tz);
        dummy.rotation.set(0, i * 1.2, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tx, baseY + 3.85 * sc, tz);
        dummy.scale.set(sc * 1.12, sc * 0.92, sc * 1.12);
        dummy.updateMatrix();
        crownBase.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tx + Math.cos(i) * 0.68 * sc, baseY + 4.8 * sc, tz + Math.sin(i) * 0.68 * sc);
        dummy.scale.set(sc * 0.96, sc * 0.88, sc * 0.96);
        dummy.updateMatrix();
        crownTop.setMatrixAt(i, dummy.matrix);

        col.setHex(i % 3 === 0 ? 0x4b9e56 : i % 3 === 1 ? 0x5fb266 : 0x469250);
        crownBase.setColorAt(i, col);
      });
      trunkInst.instanceMatrix.needsUpdate = true;
      crownBase.instanceMatrix.needsUpdate = true;
      crownTop.instanceMatrix.needsUpdate = true;
      if (crownBase.instanceColor) crownBase.instanceColor.needsUpdate = true;
      root.add(trunkInst, crownBase, crownTop);
    }

    // Timber park benches & warm promenade lamps on the waterfront viewing deck
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff5dc,
      emissive: new THREE.Color(0xffd27a),
      emissiveIntensity: 0.14,
      roughness: 0.3,
    });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.5, metalness: 0.5 });
    for (const off of [-18, -6, 6, 18]) {
      const bx = deckCenter.x + Math.cos(deckRot) * off;
      const bz = deckCenter.y - Math.sin(deckRot) * off;
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.72), deckMat);
      bench.position.set(bx, 0.45, bz);
      bench.rotation.y = deckRot;
      bench.castShadow = true;
      root.add(bench);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.8, 8), ironMat);
      post.position.set(bx + Math.sin(deckRot) * 6.8, 2.0, bz + Math.cos(deckRot) * 6.8);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), lampBulbMat);
      globe.position.set(bx + Math.sin(deckRot) * 6.8, 4.05, bz + Math.cos(deckRot) * 6.8);
      root.add(post, globe);
    }

    root.userData.animatedJets = animatedJets;
    root.userData.lampBulbMat = lampBulbMat;
    root.userData.jetMat = jetMat;
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const jet = group.userData.jetMat as THREE.MeshStandardMaterial | undefined;
    const lamp = group.userData.lampBulbMat as THREE.MeshStandardMaterial | undefined;
    const sailGlow = group.userData.sailGlowMat as THREE.MeshStandardMaterial | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;
    if (jet) jet.emissiveIntensity = preset === 'night' ? 1.35 : preset === 'dusk' ? 0.58 : 0.1;
    if (lamp) lamp.emissiveIntensity = preset === 'night' ? 2.4 : preset === 'dusk' ? 0.9 : 0.12;
    if (sailGlow) sailGlow.emissiveIntensity = preset === 'night' ? 2.8 : preset === 'dusk' ? 1.25 : 0.25;
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 0.9 : preset === 'dusk' ? 0.42 : 0.15;
    });
  },

  updateTime(group: THREE.Group, elapsedSeconds: number): void {
    const jets = group.userData.animatedJets as { mesh: THREE.Mesh; baseH: number; phase: number }[] | undefined;
    if (!jets) return;
    for (const j of jets) {
      const h = j.baseH * (0.78 + 0.24 * Math.sin(elapsedSeconds * 2.6 + j.phase));
      j.mesh.scale.y = h;
      j.mesh.position.y = 0.4 + h * 0.5;
    }
  },
};
