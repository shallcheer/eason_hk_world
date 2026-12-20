# 中环街景的坐标与标高 · v0.2

本版用现有项目路网和建筑轮廓作为水平底图，按米建模。街景年代暂按当代中环处理。路网、楼高、地形与商铺来自不同时间，尚无统一测绘基准年。

## 数据来源

- 道路、建筑轮廓、海岸、码头和部分店名沿用项目的 [OpenStreetMap 数据](https://www.openstreetmap.org/copyright)，© OpenStreetMap contributors，ODbL。原始下载日期待核。
- 地形由香港特别行政区政府地政总署的 [5 米数码地形模型](https://www.landsd.gov.hk/en/spatial-data/open-data/kf_dtm.html) 衍生，© 香港特别行政区政府。采用 2019 年 3 月修订版。[数据集及说明](https://data.gov.hk/en-data/dataset/hk-landsd-openmap-5m-grid-dtm/resource/620c4f4f-eac4-472f-9074-dffa2ad596fd) · [资料使用条款](https://data.gov.hk/en/terms-and-conditions)。已抽样、平滑并重设地面零点。地形和示意建筑的编辑由本项目负责。
- 复核参考包括 [中银大厦高度](https://www.skyscrapercenter.com/hong-kong/bank-of-china-tower/287/)、[香港摩天轮](https://www.gohk.gov.hk/en/spots/spot_detail.php?spot=Hong+Kong+Observation+Wheel) 及 [运输署行人过路处说明](https://www.td.gov.hk/en/road_safety/road_users_code/index/chapter_5_for_all_drivers/green_man_crossing_/index.html)。实景路口每条过路线与信号灯朝向仍待现场照片比对。

## 空间约定

本地原点为 WGS84 北纬 22.2822°、东经 114.1592°，对应香港 1980 方格网约 E 834446.54、N 815924.77。X 向东，Z 向南，Y 向上。原九龙数据的原点北纬 22.2852°，整个图层统一向北校正约 332 米，包括 ICC。远景沿用体块，岸线作了简化。

| 对象 | X / Z（米） | v0.2 采用值与依据 |
| --- | --- | --- |
| 中银大厦 | 244.0 / 325.9 | 最高点 367.4 米含尖顶，主体分段与斜撑为近似 |
| 汇丰总行 | 39.1 / 213.0 | 沿用项目 178.8 米，首层架空，构架间距为估计 |
| 国际金融中心二期 | 11.0 / −346.6 | 沿用项目 415.8 米，396 米以上由冠部接续 |
| 天星码头 | X 170.5～233.8，Z −582.9～−495 | 沿用码头多边形，铺面相对地面高 0.16 米，北端超出步行范围 |
| 民光街天桥 | 83 / −410～−516 | 桥面 6 米，示意连通样段，未经测绘核实 |
| 摩天轮 | 260.7 / −361.6 | 约 60 米，42 个座舱，广场与基座简化 |

## 重建方式

从[地政总署下载原始 ZIP](https://www.landsd.gov.hk/landsd_psi_data/SMO/data/Whole_HK_DTM_5m.zip)，用装有 numpy 和 pyproj 的 Python 环境，在 web-app 下执行以下命令。游戏运行时直接使用生成的 TypeScript 文件。

```sh
python3 tools/central_terrain.py /path/to/Whole_HK_DTM_5m.zip
```

脚本先把原点投影至 EPSG 2326，再按东西、南北近似平移取样。每隔 30 米取 11 × 11 个网格点的第 38 百分位以抑制树木、高架路等突起，扣除 5 米作为近似滨海基准并在海滨渐变至零。南北山脊按视线斜率取最大值。场景用三次 B 样条插值，路面、相机、行走及建筑基座共享此函数。天桥使用单独的步行层。

原始网格的高程精度约 ±5 米，平滑和压平海滨会进一步改变局部坡度。该结果只适合表现街区大坡和山形，路缘、台阶、室内外门槛都需另行核查。原始网格未随构建包分发。
