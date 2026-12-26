# CLAUDE.md — 诸城 3D 自由驾驶与探索世界（Zhucheng 3D）

本文档用于帮助协作开发者及新开会话的 AI 编程助手（Antigravity / Claude Code 等）零成本直接接手当前进度，理解架构、坐标约定、关键避坑点与全阶段成果。

## 1. 当前项目状态（Phase 5 全量验收完成 · M1–M11 全部落地）
- **仓库地址**：`https://github.com/lingyuntianzong/Zhucheng3D`（主分支 `master`）
- **覆盖范围**：`35.9440°N ~ 36.0700°N, 119.3600°E ~ 119.4550°E`（北含诸冯社区、经济开发区北侧、**潍坊市工程技师学院**、潍河大桥；南含**枫香湖畔**、南湖、**诸城繁华高中南湖校区**）。
- **已打包本地数据（开箱即用，前端无需 Python 即可运行）**：
  - `246` 个 `1000 m × 1000 m` 流式区块、`590` 条分级道路、`19` 个水域多边形、`22` 条河道、`167` 处公园绿地；
  - `6,002` 栋建筑：**1,563 栋真实 OSM 多边形建筑轮廓**（已 100% 无损继承 **1,486 栋 GlobalBuildingAtlas 真实楼高**）+ **4,439 栋经 2D SAT 零穿模校验的沿路补全建筑**。
- **已完成的 8 个实景精修地标模块**（`src/landmarks/`，统一柔和双层多簇树冠，支持 `onLightingChange` 与 `updateTime` 实时动态动画）：
  1. `weifang_tech_college` — 潍坊市工程技师学院（对标百度街景/卫星图：非对称白色悬挑飞拱 + 5 根 V 形斜撑与拉索、石材门卫室、电动伸缩门、深棕 4 竖牌墙、石狮、蓝牌、实时飘动红旗、5 层“H”形红瓦主楼与玻璃幕墙中庭、球场/操场/景观湖）
  2. `weihe_bridge` — 潍河大桥（精确对齐 OSM 北环路双向双幅桥面、汉白玉莲花望柱栏杆、五球白玉兰华灯与黄昏/深夜地面光晕、花钵、锥形桥墩与跨间混凝土弧拱加腋、两岸斜坡石砌护岸与金属护栏、桥头碑、桥头斑马线与南岸红顶六角亭）
  3. `weihe_park` — 潍河公园（对标卫星双环半岛：花岗岩护岸绿地半岛、凤凰雕塑、实时动态起伏音乐喷泉、滨水木栈观光平台、长椅与庭院灯）
  4. `dinosaur_park` — 恐龙公园 + 诸城恐龙博物馆（三阶金字塔主馆配幕墙竖框/屋顶钢架大字/玻璃金字塔斜肋/入口石阶 + 无缝关节长颈龙/暴龙/剑龙/中国角龙雕塑 + 环湖花岗岩护岸）
  5. `chaoran_tai` — 超然台（对标百度街景/卫星图：青灰砖石收分城台与马面方台、汉白玉“超然台”竖匾、东侧贴墙斜坡道、城垛、歇山主殿与东西配殿、重檐东角楼、10 颗花岗岩石球、石灯笼、高杆投光灯、黑色仿古双臂路灯、公共单车桩与斑马线）
  6. `heping_street` — 和平街商圈（武汉江夏级精细商业街：2–4 层弧形阳台与 Instanced 黑铁栏杆、空调外机、悬挑小侧招、带垂边雨棚、双开玻璃门与陈列箱、四角退台商业综合体、路口四向斑马线/停止线与红绿灯龙门架）
  7. `fengxiang_lakeside` — 枫香湖畔（入口石景水池、临水花岗岩港湾与 190m 石栏杆暖光木栈道、双檐六角亭、带阳台层带与退台冠顶 17–24F 高层塔楼与绯红枫香树列）
  8. `fanhua_high_school` — 繁华高中南湖校区（对标百度卫星图/S220 街景：东西中轴礼仪广场与飘动红旗、南北对称冷灰坡顶院落教学楼、回字形核心楼、天窗大屋面体育馆、6 栋南坡蓝色太阳能板宿舍楼、食堂、400m 田径场与西看台、S220 悬臂信号灯与高压铁塔）
