# 人民路主世界接续记录 · 北京时间 2026-12-29

当前分支 `feature/renmin-continuous-city`，基准 `ddde491`，工作树还含多处未提交的既有工程。以下记录优先于旧接入建议。市政府模型已经默认挂载，和平街与大观园分别持有沿街街区和扶淇河桥。不要重复注册。所有 Chrome WebGL 验证串行执行。

## R32 · 和平北街到技师学院西侧

- R31 远端 4d8f8e6。R32 从北环路北面继续到舜都路和学院西侧入口，增加 36 个楼体、两侧车辆场院和环岛。R28–32 累计 156 个楼体 + 32 排住宅。学院原模型校门调整为宽翼板、教学楼改暖色。原锚点和室内保持不动。西门模型与实际接入道路横向相差约 200 米，techwest 是道路入口，techgate 是模型观察点，不应混同。详见 docs/manual-landmark-evidence.md 末尾。
- 主线 /?street=renmin&stop=north&view=follow，步行 stop 用 museum、arch、shore、round、ring、fleet、shundu、techwest、techgate 加 view=walk_fp。固定步长单浏览器 node scripts/verify_river.mjs 5173 实测见 artifacts/river/route32.txt。人民路起步沿和平北街走至学院西侧环岛 5525.79 m，另一路经博物馆广场折返至潍河西岸圆形广场北侧 4796.10 m。驾驶 z=501 至 -4814 往返纵向位移 5315.03 / 5315.04 m，最大横偏 0.852 m 以内。另测桥北右转潍河左路，北向位移 3833.10 m，弯中最大横偏 3.44 m。每条路线独立起点，未做实时帧率基准，未验证车辆出入场院或学院室内。
- node scripts/audit_heping.mjs 核验 1368 个建筑车碰撞分段及北段路带。node scripts/audit_buildings.mjs 双模式核查通过。生产构建 npm run build -- --outDir artifacts/river/build-r32 --emptyOutDir 通过，保留 Vite 分块提示。请保留 CLAUDE.md、本地调查档案和实拍等既有工作，不要强推。
- artifacts/river/campus.ps1 检查 R32 四个步行入口及飞行取景，未捕获运行错误。artifacts/river/和平街到潍河.html 为 R31–32 本地图集，20 组比对、40 张图、22 个链接。旧段图片是 R31 生产版，新增学院段为 R32。
- 后续优先把北环路向东连至潍河大桥，或核准校园工字楼与门岗之间的真实坐标再整体配准。请从当前实际 HEAD 继续，先检查其他会话是否在写同一目录。验证时只用一个 Chrome 进程。

## R31 · 沿和平北街到北环路，潍河左路支线到圆形广场

