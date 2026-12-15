# 地球真实数据清单

## 地球纹理

- 来源：Three.js examples，`textures/planets/`
- 本地目录：`public/textures/three-earth/`
- 文件：`earth_atmos_2048.jpg`、`earth_normal_2048.jpg`、`earth_specular_2048.jpg`、`earth_clouds_1024.png`、`earth_lights_2048.png`
- 用途：真实地球昼面、法线、镜面高光、云层与夜间城市灯光。

## PB2002 板块边界

- 来源：[fraxen/tectonicplates](https://github.com/fraxen/tectonicplates)
- 原始模型：Bird, P. (2003), *An updated digital model of plate boundaries*, G³, 4(3), 1027, doi:10.1029/2001GC000252
- 文件：
  - `public/data/tectonics/PB2002_boundaries.geojson`：**241 条**板块边界
  - `public/data/tectonics/PB2002_plates.geojson`：**54 个**板块名称区域
- 用途：球面板块边界、板块标注和地震剖面交点。

## USGS 地震快照

- 来源：USGS FDSN Event Web Service / ComCat
- 时间范围：1975-01-01 至 2025-12-31
- 源目录门槛：M ≥ 2.6
- 快照规则：从源目录中按震级降序取前 **7,335 条**真实事件；实际入选震级范围 5.9–9.1。
- 文件：`public/data/seismic/usgs_1975_2025_7335.geojson`
- 数量：**7,335 条**
- SHA-256：`ffd29eb099b07156187e6eaaa827f20a35d530c529fbbb703ef84745f2eea69d`
- 字段：时间、经度、纬度、深度、震级、地点、事件链接。
- 说明：没有随机补点或伪造记录。快照采用震级排序抽样，以在浏览器中保持可读性；`data-manifest.json` 保留完整生成信息。

## 使用声明

数据仅用于科普与交互可视化演示。真实测量的精度与完整性受原始目录、卫星影像分辨率和模型简化影响。内部圈层边界基于公开地球模型，地壳可点击外缘经过视觉加粗，实际厚度以知识卡数据为准。