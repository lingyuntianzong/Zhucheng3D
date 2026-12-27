import * as THREE from 'three';
import { AnchorSpec, CameraMode, LightingPreset, WorldManifest } from '../types/world';
import { VehicleState } from '../vehicle/vehicleController';
import { terrainField } from '../world/terrain';

export interface CameraSnapshotMetadata {
  timestamp: string;
  mode: CameraMode;
  lighting: LightingPreset;
  nearestAnchor: string;
  wgs84: { lat: number; lon: number };
  cameraPos: [number, number, number];
  lookAt: [number, number, number];
  headingDeg: number;
  fov: number;
}

export interface CuratedRefView {
  label: string;
  pos: [number, number, number];
  lookAt: [number, number, number];
  fov?: number;
}

/** Curated street-view & showcase comparison poses matched directly to refs/<landmark>/ */
export const CURATED_REF_VIEWS: Record<string, CuratedRefView[]> = {
  weifang_tech_college: [
    { label: '和平街西大门正视 · 白色飞拱与红顶主楼 (对标 02_street_front)', pos: [-168.0, 4.2, -4812.0], lookAt: [-120.0, 9.0, -4817.6], fov: 56 },
    { label: '和平街侧视 · 石狮与实训楼 (对标 03_street_context)', pos: [-175.0, 5.5, -4770.0], lookAt: [-130.0, 9.5, -4820.0], fov: 56 },
    { label: '操场白色张拉膜主席台实景视角 (对标 技校操场主席台)', pos: [-62.0, 4.5, -4782.0], lookAt: [-50.0, 5.5, -4732.0], fov: 56 },
    { label: '正门西望对面烂尾楼与格林公馆 (对标 技校正门对面)', pos: [-156.0, 12.0, -4782.0], lookAt: [-215.0, 16.0, -4806.0], fov: 58 },
    { label: '校园航拍全景 · H形教学楼/球场/操场', pos: [-205.0, 62.0, -4745.0], lookAt: [-95.0, 8.0, -4820.0], fov: 56 },
  ],
  weihe_bridge: [
    { label: '桥面玉兰华灯长镜头 · 跨潍河主桥 (对标 参考图/417_13)', pos: [318.0, 5.0, -3526.0], lookAt: [560.0, 5.5, -3512.0], fov: 56 },
    { label: '南岸斜侧望桥 · 汉白玉栏杆与水面倒影 (对标 实拍全景)', pos: [364.0, 26.0, -3453.0], lookAt: [460.0, 4.0, -3520.0], fov: 56 },
  ],
  weihe_park: [
    { label: '凤凰半岛广场全景 · 音乐喷泉与风帆观光塔', pos: [-91.5, 22.0, -2816.7], lookAt: [-10.0, 10.0, -2865.0], fov: 56 },
    { label: '潍河西岸夜望风帆塔与凤凰雕塑 (对标 实拍夜景)', pos: [-92.0, 16.0, -2965.0], lookAt: [2.0, 16.0, -2852.0], fov: 56 },
  ],
  zhucheng_museum: [
    { label: '潍河公园西边往南看诸城博物馆与和平桥 (对标 实拍日景)', pos: [-492.0, 6.2, -2215.0], lookAt: [-498.8, 12.5, -1988.1], fov: 54 },
    { label: '和平桥北橡胶坝夜望博物馆悬挑金顶 (对标 实拍夜景)', pos: [-445.0, 11.0, -2425.0], lookAt: [-512.0, 12.0, -2035.0], fov: 54 },
    { label: '诸城博物馆高空鸟瞰 · 悬挑大屋檐与跨河拱桥', pos: [-375.0, 58.0, -2260.0], lookAt: [-505.0, 10.0, -2030.0], fov: 56 },
  ],
  dinosaur_park: [
    { label: '恐龙博物馆正立面 · 三阶金字塔与钢构幕墙', pos: [-1375.0, 16.0, -1158.0], lookAt: [-1343.0, 13.0, -1098.0], fov: 56 },
    { label: '恐龙雕塑草坪与公园湖景全景', pos: [-1362.9, 26.0, -1208.0], lookAt: [-1422.9, 8.0, -1268.0], fov: 56 },
  ],
  chaoran_tai: [
    { label: '北关路正视 · 汉白玉竖匾 (对标 02_street_front)', pos: [-57.0, 4.5, 229.0], lookAt: [-57.6, 10.5, 175.0], fov: 56 },
    { label: '北关路东北侧视 · 得利斯世纪城天际线 (对标 03_street_context)', pos: [-115.0, 6.0, 228.0], lookAt: [-45.0, 11.0, 174.0], fov: 56 },
    { label: '东南高空俯瞰 · 东角楼与城台全貌', pos: [-15.0, 26.0, 238.0], lookAt: [-57.6, 10.0, 172.0], fov: 56 },
  ],
  heping_street: [
    { label: '和平街东北角西望 · 衣世界与亚朵（0005 / 00:24）', pos: [-348,1.82,514], lookAt: [-408,10,519], fov: 68 },
    { label: '衣世界广场与好想来突出门头透视（0005 / 01:06）', pos: [-412,1.82,509.5], lookAt: [-452,5.5,498], fov: 70 },
    { label: '舜邦 · 时代广场柱廊（0005 / 01:42）', pos: [-479,1.82,505.2], lookAt: [-499,5,496], fov: 68 },
    { label: '西关大街北口 · 小米之家（0005 / 03:00）', pos: [-596,1.82,512], lookAt: [-614,4.1,501], fov: 65 },
    { label: '和平街 × 人民东路东北角 · 商业大厦鑫源金店 (对标 实拍)', pos: [-355.0, 8.0, 533.0], lookAt: [-316.0, 16.0, 575.0], fov: 58 },
    { label: '和平街 × 人民东路十字路口俯瞰', pos: [-298.2, 22.0, 591.4], lookAt: [-360.2, 8.0, 533.4], fov: 56 },
  ],
  city_hall: [
    { label: '市政府西往东南望人民东路与府前街 (对标 市政府西实拍)', pos: [-162.0, 4.8, 530.5], lookAt: [-95.0, 8.0, 548.0], fov: 56 },
    { label: '市政府东往南看府前街红带围墙 (对标 市政府东实拍)', pos: [-28.0, 4.8, 526.0], lookAt: [-48.0, 6.0, 568.0], fov: 56 },
    { label: '市政府主楼与人民东路礼仪广场俯瞰', pos: [-138.0, 32.0, 588.0], lookAt: [-78.0, 10.0, 465.0], fov: 56 },
  ],
  daguanyuan: [
    { label: '市场街西望上桥大坡与建筑落差（0005 / 06:06）', pos: [-786,1.85,510.2], lookAt: [-885,5.0,507.5], fov: 70 },
    { label: '高架引道北望龍城市場与下层棚顶（0005 / 06:36）', pos: [-816,1.85,510.2], lookAt: [-816,5.5,488], fov: 74 },
    { label: '扶淇河桥上坡西望（0005 / 08:36）', pos: [-962,1.85,509.8], lookAt: [-1060,5.2,507], fov: 66 },
    { label: '桥上东望 · 联通大楼与康明眼镜（0010 / 00:03）', pos: [-984,1.85,509.2], lookAt: [-868,3.6,522], fov: 64 },
    { label: '桥上北望 · 扶淇河两岸与蓝色浮体（0010 / 00:07）', pos: [-980,1.92,508.94], lookAt: [-987,-.4,460], fov: 69 },
    { label: '市场街与人民西路交接角 · 联通大楼与夜市 (对标 大观园实拍)', pos: [-847.0, 5.2, 628.0], lookAt: [-792.0, 18.0, 574.0], fov: 56 },
    { label: '人民西路往西望扶淇河大桥 (对标 人民西路大桥实拍)', pos: [-868.0, 7.5, 524.0], lookAt: [-1020.0, 5.0, 524.0], fov: 54 },
    { label: '大观园商圈高空俯瞰 · 联通塔楼/富驿酒店/扶淇河桥', pos: [-748.0, 46.0, 658.0], lookAt: [-820.0, 12.0, 575.0], fov: 56 },
  ],
  cangwan_park: [
    { label: '湖西观景台东望漾月亭与九曲汉白玉桥 (对标 IMG_20260727_190029)', pos: [-308.5, 2.35, 814.5], lookAt: [-276.0, 3.4, 827.5], fov: 56 },
    { label: '漾月亭内人眼视角北望东营银行与诸城影剧院 (对标 在亭子里往北看)', pos: [-275.4, 2.12, 829.2], lookAt: [-276.0, 4.5, 775.0], fov: 62 },
    { label: '九曲石桥步入漾月亭正视 · 檐下「漾月亭」竖匾与斗拱 (对标 IMG_20260727_190151)', pos: [-267.8, 1.95, 833.6], lookAt: [-273.2, 4.15, 830.1], fov: 50 },
    { label: '漾月亭内仰望斗拱方椽藻井与六角宫灯', pos: [-272.2, 1.95, 830.6], lookAt: [-277.0, 5.45, 827.5], fov: 64 },
    { label: '湖西观景台夜市吉他弹唱点东北望影剧院 (对标 晚上_湖西边)', pos: [-312.6, 2.15, 818.8], lookAt: [-250.0, 6.2, 772.0], fov: 60 },
    { label: '沧湾湖东望西岸 SINOER 穹顶拱廊大厦与 22F 高层 (对标 湖西对面街道高楼)', pos: [-288.0, 4.5, 820.0], lookAt: [-390.0, 17.5, 812.0], fov: 58 },
    { label: '沧湾公园高空俯瞰 · 下沉式湖泊、九曲桥与环湖实景地标', pos: [-340.0, 46.0, 734.0], lookAt: [-284.0, 3.5, 820.0], fov: 56 },
  ],
  fanhua_middle_school: [
    { label: '繁华初中南门北望暖橙立德楼与LED门垛 (对标 繁华初中实拍)', pos: [904.0, 4.5, 566.0], lookAt: [894.0, 8.5, 512.0], fov: 56 },
    { label: '繁华初中校园航拍 · 立德楼与运动场', pos: [978.0, 42.0, 575.0], lookAt: [908.0, 8.0, 475.0], fov: 56 },
  ],
  shiyan_middle_school: [
    { label: '操场东侧西望体艺馆校训墙与至善楼 (对标 实验初中实拍)', pos: [350.0, 8.0, 1020.0], lookAt: [215.0, 8.5, 1025.0], fov: 56 },
    { label: '实验初中航拍全景 · 条纹草坪操场与教学楼群', pos: [365.0, 48.0, 1085.0], lookAt: [255.0, 8.0, 1030.0], fov: 56 },
  ],
  fengxiang_lakeside: [
    { label: '枫香湖畔滨水栈道与高层塔楼全景 (对标 413_13)', pos: [1030.0, 18.0, 2630.0], lookAt: [1180.0, 20.0, 2560.0], fov: 56 },
    { label: '入口水景广场与双檐六角亭视角', pos: [1117.3, 24.0, 2521.1], lookAt: [1182.3, 8.0, 2576.1], fov: 56 },
  ],
  fanhua_high_school: [
    { label: '东大门正视 · 凯旋门石材牌楼与罗马拱廊 (对标 繁华高中实拍)', pos: [1956.0, 5.2, 5500.0], lookAt: [1910.0, 8.5, 5496.0], fov: 54 },
    { label: 'S220 龙华街斜视 · 石球阵与中轴礼仪广场', pos: [1962.0, 10.5, 5536.0], lookAt: [1890.0, 9.0, 5494.0], fov: 56 },
    { label: '南湖校区校园全景俯瞰 · 院落教学楼与操场', pos: [1995.0, 115.0, 5600.0], lookAt: [1820.0, 10.0, 5480.0], fov: 56 },
  ],
};