- 现有分支 feature/renmin-continuous-city，R27 快照 ac5fc8a，R28–30 为 4d0ede1。不要回退工作区或上传本地视频和个人配置。沿街场景在 city_hall 下只挂一次，桥梁主结构在 zhuchengMuseum.ts，西岸和桥面增补在 renmin/river.ts。普通入口也可到达。设计依据看 docs/manual-landmark-evidence.md。
- R28–31 共增 120 个楼体、32 排瓦房，R31 加入其中 34 个楼体。过桥后主线经四平路、红星路到北环路；另一条线在 (-678.81,-2603.5) 右转沿潍河左路。入口 /?street=renmin&stop=north&view=follow，步行 /?street=renmin&stop=round&view=walk_fp。其余入口见 src/landmarks/renmin/README.md。北行 stop 选 follow 时取同纬度和平街/和平北街，沿岸步行入口不会直接把车放到公园内。
- 5173 开发服运行后唯一 Chrome 串行执行 node scripts/verify_river.mjs 5173。artifacts/river/route31.txt 实测人民路经博物馆广场折返、跨桥、西岸到圆形广场北侧 z=-3526 共 4796.10 m；沿左路直行 3700.96 m；北门支线 225.99 m；桥北到北环路 1032.40 m。双向驾驶 z=501 到 -3604 净位移 4105.13 / 4105.05 m，最大横偏 0.79 m 内。新增 --park 单项右转测试初次因脚本中文路名编码失败，修复后 turn31.txt 实测经潍河左路到 z=-3332，北向位移 3833.13 m，最大横偏 3.49 m 内。定步长、限速和模拟方向键，只在每条路线起点传送，不能证明实时帧率、逐物件碰撞或交通安全。
- node scripts/audit_heping.mjs 检查 1117 个短分段车碰撞盒，node scripts/audit_buildings.mjs 检查 6002 行、246 区块双模式。生产包 artifacts/river/build-r31，Vite 有大分块提示。preview.ps1、night.ps1 在 artifacts/river/ 下，12 个日间步行入口及夜间 4 个、飞行取景未捕获异常，gallery.py 生成 和平街到潍河.html，16 组 32 张图。夜景局部明暗交界、树木和灯具仍可优化，未全面重跑人民路东西向测试。
- 下一段沿北环路向东接潍河大桥或沿和平北街往技师学院核对。河心半岛和风帆塔仍为原有示意位置，切勿用虚构便桥连岸。先核查新路段路网和卫星图。所有 WebGL 验收串行，避免不同会话同时运行。

## R28–R30 · 博物馆、和平北街拱桥、潍河公园西岸

- 既有 R1–27 已推送至 feature/renmin-continuous-city。开发服务器 5173，入口见 src/landmarks/renmin/README.md。river.ts 与 north.ts 共享 Kit 和车碰撞，桥栏在 zhuchengMuseum.ts。保留现有主馆、广场西侧名人馆与南厅首层及远处人工半岛。资料和推演边界见 docs/manual-landmark-evidence.md。
- 初次全程卡在 z=-1750，东侧店排后退后，node scripts/verify_river.mjs 5173 通过。人民路经广场折返回和平街、过桥、沿石桩到西岸连续 4336.77 m，直行至潍河左路 3700.96 m，北门支线 225.99 m。双向驾驶到 z=-2660 净位移 3161.08 / 3161.14 m。固定步长，未测实时帧率。生产构建 artifacts/river/build-r30 通过，有大分块警告。移动店排后的核对簿已重建，6002 条、246 区块双模式通过。
- 本地 artifacts/river/route30.txt 为记录。R29 入口截图早于最后一次铺装、店排及桥栏调整。下一步优先沿红星路向北环路核对，并重拍生产版。原片、调查档案和生成物不在提交范围。

## R26–R27 · 从人民路沿和平街北行，穿过密州路

- 沿用 city_hall 模块一次挂载 `heping_beiguan_mizhou`。从 `/?street=renmin&stop=north&view=follow` 驶入北行线，步行入口换 view=walk_fp，stop 可用 beiguan、fanrong、huayang、liqun、plaza、mizhou、grove、hutong、tiles。入口列表和路网插值分别在 install.ts、src/world/hepingRoad.ts。
- R26 衔接旧步道 z=262，经北关、繁荣路至密州路，102 个建筑体块。R27 继续到 z=-1382，增加 12 个常规体块、69 排瓦房及 27 个沿街体块。合计 210 个矩形主体，包含裙楼和多户长排，替代 5 个普通外环。支持建筑步行与车辆碰撞，停车、树和其他小物仅部分碰撞。普通楼剩 1477 栋。来源、重建假设和地标层数分歧见 docs/manual-landmark-evidence.md 末尾。商场、酒店仅做室外。
- 本地 `node artifacts/north/check.cjs` 按旋转矩形检查主体重叠，`node artifacts/north/qa.mjs` 单 Chrome 调 scripts/check_north.mjs，输出 r27.txt。和平街东侧 z=501 到 -1382 步行 1892.02 m，巷道 156.64 m，绿地 80.43 m，北广场 223.67 m，华洋门前 49.31 m，北关支线 165.74 m。首轮利群停车挡住北门，留出中轴步行带后原路线通过。双向驾驶沿 z 净位移 1883.35 / 1883.01 m，最大横偏 0.478 m。跳过大部分绘制，未测实时帧率。通行测试后仅补了无碰撞的山墙、窗和门头装饰，未重跑整条通行测试或东西段全量回归。
- 图集 `artifacts/north/和平街北段.html`，生产包 `artifacts/north/build-r27`。下段可沿和平街继续向诸城博物馆方向核对，先查下一路口、曲线走向与已有地标边界。当前未接至博物馆。

