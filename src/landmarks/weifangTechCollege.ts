import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { createSignboard } from './signage';
import { LandmarkModule } from './types';

/**
 * 北锚点：潍坊市工程技师学院（诸城市经济开发区和平北街 / 诸冯街片区）
 * Phase 1 参数化地标模型：保留清晰校门牌楼、教学主楼、实训车间与操场骨架，
 * 后续可结合 refs/ 真实校门照片精准替换各构件尺寸与立面细节。
 */
export const weifangTechCollegeLandmark: LandmarkModule = {
  id: 'weifang_tech_college',
  name: '潍坊市工程技师学院',
  excludeRadius: 125,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_weifang_tech_college';
    root.position.set(anchor.x, 0, anchor.z);

    // Orient campus gate toward the nearest snapped road on the west side (和平北街)
    const dirX = anchor.spawn.x - anchor.x;
    const dirZ = anchor.spawn.z - anchor.z;
    const gateAngle = Math.atan2(dirX, dirZ);
    root.rotation.y = gateAngle;

    const plazaMat = new THREE.MeshStandardMaterial({ color: 0xe6e9ec, roughness: 0.88 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.72 });
    const accentBlue = new THREE.MeshStandardMaterial({ color: 0x1e5c9c, roughness: 0.55 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x6fa8d6,
      roughness: 0.25,
      metalness: 0.25,
      emissive: new THREE.Color(0xffe4aa),
      emissiveIntensity: 0.0,
    });
    const trackMat = new THREE.MeshStandardMaterial({ color: 0xc96552, roughness: 0.85 });
    const turfMat = new THREE.MeshStandardMaterial({ color: 0x56ab61, roughness: 0.9 });

    // Campus ground apron
    const apron = new THREE.Mesh(new THREE.BoxGeometry(155, 0.22, 130), plazaMat);
    apron.position.set(0, -0.05, -22);
    apron.receiveShadow = true;
    root.add(apron);

    // Entrance gate archway facing +Z (toward road)
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, 36);
    const pillarGeom = new THREE.BoxGeometry(3.2, 9.5, 3.2);
    for (const px of [-13, -7.5, 7.5, 13]) {
      const p = new THREE.Mesh(pillarGeom, wallMat);
      p.position.set(px, 4.75, 0);
      p.castShadow = true;
      p.receiveShadow = true;
      gateGroup.add(p);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(31, 2.4, 4.2), accentBlue);
    lintel.position.set(0, 10.2, 0);
    lintel.castShadow = true;
    gateGroup.add(lintel);

    const sign = createSignboard(
      '潍坊市工程技师学院',
      'WEIFANG ENGINEERING TECHNICIAN COLLEGE',
      24,
      3.1,
      '#174a85',
      '#ffffff',
      '#f7cf68',
    );
    sign.position.set(0, 10.4, 2.15);
    gateGroup.add(sign);

    // Guardhouse beside gate
    const guard = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.6, 4.2), wallMat);
    guard.position.set(17.5, 1.8, -1.5);
    guard.castShadow = true;
    gateGroup.add(guard);
    root.add(gateGroup);

    // Main academic teaching building (central symmetrical U-wing)
    const mainHall = new THREE.Mesh(new THREE.BoxGeometry(64, 20, 18), wallMat);
    mainHall.position.set(0, 10, -10);
    mainHall.castShadow = true;
    mainHall.receiveShadow = true;
    root.add(mainHall);

    // Glass atrium centerpiece
    const atrium = new THREE.Mesh(new THREE.BoxGeometry(16, 22.5, 19.2), glassMat);
    atrium.position.set(0, 11.25, -9.6);
    atrium.castShadow = true;
    root.add(atrium);

    const roofBand = new THREE.Mesh(new THREE.BoxGeometry(66, 1.4, 19.5), accentBlue);
    roofBand.position.set(0, 20.6, -10);
    root.add(roofBand);

    // Engineering training workshop hall (east wing)
    const workshop = new THREE.Mesh(new THREE.BoxGeometry(38, 12.5, 24), new THREE.MeshStandardMaterial({
      color: 0xdce4eb,
      roughness: 0.78,
    }));
    workshop.position.set(48, 6.25, -45);
    workshop.castShadow = true;
    workshop.receiveShadow = true;
    root.add(workshop);

    const workshopRoof = new THREE.Mesh(new THREE.BoxGeometry(40, 1.2, 25), accentBlue);
    workshopRoof.position.set(48, 13.0, -45);
    root.add(workshopRoof);

    // Sports track & green turf field (west-north side)
    const track = new THREE.Mesh(new THREE.BoxGeometry(56, 0.16, 36), trackMat);
    track.position.set(-34, 0.08, -54);
    track.receiveShadow = true;
    root.add(track);

    const turf = new THREE.Mesh(new THREE.BoxGeometry(44, 0.2, 24), turfMat);
    turf.position.set(-34, 0.1, -54);
    turf.receiveShadow = true;
    root.add(turf);

    // Flagpole in front of teaching hall
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 15, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8ee, metalness: 0.5, roughness: 0.3 }),
    );
    pole.position.set(0, 7.5, 12);
    root.add(pole);

    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 2.1, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xde3b32, roughness: 0.7 }),
    );
    flag.position.set(1.7, 13.8, 12);
    root.add(flag);

    root.userData.glassMat = glassMat;
    root.userData.signMat = sign.userData.signFrontMat;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const glass = group.userData.glassMat as THREE.MeshStandardMaterial | undefined;
    const sign = group.userData.signMat as THREE.MeshStandardMaterial | undefined;
    if (glass) {
      glass.emissiveIntensity = preset === 'night' ? 0.65 : preset === 'dusk' ? 0.25 : 0.0;
    }
    if (sign) {
      sign.emissiveIntensity = preset === 'night' ? 0.85 : preset === 'dusk' ? 0.4 : 0.15;
    }
  },
};