export interface TourStatus {
  active: boolean;
  anchor: AnchorSpec;
  stopIndex: number;
  totalStops: number;
  phase: 'orbit' | 'glide';
}

declare global {
  interface Window {
    __ZHUCHENG_CAMERA__?: {
      setPose: (pos: [number, number, number], lookAt: [number, number, number], fov?: number) => void;
      flyToAnchorPreset: (anchorId: string) => void;
      setRefView: (anchorId: string, index?: number) => string | null;
      startTour: () => void;
      stopTour: () => void;
      getPose: () => { pos: [number, number, number]; lookAt: [number, number, number]; fov: number };
    };
  }
}

export class CameraController {
  readonly camera: THREE.PerspectiveCamera;
  private mode: CameraMode = 'follow';

  // Follow-camera spring state
  private readonly smoothedPos = new THREE.Vector3(0, 8, 16);
  private readonly smoothedLook = new THREE.Vector3(0, 1.5, 0);
  private orbitYawOffset = 0;
  private orbitPitchOffset = 0;

  // Free-camera state
  private freeYaw = 0;
  private freePitch = -0.32;
  private isDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private readonly keys = new Set<string>();
  private readonly lookDir = new THREE.Vector3();
  private readonly manifest: WorldManifest;

  // Curated same-direction reference cycling index per anchor
  private readonly refViewIndex = new Map<string, number>();

