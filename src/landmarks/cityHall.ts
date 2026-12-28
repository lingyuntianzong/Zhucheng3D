import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { LandmarkModule } from './types';
import * as Renmin from './renmin';
import { terrainField } from '../world/terrain';

/** Helper: terracotta hipped roof for heritage municipal buildings (CCW outward normals) */
function createHippedRoof(w: number, d: number, rw: number, rd: number, h: number): THREE.BufferGeometry {
  const bw = w * 0.5;
  const bd = d * 0.5;
  const hw = rw * 0.5;
  const hd = rd * 0.5;
  const b0: [number, number, number] = [-bw, 0, -bd];
  const b1: [number, number, number] = [bw, 0, -bd];
  const b2: [number, number, number] = [bw, 0, bd];
  const b3: [number, number, number] = [-bw, 0, bd];
  const t0: [number, number, number] = [-hw, h, -hd];
  const t1: [number, number, number] = [hw, h, -hd];
  const t2: [number, number, number] = [hw, h, hd];
  const t3: [number, number, number] = [-hw, h, hd];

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
  quad(b3, b2, t2, t3);
  quad(b1, b0, t0, t1);
  quad(b2, b1, t1, t2);
  quad(b0, b3, t3, t0);
  quad(t3, t2, t1, t0);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Authentic Renmin East Rd × Fuqian St blue overhead lane sign (ref 人民东路路北在市政府西往东南看.jpg!) */
function createFuqianDirectionalSign(): { group: THREE.Group; mat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xecf0f5, roughness: 0.4, metalness: 0.35 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 7.6, 8), poleMat);
  pole.position.y = 3.8;
  pole.castShadow = true;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 7.4, 8), poleMat);
  arm.rotation.x = Math.PI * 0.5;
  arm.position.set(0, 6.8, -3.5);
  g.add(arm);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0e57a5';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 360);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Readable on the winter photo facing southeast. Lane arrows are diagrammatic.
  const word=(text:string,x:number,y:number,size:number,width:number)=>{
    ctx.font='bold '+size+'px "Microsoft YaHei",sans-serif';
    ctx.fillText(text,x,y,width);
  };
  word('东关大街   东武街',256,48,42,453);
  word('Dongguan St.        Dongwu St.',256,86,18,432);
  for(const [x,top,sub,bottom,sub2] of [
    [101,'诸城市','Zhucheng','人民政府','People’s Government'],
    [414,'兴华东路','Xinghua East Rd.','文化路','Wenhua Rd.'],
  ] as const) {
    word(top,x,136,34,152);word(sub,x,165,15,147);
    word(bottom,x,204,34,151);word(sub2,x,237,14,149);
  }
  word('↑',256,137,65,56);
  word('←       →',256,198,34,151);
  ctx.fillRect(210,181,92,36);
  ctx.fillRect(251,150,10,106);
  ctx.fillStyle='#0e57a5'; word('府前街',256,199,28,85);
  ctx.fillStyle='#fff';ctx.fillRect(30,261,452,4);
  for(let i=0;i<4;i++)word(['↰','↑','↑','↱'][i],72+90*i,314,59,67);
  for(let i=1;i<=4;i++)for(let j=0;j<4;j++)ctx.fillRect(26+90*i,274+21*j,3,12);
  ctx.lineWidth=4;
  for(const x of [416,462]){ctx.beginPath();ctx.arc(x,329,14,0,Math.PI*2);ctx.stroke();}
  ctx.beginPath();ctx.moveTo(416,329);ctx.lineTo(429,303);ctx.lineTo(451,303);
  ctx.lineTo(435,329);ctx.lineTo(416,329);ctx.moveTo(462,329);ctx.lineTo(447,292);
  ctx.lineTo(458,292);ctx.moveTo(435,329);ctx.lineTo(424,295);ctx.lineTo(435,295);ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.36,
    emissive: new THREE.Color('#2574c8'),
    emissiveMap: tex,
    emissiveIntensity: 0.16,
  });
  const backMat = new THREE.MeshStandardMaterial({ color: 0xbac4ce, roughness: 0.65 });

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 2.7, 3.8),
    [backMat, frontMat, backMat, backMat, backMat, backMat],
  );
  board.position.set(0, 6.2, -4.6);
  g.add(board);
  return { group: g, mat: frontMat };
}