- **Phase 3C 城市级道路交通细节与天际线多样性**（`src/world/roadDetails.ts` + `chunkBuilder.ts` + `materials.ts`）：
  - 全城主干道交叉口自动聚类检测 → 四向白色斑马线、白色停止线与双面发光白色 L 型悬臂红绿灯龙门架（`InstancedMesh` 批处理）；
  - 24 条真实诸城主干道（北环路/南环路/密州路/和平街/人民路/兴华路/龙华街/湖东一路等）蓝色龙门架指路牌（支持双柱全跨与单柱 F 悬臂）；
  - 全城中低层（3–7 层）真实 OSM 多边形与沿路补全住宅自动叠加砖红/深灰/工业蓝瓦面坡屋顶，四大片区走廊差异化立面配色（得利斯世纪城暖陶橙、密州/兴华商办蓝灰、南湖/枫香湖暖米黄、城北经开区工业带）。
- **Phase 3D 驾驶质感、氛围画质与导览交互**：
  - 晴天 / 黄金落日黄昏 / 月光深夜 3 套精细光照预设 + 动态波纹与日落/月光辉光反光水面（全局常驻 19 水域 + 22 河道，零区块跳出，公园层级下沉至 `y=-0.115` 绝不遮盖湖河）+ 漂移云层/霞光/星空天空穹顶 + 全城路灯黄昏/深夜地面暖光晕；
  - 轿跑配备 5 辐银色合金轮毂与红色卡钳、高亮刹车尾灯与倒车白灯、手刹漂移胎烟粒子池 + **驾驶舱第一人称视角**（实时随转向旋转方向盘 + 仪表盘，按 `C` 在跟随/驾驶舱/自由视角间循环）+ `cannon-es` `RaycastVehicle` 四驱悬挂物理；
  - 最多 520 辆三类 `InstancedMesh` AI 车流（轿车 + SUV + 诸城绿/蓝城市公交车），支持 HUD 3 档车流密度切换；
  - 一键 8 地标巡游导览模式（`T` 键 / 巡游横幅 / `N` 下一站）、一键实景同向核对机位切换（`V` 键，全 8 地标匹配 `refs/` 实拍角度）、HUD 顶部实时显示当前道路名与诸城片区；
  - URL 直达参数：`?anchor=<id>&view=fly|follow|cockpit|tour&lighting=sunny|dusk|night`；同向核对截图接口：`P` 键导出 PNG + 机位 JSON（暴露 `window.__ZHUCHENG_CAMERA__`）。
- **Phase 4 工程级滨水护坡、滨水栏杆、广场停车与滨河天际线**（`src/world/waterfrontEngineering.ts`）：
  - 沿全城 19 个主要湖河真实 OSM 岸线自动生成花岗岩压顶与斜坡护坡驳岸（自动避让跨河桥梁，保持 `y=0` 零浮空零穿模），核心滨水段配木石滨水护栏；
  - 对标实拍全景补齐潍河东西两岸连绵垂柳林带、16–24F 滨河高层天际线与 5 大地标广场路侧静态停泊车群。
- **Phase 5 单进程自动化视觉核对**：`node scripts/verify_views.mjs [anchor|city_details|m9_showcase|qa_matrix|phase6_polish|all]`（严格单 Chrome CDP 进程串行渲染截图至 `artifacts/verify/`，已完成 8 锚点 × 3 时段 = 24 张全矩阵视觉验收与收官打磨）。
- **Phase 6 路口标线防冲突、像素超跑双车、1000 KM/H 极速与河水液体物理**：
  - **全城路口防冲突**：`chunkBuilder.ts` 道路丝带升级为平滑斜接（Mitered Joint）+ 自动检测全等级（含跨区块）路口并生成无缝纯沥青路口覆盖层（`materials.ts` `intersections`），彻底消除路口双黄线/路缘石互切与 Z-fighting；`roadDetails.ts` 自动按双幅主干道完整包络外推斑马线并清理路口杂散路灯；
  - **像素超跑双车随切**（`src/vehicle/voxelSupercars.ts`）：体素雕琢**法拉利 SF90 XX** 与**科尼赛格 Jesko Absolut**（配专属五辐像素轮毂、碳纤平底方向盘驾驶舱与加速尾焰），支持 HUD 与 `G` 键随时切换及 `?car=ferrari|koenigsegg`；
  - **1000 KM/H 极速引擎与高速稳定物理**：支持最高 1000 KM/H（`W` 持续提速、`Shift` 氮气加速、`D1`–`D9` 九速自动挡显）、空气动力学下压力、ESC 横向稳定、随速收敛转向、碳陶/空气刹车与 120Hz 高速自适应物理步长；
  - **真实河水液体下沉物理**（`src/world/waterPhysics.ts` + `vehicleController.ts`）：基于 19 处湖泊 + 22 条河道 AABB 空间索引，保留潍河大桥/跨河道路/潍河公园半岛/枫香湖栈道刚性支撑，入水后触发动态失地俯冲、高速打水漂、进水下沉至河底（`y=-2.6m`）、流体阻尼与水流漂移、体素水花与水面涟漪圆环，按 `R` 可一键打捞回落水前最近安全道路。

