import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { buildNorthShoreAndLandscape } from './cangwan/northShoreAndLandscape';
import { buildPavilionAndBridge } from './cangwan/pavilionAndBridge';
import { CangwanModuleBundle } from './cangwan/shared';
import { buildSinoerAndWestBank } from './cangwan/sinoerAndWestBank';
import { LandmarkModule } from './types';

interface CangwanRuntimeData {
  nightWindowMats: THREE.MeshStandardMaterial[];
  warmLightMats: THREE.MeshStandardMaterial[];
  signMats: THREE.MeshStandardMaterial[];
  glowPoolMats: THREE.MeshBasicMaterial[];
  updateHooks: ((elapsedSeconds: number) => void)[];
  lightingHooks: ((preset: LightingPreset) => void)[];
}

/**
 * 诸城老城滨水明珠地标：沧湾公园（Phase 8 博物馆级真 3D 结构建模示范区）
 *
 * 严格对标 refs/未分类实拍图/沧湾公园/ 全部 14 张高清实拍图与武汉级真 3D 架构标准，
 * 全面摒弃“贴图纸壳盒子”，以三大高精度建筑与景观子模块组装，并原生支持第一人称步入亭内、
 * 沿四级石阶步上九曲汉白玉石桥、在西岸观景台驻足及进入希努尔门廊大堂：
 *
 * 1. `cangwan/pavilionAndBridge.ts`:
 *    - 漾月亭（朱红方柱 + 六角辐射拼花花岗岩地面 + 石凳 + 莲瓣汉白玉望柱/每间双矮瓶栏杆
 *      + 内部可仰望斗拱/方椽/LED 洗墙灯条 + 竖匾「漾月亭」 + 曲面筒瓦/瓦当/滴水重檐攒尖顶）
 *    - 四级花岗岩石阶 + 斜向汉白玉栏杆 + 九曲汉白玉石桥（水下暴露混凝土方墩与盖梁直落 -2.40m 湖底）
 * 2. `cangwan/sinoerAndWestBank.ts`:
 *    - 湖西 SINOER 希努尔新古典穹顶大厦（精确 4 拱 + 中央三跨玻璃幕墙 + 4 拱，10 根凹槽砂岩壁柱，
 *      可步入式首层石材门廊与玻璃大堂，3D 齿饰檐口、浮雕金字与 16 肋深蓝金属穹顶）
 *    - 22 层退台式米白高层住宅（真 3D 凹进光井、外挑阳台与空调百叶格栅、三色温随机亮灯）
 *    - 西岸连续悬挑花岗岩栈道与多边形观景台（每跨精确 8 根不锈钢竖杆、夜市吉他弹唱双音箱/补光灯/
 *      琴盒/小鸥吉他木架黑板、14 座诸城公共自行车桩与 9 辆单车、Vstation 青年志愿服务站透明玻璃亭、
 *      西北角海情眼镜/漫时光商铺）
 * 3. `cangwan/northShoreAndLandscape.ts`:
 *    - 下沉式沧湾湖（-0.95m 翡翠镜面水体 + -2.40m 湖底 + 多层花岗岩驳岸 + 悬链线垂坠深蓝铁链白灰双色桩
 *      + 「水深危险 请勿嬉水」不锈钢框牌 + 橙色救生圈 + 东北/东岸四级弧形亲水大台阶）
 *    - 诸城影剧院（暖灰石材大框包 3.5m 纵深 6 层斜撑玻璃中庭 + 登阁电竞/6平方教育/遇见婚礼/户外大屏）
 *      与东营银行（沟槽白石立面 + 深凹青绿玻璃中跨 + 红色门楣）、沧湾公园书屋、太湖石假山、通信大厦
 *    - 仿生金属荷叶与发光白球雕塑、4 层竖管玉兰柱灯、涂白树干多枝垂柳及北岸静态泊车群
 */
export const cangwanParkLandmark: LandmarkModule = {
  id: 'cangwan_park',
  name: '沧湾公园',
  excludeRadius: 142,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_cangwan_park';
    root.position.set(anchor.x, 0, anchor.z);

    const bundles: CangwanModuleBundle[] = [
      buildNorthShoreAndLandscape(),
      buildPavilionAndBridge(),
      buildSinoerAndWestBank(),
    ];

    const runtime: CangwanRuntimeData = {
      nightWindowMats: [],
      warmLightMats: [],
      signMats: [],
      glowPoolMats: [],
      updateHooks: [],
      lightingHooks: [],
    };

    for (const bundle of bundles) {
      root.add(bundle.group);
      runtime.nightWindowMats.push(...bundle.nightWindowMats);
      runtime.warmLightMats.push(...bundle.warmLightMats);
      runtime.signMats.push(...bundle.signMats);
      runtime.glowPoolMats.push(...bundle.glowPoolMats);
      if (bundle.updateTime) {
        runtime.updateHooks.push(bundle.updateTime);
      }
      if (bundle.onLightingChange) {
        runtime.lightingHooks.push(bundle.onLightingChange);
      }
    }

    root.userData.cangwanRuntime = runtime;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const rt = group.userData.cangwanRuntime as CangwanRuntimeData | undefined;
    if (!rt) return;

    const winIntensity = preset === 'night' ? 1.05 : preset === 'dusk' ? 0.42 : 0.0;
    const warmIntensity = preset === 'night' ? 2.15 : preset === 'dusk' ? 0.92 : 0.14;
    const signIntensity = preset === 'night' ? 1.15 : preset === 'dusk' ? 0.52 : 0.12;
    const glowOpacity = preset === 'night' ? 0.44 : preset === 'dusk' ? 0.19 : 0.0;

    for (let i = 0; i < rt.nightWindowMats.length; i++) {
      rt.nightWindowMats[i].emissiveIntensity = winIntensity;
    }
    for (let i = 0; i < rt.warmLightMats.length; i++) {
      rt.warmLightMats[i].emissiveIntensity = warmIntensity;
    }
    for (let i = 0; i < rt.signMats.length; i++) {
      rt.signMats[i].emissiveIntensity = signIntensity;
    }
    for (let i = 0; i < rt.glowPoolMats.length; i++) {
      rt.glowPoolMats[i].opacity = glowOpacity;
    }
    for (let i = 0; i < rt.lightingHooks.length; i++) {
      rt.lightingHooks[i](preset);
    }
  },

  updateTime(group: THREE.Group, elapsedSeconds: number): void {
    const rt = group.userData.cangwanRuntime as CangwanRuntimeData | undefined;
    if (!rt) return;
    for (let i = 0; i < rt.updateHooks.length; i++) {
      rt.updateHooks[i](elapsedSeconds);
    }
  },
};