/**
 * 政务核心街区地标：诸城市政府与府前街核心片区（Phase 7 实拍高精度重建）
 * 严格对标 refs/未分类实拍图/市政府附近/ 3 张实拍图：
 * - 人民东路路北：诸城市人民政府大院主楼（庄重柱廊、国徽与金色牌匾、飘动红旗、绿地广场与红顶米黄围墙）
 * - 人民东路路南西侧（精准对齐 OSM -125.3, 558.7）：标志性 5 层竖向柱廊政务大楼 + 深色竖窗 + 发光红底「军政军民团结 筑起钢铁长城」标语箱
 * - 人民东路路南东侧：经典红带米黄大院围墙与树荫掩映的砖红坡顶老建筑群
 * - 人民东路 × 府前街街道界面：白色中央交通隔离护栏、实景同款蓝色悬臂指路牌、斑马线、路灯中国结与行道树夜景彩色藤球串灯
 */
export function createCityHall(street?: typeof Renmin): LandmarkModule {
  return {
    exclusions: street?.streetMasks,
    vehicleBoxes: street?.vehicleBoxes,
    id: 'city_hall',
    name: '诸城市政府',
    excludeRadius: 86,

    build(anchor: AnchorSpec): THREE.Group {
      const root = new THREE.Group();
      root.name = 'landmark_city_hall';
      root.position.set(anchor.x, 0, anchor.z);

      const facades: THREE.MeshStandardMaterial[] = [];
      const signMats: THREE.MeshStandardMaterial[] = [];
      const lanternMats: THREE.MeshStandardMaterial[] = [];

      const toLocal = (wx: number, wz: number): [number, number] => [wx - anchor.x, wz - anchor.z];
      const anchorY = terrainField.getHeight(anchor.x, anchor.z);

      const creamWallMat = new THREE.MeshStandardMaterial({ color: 0xeee4cf, roughness: 0.8 });
      const civicStoneMat = new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.74 });
      const corniceMat = new THREE.MeshStandardMaterial({ color: 0xd3d1ca, roughness: 0.8 });
      const vermilionMat = new THREE.MeshStandardMaterial({ color: 0xb8362a, roughness: 0.68 });
      const roofTileMat = new THREE.MeshStandardMaterial({ color: 0xc25840, roughness: 0.7 });
      const flatRoofMat = new THREE.MeshStandardMaterial({ color: 0x626b75, roughness: 0.86 });
      const plazaMat = new THREE.MeshStandardMaterial({ color: 0xdad7cf, roughness: 0.9 });
      const lawnMat = new THREE.MeshStandardMaterial({ color: 0x529d58, roughness: 0.92 });
      const fenceWhiteMat = new THREE.MeshStandardMaterial({ color: 0xedf1f6, roughness: 0.45, metalness: 0.35 });
      const darkBaseMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.7 });
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.8 });
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f513b, roughness: 0.94 });
      const foliageMat = new THREE.MeshStandardMaterial({ color: 0x459450, roughness: 0.84 });
      const foliageHiMat = new THREE.MeshStandardMaterial({ color: 0x67ba62, roughness: 0.82 });

      const darkGlassMat = new THREE.MeshStandardMaterial({
        color: 0x2e4963,
        roughness: 0.2,
        metalness: 0.42,
        emissive: new THREE.Color(0xffdfa2),
        emissiveIntensity: 0.0,
      });
      facades.push(darkGlassMat);

      // ---------------- 1. North Side of Renmin East Rd: 诸城市人民政府大院 & Ceremonial Plaza ----------------
      // Strictly north of Renmin East Rd north edge (z <= 515); compensate DEM delta vs anchor (-78, 520)
      const govBaseY = terrainField.getLandHeight(-78, 446) - anchorY;
      const plazaBaseY = terrainField.getLandHeight(-78, 474) - anchorY;
      const [plX, plZ] = toLocal(-78, 474);
      const northApron = new THREE.Mesh(new THREE.BoxGeometry(118, 1.4, 82), plazaMat);
      northApron.position.set(plX, plazaBaseY - 0.715, plZ);
      northApron.receiveShadow = true;
      root.add(northApron);

      // Symmetrical landscaped lawns flanking the ceremonial avenue
      for (const sx of [-1, 1]) {
        const lawn = new THREE.Mesh(new THREE.BoxGeometry(36, 0.06, 36), lawnMat);
        lawn.position.set(plX + sx * 30, plazaBaseY - 0.02, plZ + 14);
        lawn.receiveShadow = true;
        root.add(lawn);
      }

      // Main Municipal Government Building (x = -78, z = 446, facing south +Z toward Renmin East Rd & Fuqian St!)
      const [govX, govZ] = toLocal(-78, 446);
      const govW = 74;
      const govH = 20.5;
      const govD = 20;
      const govF = createLandmarkFacadeMaterial('#ece8df', '#5a7ea0', 5, 16);
      facades.push(govF);

      const govBody = new THREE.Mesh(
        new THREE.BoxGeometry(govW, govH, govD),
        [govF, govF, flatRoofMat, flatRoofMat, govF, govF],
      );
      govBody.position.set(govX, govBaseY + govH * 0.5, govZ);
      govBody.castShadow = true;
      govBody.receiveShadow = true;
      const govPlinth = new THREE.Mesh(new THREE.BoxGeometry(govW + 0.16, 2.2, govD + 0.16), civicStoneMat);
      govPlinth.position.set(govX, govBaseY - 1.1, govZ);
      govPlinth.receiveShadow = true;
      root.add(govBody, govPlinth);

      // Classical monumental portico columns & raised central parapet
      for (let i = -3; i <= 3; i++) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 12.5, 10), civicStoneMat);
        col.position.set(govX + i * 3.8, govBaseY + 6.25, govZ + govD * 0.5 + 2.4);
        col.castShadow = true;
        root.add(col);
      }
      const porticoCanopy = new THREE.Mesh(new THREE.BoxGeometry(28, 1.35, 5.2), civicStoneMat);
      porticoCanopy.position.set(govX, govBaseY + 13.1, govZ + govD * 0.5 + 2.2);
      porticoCanopy.castShadow = true;
      root.add(porticoCanopy);

      const govCornice = new THREE.Mesh(new THREE.BoxGeometry(govW + 2.2, 1.35, govD + 2.2), corniceMat);
      govCornice.position.set(govX, govBaseY + govH + 0.65, govZ);
      root.add(govCornice);

      // Emblem medallion + golden title signboard "诸城市人民政府"
      const emblem = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.15, 0.25, 16),
        new THREE.MeshStandardMaterial({ color: 0xd9352c, roughness: 0.4, metalness: 0.3 }),
      );
      emblem.rotation.x = Math.PI * 0.5;
      emblem.position.set(govX, govBaseY + 17.8, govZ + govD * 0.5 + 0.4);
      root.add(emblem);

      const govSign = createSignboard('诸城市人民政府', 'ZHUCHENG MUNICIPAL PEOPLE\'S GOVERNMENT', 20.5, 2.5, '#8f2520', '#ffeeb8', '#f5c762');
      govSign.position.set(govX, govBaseY + 14.9, govZ + govD * 0.5 + 4.9);
      root.add(govSign);
      signMats.push(govSign.userData.signFrontMat);

      // Flagpole & real-time waving national flag on the front plaza (z = 486)
      const [fpX, fpZ] = toLocal(-78, 486);
      const fpBaseY = terrainField.getLandHeight(-78, 486) - anchorY;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 16.0, 8), fenceWhiteMat);
      pole.position.set(fpX, fpBaseY + 8.0, fpZ);
      root.add(pole);
      const flagGeo = new THREE.PlaneGeometry(3.6, 2.25, 10, 4);
      flagGeo.translate(1.8, 0, 0);
      const flag = new THREE.Mesh(
        flagGeo,
        new THREE.MeshStandardMaterial({ color: 0xd9352c, roughness: 0.68, side: THREE.DoubleSide }),
      );
      flag.position.set(fpX, fpBaseY + 14.8, fpZ);
      flag.castShadow = true;
      root.add(flag);
      root.userData.wavingFlagGeo = flagGeo;

      if (!street) {
        // Classic cream-yellow compound wall with vermilion red band along north sidewalk (z = 513)
        for (const [wx, span] of [
          [-118, 44],
          [-38, 44],
        ] as [number, number][]) {
          const [lx, lz] = toLocal(wx, 513);
          const wall = new THREE.Mesh(new THREE.BoxGeometry(span, 2.35, 0.55), creamWallMat);
          wall.position.set(lx, 1.175, lz);
          wall.castShadow = true;
          const band = new THREE.Mesh(new THREE.BoxGeometry(span + 0.1, 0.36, 0.65), vermilionMat);
          band.position.set(lx, 2.15, lz);
          root.add(wall, band);
        }

        // ---------------- 2. South-West Corner Civic Building (exact match to 市政府西往东南看.jpg @ -125, 559!) ----------------
        const [swX, swZ] = toLocal(-125.5, 560.5);
        const swW = 58;
        const swH = 18.2;
        const swD = 20;
        const swF = createLandmarkFacadeMaterial('#e3e1da', '#334d66', 5, 14);
        facades.push(swF);

        const swBody = new THREE.Mesh(
          new THREE.BoxGeometry(swW, swH, swD),
          [swF, swF, flatRoofMat, flatRoofMat, swF, swF],
        );
        swBody.position.set(swX, swH * 0.5, swZ);
        swBody.castShadow = true;
        swBody.receiveShadow = true;
        root.add(swBody);

        // Iconic tall vertical concrete pilasters & deep dark-glass vertical stair shafts along north (-Z) facade!
        for (let i = -7; i <= 7; i++) {
          const pil = new THREE.Mesh(new THREE.BoxGeometry(0.75, swH + 0.4, 1.15), civicStoneMat);
          pil.position.set(swX + i * 3.85, swH * 0.5, swZ - swD * 0.5 - 0.32);
          pil.castShadow = true;
          root.add(pil);
        }
        for (const sx of [-13.5, 13.5]) {
          const glassShaft = new THREE.Mesh(new THREE.BoxGeometry(3.2, swH - 2.0, 0.3), darkGlassMat);
          glassShaft.position.set(swX + sx, swH * 0.5, swZ - swD * 0.5 - 0.08);
          root.add(glassShaft);
        }
        // Signature deep overhanging flat cornice slab
        const swCornice = new THREE.Mesh(new THREE.BoxGeometry(swW + 3.2, 1.25, swD + 3.2), corniceMat);
        swCornice.position.set(swX, swH + 0.6, swZ);
        swCornice.castShadow = true;
        root.add(swCornice);

        // Illuminated red slogan display box visible in night street photo!
        const sloganBox = createSignboard('军政军民团结', '筑起钢铁长城', 6.4, 2.2, '#b82522', '#fff4d4', '#f5c75d');
        sloganBox.rotation.y = Math.PI;
        sloganBox.position.set(swX - 18, 4.2, swZ - swD * 0.5 - 1.1);
        root.add(sloganBox);
        signMats.push(sloganBox.userData.signFrontMat);
      }

      // ---------------- 3. South-East Corner Heritage Red-Banded Wall & Red-Roof Buildings (市政府东往南看.jpg!) ----------------
      // Cleanly east of Fuqian St (x >= -64) and south of Renmin East Rd (z >= 549)
      const [seWallX, seWallZ] = toLocal(-32, 549.5);
      const seWallBaseY = terrainField.getLandHeight(-32, 549.5) - anchorY;
      const seWall = new THREE.Mesh(new THREE.BoxGeometry(60, 2.6, 0.6), creamWallMat);
      seWall.position.set(seWallX, seWallBaseY + 1.3, seWallZ);
      seWall.castShadow = true;
      const seWallPlinth = new THREE.Mesh(new THREE.BoxGeometry(60, 1.8, 0.64), corniceMat);
      seWallPlinth.position.set(seWallX, seWallBaseY - 0.9, seWallZ);
      seWallPlinth.receiveShadow = true;
      const seTopBand = new THREE.Mesh(new THREE.BoxGeometry(60.2, 0.35, 0.68), vermilionMat);
      seTopBand.position.set(seWallX, seWallBaseY + 2.52, seWallZ);
      const seMidBand = new THREE.Mesh(new THREE.BoxGeometry(60.2, 0.24, 0.64), vermilionMat);
      seMidBand.position.set(seWallX, seWallBaseY + 1.15, seWallZ);
      root.add(seWall, seWallPlinth, seTopBand, seMidBand);

      // Heritage 3-story cream-walled red-hipped-roof civic buildings behind the wall
      const herF = createLandmarkFacadeMaterial('#ede2ce', '#5e7a94', 3, 10);
      facades.push(herF);
      for (const [bx, bz, bw, bd] of [
        [-40, 568, 34, 15],
        [-10, 578, 22, 26],
      ] as [number, number, number, number][]) {
        const [lx, lz] = toLocal(bx, bz);
        const baseY = terrainField.getLandHeight(bx, bz) - anchorY;
        const minCornerY =
          Math.min(
            terrainField.getLandHeight(bx - bw * 0.5, bz - bd * 0.5),
            terrainField.getLandHeight(bx + bw * 0.5, bz - bd * 0.5),
            terrainField.getLandHeight(bx - bw * 0.5, bz + bd * 0.5),
            terrainField.getLandHeight(bx + bw * 0.5, bz + bd * 0.5),
          ) - anchorY;
        const skirtBottom = Math.min(baseY - 1.8, minCornerY - 0.6);
        const skirtH = Math.max(1.8, baseY - skirtBottom);
        const b = new THREE.Mesh(new THREE.BoxGeometry(bw, 10.6, bd), [herF, herF, flatRoofMat, flatRoofMat, herF, herF]);
        b.position.set(lx, baseY + 5.3, lz);
        b.castShadow = true;
        b.receiveShadow = true;
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.16, skirtH, bd + 0.16), corniceMat);
        skirt.position.set(lx, baseY - skirtH * 0.5, lz);
        skirt.receiveShadow = true;
        root.add(b, skirt);
        const r = new THREE.Mesh(createHippedRoof(bw + 1.4, bd + 1.4, Math.max(2, bw - 8), Math.max(2, bd - 8), 3.1), roofTileMat);
        r.position.set(lx, baseY + 10.6, lz);
        r.castShadow = true;
        root.add(r);
      }

      if (!street) {
        // ---------------- 4. Renmin East Rd × Fuqian St Streetscape Details (Divider Fence, Sign, Zebra, Tree Lanterns) ----------------
        const dummy = new THREE.Object3D();
        // White central metal road divider fence along Renmin East Rd median (z = 532.0, keeping Fuqian St junction open!)
        const fenceXs: number[] = [];
        for (let wx = -164; wx <= -92; wx += 3.2) fenceXs.push(wx);
        for (let wx = -64; wx <= 4; wx += 3.2) fenceXs.push(wx);
        const fencePanelInst = new THREE.InstancedMesh(new THREE.BoxGeometry(3.05, 0.92, 0.08), fenceWhiteMat, fenceXs.length);
        const fenceBaseInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.36, 0.22, 0.36), darkBaseMat, fenceXs.length);
        fenceXs.forEach((wx, i) => {
          const [lx, lz] = toLocal(wx, 532.0);
          dummy.position.set(lx, 0.56, lz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          fencePanelInst.setMatrixAt(i, dummy.matrix);
          dummy.position.set(lx, 0.11, lz);
          dummy.updateMatrix();
          fenceBaseInst.setMatrixAt(i, dummy.matrix);
        });
        fencePanelInst.instanceMatrix.needsUpdate = true;
        fenceBaseInst.instanceMatrix.needsUpdate = true;
        root.add(fencePanelInst, fenceBaseInst);

        // Crisp zebra crossing across Renmin East Rd east of Fuqian St (y = 0.044!)
        const zebraInst = new THREE.InstancedMesh(new THREE.BoxGeometry(3.8, 0.014, 0.58), stripeMat, 14);
        const [zx, zz] = toLocal(-64, 523.0);
        for (let i = 0; i < 14; i++) {
          dummy.position.set(zx, 0.044, zz + i * 1.45);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          zebraInst.setMatrixAt(i, dummy.matrix);
        }
        zebraInst.instanceMatrix.needsUpdate = true;
        root.add(zebraInst);

        // Street avenue trees flanking Renmin East Rd + festive glowing rattan lantern globes in branches (night photo!)
        const lanternColors = [0xffe066, 0xff80b3, 0x80e5ff, 0xffb366];
        for (const hex of lanternColors) {
          lanternMats.push(
            new THREE.MeshStandardMaterial({
              color: hex,
              emissive: new THREE.Color(hex),
              emissiveIntensity: 0.15,
              roughness: 0.5,
            }),
          );
        }

        const aveTrees: [number, number][] = [];
        for (let wx = -158; wx <= 0; wx += 15) {
          if (wx > -92 && wx < -64) continue; // Keep Fuqian St crossing clear!
          aveTrees.push([wx, 515.8]);
          aveTrees.push([wx, 547.2]);
        }
        const tTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 2.8, 6), trunkMat, aveTrees.length);
        const tCrowns = new THREE.InstancedMesh(new THREE.SphereGeometry(1.9, 10, 8), foliageMat, aveTrees.length);
        const tTops = new THREE.InstancedMesh(new THREE.SphereGeometry(1.35, 9, 7), foliageHiMat, aveTrees.length);
        tCrowns.castShadow = true;
        const globeGeo = new THREE.SphereGeometry(0.26, 8, 6);

        aveTrees.forEach(([wx, wz], i) => {
          const [lx, lz] = toLocal(wx, wz);
          dummy.position.set(lx, 1.4, lz);
          dummy.rotation.set(0, i * 1.2, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          tTrunks.setMatrixAt(i, dummy.matrix);

          dummy.position.set(lx, 4.1, lz);
          dummy.scale.set(1.12, 0.95, 1.12);
          dummy.updateMatrix();
          tCrowns.setMatrixAt(i, dummy.matrix);

          dummy.position.set(lx + 0.6, 5.1, lz - 0.5);
          dummy.scale.set(0.95, 0.88, 0.95);
          dummy.updateMatrix();
          tTops.setMatrixAt(i, dummy.matrix);

          // Hang 2 glowing decorative rattan globes per roadside tree (from 市政府西往东南看.jpg!)
          for (let g = 0; g < 2; g++) {
            const orb = new THREE.Mesh(globeGeo, lanternMats[(i + g) % lanternMats.length]);
            orb.position.set(lx + (g === 0 ? -1.1 : 1.1), 3.6 + g * 0.8, lz + (wz < 530 ? 1.2 : -1.2));
            root.add(orb);
          }
        });
        tTrunks.instanceMatrix.needsUpdate = true;
        tCrowns.instanceMatrix.needsUpdate = true;
        tTops.instanceMatrix.needsUpdate = true;
        root.add(tTrunks, tCrowns, tTops);

        // Festive red Chinese-knot lamp medallions along Renmin East Rd (ref 市政府东往南看府前街.jpg!)
        const knotMat = new THREE.MeshStandardMaterial({
          color: 0xd92b24,
          emissive: new THREE.Color(0xff3828),
          emissiveIntensity: 0.25,
          roughness: 0.4,
        });
        lanternMats.push(knotMat);
        for (const wx of [-134, -96, -54, -18]) {
          const [lx, lz] = toLocal(wx, 546.0);
          const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 7.6, 8), fenceWhiteMat);
          lp.position.set(lx, 3.8, lz);
          const knot = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), knotMat);
          knot.scale.set(1.0, 1.35, 0.35);
          knot.position.set(lx, 4.6, lz - 0.45);
          root.add(lp, knot);
        }
      } else {
        const front = street.buildRenmin(anchor);
        root.add(front.group);
        root.userData.ornaments = front.ornaments;
        facades.push(front.windows);
        lanternMats.push(front.lamps);
      }

      // Keep the eastbound sign in both versions; the new street replaces
      // the old median and pavement but the blue board remains visible on site.
      const dirSign = createFuqianDirectionalSign();
      const [dsX,dsZ]=toLocal(-116,544.42);
      dirSign.group.position.set(dsX,terrainField.getHeight(-116,544.42)-anchorY,dsZ);
      root.add(dirSign.group);
      signMats.push(dirSign.mat);

      root.userData.facades = facades;
      root.userData.signMats = signMats;
      root.userData.lanternMats = lanternMats;
      return root;
    },

    onLightingChange(group: THREE.Group, preset: LightingPreset): void {
      const facades = group.userData.facades as THREE.MeshStandardMaterial[] | undefined;
      const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;
      if (group.userData.ornaments) group.userData.ornaments.visible = preset !== 'sunny';
      const lanterns = group.userData.lanternMats as THREE.MeshStandardMaterial[] | undefined;

      const e = preset === 'night' ? 0.88 : preset === 'dusk' ? 0.34 : 0.0;
      facades?.forEach((m) => {
        m.emissiveIntensity = e;
      });
      signs?.forEach((m) => {
        m.emissiveIntensity = preset === 'night' ? 1.15 : preset === 'dusk' ? 0.52 : 0.16;
      });
      lanterns?.forEach((m) => {
        m.emissiveIntensity = preset === 'night' ? 2.2 : preset === 'dusk' ? 1.1 : 0.18;
      });
    },

    updateTime(group: THREE.Group, elapsedSeconds: number): void {
      const geo = group.userData.wavingFlagGeo as THREE.BufferGeometry | undefined;
      if (!geo) return;
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const t = x / 3.6;
        const wave =
          Math.sin(x * 2.4 - elapsedSeconds * 5.0) * 0.24 * t +
          Math.cos(y * 1.7 - elapsedSeconds * 3.6) * 0.06 * t;
        pos.setZ(i, wave);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

export const cityHallLandmark = createCityHall(Renmin);