## 2. 常用命令
```bash
npm install        # 安装前端依赖（Node.js 22 LTS）
npm run dev        # 启动本地开发服务器 (http://localhost:5173)
npm run build      # TypeScript 类型检查 + Vite 生产构建

# 单进程自动化视觉核对（严格单 Chrome CDP 实例）
node scripts/verify_views.mjs chaoran_tai weihe_bridge
node scripts/verify_views.mjs qa_matrix   # 全 8 地标 × 3 时段 (24 张) 完整 QA 矩阵

# 仅在修改选区范围或更新 GIS 数据时需要（需 Python 3.10+）
npm run data:fetch               # 拉取 OSM Overpass 原始数据至 scripts/cache/
py scripts/fetch_gba.py          # （可选）扫描 GlobalBuildingAtlas 真实楼高
npm run data:build               # 重建 public/data/manifest.json 与 chunks/*.json
py scripts/upgrade_footprints.py # 在保留现有 GBA 楼高的前提下提取真实多边形轮廓并执行 SAT 零穿模过滤
```
> **重要提醒**：`scripts/cache/` 在 `.gitignore` 中，**切勿直接对未含 `gba_heights.json` 的缓存执行 `build_chunks.py`**，否则会覆盖已有 1,486 栋 GBA 真实楼高；如只需调整锚点或清洗建筑轮廓，优先增量修改 `manifest.json` 或使用 `upgrade_footprints.py`。

## 3. 关键技术约定与避坑指南
1. **本地平面坐标系**：
   - 原点 `(0, 0)`：`36.0000°N, 119.4050°E`（超然台附近）。`+X` = 东，`+Y` = 上，`-Z` = 北。
   - 车辆前进方向为本地 `-Z`；绕 `+Y` 旋转 `yaw` 后前向向量为 `(-sin(yaw), 0, -cos(yaw))`，道路向量 `(dx, dz)` 对应 `yaw = atan2(-dx, -dz)`。
2. **`cannon-es` 地面与水体物理**：
   - 地面采用 `preStep` 每子步动态更新的四轮支撑垫 + 河底静态盒（`y = -3.6`，顶面 `-2.6`），不要改为 `CANNON.Plane`（会导致 `RaycastVehicle` 射线检测失效）；如在湖河上新增可行车桥梁/半岛/栈道，务必同步在 `src/world/waterPhysics.ts` 的 `isOnSolidLandmarkOrBridge` 中登记。
3. **几何体法线绕序与垂直分层（血泪避坑）**：
   - 垂直层级严守：底面 `-0.16` < 常规公园 `-0.115` < 全局湖河水体 `-0.088/-0.084` < 水中绿岛 `-0.055` < 滨水石护岸压顶 `-0.028` / 地标底座顶面 `<= -0.01` < 分级道路 `+0.004..+0.034` < 路口纯沥青覆盖层 `+0.009..+0.0396` < 路口斑马线/停止线 `+0.044` < 路面箭头 `+0.046` < 路灯地面光晕 `+0.056`。
   - `chunkBuilder.ts` 中水平丝带 `buildRibbonGeometry` 必须保持朝 `+Y` 的 CCW 绕序 `(0, 1, 2), (1, 3, 2)`；`buildExtrudedBuildingsGeometry` 中 `signed2 < 0` 环的外墙与坡屋顶均保持 CCW 外法线绕序。
4. **防穿模与性能红线**：
   - 道路两侧路灯/行道树必须经过 `isInsideAnyRoad` + `isInsideAnyWater` + 地标前景避让校验；
   - 全城普通建筑、坡屋顶、树木、路灯、路口标线/信号灯、滨水林带与 AI 车流均采用合并 Geometry 或 `InstancedMesh`；物理碰撞箱只动态挂载车周 ~85m 内建筑；
   - **严禁并行启动多个无头 Edge/Chrome WebGL 进程截图**（容易耗尽内存卡死宿主机）。
