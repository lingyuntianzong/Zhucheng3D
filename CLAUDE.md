# CLAUDE.md — 诸城 3D 自由驾驶与探索世界（Zhucheng 3D）

本文档用于帮助协作开发者及新开会话的 AI 编程助手（Antigravity / Claude Code 等）零成本直接接手当前进度，理解架构、坐标约定、关键避坑点与下一阶段（路线 B：地标实景精修）工作流。

## 1. 当前项目状态（截至 Phase 3 · Route B 首轮 8 大地标精修完成）
- **仓库地址**：`https://github.com/lingyuntianzong/Zhucheng3D`（主分支 `master`）
- **覆盖范围**：`35.9440°N ~ 36.0700°N, 119.3600°E ~ 119.4550°E`（北含诸冯社区、经济开发区北侧、**潍坊市工程技师学院**、潍河大桥；南含**枫香湖畔**、南湖、**诸城繁华高中南湖校区**）。
- **已打包本地数据（开箱即用，前端无需 Python 即可运行）**：
  - `246` 个 `1000 m × 1000 m` 区块、`590` 条分级道路、`19` 个水域多边形、`22` 条河道、`167` 处公园绿地；
  - `6,002` 栋建筑：**1,563 栋真实 OSM 多边形建筑轮廓**（已无损继承 **1,486 栋 GlobalBuildingAtlas 真实楼高**）+ **4,439 栋经 2D SAT 零穿模校验的沿路补全建筑**。
- **已完成的 8 个实景精修地标模块**（`src/landmarks/`，全部统一为柔和双层多簇树冠，支持 `onLightingChange` 与 `updateTime`）：
  1. `weifang_tech_college` — 潍坊市工程技师学院（对标百度街景/卫星图：非对称白色悬挑飞拱 + 5 根 V 形斜撑与拉索、石材门卫室、电动伸缩门、深棕 4 竖牌墙、石狮、蓝牌、5 层“H”形红瓦主楼与玻璃幕墙中庭、球场/操场/景观湖）
  2. `weihe_bridge` — 潍河大桥（精确对齐 OSM 北环路双向双幅桥面、汉白玉莲花望柱栏杆、五球白玉兰华灯、花钵、中央反光隔离墩、桥头碑与南岸红顶六角亭）
  3. `weihe_park` — 潍河公园（凤凰雕塑、实时动态起伏音乐喷泉、滨水木栈观光平台、长椅与庭院灯）
  4. `dinosaur_park` — 恐龙公园 + 诸城恐龙博物馆（三阶金字塔主馆配幕墙竖框/屋顶钢架大字/玻璃金字塔斜肋/入口石阶 + 无缝关节长颈龙/暴龙/剑龙/中国角龙雕塑）
  5. `chaoran_tai` — 超然台（对标百度街景/卫星图：青灰砖石收分城台与马面方台、汉白玉“超然台”竖匾、东侧贴墙斜坡道、城垛、歇山主殿与东西配殿、重檐东角楼、10 颗花岗岩石球、石灯笼、高杆投光灯、黑色仿古双臂路灯、公共单车桩与斑马线）
  6. `heping_street` — 和平街商圈（武汉江夏级精细商业街：2–4 层弧形阳台与黑铁栏杆、空调外机、悬挑小侧招、带垂边雨棚、双开玻璃门与陈列箱、路口四向斑马线与红绿灯龙门架）
  7. `fengxiang_lakeside` — 枫香湖畔（入口石景水池、190m 石栏杆暖光木栈道、双檐六角亭、带阳台层带与退台冠顶 17–24F 高层塔楼与绯红枫香树列）
  8. `fanhua_high_school` — 繁华高中南湖校区（对标百度卫星图/S220 街景：东西中轴礼仪广场、南北对称冷灰坡顶院落教学楼、回字形核心楼、天窗大屋面体育馆、6 栋南坡蓝色太阳能板宿舍楼、食堂、400m 田径场与西看台、S220 悬臂信号灯与高压铁塔）
- **单进程自动化视觉核对工具**：`node scripts/verify_views.mjs [anchor|all]`（严格单 Chrome CDP 进程串行渲染截图至 `artifacts/verify/`，零并行 WebGL 崩溃风险）。
- **已实现的全局视觉与交互（Route A 完成）**：
  - 真实多边形建筑合并挤出（世界米制 UV + 屋顶女儿墙）+ 512×512 精细幕墙与夜景窗灯；
  - 动态波纹反光水面 GLSL Shader（晴天/黄昏/深夜联动）；
  - 漂移云层 + 霞光 + 星空天空穹顶 Shader；
  - 双层柔和多簇树冠 + 避让全路段的双幅大道行道树与路灯；
  - 流线型斜溜背轿跑车身 + `cannon-es` `RaycastVehicle` 四驱悬挂物理；
  - `InstancedMesh` 全城 AI 车流（最多 520 辆，仅 4 次 Draw Call，黄昏/深夜自动亮车灯）；
  - URL 直达参数：`?anchor=<id>&view=fly|follow&lighting=sunny|dusk|night`；
  - 同向核对截图接口：`P` 键或右上角按钮导出 PNG + 机位 JSON（暴露 `window.__ZHUCHENG_CAMERA__`）。