  // 8-Landmark Scenic Guided Tour state
  private tourIndex = 0;
  private tourPhase: 'orbit' | 'glide' = 'orbit';
  private tourTimer = 0;
  private readonly tourStartPos = new THREE.Vector3();
  private readonly tourStartLook = new THREE.Vector3();
  private readonly tourEndPos = new THREE.Vector3();
  private readonly tourEndLook = new THREE.Vector3();
  private readonly tourCurrentLook = new THREE.Vector3();
  private onTourChange?: (status: TourStatus | null) => void;

  private readonly TOUR_ORBIT_DURATION = 7.5;
  private readonly TOUR_GLIDE_DURATION = 3.4;

  constructor(canvas: HTMLCanvasElement, manifest: WorldManifest, onTourChange?: (status: TourStatus | null) => void) {
    this.manifest = manifest;
    this.onTourChange = onTourChange;
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.18, 5200);
    this.camera.position.set(0, 12, 24);

    canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      this.isDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    });
    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;

      if (this.mode === 'free') {
        this.freeYaw -= dx * 0.0042;
        this.freePitch = THREE.MathUtils.clamp(this.freePitch - dy * 0.0038, -1.45, 1.25);
      } else if (this.mode === 'follow') {
        this.orbitYawOffset = THREE.MathUtils.clamp(this.orbitYawOffset - dx * 0.005, -2.4, 2.4);
        this.orbitPitchOffset = THREE.MathUtils.clamp(this.orbitPitchOffset + dy * 0.004, -0.25, 0.65);
      }
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.mode !== 'free') return;
        e.preventDefault();
        this.camera.getWorldDirection(this.lookDir);
        this.camera.position.addScaledVector(this.lookDir, -e.deltaY * 0.08);
        const minFreeY = terrainField.getTerrainMeshHeight(this.camera.position.x, this.camera.position.z) + 1.6;
      this.camera.position.y = Math.max(minFreeY, this.camera.position.y);
      },
      { passive: false },
    );

    window.addEventListener('keydown', (e) => this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    this.exposeGlobalDebugHandle();
  }

  private exposeGlobalDebugHandle(): void {
    window.__ZHUCHENG_CAMERA__ = {
      setPose: (pos, lookAt, fov) => {
        this.stopTourSilent();
        this.mode = 'free';
        this.camera.position.set(pos[0], pos[1], pos[2]);
        if (fov) {
          this.camera.fov = fov;
          this.camera.updateProjectionMatrix();
        }
        this.camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);
        const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
        this.freeYaw = euler.y;
        this.freePitch = euler.x;
      },
      flyToAnchorPreset: (anchorId: string) => {
        const anchor = this.manifest.anchors.find((a) => a.id === anchorId);
        if (anchor) this.flyToAnchorPreset(anchor);
      },
      setRefView: (anchorId: string, index = 0) => {
        const list = CURATED_REF_VIEWS[anchorId];
        if (!list || list.length === 0) return null;
        const view = list[index % list.length];
        const posGroundY = terrainField.getHeight(view.pos[0], view.pos[2]);
        const lookGroundY = terrainField.getHeight(view.lookAt[0], view.lookAt[2]);
        window.__ZHUCHENG_CAMERA__!.setPose(
          [view.pos[0], Math.max(posGroundY + 1.2, posGroundY + view.pos[1]), view.pos[2]],
          [view.lookAt[0], lookGroundY + view.lookAt[1], view.lookAt[2]],
          view.fov ?? 56,
        );
        return view.label;
      },
      startTour: () => this.startTour(),
      stopTour: () => this.stopTour(),
      getPose: () => {
        const dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        const target = this.camera.position.clone().addScaledVector(dir, 50);
        return {
          pos: [
            +this.camera.position.x.toFixed(2),
            +this.camera.position.y.toFixed(2),
            +this.camera.position.z.toFixed(2),
          ],
          lookAt: [+target.x.toFixed(2), +target.y.toFixed(2), +target.z.toFixed(2)],
          fov: this.camera.fov,
        };
      },
    };
  }

  getMode(): CameraMode {
    return this.mode;
  }

  private stopTourSilent(): void {
    if (this.mode === 'tour') {
      this.onTourChange?.(null);
    }
  }

  setMode(mode: CameraMode, vehicle?: VehicleState): void {
    if (this.mode === 'tour' && mode !== 'tour') {
      this.onTourChange?.(null);
    }
    this.mode = mode;
    if (mode === 'free') {
      const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
      this.freeYaw = euler.y;
      this.freePitch = THREE.MathUtils.clamp(euler.x, -1.45, 1.25);
    } else if (mode === 'follow' && vehicle) {
      this.snapToVehicle(vehicle);
    }
  }

  toggleMode(vehicle: VehicleState): CameraMode {
    const next: CameraMode =
      this.mode === 'follow' ? 'cockpit' : this.mode === 'cockpit' ? 'free' : 'follow';
    this.setMode(next, vehicle);
    return next;
  }

  /** Jump directly to the next curated real-photo comparison view for the given anchor */
  cycleRefView(anchorId: string): { label: string; index: number; total: number } | null {
    const list = CURATED_REF_VIEWS[anchorId];
    if (!list || list.length === 0) return null;
    const idx = this.refViewIndex.get(anchorId) ?? 0;
    const view = list[idx % list.length];
    this.refViewIndex.set(anchorId, (idx + 1) % list.length);

    this.stopTourSilent();
    this.mode = 'free';
    const posGroundY = terrainField.getHeight(view.pos[0], view.pos[2]);
    const lookGroundY = terrainField.getHeight(view.lookAt[0], view.lookAt[2]);
    this.camera.position.set(
      view.pos[0],
      Math.max(posGroundY + 1.2, posGroundY + view.pos[1]),
      view.pos[2],
    );
    this.camera.fov = view.fov ?? 56;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(view.lookAt[0], lookGroundY + view.lookAt[1], view.lookAt[2]);
    const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.freeYaw = euler.y;
    this.freePitch = euler.x;
    return { label: view.label, index: (idx % list.length) + 1, total: list.length };
  }

  private getTourStopPose(anchor: AnchorSpec, orbitT: number): { pos: THREE.Vector3; look: THREE.Vector3 } {
    const [ox, oy, oz] = anchor.cameraPreset.offset;
    const [lx, ly, lz] = anchor.cameraPreset.lookAtOffset;
    const baseElev = terrainField.getHeight(anchor.x, anchor.z);
    const radius = Math.hypot(ox, oz);
    const baseAngle = Math.atan2(oz, ox);
    // Gentle 42-degree cinematic showcase sweep around the landmark
    const sweep = (orbitT - 0.5) * 0.72;
    const ang = baseAngle + sweep;
    const camX = anchor.x + Math.cos(ang) * radius;
    const camZ = anchor.z + Math.sin(ang) * radius;
    const minCamY = terrainField.getHeight(camX, camZ) + 4.0;
    const pos = new THREE.Vector3(
      camX,
      Math.max(minCamY, baseElev + Math.max(14, oy + Math.sin(orbitT * Math.PI) * 6.5)),
      camZ,
    );
    const look = new THREE.Vector3(anchor.x + lx, baseElev + ly, anchor.z + lz);
    return { pos, look };
  }

  startTour(startAnchorId?: string): AnchorSpec {
    const anchors = this.manifest.anchors;
    const found = startAnchorId ? anchors.findIndex((a) => a.id === startAnchorId) : 0;
    this.tourIndex = found >= 0 ? found : 0;
    this.tourPhase = 'orbit';
    this.tourTimer = 0;
    this.mode = 'tour';

    const anchor = anchors[this.tourIndex];
    const { pos, look } = this.getTourStopPose(anchor, 0);
    this.camera.position.copy(pos);
    this.tourCurrentLook.copy(look);
    this.camera.lookAt(look);
    this.camera.fov = 56;
    this.camera.updateProjectionMatrix();

    this.onTourChange?.({
      active: true,
      anchor,
      stopIndex: this.tourIndex,
      totalStops: anchors.length,
      phase: 'orbit',
    });
    return anchor;
  }

  stopTour(vehicle?: VehicleState): void {
    if (this.mode !== 'tour') return;
    this.onTourChange?.(null);
    if (vehicle) this.setMode('follow', vehicle);
    else this.setMode('free');
  }

  nextTourStop(): AnchorSpec | null {
    if (this.mode !== 'tour') return null;
    const anchors = this.manifest.anchors;
    this.tourStartPos.copy(this.camera.position);
    this.tourStartLook.copy(this.tourCurrentLook);

    this.tourIndex = (this.tourIndex + 1) % anchors.length;
    const nextAnchor = anchors[this.tourIndex];
    const dest = this.getTourStopPose(nextAnchor, 0);
    this.tourEndPos.copy(dest.pos);
    this.tourEndLook.copy(dest.look);
    this.tourPhase = 'glide';
    this.tourTimer = 0;

    this.onTourChange?.({
      active: true,
      anchor: nextAnchor,
      stopIndex: this.tourIndex,
      totalStops: anchors.length,
      phase: 'glide',
    });
    return nextAnchor;
  }

  snapToVehicle(vehicle: VehicleState): void {
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0;
    const back = vehicle.forwardDir.clone().multiplyScalar(-11.5);
    const sx = vehicle.x + back.x;
    const sz = vehicle.z + back.z;
    const minSnapY = terrainField.getSupportHeight(sx, sz, vehicle.y) + 1.6;
    const lift = terrainField.onBankRoad(vehicle.x,vehicle.z,vehicle.y) ? 1.65 : 5.2;
    this.smoothedPos.set(sx, Math.max(minSnapY, vehicle.y + lift), sz);
    this.smoothedLook.set(vehicle.x + vehicle.forwardDir.x * 6, vehicle.y + 1.5, vehicle.z + vehicle.forwardDir.z * 6);
    this.camera.position.copy(this.smoothedPos);
    this.camera.lookAt(this.smoothedLook);
  }

  /** Jump camera to an anchor's curated photo-comparison viewpoint */
  flyToAnchorPreset(anchor: AnchorSpec): void {
    this.stopTourSilent();
    this.mode = 'free';
    const [ox, oy, oz] = anchor.cameraPreset.offset;
    const [lx, ly, lz] = anchor.cameraPreset.lookAtOffset;
    const baseElev = terrainField.getHeight(anchor.x, anchor.z);
    const camX = anchor.x + ox;
    const camZ = anchor.z + oz;
    const minCamY = terrainField.getHeight(camX, camZ) + 4.0;
    this.camera.position.set(camX, Math.max(minCamY, baseElev + oy), camZ);
    this.camera.lookAt(anchor.x + lx, baseElev + ly, anchor.z + lz);
    const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.freeYaw = euler.y;
    this.freePitch = euler.x;
  }

  update(dt: number, vehicle: VehicleState): void {
    const clampedDt = Math.min(dt, 0.05);

    if (this.mode === 'tour') {
      const anchors = this.manifest.anchors;
      const anchor = anchors[this.tourIndex];
      this.tourTimer += clampedDt;

      if (this.tourPhase === 'orbit') {
        const t = Math.min(1, this.tourTimer / this.TOUR_ORBIT_DURATION);
        const { pos, look } = this.getTourStopPose(anchor, t);
        this.camera.position.copy(pos);
        this.tourCurrentLook.copy(look);
        this.camera.lookAt(look);
        if (this.tourTimer >= this.TOUR_ORBIT_DURATION) {
          this.nextTourStop();
        }
      } else {
        const rawT = Math.min(1, this.tourTimer / this.TOUR_GLIDE_DURATION);
        // Smoothstep cubic ease-in-out + majestic high-arc skyline elevation during cross-city flight!
        const ease = rawT * rawT * (3 - 2 * rawT);
        const dist = this.tourStartPos.distanceTo(this.tourEndPos);
        const arcLift = Math.min(190, dist * 0.095) * Math.sin(rawT * Math.PI);

        this.camera.position.lerpVectors(this.tourStartPos, this.tourEndPos, ease);
        this.camera.position.y += arcLift;
        const minTourY = terrainField.getHeight(this.camera.position.x, this.camera.position.z) + 4.0;
        if (this.camera.position.y < minTourY) {
          this.camera.position.y = minTourY;
        }
        this.tourCurrentLook.lerpVectors(this.tourStartLook, this.tourEndLook, ease);
        this.camera.lookAt(this.tourCurrentLook);

        if (rawT >= 1) {
          this.tourPhase = 'orbit';
          this.tourTimer = 0;
          this.onTourChange?.({
            active: true,
            anchor,
            stopIndex: this.tourIndex,
            totalStops: anchors.length,
            phase: 'orbit',
          });
        }
      }
      return;
    }

    if (this.mode === 'cockpit') {
      // First-person supercar cockpit camera framed cleanly over flat-bottom wheel & sculpted voxel hood
      const fwd = vehicle.forwardDir;
      const hLen = Math.hypot(fwd.x, fwd.z);
      const rx = hLen > 1e-4 ? -fwd.z / hLen : Math.cos(vehicle.yaw);
      const rz = hLen > 1e-4 ? fwd.x / hLen : -Math.sin(vehicle.yaw);
      const dryEyeY = vehicle.y + 0.44 - fwd.y * 0.2;
      const eyeY = vehicle.inWater
        ? Math.max(terrainField.getWaterSurfaceY(vehicle.x, vehicle.z) + 0.08, dryEyeY)
        : dryEyeY;
      this.camera.position.set(
        vehicle.x - rx * 0.34 - fwd.x * 0.2,
        eyeY,
        vehicle.z - rz * 0.34 - fwd.z * 0.2,
      );
      this.camera.lookAt(
        vehicle.x - rx * 0.3 + fwd.x * 34,
        vehicle.y + 0.15 + fwd.y * 34,
        vehicle.z - rz * 0.3 + fwd.z * 34,
      );
      const speedNorm = THREE.MathUtils.clamp(vehicle.speedKmh / 1000, 0, 1);
      const targetFov = THREE.MathUtils.lerp(64, 82, Math.pow(speedNorm, 0.72)) + (vehicle.boosting ? 3.5 : 0);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, clampedDt * 5.5));
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    if (this.mode === 'follow') {
      // Gently return manual orbit back behind the car when driving
      if (!this.isDragging && vehicle.speedKmh > 6) {
        this.orbitYawOffset = THREE.MathUtils.lerp(this.orbitYawOffset, 0, Math.min(1, clampedDt * 2.6));
        this.orbitPitchOffset = THREE.MathUtils.lerp(this.orbitPitchOffset, 0, Math.min(1, clampedDt * 2.6));
      }

      const speedNorm = THREE.MathUtils.clamp(vehicle.speedKmh / 1000, 0, 1);
      // Closer idle showcase distance (9.2m) to appreciate sculpted voxel supercars, pulling back smoothly to 15.6m at 1000 km/h!
      const dist = THREE.MathUtils.lerp(9.2, 15.6, Math.pow(speedNorm, 0.68)) + (vehicle.boosting ? 0.9 : 0);
      const height = THREE.MathUtils.lerp(4.0, 5.2, speedNorm) + this.orbitPitchOffset * 7.5;
      const totalYaw = vehicle.yaw + this.orbitYawOffset;

      const camX = vehicle.x + Math.sin(totalYaw) * dist;
      const camZ = vehicle.z + Math.cos(totalYaw) * dist;
      const bank = terrainField.onBankRoad(vehicle.x,vehicle.z,vehicle.y) || terrainField.onBankRoad(camX,camZ,vehicle.y);
      const minCamY = terrainField.getSupportHeight(camX, camZ, vehicle.y) + 1.8;
      const desiredPos = new THREE.Vector3(
        camX,
        Math.max(minCamY, vehicle.y + (bank ? Math.min(height,1.65) : height)),
        camZ,
      );
      const desiredLook = new THREE.Vector3(
        vehicle.x - Math.sin(vehicle.yaw) * 7.2,
        vehicle.y + 1.15,
        vehicle.z - Math.cos(vehicle.yaw) * 7.2,
      );

      // Faster spring stiffness at extreme velocity so camera never lags behind at 1000 km/h!
      const stiffness = THREE.MathUtils.lerp(8.5, 22.0, speedNorm);
      const posAlpha = 1 - Math.exp(-stiffness * clampedDt);
      const lookAlpha = 1 - Math.exp(-(stiffness + 5.0) * clampedDt);
      this.smoothedPos.lerp(desiredPos, posAlpha);
      this.smoothedLook.lerp(desiredLook, lookAlpha);

      const smoothedMinY = terrainField.getSupportHeight(this.smoothedPos.x, this.smoothedPos.z, vehicle.y) + 1.6;
      if (this.smoothedPos.y < smoothedMinY) {
        this.smoothedPos.y = smoothedMinY;
      }

      this.camera.position.copy(this.smoothedPos);
      // Subtle high-velocity aerodynamic micro-shake above 420 km/h for visceral Mach-0.8 rush
      if (vehicle.speedKmh > 420 && !vehicle.inWater) {
        const shakeAmp = THREE.MathUtils.clamp((vehicle.speedKmh - 420) / 580, 0, 1) * 0.045;
        this.camera.position.x += (Math.random() - 0.5) * shakeAmp;
        this.camera.position.y += (Math.random() - 0.5) * shakeAmp;
      }
      this.camera.lookAt(this.smoothedLook);

      const targetFov = THREE.MathUtils.lerp(56, 86, Math.pow(speedNorm, 0.65)) + (vehicle.boosting ? 3.8 : 0);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, clampedDt * 5.5));
        this.camera.updateProjectionMatrix();
      }
    } else {
      // Free explore mode
      const euler = new THREE.Euler(this.freePitch, this.freeYaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(euler);

      const speed = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 160 : 58) * clampedDt;
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);

      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.camera.position.addScaledVector(forward, speed);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.camera.position.addScaledVector(forward, -speed);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.camera.position.addScaledVector(right, -speed);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.camera.position.addScaledVector(right, speed);
      if (this.keys.has('KeyE')) this.camera.position.y += speed * 0.75;
      if (this.keys.has('KeyQ')) this.camera.position.y -= speed * 0.75;
      const minFreeY = terrainField.getTerrainMeshHeight(this.camera.position.x, this.camera.position.z) + 1.6;
      this.camera.position.y = Math.max(minFreeY, this.camera.position.y);
    }
  }

  captureComparisonSnapshot(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    lighting: LightingPreset,
    nearestAnchorName: string,
  ): CameraSnapshotMetadata {
    renderer.render(scene, this.camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const look = this.camera.position.clone().addScaledVector(dir, 50);

    const metersPerDegLat = 111132.92;
    const metersPerDegLon = 111319.49 * Math.cos((this.manifest.origin.lat * Math.PI) / 180);
    const lat = this.manifest.origin.lat - this.camera.position.z / metersPerDegLat;
    const lon = this.manifest.origin.lon + this.camera.position.x / metersPerDegLon;
    const headingDeg = ((Math.atan2(dir.x, -dir.z) * 180) / Math.PI + 360) % 360;

    const meta: CameraSnapshotMetadata = {
      timestamp: new Date().toISOString(),
      mode: this.mode,
      lighting,
      nearestAnchor: nearestAnchorName,
      wgs84: { lat: +lat.toFixed(6), lon: +lon.toFixed(6) },
      cameraPos: [
        +this.camera.position.x.toFixed(2),
        +this.camera.position.y.toFixed(2),
        +this.camera.position.z.toFixed(2),
      ],
      lookAt: [+look.x.toFixed(2), +look.y.toFixed(2), +look.z.toFixed(2)],
      headingDeg: +headingDeg.toFixed(1),
      fov: +this.camera.fov.toFixed(1),
    };

    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `zhucheng_ref_${stamp}.png`;
    link.click();

    console.info('[Zhucheng3D 同向核对机位参数]', JSON.stringify(meta, null, 2));
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(JSON.stringify(meta, null, 2)).catch(() => {});
    }
    return meta;
  }

  onResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }
}