- 最终 `npm run build -- --outDir artifacts/north/build-r27 --emptyOutDir` 通过，仍有超过 500 kB 分块提示。脚本 `artifacts/north/preview.ps1` 串行核验生产入口 north、huayang、liqun、hutong、mizhou 的横坐标和单次挂载，未捕获运行异常。图集检查 27 张图片均存在，共 10 条体验链接。建筑核对簿已重建，`node scripts/audit_buildings.mjs` 验证 6002 条记录、246 个区块双模式通过。

## R25 · 东段扩展

- 从市政府以东沿人民东路，经府东名邸、工行、东关大街和百盛到繁华初中。沿用市政府模块挂载一次，独立 Kit 与随机种子。普通入口也加载。用 `/?street=renmin&stop=fudong&view=walk_fp` 进南门，另有 east、court、bank、alley、dongguan、dahua、dongcheng。新站点切换 follow 默认东行。修复 city_hall 默认位置覆盖 stop 的问题。
- `src/landmarks/renmin/east.ts` 共 83 个不相互穿插的矩形主体（含裙房、附楼），替换 12 个普通外环。楼体有步行与车辆碰撞，首层仅外观。座椅、绿篱、停车等没有完整车辆代理。未向东西两侧延伸到整条东关大街。
- 依据本机 refs/未分类实拍图/府东名邸、docs/research/08、11、35、chunk_0_0 与 chunk_1_0、[Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) Z18 手读屋顶与街巷。地址对照[府东名邸](https://www.fang.com/xiaoqu/zhucheng-2459185571/)和[东关大街周边](https://zhongguojiedao.openalfa.com/%E8%A1%97%E9%81%93/%E4%B8%9C%E5%85%B3%E5%A4%A7%E8%A1%97-%E8%AF%B8%E5%9F%8E%E5%B8%82-%E8%AF%B8%E5%9F%8E%E5%B8%82)。照片 26–33 有不同年份和方向。楼排按屋顶投影估落地线，工行院内留空。学校不署名，塔楼层数、门头顺序、南门形制、背面、道路设施和场地边界均有推演。图片不作运行纹理。
- 固定步长测试 `node artifacts/east/qa.mjs` 调用 `scripts/check_east.mjs`，主路 967.01 m，院内 197.64 m，巷道 91.85 m，东关北/南 157.72 / 89.76 m。双向驾驶东 962.02 m、西 964.02 m，最大横偏 0.401 m。跳过大部分渲染，不代表帧率。第一轮院内停放车辆挡路，移到楼边后通过。校验后南门入口镜头调整到正面。核对簿重建且 node scripts/audit_buildings.mjs 通过，1482 栋普通楼。生产包在 artifacts/east/build-r25。没有重跑西段 85 铺与 6 厅。

- 生产预览 5225 经 capture.mjs 核验 fudong、east、dongguan 三入口位置及单次挂载，未捕获运行异常。图集 artifacts/east/人民东路扩展.html。构建仍有分块大于 500 kB 提示。

## R1–R24

- 从 `/?street=renmin&stop=landing&view=walk_fp` 或 `view=follow` 进入西桥台。R2 正式构建实测两种入口，行人 x=-1103、z=505.9 落地，车辆位于北幅。其它 stop 为 heping、haoxianglai、shunbang、xiguan、shops、market、bridge。
- R1 依据 `chunk_-2_0.json` 人民西路两幅非桥段延伸 `renminRoad.ts`，西引道 64 m 铺装、路缘、盲道接到 x=-1170，石栏车辆代理到 x=-1144。高程仍取既有 DEM 与 Hermite 纵断面，非现场测量。R2 继承本机草稿，按缓存 World Imagery z18 的 `artifacts/axis/landing.jpg` 估计南侧 12 栋住宅与两排低屋。楼高、窗型、树种和室外细部推断，未做室内。
- R3 核对 0005 原片 66/69/75 s，修改好想来两面字级、投光灯、橱窗、石阶标线及门口停车。前两轮恐龙馆距门 2.997 m 卡住，股骨展台和说明牌一起移出中轴，未改门槛测试。R3 通过 85 铺和 6 厅进出，市政府到西引道步行 1108 m、5818 模拟帧，末端落地。
- 本机 `artifacts/axis/` 中 baseline、r1、r2 为桥头同点对照，food0 与 r3 为好想来，ref66/69/75 为原片提帧。实拍机位按画面估计。*没有*按 GPS 和镜头标定精确配准。构建输出单列 build-rN。qa.mjs 和 driving.mjs 以临时入口固定步长调用主城逻辑，跳过大部分绘制，不能作为实时帧率证明。原片和产物保持本地。

- R4–R6 取 0005 00:23、01:06 及街道路口照片，调整好想来铺装和树荫，重排惠丰西南角。前场停车由车位间通道通往南缘蓝顶，4 个推演门位仍在。惠丰北侧 14 个分层含遮挡推算，51.17 m 是地块打包高。R7 通道罩改纵向曲面。西引道南侧 z≈531.83 灯杆曾挡路，改靠路缘，实走西端南北各 66.88 m。停车场通道 42.55 m，另向车头行进 1.176 m 被车拦住。
- R8 由本地 hepingNorth 格网补低屋与和平街北段人行道。w834854607 与 w1526298738 三边同向重合，在 ordinaryBuildings 分离两轮廓并保留共墙，未动打包 GIS。核对簿保留原始数据索引。实拍未覆盖的天际线与普通楼门位仍为推演。R9 非机动车路线端点延至 x=-1380 与 +250，原 x=-1094 附近不再瞬移。离线三种密度各模拟 400 秒，桥台通过 41/90/123 次，无跨帧跳变。
- 本地核对页 `artifacts/axis/人民路对照.html` 有原片、推演依据与同机位前后对照。不同地点对应各次验收快照。实机入口 `npm run dev -- --port 5198`。临时构建与私人照片不提交。

### R10 复测和交接

- 同一份生产构建在 127.0.0.1 的临时预览服务执行 verify_renmin.mjs 副本（只改截图目录与等待时间），预览、步行 x=-66 到 -150.32、驾车到 -121.37、无 street 的市政府出生点与单套挂载断言均通过，无脚本捕获的运行时异常。服务已结束，截图在 `artifacts/axis/finalCity`。0004 对照中树冠、金属围栏和树干材质仍偏规整。

- 北段东侧小楼侵入通行线，在 Z18 允许的推演范围退让。南侧路灯外移时也可能挤到中央，按双幅道路实际中线判别内外侧，西端中央栅栏依现有形式延续至 x=-1157，终点为推断。
- 生产构建 `npm run build -- --outDir artifacts/axis/build-r10` 通过，仍有大于 500 kB 的 JS 分块警告。本机 `artifacts/axis/r10-sideQA.txt`、`r10-driving.txt` 为串行浏览器固定步长记录。市政府至西引道末端 1107.94 m，和平街北段东侧 191.68 m、西侧 190.63 m，桥西两侧各 66.88 m。85 铺、6 厅、22 次隔栏均无失败。39 km/h 巡航双向 1113.33/1111.07 m，最大横向偏差 0.429/0.401 m。均为控制器自动测试，非人工盲测。
- `node scripts/audit_buildings.mjs --walk --write` 和不带参数的核对均通过。默认模式离线测试 1416 个普通楼入口，245911 模拟帧，未覆盖真实游玩中所有动态物件。6002 条记录、246 区块，新旧模式均检查。ledger 的外环列保留原包，运行时仅调整明确重合的一对。
- 后续优先核对和平街口西北树池的遮挡、北段既有商场的长墙与背街、桥西路灯和坡脚的实拍依据。缺主城中段连续拍摄、准确相机内参和实测剖面。未上传素材，未推送，保留工作区已有更改。

### 12 月 28 日 08:30 接续

- R11–12 依据 0005 第 48、54、66 秒和街角近照裁片 nw.jpg 收短地下通道南侧树池，露出蓝色侧招及石栏，将路牌移至西侧绿化旁。盲道绕行至 z=507，转折、标牌定位和树池尺寸为推断。短招牌修正图集最低字高引起的纵向压缩。
- 本地 artifacts/axis 的 b11、r11、r12 均独立生产构建，node artifacts/axis/checkNW.mjs r12 复拍好想来 walk_fp / follow 与 6 个定点，行人落地，车在北幅，failures 为空。固定机位仅保证前后相同，未标定原始焦距。

- R12 固定步长 r12QA.mjs 实测新增盲道 52.73 m、树池口 10.72 m，全线 1107.94 m，85 铺、6 厅、22 次隔栏无失败。r12-driving.txt 双向 1113.14/1111.07 m，最大横偏 0.4315/0.4036 m。
- R13–14 据 0005 00:36–48 将联德黄底蓝字门头转到 LED 下，去掉正面重复文字，补和平街东向陈列窗与铺地。北端窗格和室内陈列系推演，沿用原始商户入口。两次独立生产构建与 checkNW 通过。桥上 R14 首次 follow 截图为高空，单次 camQA 复测相机跟车正常，取 bridge-diag-follow.jpg 作为复测证据。

- R15–17 对 0010 00:03/07/10 做多机位比较。桥上入口改 x=-971.34、z=509.29，按 66° 垂直视场和约 10.16 m 模型相对高差将两组蓝色浮体投影到水面，可见长度估计 2.83 m，不能当实测。水纹细化，挡墙草坡按水域边界裁切，繁荣路前约 230 m 河岸补树线，见本地 riverNorth.jpg。R16 实际只含水纹，浮排和裁切为 R17。生产构建及河桥两入口通过，riverQA.mjs / r17-log.txt。
- R16 在真实入口复现相机升至 64.83 m。修正 main.ts 启动首帧早于 performance.now 导致 dt 为负的问题。artifacts/axis/firstFrame.mjs 给首帧注入 -700 ms，R16 水平离车 865.96 m 断言失败，R17 首帧 11.50 m 后平稳跟车，详见 r16-first.txt 和 r17-first.txt。

- R18–19 沿 waterPolys[0] 补至南侧 z≈790，参照 World Imagery z18 本地 riverSouth.jpg。桥下约 40 m 内无树，石墙、铺面和路缘在低处延续，步行系统区分桥上和干岸。桥下未实拍，路径为推断。R18 南行 60 m 通过但有灌木遮挡，R19 调整绿化、铺面实体与起点，r19-path.txt 两岸 74.02/74.62 m，最大单步高度差 0.081 m，两侧下穿车道及桥面回归通过。R18、R19 生产构建与步驾入口均通过。

- R20 沿线 street=renmin 的晴天采用 0004 与 0010 文件名下午时刻估计的西南日照、云层与远雾，普通入口保留原晴天。r20-city.txt 完整串行生产预览回归通过，主城走到 x=-150.32，驾车到 x<-121，默认入口仅一套街区。首帧延迟测试已纳入 scripts/verify_renmin.mjs。

- R21–22 对照 0004 00:01/10/16/34/46/59，市政府侧行道树手工生成树皮与旧涂层，围墙改灰色劈面石、浅金属栏，入口铺面补磨损，告示牌改折叠支架。均通过构建及 gateQA 两入口。纹理均为程序生成，未把图片贴入场景。

- R23 按 chunk_-1_0 府前街 9.5 m 路宽和中心线补至广场路北侧，参照市政府附近实拍和 World Imagery Z18 本地 fuqian.jpg。r23-path.txt 自北侧横道南行西侧 185.46 m、东侧 186.56 m，全程落地到 z≈704。树位、出入口、铺地细节推演。两入口及构建通过。

- R24 依据 0004 00:46–59 和市政府西往东南看的夜照，补藤蔓、编织灯球和近地灯光。生产构建 artifacts/axis/build-r24 与 treesQA 两入口、反向、夜景截图通过。已有本机 127.0.0.1:5173 开发服务返回 200 并含新灯光与桥坐标，5198 为原有预览，未改。拟新开 5218 被策略拒绝，无需再开。

- R24 收尾复测：artifacts/axis/r24-sideQA.txt 连续步行 1107.94 m，85 铺、6 厅、22 次隔栏无失败。r24-driving.txt 西行 1113.14 m、东行 1111.07 m，最大横偏 0.4315 / 0.4036 m。固定步长，非帧率。核对页 47 组图均存在。构建仍有 JS 分块大于 500 kB 提示。未上传、提交、推送，未覆盖 dist。后续优先核对府前街南侧空院与市政府南侧建筑，补足缺拍中段。云层边缘有局部三角色差，灯光、浮体、纵坡、树位与侧背面仍含推算。

- R24 最后用 cityCheck.mjs r24 调用 verify_renmin.mjs 副本（仅延长等待及改截图目录），生产预览、走路、驾驶、常规市政府单挂载与桥面首帧延迟通过，无捕获异常。r24-city.txt、r24/city/ 留档。

---

## 旧交接存档（接入已完成）

2026-12-26 · 市政府门前，人民东路路北向西，经过府前街口

**请在整合时把这段街景设为主世界默认模型。** 正常加载游戏、从别处开过来、从地图传送到市政府，都应该看到同一套新街景，不要求玩家带 `street=renmin`。只替换市政府临街部分，不另建地标，不需要全城换风格。独立预览页请保留，方便与原片对照。

## 现状和接法

交接时，[地标表](src/landmarks/index.ts) 只有一个 `city_hall`，默认导出仍是 `createCityHall()`。只有 [main.ts](src/main.ts) 检测到 `street=renmin`，才会在创建 `WorldManager` 前调用 [install.ts](src/landmarks/renmin/install.ts)，把该注册项替换为 `createCityHall(street)`，同时更改内存中的出生点。独立页已用同一个工厂，不用复制模型或把预览场景搬进主城。

**建议把模型选择和演示出生点分开：**

1. 在 [cityHall.ts](src/landmarks/cityHall.ts) 把现有 `import type * as Renmin from './renmin'` 改为运行时导入 `import * as Renmin from './renmin'`，把文件末尾原导出改成 `export const cityHallLandmark = createCityHall(Renmin);`。保持注册表中只有这一项。若已在别处完成默认接入，不要重复操作。
2. 移除演示入口中重复替换注册表的逻辑。仅显式 `street=renmin` 时保留西行演示车位 `(-61, 524.6)` 和市政府步行机位 `(-66, 517.25)`。普通导航沿用 manifest 的 `(-135, 538)`，不要把 `streetPreview` 整体改成恒真。无需修改 GIS 文件或重建区块。
3. 保留工厂内两个 `if (!street)` 对旧墙、楼和路侧设施的互斥处理。新分支只调用一次 `buildRenmin(anchor)`。保留主楼、广场、国旗动画、东南院落及昼夜材质回调。路面仍由原区块绘制，地标根组由世界管理器定高，子构件只补相对 DEM 高差。

## 合并时别漏掉

| 文件 | 样板相关改动 |
| --- | --- |
| [renmin/](src/landmarks/renmin/) | `index.ts` 组装；`kit.ts` 做坐标转换和实例批处理；`architecture.ts`、`street.ts`、`trees.ts`、`parking.ts` 分别承担门岗围墙与南侧两楼、铺装及设施、分枝树和停车。`route.ts`、`preview.ts` 用于视频机位。 |
| [types.ts](src/landmarks/types.ts)、[worldManager.ts](src/world/worldManager.ts)、[main.ts](src/main.ts) | 保留附加 `exclusions`（`streetMasks`）以避开占位楼和通用路侧物件；保留分段 `vehicleBoxes`。仅车辆调用 `getNearbyBuildings(x,z,r,true)`，行人按场景实体和 `nonCollidable` 标记处理，避免重复阻挡。 |
| [traffic.ts](src/world/traffic.ts) | `advanceVehicle` 改用返回类型推断，包含地形的 `py`、`pitch`。不要恢复缺字段的旧声明。 |
| [renmin.html](renmin.html)、[vite.config.ts](vite.config.ts)、[验收脚本](scripts/verify_renmin.mjs)、[样板说明](src/landmarks/renmin/README.md) | 保留主城和独立页双入口；接入后同步改说明、脚本和 `install.ts` 注释。 |

共享工作区有其他并行修改，请按实际差异合并，勿整文件回退。交接时 `cityHall.ts`、`src/landmarks/renmin/`、`renmin.html` 和验收脚本仍未跟踪，发布前核对交付文件。运行不依赖 DJI 原片、`artifacts/`、`.claude/` 或本地设置，不要整仓盲加。

## 替换完成的判断标准

- **先改测试预期。** [verify_renmin.mjs](scripts/verify_renmin.mjs) 末尾仍断言普通入口不加载 `/renmin/`。保留普通出生点检查，改为验证不带 `street` 时实际场景中有且仅有一个 `renmin_east_dji04`（可在开发态构建后遍历世界根组检查），并截取普通入口画面。不要只看模块网络请求，生产包会合并改名。
- 在 `/?anchor=city_hall&view=follow` 和从其他地标进入时，确认没有双墙、双树、重叠楼、悬空或道路被挡。检查主楼、旗帜、夜灯；试走门岗到树荫道，再开车通过府前街口，留意墙体和南侧楼的车辆代理。
- 保留 `/?street=renmin&anchor=city_hall&view=walk_fp` 和 `view=follow` 的西行演示。独立页 `/renmin.html?t=29` 看路名牌，`?t=46` 看推行牌，`?t=59` 看回望。预览页雾距和阴影与主城不同，以主城为准。

构建（独立输出，不覆盖现有 `dist`）：

```powershell
npm run build -- --outDir artifacts/dji04/build-integration
```

已有 Vite 服务可复用，否则先启动：

```powershell
npm run dev
```

另一个终端按实际端口运行。**所有 WebGL 截图脚本必须串行，勿与其他 Chrome/Edge 验收并跑。**

```powershell
node scripts/verify_renmin.mjs 5173
```

交接前的可选版通过了双入口构建、第一人称连续西行（X 从 −66 到约 −152）和车辆西行（调试接口给初速）。这不代表默认替换后已通过，也不是逐件碰撞或性能验收。本机 `artifacts/dji04/人民东路-对照1.jpg` 和 `人民东路-对照2.jpg` 是实拍与样板拼图；目录被 Git 忽略，脚本只重拍渲染图，不生成实拍拼图。
