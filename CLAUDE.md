# CLAUDE.md — 诸城 3D 自由驾驶与探索世界（Zhucheng 3D）

本文档用于帮助协作开发者及 AI 编程助手（Claude Code 等）快速理解本仓库的架构、坐标约定、关键避坑点与后续迭代方向。

## 1. 项目概览
- **目标**：以开源 GIS 数据为真实空间骨架，构建清爽低多边形 / 风格化的山东省潍坊市诸城市 3D 自由驾驶与探索世界。
- **当前阶段（Phase 1 MVP，已完成）**：
  - 范围覆盖 **北至「潍坊市工程技师学院」，南至「枫香湖畔」** 的诸城主城区。
  - 前端：`Vite + TypeScript + Three.js + cannon-es`。
  - 数据管线：`Python 3`（无第三方依赖，仅标准库）拉取 OSM Overpass 数据，投影为本地米制平面坐标并按 `1000 m × 1000 m` 切块输出至 `public/data/`。
  - **开箱即用**：`public/data/` 已包含完整预生成区块数据，前端开发无需安装 Python 即可运行。

## 2. 常用命令
```bash
npm install        # 安装前端依赖
npm run dev        # 启动本地开发服务器 (http://localhost:5173)
npm run build      # TypeScript 类型检查 + Vite 生产构建

# 仅在修改选区范围或更新 GIS 数据时需要（需 Python 3.10+）
npm run data:fetch # 拉取 OSM Overpass 原始数据至 scripts/cache/
npm run data:build # 重建 public/data/manifest.json 与 chunks/*.json
```

## 3. 核心目录结构
- `scripts/`
  - `config.py`：本地原点、WGS-84 边界框、核心锚点配置及投影换算公式。
  - `fetch_zhucheng_gis.py`：Overpass 拉取 + 开源全局建筑库探测（受阻自动回退）。
  - `build_chunks.py`：空间哈希防碰撞、沿路程序化建筑补全、锚点道路吸附、1000m 区块切分与 2D 小地图精简数据导出。
- `public/data/`：`manifest.json`（元数据、锚点与道路朝向、全城小地图路网水系）+ `chunks/chunk_<gx>_<gz>.json`。
- `src/world/`
  - `worldManager.ts`：5×5 区块（5km × 5km）动态流式加载/释放、地标挂载、附近建筑碰撞查询。
  - `chunkBuilder.ts`：道路/河道丝带几何体、湖泊/公园多边形、`InstancedMesh` 建筑与行道树构建。
  - `materials.ts`：程序化道路标线贴图（双黄线/虚线/路沿）与建筑白天/夜景窗格自发光贴图。
  - `lighting.ts`：渐变天空穹顶 shader、跟随式阴影与【晴天 / 黄昏 / 深夜】三档光照预设。
- `src/landmarks/`：**重点地标模块化精修目录**（见第 5 节）。
- `src/vehicle/vehicleController.ts`：`cannon-es` `RaycastVehicle` 四驱物理、速度敏感转向、手刹漂移、动态建筑碰撞体与边界墙。
- `src/camera/cameraController.ts`：第三人称跟随 / 自由探索双视角 + 同向核对截图接口（`window.__ZHUCHENG_CAMERA__`）。
- `src/ui/`：`hud.ts`（HUD 与锚点传送）、`minimap.ts`（2D 实时导览小地图）。
- `refs/`：预留用于存放诸城真实照片或街景截图。

## 4. 关键技术约定与避坑指南（重要）
1. **本地平面坐标系**：
   - 原点 `(0, 0)`：`36.0000°N, 119.4050°E`（超然台附近）。
   - `+X` = 东，`+Y` = 上，`-Z` = 北（Three.js 右手系）。
   - 车辆前进方向为本地 **`-Z`**；绕 `+Y` 旋转 `yaw` 后，前向单位向量为 `(-sin(yaw), 0, -cos(yaw))`，因此由道路向量 `(dx, dz)` 换算车头朝向为 `yaw = atan2(-dx, -dz)`。
2. **`cannon-es` 地面物理坑点**：
   - `RaycastVehicle` 配合 `CANNON.Plane` 在当前版本中容易出现射线穿透/`contact=false`；必须保持地面为超大静态 `CANNON.Box(14000, 1, 14000)` 置于 `y = -1`（顶面 `y = 0`）。
3. **道路与河道丝带网格绕序**：
   - `chunkBuilder.ts` 中 `buildRibbonGeometry` 的水平丝带三角面必须保持朝 `+Y` 的逆时针（CCW）绕序 `(0, 1, 2), (1, 3, 2)`，否则会被背面剔除导致柏油路面与标线不可见。
   - 道路按层级微量抬高防 Z-fighting：`local=0.004`, `collector=0.012`, `secondary=0.022`, `arterial=0.032`；地标底座平台顶部需保持在 `y < 0` 以免遮盖相邻道路标线。
4. **渲染性能红线**：
   - 全城普通建筑必须保留 `InstancedMesh` 批量渲染，不要改成逐栋独立 `Mesh`。
   - 物理碰撞箱只针对车辆周围 ~85m 内的建筑动态挂载，勿将全城数千栋建筑一次性加入物理世界。

## 5. 重点地标精修与「同向核对」工作流
- 若需精修或新增诸城重点地标（如按 `refs/` 实景照片还原校门、立面、景观）：
  1. 在 `src/landmarks/` 新增或编辑模块，实现 `LandmarkModule` 接口（见 `src/landmarks/types.ts`）。
  2. 在 `src/landmarks/index.ts` 注册；`WorldManager` 会自动屏蔽 `excludeRadius` 半径内的普通程序化建筑。
- 在浏览器按 **`P`** 键（或点右上角「同向核对截图」）会导出 PNG 并复制机位 JSON；也可在控制台调用 `window.__ZHUCHENG_CAMERA__.setPose(pos, lookAt, fov)` 精准复现机位。

## 6. 后续阶段规划建议（Phase 2+）
- **范围北扩**：在 `scripts/config.py` 将 `BBOX["lat_max"]` 从 `36.0520` 扩至 `36.0680` 并重跑 `data:fetch` + `data:build`，以完整覆盖诸冯社区及经济开发区北侧。
- **地标精修**：结合 `refs/` 照片迭代 `weifangTechCollege.ts`（潍坊市工程技师学院）、`fengxiangLakeside.ts`（枫香湖畔）及超然台、恐龙公园、潍河公园。
- **城市活力与细节**：AI 车流、红绿灯与路灯（夜景 `InstancedMesh` 光柱）、更丰富的车辆模型或可切换车型、水体微动画与桥体高架立交。
