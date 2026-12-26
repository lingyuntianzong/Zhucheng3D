# 人民东路 · 市政府前西行样板

`npm run dev` 后打开 `/renmin.html`。拖动环视，W/S 沿路线移动，空格播放，H 隐藏面板，Esc 恢复当前机位。`?t=29&clean` 可指定秒数并隐藏界面。独立页只取市政府所在区块和相邻区块的东段道路；不是全城，也不含动态交通。

主项目：`cityHallLandmark` 已默认挂载人民东路临街样板（`createCityHall(Renmin)`），普通进入 `/?anchor=city_hall&view=follow`、驾车经过或地图传送均呈现同一套新街景，不要求携带 `street=renmin`。可选参数 `/?street=renmin&anchor=city_hall&view=walk_fp`（`view` 也可选 `walk_tp`、`follow`、`cockpit`）由 `install.ts` 仅覆写内存中的西行演示出生点（驾车 `-61, 524.6` / 步行 `-66, 517.25`），不再替换地标注册表，不修改 GIS 文件，也不叠加第二个地标。Vite 双入口一同构建。`createCityHall` 复用原主楼、东南院落、旗帜和照明；环绕道路仍由 chunkBuilder 绘制。不要额外再挂载一次 `buildRenmin`。

## 数据与估计

依据 `refs/DJI_20260831154327_0004_D.MP4`，不依赖视频运行。门岗和围墙 00:01–00:20，南侧建筑 00:24，人民东路牌 00:29，消防栓 00:34，推行牌 00:46，围栏末端 00:52，回望 00:54–00:59。轨迹用 `route.ts` 中的路缘偏距与时间插值；非 GPS/测绘。X 从 -65 至 -152，Z 约 516–520。道路北缘由区块 `-1_0` 两段 12.3m 道路插值，南侧两楼参考楼体轮廓和高度，构件按画面估计。楼背、屋顶、绿化、车辆及灯箱小字为风格化补全，不代表原物。预览收紧雾距和阴影范围，主城保留全局光照。可定位的路牌是程序画布，未把视频贴到模型上。

`Kit` 输入世界米坐标，转换为地标局部坐标，只添加相对锚点的 DEM 高差，根节点由 WorldManager 定高。叶簇与细件不参与行人射线；主体、树干和路面用实体实例。`streetMasks` 用于屏蔽原有占位楼和路灯，车辆用 `vehicleBoxes` 近似主墙与楼体，非逐件碰撞。调整墙体时同步修改代理。

## 回归

Node 22 + 已安装 Chrome / Edge，先启动 Vite，再运行 `node scripts/verify_renmin.mjs 5173`（端口按实际指定；支持 `CHROME_PATH`）。单独串行执行，勿同时运行其他 WebGL 截图脚本。输出至 `artifacts/dji04/`，包括 9 个白天机位、黄昏、夜间、俯瞰、主城西行实走（`main.png` / `walk.png` / `main-shade.png`）、西行驾驶（`main-driving.png`）与默认市政府入口（`main-default.png`）。测试角色由 -66 连续前进至 -150，不传送；驾驶使用现有调试接口设置初速度并检查向西通过；末尾验证默认 `/?anchor=city_hall&view=follow` 仍保持 `-135` 出生点且场景中 `renmin_east_dji04` 有且仅有 1 份（在 `?street=renmin` 入口同样断言无重复挂载）。截图用于目检，不是自动吻合度或帧率测试。
