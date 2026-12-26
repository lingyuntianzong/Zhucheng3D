# CLAUDE.md — 诸城 3D 自由驾驶与探索世界（Zhucheng 3D）

本文档用于帮助协作开发者及新开会话的 AI 编程助手（Antigravity / Claude Code 等）零成本直接接手当前进度，理解架构、坐标约定、关键避坑点与下一阶段（路线 B：地标实景精修）工作流。

## 1. 当前项目状态（截至 Phase 3 · Route A 完成）
- **仓库地址**：`https://github.com/lingyuntianzong/Zhucheng3D`（主分支 `master`）
- **覆盖范围**：`35.9440°N ~ 36.0700°N, 119.3600°E ~ 119.4550°E`（北含诸冯社区、经济开发区北侧、**潍坊市工程技师学院**、潍河大桥；南含**枫香湖畔**、南湖、**诸城繁华高中南湖校区**）。
- **已打包本地数据（开箱即用，前端无需 Python 即可运行）**：
  - `246` 个 `1000 m × 1000 m` 区块、`590` 条分级道路、`19` 个水域多边形、`22` 条河道、`167` 处公园绿地；
  - `6,002` 栋建筑：**1,563 栋真实 OSM 多边形建筑轮廓**（已无损继承 **1,486 栋 GlobalBuildingAtlas 真实楼高**）+ **4,439 栋经 2D SAT 零穿模校验的沿路补全建筑**。
- **已实现的 8 个传送锚点与模块化地标**（`src/landmarks/`）：
  1. `weifang_tech_college` — 潍坊市工程技师学院（北核心锚点）
  2. `weihe_bridge` — 潍河大桥（北环路跨潍河，护栏与三球路灯）
  3. `weihe_park` — 潍河公园
  4. `dinosaur_park` — 恐龙公园 + 诸城恐龙博物馆（三阶金字塔主馆 + 无缝关节低多边形恐龙雕塑）
  5. `chaoran_tai` — 超然台（城墙垛口、东侧坡道、垂花门与重檐楼阁）
  6. `heping_street` — 和平街商圈（沿街商铺与 OSM 真实商户招牌）
  7. `fengxiang_lakeside` — 枫香湖畔（南核心锚点）
  8. `fanhua_high_school` — 繁华高中南湖校区（南湖生态区龙华街，含校门、教学楼群、图书馆、体育馆与操场）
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

## 4. 下一阶段任务方向（Phase 3 · Route B：地标实景精修与细节升级）
- 参考图目录 `refs/` 已按地标分好子目录，索引见 `refs/SOURCES.md`（已预置 8 张 Wikimedia Commons 公开实景图，用户也可继续往 `refs/<landmark_id>/` 拖入实拍图/街景截图）。
- 视觉参考风格见根目录 `参考图/`（对标武汉江夏 3D 案例的实景结构精修：立体钢架校名大字、玻璃幕墙竖框、斜楼梯与栏杆、弧形阳台、悬挑商铺招牌与雨棚、路口斑马线）。
- **推荐下一步优先级**：
  1. **重点地标对照实景图逐个精修**：优先 `weifang_tech_college`（潍坊市工程技师学院校门与教学楼）、`fanhua_high_school`（繁华高中南湖校区）、`fengxiang_lakeside`（枫香湖畔沿湖景观）、`weihe_bridge`（潍河大桥引桥与护栏）及 `heping_street`（和平街二楼弧形阳台、黑铁栏杆、双开玻璃门、小侧招与斑马线）。
  2. **城市道路细节**：主要十字路口斑马线、红绿灯信号灯柱、指路牌（和平街 / 人民路 / 北环路 / 湖东一路 / 龙华街）。
  3. **真实地形高程（可选 Phase 4）**：若后续接入 Skadi DEM / SRTM，需确保道路与桥面顺滑贴合不悬空。