## 2. 常用命令
```bash
npm install        # 安装前端依赖（Node.js 22 LTS）
npm run dev        # 启动本地开发服务器 (http://localhost:5173)
npm run build      # TypeScript 类型检查 + Vite 生产构建

# 仅在修改选区范围或更新 GIS 数据时需要（需 Python 3.10+）
npm run data:fetch            # 拉取 OSM Overpass 原始数据至 scripts/cache/
py scripts/fetch_gba.py       # （可选）扫描 GlobalBuildingAtlas 真实楼高
npm run data:build            # 重建 public/data/manifest.json 与 chunks/*.json
py scripts/upgrade_footprints.py # 在保留现有 GBA 楼高的前提下提取真实多边形轮廓并执行 SAT 零穿模过滤
```
> **重要提醒**：`scripts/cache/` 在 `.gitignore` 中，**切勿直接对未含 `gba_heights.json` 的缓存执行 `build_chunks.py`**，否则会覆盖已有 1,486 栋 GBA 真实楼高；如只需调整锚点或清洗建筑轮廓，优先增量修改 `manifest.json` 或使用 `upgrade_footprints.py`。

## 3. 关键技术约定与避坑指南
1. **本地平面坐标系**：
   - 原点 `(0, 0)`：`36.0000°N, 119.4050°E`（超然台附近）。`+X` = 东，`+Y` = 上，`-Z` = 北。
   - 车辆前进方向为本地 `-Z`；绕 `+Y` 旋转 `yaw` 后前向向量为 `(-sin(yaw), 0, -cos(yaw))`，道路向量 `(dx, dz)` 对应 `yaw = atan2(-dx, -dz)`。
2. **`cannon-es` 地面物理**：
   - 必须保持地面为超大静态 `CANNON.Box(14000, 1, 14000)` 置于 `y = -1`（顶面 `y = 0`），不要改为 `CANNON.Plane`（会导致 `RaycastVehicle` 射线检测失效）。
3. **几何体法线绕序（血泪避坑）**：
   - `chunkBuilder.ts` 中水平道路/河道丝带 `buildRibbonGeometry` 必须保持朝 `+Y` 的 CCW 绕序 `(0, 1, 2), (1, 3, 2)`。
   - `buildExtrudedBuildingsGeometry` 中 `signed2 < 0` 环的外墙法线为 `(-dz, 0, dx)`，绕序为 `(0, 1, 2), (0, 2, 3)`，否则外墙会被背面剔除呈空心。
   - 地标底座平台顶部需保持在 `y < 0`（如 `-0.02` 以下），以免遮盖相邻道路标线。
4. **防穿模与性能红线**：
   - 道路两侧路灯/行道树必须经过 `isInsideAnyRoad` 校验，防止在双幅单行大道上长进对向车道。
   - 全城普通建筑、树木、路灯、AI 车流均采用合并 Geometry 或 `InstancedMesh`（当前稳定 130~144 FPS）；物理碰撞箱只动态挂载车周 ~85m 内建筑。
   - **严禁并行启动多个无头 Edge/Chrome WebGL 进程截图**（容易耗尽内存卡死宿主机）。

## 4. 下一阶段任务方向（详见 `ROADMAP_OVERNIGHT.md`）
- 跨时段自主接力完整蓝图与实时进度维护在 [ROADMAP_OVERNIGHT.md](ROADMAP_OVERNIGHT.md)。
- **接下来核心优先级（10:01 与 15:01 接力会话直接按序推进）**：
  1. **M6 批次 2 公开参考补齐**：采集 `refs/heping_street/`、`refs/fengxiang_lakeside/`、`refs/weihe_bridge/`、`refs/skyline_overview/` 实景图与建模笔记，按实拍微调误差。
  2. **M8（Phase 3C 城市级道路交通细节与天际线多样性）**：主干道交叉口自动斑马线与停止线、白色 L 型悬臂红绿灯龙门架、蓝色主干道龙门架指路牌（和平街 / 人民路 / 北环路 / 密州路 / 兴华路 / 龙华街 / 湖东一路）、中低层 OSM 住宅坡屋顶与重点商圈/滨湖高层差异化立面。
  3. **M9（Phase 3D 驾驶质感、氛围画质与导览交互）**：一键 8 地标巡游导览模式 (`T` 键)、1-click 实景同向机位切换、旗帜飘动/路灯地面光晕、车轮转向滚动与刹车尾灯/漂移烟尘、AI 公交/SUV 丰富车型、HUD 当前路名显示。
  4. **M10–M11（数据/河岸地形精修与 Phase 5 全量 8 锚点 × 3 时段视觉 QA 收官）**。
