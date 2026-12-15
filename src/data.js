// 天体数据来源（仅作溯源注释，不改变任何渲染逻辑）：
// - NASA Planetary Fact Sheet / JPL Solar System Dynamics：行星与矮行星的直径、温度、轨道/自转周期
// - NASA Blue Marble / USGS：地球表面影像与地形
// - NASA / JPL 行星卫星资料：各主要卫星的直径、温度、轨道周期与命名
// - NASA New Horizons (JHUAPL)：冥王星与冥卫一（Charon）的表面成分、反照率与表面颜色
// - IAU：天体正式命名
// 颜色取官方影像/反照率的近似值；尺寸、距离与公转动画采用非线性视觉缩放（见 README）。

export const SOLAR_BODIES = [
  {
    "id": "sun",
    "name": "太阳",
    "en": "SUN",
    "kind": "star",
    "type": "G2V 黄矮星",
    "radius": 2.35,
    "diameter": "139.27 万 km",
    "temperature": "表面约 5,500 °C",
    "rotationPeriod": "约 25.05 天",
    "texture": "2k_sun.jpg",
    "color": "#ffb45c",
    "orbitRadius": 0,
    "orbitPeriod": 0,
    "axialTilt": 7.25,
    "phase": 0,
    "description": "太阳是太阳系的中心恒星，聚集了太阳系约 99.86% 的质量。核心的氢核聚变持续释放能量，这些光与热穿越约 1.5 亿千米抵达地球，维系着几乎所有生命。",
    "facts": [
      "年龄约 46 亿年",
      "核心温度约 1,500 万 °C",
      "日光抵达地球约需 8 分 20 秒"
    ]
  },
  {
    "id": "mercury",
    "name": "水星",
    "en": "MERCURY",
    "kind": "planet",
    "type": "岩质行星",
    "radius": 0.32,
    "orbitRadius": 5.8,
    "orbitPeriod": 88,
    "rotationPeriod": "58.65 天",
    "rotationSpeed": 0.018,
    "axialTilt": 0.034,
    "diameter": "4,879 km",
    "temperature": "−173 至 427 °C",
    "distanceFromSun": "5,791 万 km",
    "texture": "2k_mercury.jpg",
    "color": "#aaa298",
    "phase": 0.7,
    "description": "水星是距离太阳最近、也是最小的行星。它几乎没有大气来储存热量，向阳面与背阳面的温差超过 600 °C，古老表面遍布撞击坑。",
    "facts": [
      "一年仅 88 个地球日",
      "拥有巨大的金属内核",
      "极地永久阴影陨石坑中存在水冰"
    ],
    "moons": []
  },
  {
    "id": "venus",
    "name": "金星",
    "en": "VENUS",
    "kind": "planet",
    "type": "岩质行星",
    "radius": 0.58,
    "orbitRadius": 8.1,
    "orbitPeriod": 224.7,
    "rotationPeriod": "243 天 · 逆行",
    "rotationSpeed": -0.009,
    "axialTilt": 177.36,
    "diameter": "12,104 km",
    "temperature": "约 464 °C",
    "distanceFromSun": "1.082 亿 km",
    "texture": "2k_venus_surface.jpg",
    "atmosphereTexture": "2k_venus_atmosphere.jpg",
    "color": "#e7bd78",
    "phase": 2.1,
    "description": "金星被浓厚的二氧化碳大气与硫酸云覆盖。失控的温室效应使其成为太阳系表面最热的行星；它还会反向自转，太阳在这里西升东落。",
    "facts": [
      "表面气压约为地球的 92 倍",
      "云顶以约 4 天周期环绕行星",
      "体积与质量均接近地球"
    ],
    "moons": []
  },
  {
    "id": "earth",
    "name": "地球",
    "en": "EARTH",
    "kind": "planet",
    "type": "岩质行星",
    "radius": 0.64,
    "orbitRadius": 10.7,
    "orbitPeriod": 365.25,
    "rotationPeriod": "23 小时 56 分",
    "rotationSpeed": 0.16,
    "axialTilt": 23.44,
    "diameter": "12,742 km",
    "temperature": "平均约 15 °C",
    "distanceFromSun": "1.496 亿 km",
    "texture": "2k_earth_daymap.jpg",
    "color": "#5e9fb7",
    "phase": 3.4,
    "description": "地球是目前已知唯一孕育生命的世界。液态水覆盖约 71% 的表面，含氧大气与磁场共同抵挡有害辐射；板块运动则不断重塑大陆与海洋。",
    "facts": [
      "唯一确认存在生命的行星",
      "表面约 71% 被海洋覆盖",
      "大气主要成分为氮气与氧气"
    ],
    "moons": [
      {
        "id": "moon",
        "name": "月球",
        "en": "MOON",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.18,
        "orbitRadius": 1.48,
        "orbitPeriod": 27.32,
        "diameter": "3,474 km",
        "description": "月球是地球唯一的天然卫星，也是最接近我们的地外世界。它同步自转，始终以近乎同一面朝向地球；引力驱动海洋潮汐，并帮助稳定地轴。",
        "texture": "2k_moon.jpg",
        "color": "#a7a49d",
        "tint": 16777215,
        "temperature": "−173 至 127 °C",
        "discovered": "史前已知",
        "inclination": -0.0024740932461853006,
        "phase": 3.9206857288423462,
        "facts": [
          "正以每年约 3.8 cm 远离地球",
          "表面明暗区域分别为月海与高地",
          "人类唯一亲身踏足的地外天体"
        ]
      }
    ]
  },
  {
    "id": "mars",
    "name": "火星",
    "en": "MARS",
    "kind": "planet",
    "type": "岩质行星",
    "radius": 0.43,
    "orbitRadius": 13.8,
    "orbitPeriod": 687,
    "rotationPeriod": "24 小时 37 分",
    "rotationSpeed": 0.15,
    "axialTilt": 25.19,
    "diameter": "6,779 km",
    "temperature": "平均约 −63 °C",
    "distanceFromSun": "2.279 亿 km",
    "texture": "2k_mars.jpg",
    "color": "#b95f42",
    "phase": 4.8,
    "description": "火星表面的氧化铁赋予它标志性的锈红色。这里有太阳系最大的火山奥林帕斯山与巨大的水手号峡谷；极冠和地下冰记录着曾经更温暖湿润的气候。",
    "facts": [
      "奥林帕斯山高约 22 km",
      "拥有太阳系最长的峡谷系统之一",
      "两颗小卫星可能是被捕获的小行星"
    ],
    "moons": [
      {
        "id": "phobos",
        "name": "火卫一",
        "en": "PHOBOS",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.075,
        "orbitRadius": 0.82,
        "orbitPeriod": 0.319,
        "diameter": "约 22.5 km",
        "description": "火卫一形状不规则，绕火星一周仅需约 7 小时 39 分。它正在缓慢接近火星，未来可能解体并形成短暂的行星环。",
        "texture": "2k_moon.jpg",
        "color": "#8f7b69",
        "tint": 16777215,
        "temperature": "约 −40 °C",
        "discovered": "1877 · 阿萨夫·霍尔",
        "inclination": 0.03682076697490349,
        "phase": 5.418057259826535,
        "facts": [
          "直径约 22.5 km",
          "公转比火星自转更快"
        ]
      },
      {
        "id": "deimos",
        "name": "火卫二",
        "en": "DEIMOS",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.06,
        "orbitRadius": 1.18,
        "orbitPeriod": 1.263,
        "diameter": "约 12.4 km",
        "description": "火卫二是火星较小、较外侧的卫星。它的表面覆盖厚厚的风化层，轮廓比火卫一更平滑，在火星天空中缓缓移动。",
        "texture": "2k_moon.jpg",
        "color": "#a79884",
        "tint": 16777215,
        "temperature": "约 −40 °C",
        "discovered": "1877 · 阿萨夫·霍尔",
        "inclination": -0.006851658047064637,
        "phase": 5.867757589059763,
        "facts": [
          "直径约 12.4 km",
          "公转周期约 30.3 小时"
        ]
      }
    ]
  },
  {
    "id": "jupiter",
    "name": "木星",
    "en": "JUPITER",
    "kind": "planet",
    "type": "气态巨行星",
    "radius": 1.55,
    "orbitRadius": 18.5,
    "orbitPeriod": 4332.59,
    "rotationPeriod": "9 小时 56 分",
    "rotationSpeed": 0.32,
    "axialTilt": 3.13,
    "diameter": "139,820 km",
    "temperature": "云顶约 −145 °C",
    "distanceFromSun": "7.786 亿 km",
    "texture": "2k_jupiter.jpg",
    "color": "#d5ad8b",
    "phase": 1.4,
    "description": "木星是太阳系体积与质量最大的行星。氢与氦构成它厚重的大气，明暗相间的云带由高速急流塑形；大红斑是一场持续至少数百年的巨型风暴。",
    "facts": [
      "质量约为其他行星总和的 2.5 倍",
      "大红斑宽度曾超过地球直径",
      "四颗伽利略卫星改变了人类宇宙观"
    ],
    "moons": [
      {
        "id": "amalthea",
        "name": "木卫五",
        "en": "AMALTHEA",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.075,
        "orbitRadius": 1.98,
        "orbitPeriod": 0.498,
        "diameter": "约 167 km",
        "description": "木卫五是一颗暗红色的不规则小卫星，在木卫一内侧运行。它可能由多孔冰质与岩石物质组成，表面覆盖来自木卫一的硫。",
        "texture": "2k_moon.jpg",
        "color": "#b56f55",
        "tint": 12946549,
        "temperature": "—",
        "discovered": "1892 · 爱德华·巴纳德",
        "inclination": -0.02764751161700961,
        "phase": 2.614294062314692,
        "facts": [
          "形状极不规则",
          "同步自转并受强烈潮汐作用"
        ]
      },
      {
        "id": "io",
        "name": "木卫一",
        "en": "IO",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.17,
        "orbitRadius": 2.48,
        "orbitPeriod": 1.769,
        "diameter": "3,643 km",
        "description": "木卫一是太阳系火山活动最剧烈的天体。木星与其他卫星产生的潮汐力反复挤压其内部，硫磺与二氧化硫让表面呈现黄、橙、白交织的色彩。",
        "texture": null,
        "color": "#e4c35f",
        "tint": 16767351,
        "temperature": "平均约 −143 °C",
        "discovered": "1610 · 伽利略",
        "inclination": 0.052442132255668315,
        "phase": 3.02170995331589,
        "facts": [
          "拥有超过 400 座活火山",
          "部分火山羽流高达数百千米"
        ]
      },
      {
        "id": "europa",
        "name": "木卫二",
        "en": "EUROPA",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.145,
        "orbitRadius": 3.08,
        "orbitPeriod": 3.551,
        "diameter": "3,122 km",
        "description": "木卫二拥有年轻而光滑的冰壳，表面布满红褐色裂纹。冰层之下很可能隐藏全球性液态海洋，是寻找地外生命的重要目标。",
        "texture": null,
        "color": "#d9c8a9",
        "tint": 15391161,
        "temperature": "约 −160 °C",
        "discovered": "1610 · 伽利略",
        "inclination": 0.021017835894718718,
        "phase": 3.74695278750141,
        "facts": [
          "地下海洋水量可能超过地球海洋总和",
          "冰壳表面年龄相对年轻"
        ]
      },
      {
        "id": "ganymede",
        "name": "木卫三",
        "en": "GANYMEDE",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.255,
        "orbitRadius": 3.82,
        "orbitPeriod": 7.155,
        "diameter": "5,268 km",
        "description": "木卫三是太阳系最大的卫星，直径甚至超过水星。它是唯一拥有自身磁场的卫星，冰壳之下也可能存在咸水海洋。",
        "texture": null,
        "color": "#a59a89",
        "tint": 16777215,
        "temperature": "约 −163 °C",
        "discovered": "1610 · 伽利略",
        "inclination": 0.046083853293247906,
        "phase": 1.734416376871559,
        "facts": [
          "太阳系最大的天然卫星",
          "唯一拥有内禀磁场的卫星"
        ]
      },
      {
        "id": "callisto",
        "name": "木卫四",
        "en": "CALLISTO",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.235,
        "orbitRadius": 4.72,
        "orbitPeriod": 16.689,
        "diameter": "4,821 km",
        "description": "木卫四的表面古老且密布撞击坑，保存了早期太阳系的记录。它由岩石与冰大致等量构成，地下深处可能也有液态水层。",
        "texture": null,
        "color": "#827a70",
        "tint": 16777215,
        "temperature": "约 −139 °C",
        "discovered": "1610 · 伽利略",
        "inclination": 0.03639848343634417,
        "phase": 3.888771688617637,
        "facts": [
          "拥有多环结构的巨大撞击盆地",
          "地质活动在四颗伽利略卫星中最弱"
        ]
      }
    ]
  },
  {
    "id": "saturn",
    "name": "土星",
    "en": "SATURN",
    "kind": "planet",
    "type": "气态巨行星",
    "radius": 1.36,
    "orbitRadius": 24.5,
    "orbitPeriod": 10759.22,
    "rotationPeriod": "约 10 小时 33 分",
    "rotationSpeed": 0.29,
    "axialTilt": 26.73,
    "diameter": "116,460 km",
    "temperature": "云顶约 −178 °C",
    "distanceFromSun": "14.34 亿 km",
    "texture": "2k_saturn.jpg",
    "color": "#d6c297",
    "phase": 5.6,
    "rings": {
      "inner": 1.65,
      "outer": 3
    },
    "description": "土星以壮观的行星环闻名。环由无数冰粒、岩屑与尘埃组成，直径跨越数十万千米，典型厚度却可能只有几十米；环缝反映着卫星的引力雕刻。",
    "facts": [
      "平均密度低于水",
      "环主要由水冰构成",
      "北极存在独特的六边形风暴"
    ],
    "moons": [
      {
        "id": "mimas",
        "name": "土卫一",
        "en": "MIMAS",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.07,
        "orbitRadius": 3.35,
        "orbitPeriod": 0.942,
        "diameter": "396 km",
        "description": "土卫一以巨大的赫歇尔撞击坑闻名，撞击坑直径约 130 km，几乎占据卫星直径的三分之一，使它的轮廓格外醒目。",
        "texture": "2k_moon.jpg",
        "color": "#b8b5ad",
        "tint": 16777215,
        "temperature": "约 −209 °C",
        "discovered": "1789 · 威廉·赫歇尔",
        "inclination": 0.021893648955393242,
        "phase": 4.456050544732363,
        "facts": [
          "赫歇尔撞击坑直径约 130 km",
          "内部可能存在地下海洋的迹象"
        ]
      },
      {
        "id": "enceladus",
        "name": "土卫二",
        "en": "ENCELADUS",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.085,
        "orbitRadius": 3.86,
        "orbitPeriod": 1.37,
        "diameter": "504 km",
        "description": "土卫二拥有明亮的冰质表面，南极裂缝会喷出富含水冰与有机分子的羽流。这些物质补充了土星的 E 环，也指向冰下全球海洋。",
        "texture": "2k_moon.jpg",
        "color": "#e8eef0",
        "tint": 15332351,
        "temperature": "约 −201 °C",
        "discovered": "1789 · 威廉·赫歇尔",
        "inclination": -0.040021245089543134,
        "phase": 1.8287768671399673,
        "facts": [
          "南极存在“虎纹”裂缝",
          "冰下海洋具备潜在宜居条件"
        ]
      },
      {
        "id": "tethys",
        "name": "土卫三",
        "en": "TETHYS",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.105,
        "orbitRadius": 4.37,
        "orbitPeriod": 1.888,
        "diameter": "1,062 km",
        "description": "土卫三几乎完全由水冰构成，巨大的奥德修斯撞击坑与伊萨卡峡谷横跨表面，记录了远古撞击与内部活动。",
        "texture": "2k_moon.jpg",
        "color": "#c4c5c0",
        "tint": 16777215,
        "temperature": "约 −187 °C",
        "discovered": "1684 · 乔瓦尼·卡西尼",
        "inclination": -0.01143250423447923,
        "phase": 5.702064826666453,
        "facts": [
          "平均密度接近纯水冰",
          "峡谷延伸可达卫星周长的四分之三"
        ]
      },
      {
        "id": "dione",
        "name": "土卫四",
        "en": "DIONE",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.105,
        "orbitRadius": 4.9,
        "orbitPeriod": 2.737,
        "diameter": "1,123 km",
        "description": "土卫四的冰壳上分布着明亮条纹，它们实际上是构造活动形成的冰崖。稀薄的外逸层与地下海洋线索让这颗小卫星更具科学价值。",
        "texture": "2k_moon.jpg",
        "color": "#aaa9a4",
        "tint": 16777215,
        "temperature": "约 −186 °C",
        "discovered": "1684 · 乔瓦尼·卡西尼",
        "inclination": -0.051893196784561106,
        "phase": 4.540742859663483,
        "facts": [
          "明亮条纹由冰质峭壁构成",
          "与土卫二等共同维持微弱环境"
        ]
      },
      {
        "id": "rhea",
        "name": "土卫五",
        "en": "RHEA",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.13,
        "orbitRadius": 5.48,
        "orbitPeriod": 4.518,
        "diameter": "1,527 km",
        "description": "土卫五是土星第二大卫星，明亮的冰质表面遍布撞击坑与纤细裂谷。它主要由冰和少量岩石组成，几乎没有地质活动。",
        "texture": "2k_moon.jpg",
        "color": "#b8b8b4",
        "tint": 16777215,
        "temperature": "约 −174 至 −220 °C",
        "discovered": "1672 · 乔瓦尼·卡西尼",
        "inclination": 0.05293538112121241,
        "phase": 5.87369082212033,
        "facts": [
          "土星第二大卫星",
          "拥有极稀薄的氧气外逸层"
        ]
      },
      {
        "id": "titan",
        "name": "土卫六",
        "en": "TITAN",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.27,
        "orbitRadius": 6.3,
        "orbitPeriod": 15.945,
        "diameter": "5,150 km",
        "description": "土卫六拥有浓厚的含氮大气，地表分布着液态甲烷与乙烷的湖泊。它经历类似地球水循环的甲烷循环，冰下还可能存在液态水海洋。",
        "texture": "2k_moon.jpg",
        "color": "#d49a49",
        "tint": 15314260,
        "temperature": "约 −179 °C",
        "discovered": "1655 · 惠更斯",
        "inclination": -0.006278222660545722,
        "phase": 2.0202697833850674,
        "facts": [
          "太阳系唯一拥有浓厚大气的卫星",
          "表面存在稳定液态碳氢化合物湖泊"
        ]
      },
      {
        "id": "hyperion",
        "name": "土卫七",
        "en": "HYPERION",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.085,
        "orbitRadius": 6.98,
        "orbitPeriod": 21.276,
        "diameter": "约 270 km",
        "description": "土卫七形似海绵，多孔且布满深撞击坑。它处于混沌自转状态，自转轴与自转速度会不可预测地变化。",
        "texture": "2k_moon.jpg",
        "color": "#9b8065",
        "tint": 16777215,
        "temperature": "约 −180 °C",
        "discovered": "1848 · 邦德 / 拉塞尔",
        "inclination": 0.052551953541508205,
        "phase": 2.5939321482980384,
        "facts": [
          "太阳系中混沌自转的代表天体",
          "低密度且孔隙率很高"
        ]
      },
      {
        "id": "iapetus",
        "name": "土卫八",
        "en": "IAPETUS",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.12,
        "orbitRadius": 7.8,
        "orbitPeriod": 79.32,
        "diameter": "1,469 km",
        "description": "土卫八以奇特的“阴阳脸”著称：前导半球暗如煤炭，后随半球明亮洁白。赤道上还有一道绵延约 1,300 km 的巨型山脊。",
        "texture": "2k_moon.jpg",
        "color": "#91877a",
        "tint": 16777215,
        "temperature": "约 −183 至 −223 °C",
        "discovered": "1671 · 乔瓦尼·卡西尼",
        "inclination": -0.02108807384835412,
        "phase": 5.832140907162506,
        "facts": [
          "两半球反照率差异巨大",
          "赤道山脊高约 20 km"
        ]
      }
    ]
  },
  {
    "id": "uranus",
    "name": "天王星",
    "en": "URANUS",
    "kind": "planet",
    "type": "冰巨星",
    "radius": 0.94,
    "orbitRadius": 30.2,
    "orbitPeriod": 30688.5,
    "rotationPeriod": "17 小时 14 分 · 逆行",
    "rotationSpeed": -0.2,
    "axialTilt": 97.77,
    "diameter": "50,724 km",
    "temperature": "约 −195 °C",
    "distanceFromSun": "28.71 亿 km",
    "texture": "2k_uranus.jpg",
    "color": "#8fd4d6",
    "phase": 2.8,
    "rings": {
      "inner": 1.18,
      "outer": 1.48,
      "faint": true
    },
    "description": "天王星几乎“躺着”绕太阳公转，约 98° 的自转轴倾角可能源于远古的巨大碰撞。大气中的甲烷吸收红光，使它呈安静的青蓝色。",
    "facts": [
      "每个极地可经历约 42 年连续白昼",
      "太阳系大气最冷的行星之一",
      "拥有 13 条已知暗淡行星环"
    ],
    "moons": [
      {
        "id": "miranda",
        "name": "天卫五",
        "en": "MIRANDA",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.07,
        "orbitRadius": 1.45,
        "orbitPeriod": 1.413,
        "diameter": "472 km",
        "description": "天卫五的表面像由不同地形拼接而成，巨大断崖、沟槽与冕状构造交错，维罗纳断崖是太阳系最高的悬崖之一。",
        "texture": "2k_moon.jpg",
        "color": "#aaa9a2",
        "tint": 16777215,
        "temperature": "约 −187 °C",
        "discovered": "1948 · 杰拉德·柯伊伯",
        "inclination": 0.049929132393999584,
        "phase": 5.65660724576935,
        "facts": [
          "地形差异异常剧烈",
          "维罗纳断崖估计高约 20 km"
        ]
      },
      {
        "id": "ariel",
        "name": "天卫一",
        "en": "ARIEL",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.105,
        "orbitRadius": 1.86,
        "orbitPeriod": 2.52,
        "diameter": "1,158 km",
        "description": "天卫一是天王星最明亮的卫星之一，表面峡谷与较年轻的平坦区域表明，它过去可能经历过冰质地质活动。",
        "texture": "2k_moon.jpg",
        "color": "#b4b4ae",
        "tint": 16777215,
        "temperature": "约 −198 °C",
        "discovered": "1851 · 威廉·拉塞尔",
        "inclination": 0.04043552190363464,
        "phase": 5.886536580521933,
        "facts": [
          "表面反照率在天王星大卫星中较高",
          "拥有广泛的峡谷系统"
        ]
      },
      {
        "id": "umbriel",
        "name": "天卫二",
        "en": "UMBRIEL",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.105,
        "orbitRadius": 2.25,
        "orbitPeriod": 4.144,
        "diameter": "1,169 km",
        "description": "天卫二表面昏暗且古老，密布撞击坑。其最醒目的特征是神秘亮斑“荧光环”，可能由撞击暴露出的新鲜冰构成。",
        "texture": "2k_moon.jpg",
        "color": "#716e69",
        "tint": 9868174,
        "temperature": "约 −198 °C",
        "discovered": "1851 · 威廉·拉塞尔",
        "inclination": -0.019488395155947722,
        "phase": 2.125632184918681,
        "facts": [
          "天王星大卫星中表面最暗",
          "地质更新迹象相对较少"
        ]
      },
      {
        "id": "titania",
        "name": "天卫三",
        "en": "TITANIA",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.145,
        "orbitRadius": 2.72,
        "orbitPeriod": 8.706,
        "diameter": "1,578 km",
        "description": "天卫三是天王星最大的卫星，峡谷与断层横贯冰岩表面，可能由内部冻结膨胀造成。它的名字来自莎士比亚戏剧《仲夏夜之梦》。",
        "texture": "2k_moon.jpg",
        "color": "#a59a90",
        "tint": 16777215,
        "temperature": "约 −203 °C",
        "discovered": "1787 · 威廉·赫歇尔",
        "inclination": -0.03329329177410746,
        "phase": 3.1049247198683814,
        "facts": [
          "天王星最大的卫星",
          "表面存在长达数百千米的峡谷"
        ]
      },
      {
        "id": "oberon",
        "name": "天卫四",
        "en": "OBERON",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.14,
        "orbitRadius": 3.22,
        "orbitPeriod": 13.463,
        "diameter": "1,523 km",
        "description": "天卫四是天王星最外侧的主要卫星，古老表面分布着暗色撞击坑与明亮喷射物。部分坑底覆盖着成分尚未确定的暗物质。",
        "texture": "2k_moon.jpg",
        "color": "#94887d",
        "tint": 16777215,
        "temperature": "约 −203 °C",
        "discovered": "1787 · 威廉·赫歇尔",
        "inclination": 0.034623249451143825,
        "phase": 2.108105219700448,
        "facts": [
          "天王星第二大卫星",
          "表面散布明亮撞击辐射纹"
        ]
      }
    ]
  },
  {
    "id": "neptune",
    "name": "海王星",
    "en": "NEPTUNE",
    "kind": "planet",
    "type": "冰巨星",
    "radius": 0.92,
    "orbitRadius": 35.5,
    "orbitPeriod": 60182,
    "rotationPeriod": "16 小时 6 分",
    "rotationSpeed": 0.22,
    "axialTilt": 28.32,
    "diameter": "49,244 km",
    "temperature": "约 −200 °C",
    "distanceFromSun": "44.95 亿 km",
    "texture": "2k_neptune.jpg",
    "color": "#4975d1",
    "phase": 0.2,
    "description": "海王星是距太阳最远的行星，深蓝大气中刮着太阳系最猛烈的风，速度可超过 2,000 km/h。暗色风暴会出现、消散，再由新的云系取代。",
    "facts": [
      "通过数学计算预测后被发现",
      "一年约等于 165 个地球年",
      "大暗斑是与木星大红斑类似的风暴"
    ],
    "moons": [
      {
        "id": "triton",
        "name": "海卫一",
        "en": "TRITON",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.18,
        "orbitRadius": 1.86,
        "orbitPeriod": -5.877,
        "diameter": "2,707 km",
        "description": "海卫一沿逆行轨道绕海王星运行，很可能是被捕获的柯伊伯带天体。粉白色氮冰表面存在冰火山羽流，地下也可能藏有海洋。",
        "texture": "2k_moon.jpg",
        "color": "#c9bbb2",
        "tint": 15127759,
        "temperature": "约 −235 °C",
        "discovered": "1846 · 威廉·拉塞尔",
        "inclination": -0.024583642349680742,
        "phase": 5.233136355143117,
        "facts": [
          "太阳系大型卫星中罕见的逆行轨道",
          "表面温度接近 −235 °C"
        ]
      },
      {
        "id": "proteus",
        "name": "海卫八",
        "en": "PROTEUS",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.09,
        "orbitRadius": 2.48,
        "orbitPeriod": 1.122,
        "diameter": "约 420 km",
        "description": "海卫八是海王星第二大卫星，形状不规则，几乎处于靠自身引力形成球体的临界尺寸。表面巨大的法洛斯撞击坑十分醒目。",
        "texture": "2k_moon.jpg",
        "color": "#817a72",
        "tint": 16777215,
        "temperature": "约 −222 °C",
        "discovered": "1989 · 旅行者 2 号",
        "inclination": 0.008586359745371466,
        "phase": 2.0495234791276333,
        "facts": [
          "海王星第二大卫星",
          "可能是未被重塑为球体的最大天体之一"
        ]
      },
      {
        "id": "nereid",
        "name": "海卫二",
        "en": "NEREID",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.07,
        "orbitRadius": 3.25,
        "orbitPeriod": 360.14,
        "diameter": "约 340 km",
        "description": "海卫二拥有极扁长的轨道，近星点与远星点距离相差巨大。它的发现早于旅行者时代，是研究海王星捕获历史的重要线索。",
        "texture": "2k_moon.jpg",
        "color": "#a6a39c",
        "tint": 16777215,
        "temperature": "约 −223 °C",
        "discovered": "1949 · 杰拉德·柯伊伯",
        "inclination": -0.014676652473653847,
        "phase": 3.657769435866608,
        "facts": [
          "轨道偏心率高达约 0.75",
          "公转一周接近一个地球年"
        ]
      }
    ]
  },
  {
    "id": "pluto",
    "name": "冥王星",
    "en": "PLUTO",
    "kind": "dwarf",
    "type": "矮行星 · 类冥天体",
    "radius": 0.3,
    "orbitRadius": 41.2,
    "orbitPeriod": 90560,
    "rotationPeriod": "6.39 天 · 逆行",
    "rotationSpeed": -0.035,
    "axialTilt": 122.53,
    "diameter": "2,377 km",
    "temperature": "约 −229 °C",
    "distanceFromSun": "平均 59.06 亿 km",
    "texture": null,
    "color": "#b79c83",
    "phase": 4.1,
    "description": "冥王星是柯伊伯带最具代表性的矮行星。氮冰平原、水冰山脉与心形的斯普尼克平原共同构成复杂地貌，它与冥卫一组成紧密的双天体系统。",
    "facts": [
      "1930 年被发现，2006 年归入矮行星",
      "一年约等于 248 个地球年",
      "与冥卫一相互潮汐锁定"
    ],
    "moons": [
      {
        "id": "charon",
        "name": "冥卫一",
        "en": "CHARON",
        "kind": "moon",
        "type": "天然卫星",
        "radius": 0.16,
        "orbitRadius": 0.92,
        "orbitPeriod": 6.387,
        "diameter": "1,212 km",
        "description": "冥卫一表面以水冰为主，整体呈中性灰；其北极区覆盖着由甲烷受紫外照射生成的托林，形成暗红色的“莫多尔斑”（Mordor Macula）。它相对于冥王星异常巨大，二者共同绕两者之间的质心运行并相互潮汐锁定。",
        "texture": null,
        "color": "#909094",
        "tint": 16777215,
        "temperature": "约 −220 °C",
        "discovered": "1978 · 詹姆斯·克里斯蒂",
        "inclination": -0.044791991685934236,
        "phase": 5.662759981992452,
        "facts": [
          "直径 1,212 km，约为冥王星的一半",
          "几何反照率约 0.38–0.41，水冰主导",
          "与冥王星相互潮汐锁定"
        ]
      }
    ]
  }
];

export const GALAXY_LANDMARKS = [
  {
    "id": "galaxy",
    "name": "银河系",
    "en": "MILKY WAY",
    "type": "SBbc 棒旋星系",
    "description": "我们所在的银河系是一座由千亿颗恒星、星云、尘埃与暗物质共同构成的岛屿。从外部俯瞰，明亮的旋臂围绕银心舒展，而太阳系正位于其中一条不起眼的支臂上。",
    "stats": [
      {
        "label": "可见直径",
        "value": "约 100,000 光年"
      },
      {
        "label": "恒星数量",
        "value": "1,000–4,000 亿"
      },
      {
        "label": "星系年龄",
        "value": "约 136 亿年"
      },
      {
        "label": "银心方向",
        "value": "人马座"
      }
    ],
    "facts": [
      "太阳系位于猎户座支臂",
      "绕银心一周约需 2.3 亿年",
      "与仙女座星系同属本星系群"
    ]
  },
  {
    "id": "core",
    "name": "银心",
    "en": "GALACTIC CENTER",
    "type": "银河系中心区域",
    "description": "银心方向聚集着大量老年恒星与高密度星团。可见光被星际尘埃遮挡，天文学家主要通过红外与射电观测这里；中心潜藏着超大质量黑洞人马座 A*。",
    "stats": [
      {
        "label": "中心天体",
        "value": "人马座 A*"
      },
      {
        "label": "距太阳系",
        "value": "约 26,000 光年"
      },
      {
        "label": "黑洞质量",
        "value": "约 430 万 M☉"
      },
      {
        "label": "所在星座",
        "value": "人马座"
      }
    ],
    "facts": [
      "2022 年发布首张人马座 A* 阴影照片",
      "附近恒星以极高速度运动",
      "中心星团密度远高于太阳系邻域"
    ]
  },
  {
    "id": "orion",
    "name": "猎户座支臂",
    "en": "ORION SPUR",
    "type": "银河系次级旋臂",
    "description": "猎户座支臂又称本地臂，介于人马臂与英仙臂之间。太阳系、猎户座大星云以及许多熟悉的亮星都位于这片区域，这里是我们在银河中的“本地社区”。",
    "stats": [
      {
        "label": "结构长度",
        "value": "约 20,000 光年"
      },
      {
        "label": "太阳系位置",
        "value": "支臂内侧边缘"
      },
      {
        "label": "距银心",
        "value": "约 26,000 光年"
      },
      {
        "label": "区域类型",
        "value": "恒星形成区"
      }
    ],
    "facts": [
      "包含太阳系与多个著名星云",
      "并非银河系最主要旋臂",
      "富含年轻的蓝色恒星与气体云"
    ]
  },
  {
    "id": "perseus",
    "name": "英仙座旋臂",
    "en": "PERSEUS ARM",
    "type": "银河系主旋臂",
    "description": "英仙座旋臂是银河系主要旋臂之一，从银心外侧延展至太阳系邻域之外。大量电离氢区、年轻星团和分子云沿旋臂分布，勾勒出银河的螺旋结构。",
    "stats": [
      {
        "label": "结构类型",
        "value": "主旋臂"
      },
      {
        "label": "距太阳系",
        "value": "约 6,400 光年"
      },
      {
        "label": "主要组成",
        "value": "恒星 / 气体 / 尘埃"
      },
      {
        "label": "观测波段",
        "value": "射电 / 红外 / 可见光"
      }
    ],
    "facts": [
      "旋臂位置主要由射电观测确认",
      "包含英仙座双星团",
      "旋臂是密度波而非固定星群"
    ]
  }
];

export const GALAXY_OBJECTS = [
  {
    "id": "m42",
    "name": "猎户座大星云",
    "en": "ORION NEBULA · M42",
    "type": "发射星云",
    "level": "object",
    "region": "orion",
    "model": "nebula",
    "color": "#e2a6d0",
    "size": 2.4,
    "pos": [
      20,
      1.05,
      11.6
    ],
    "description": "猎户座大星云是距离太阳系最近的大质量恒星形成区，被电离气体与尘埃照亮，中心是年轻的“四边形星团”。",
    "stats": [
      {
        "label": "距离",
        "value": "约 1,344 光年"
      },
      {
        "label": "直径",
        "value": "约 24 光年"
      },
      {
        "label": "类型",
        "value": "发射星云"
      },
      {
        "label": "所在",
        "value": "猎户座"
      }
    ],
    "facts": [
      "梅西耶编号 M42",
      "中心为四边形星团",
      "是肉眼可见的恒星摇篮"
    ]
  },
  {
    "id": "pleiades",
    "name": "昴星团",
    "en": "PLEIADES · M45",
    "type": "疏散星团",
    "level": "object",
    "region": "orion",
    "model": "cluster",
    "color": "#a9c9ff",
    "size": 1.9,
    "pos": [
      24.7,
      0.86,
      15.5
    ],
    "description": "昴星团由数百颗年轻的蓝白色恒星组成，年龄仅约一亿年，周围仍环绕着淡淡的反射星云。",
    "stats": [
      {
        "label": "距离",
        "value": "约 444 光年"
      },
      {
        "label": "年龄",
        "value": "约 1 亿年"
      },
      {
        "label": "成员",
        "value": "数千颗恒星"
      },
      {
        "label": "类型",
        "value": "疏散星团"
      }
    ],
    "facts": [
      "又称七姊妹星团",
      "梅西耶编号 M45",
      "蓝白色 B 型星为主"
    ]
  },
  {
    "id": "crab",
    "name": "蟹状星云",
    "en": "CRAB NEBULA · M1",
    "type": "超新星遗迹",
    "level": "object",
    "region": "perseus",
    "model": "nebula",
    "color": "#f0a468",
    "size": 2,
    "pos": [
      -26.7,
      0.92,
      -15.1
    ],
    "description": "蟹状星云是 1054 年超新星的遗迹，丝状气体仍在高速膨胀，中心留有一颗每秒自转约 30 次的脉冲星。",
    "stats": [
      {
        "label": "距离",
        "value": "约 6,500 光年"
      },
      {
        "label": "直径",
        "value": "约 11 光年"
      },
      {
        "label": "类型",
        "value": "超新星遗迹"
      },
      {
        "label": "中心",
        "value": "蟹状星云脉冲星"
      }
    ],
    "facts": [
      "梅西耶编号 M1",
      "1054 年超新星爆发记录",
      "中心存在快速自转脉冲星"
    ]
  },
  {
    "id": "carina",
    "name": "船底座大星云",
    "en": "CARINA NEBULA",
    "type": "发射星云",
    "level": "object",
    "region": "perseus",
    "model": "nebula",
    "color": "#f2b06a",
    "size": 2.7,
    "pos": [
      -31.6,
      1,
      -19
    ],
    "description": "船底座大星云是银河系中最大、最明亮的恒星形成区之一，包含不稳定的超巨星海山二（Eta Carinae）。",
    "stats": [
      {
        "label": "距离",
        "value": "约 7,500 光年"
      },
      {
        "label": "直径",
        "value": "约 460 光年"
      },
      {
        "label": "类型",
        "value": "发射星云"
      },
      {
        "label": "所在",
        "value": "船底座"
      }
    ],
    "facts": [
      "NGC 3372",
      "包含海山二等活跃超巨星",
      "孕育大量年轻恒星"
    ]
  },
  {
    "id": "stephenson",
    "name": "史蒂文森 2-18",
    "en": "STEPHENSON 2-18",
    "type": "红特超巨星 · 已知最大恒星",
    "level": "object",
    "region": "orion",
    "model": "star",
    "color": "#ff6b47",
    "size": 1.7,
    "pos": [
      13.8,
      1.4,
      7.4
    ],
    "description": "史蒂文森 2-18 是目前已知半径最大的恒星之一，若置于太阳位置，其表面将远超木星轨道。",
    "stats": [
      {
        "label": "半径",
        "value": "约 2,150 R☉"
      },
      {
        "label": "距离",
        "value": "约 1.9 万光年"
      },
      {
        "label": "类型",
        "value": "红特超巨星"
      },
      {
        "label": "所在",
        "value": "盾牌座"
      }
    ],
    "facts": [
      "已知最大恒星候选",
      "光度达太阳数十万倍",
      "处于演化晚期"
    ]
  },
  {
    "id": "hd140283",
    "name": "玛土撒拉星",
    "en": "HD 140283",
    "type": "贫金属老年恒星 · 已知最古老",
    "level": "object",
    "region": "core",
    "model": "star",
    "color": "#ffe0a8",
    "size": 1.4,
    "pos": [
      2.9,
      0.95,
      2
    ],
    "description": "HD 140283 是一颗贫金属的老年恒星，观测给出的年龄接近宇宙年龄，因此被称为“玛土撒拉星”。",
    "stats": [
      {
        "label": "年龄",
        "value": "约 136 亿年"
      },
      {
        "label": "距离",
        "value": "约 190 光年"
      },
      {
        "label": "类型",
        "value": "贫金属次巨星"
      },
      {
        "label": "所在",
        "value": "天秤座"
      }
    ],
    "facts": [
      "已知最古老恒星之一",
      "金属丰度极低",
      "年龄接近宇宙年龄"
    ]
  },
  {
    "id": "proxima",
    "name": "比邻星",
    "en": "PROXIMA CENTAURI",
    "type": "红矮星 · 距太阳最近恒星",
    "level": "object",
    "region": "orion",
    "model": "star",
    "color": "#ff9560",
    "size": 0.9,
    "pos": [
      26.6,
      0.72,
      17.1
    ],
    "description": "比邻星是距离太阳最近的恒星，一颗暗淡的红矮星，其宜居带内已发现类地行星比邻星 b。",
    "stats": [
      {
        "label": "距离",
        "value": "4.24 光年"
      },
      {
        "label": "类型",
        "value": "红矮星（M5.5V）"
      },
      {
        "label": "质量",
        "value": "约 0.12 M☉"
      },
      {
        "label": "所在",
        "value": "半人马座"
      }
    ],
    "facts": [
      "距太阳最近的恒星",
      "拥有行星比邻星 b",
      "半人马座 α 三星系统成员"
    ]
  },
  {
    "id": "sirius",
    "name": "天狼星",
    "en": "SIRIUS",
    "type": "双星 · 夜空最亮恒星",
    "level": "object",
    "region": "orion",
    "model": "star",
    "color": "#cfe2ff",
    "size": 1.2,
    "pos": [
      23.1,
      0.95,
      16.2
    ],
    "description": "天狼星是夜空中最亮的恒星，由一颗蓝白色主序星与一颗白矮星伴星组成，距太阳系约 8.6 光年。",
    "stats": [
      {
        "label": "距离",
        "value": "8.6 光年"
      },
      {
        "label": "视星等",
        "value": "−1.46（全天最亮）"
      },
      {
        "label": "类型",
        "value": "A1V 主序星 + 白矮星"
      },
      {
        "label": "所在",
        "value": "大犬座"
      }
    ],
    "facts": [
      "夜空中最亮的恒星",
      "天狼星 B 为白矮星",
      "大犬座 α"
    ]
  },
  {
    "id": "betelgeuse",
    "name": "参宿四",
    "en": "BETELGEUSE",
    "type": "红超巨星",
    "level": "object",
    "region": "orion",
    "model": "star",
    "color": "#ff7a4d",
    "size": 2.8,
    "pos": [8.0, 1.4, 17.0],
    "description": "参宿四是猎户座肩部的一颗红超巨星，半径可达太阳的数百倍。它已进入演化晚期，未来会以超新星爆发结束一生。",
    "stats": [
      { "label": "距离", "value": "约 548 光年" },
      { "label": "半径", "value": "约 764 R☉" },
      { "label": "类型", "value": "红超巨星（M1–2）" },
      { "label": "所在", "value": "猎户座" }
    ],
    "facts": ["猎户座 α", "半规则变星", "未来超新星候选"]
  },
  {
    "id": "rigel",
    "name": "参宿七",
    "en": "RIGEL",
    "type": "蓝超巨星",
    "level": "object",
    "region": "orion",
    "model": "star",
    "color": "#b9d2ff",
    "size": 2.1,
    "pos": [26.0, 0.9, 9.5],
    "description": "参宿七是猎户座最亮的蓝超巨星，光度约为太阳的十万倍，表面温度接近 1.2 万开尔文，呈炽烈的蓝白色。",
    "stats": [
      { "label": "距离", "value": "约 860 光年" },
      { "label": "半径", "value": "约 79 R☉" },
      { "label": "光度", "value": "约 12 万 L☉" },
      { "label": "所在", "value": "猎户座" }
    ],
    "facts": ["猎户座 β", "蓝超巨星", "猎户座最亮星"]
  },
  {
    "id": "vega",
    "name": "织女星",
    "en": "VEGA",
    "type": "蓝白色主序星",
    "level": "object",
    "region": "orion",
    "model": "star",
    "color": "#dfe9ff",
    "size": 1.7,
    "pos": [28.5, 1.3, 6.2],
    "description": "织女星是天琴座最亮的恒星，也是一颗年轻、快速自转的蓝白色主序星，曾长期被用作天文测光的亮度标准。",
    "stats": [
      { "label": "距离", "value": "25.04 光年" },
      { "label": "视星等", "value": "0.03" },
      { "label": "类型", "value": "A0V 主序星" },
      { "label": "所在", "value": "天琴座" }
    ],
    "facts": ["织女一", "曾为测光标准星", "自转极快呈扁球"]
  },
  {
    "id": "polaris",
    "name": "北极星",
    "en": "POLARIS",
    "type": "黄白色超巨星 · 造父变星",
    "level": "object",
    "region": "orion",
    "model": "star",
    "color": "#fff2cf",
    "size": 2.0,
    "pos": [2.5, 1.8, 11.0],
    "description": "北极星位于北天极附近，是著名的黄白色超巨星与造父变星。由于岁差，它并非永远的“北极星”。",
    "stats": [
      { "label": "距离", "value": "约 433 光年" },
      { "label": "类型", "value": "F7Ib 超巨星" },
      { "label": "视星等", "value": "1.98" },
      { "label": "所在", "value": "小熊座" }
    ],
    "facts": ["小熊座 α", "当前北极星", "造父变星三合星系统"]
  },
  {
    "id": "antares",
    "name": "心宿二",
    "en": "ANTARES",
    "type": "红超巨星",
    "level": "object",
    "region": "perseus",
    "model": "star",
    "color": "#ff6a4a",
    "size": 2.5,
    "pos": [-21, 0.85, 11.5],
    "description": "心宿二是天蝎座最亮的红超巨星，因颜色赤红而被古人称为“大火”，其半径约为太阳的数百倍。",
    "stats": [
      { "label": "距离", "value": "约 550 光年" },
      { "label": "半径", "value": "约 680 R☉" },
      { "label": "类型", "value": "红超巨星（M1.5Iab）" },
      { "label": "所在", "value": "天蝎座" }
    ],
    "facts": ["天蝎座 α", "古称大火", "红超巨星"]
  },
  {
    "id": "aldebaran",
    "name": "毕宿五",
    "en": "ALDEBARAN",
    "type": "橙色巨星",
    "level": "object",
    "region": "orion",
    "model": "star",
    "color": "#ffb27a",
    "size": 1.9,
    "pos": [14, 0.95, 13.8],
    "description": "毕宿五是金牛座最亮的橙色巨星，也是金牛座“V”形星团的“眼睛”，距离太阳系约 65 光年。",
    "stats": [
      { "label": "距离", "value": "65 光年" },
      { "label": "类型", "value": "K5III 巨星" },
      { "label": "视星等", "value": "0.86" },
      { "label": "所在", "value": "金牛座" }
    ],
    "facts": ["金牛座 α", "金牛之眼", "橙色巨星"]
  },
  {
    "id": "deneb",
    "name": "天津四",
    "en": "DENEB",
    "type": "蓝白超巨星",
    "level": "object",
    "region": "orion",
    "model": "star",
    "color": "#eaf1ff",
    "size": 2.2,
    "pos": [30.5, 1.35, 17.5],
    "description": "天津四是天鹅座最亮的蓝白超巨星，也是“夏季大三角”之一。它极其遥远，却是全天空最明亮的恒星之一。",
    "stats": [
      { "label": "距离", "value": "约 2,615 光年" },
      { "label": "光度", "value": "约 19 万 L☉" },
      { "label": "类型", "value": "A2Ia 超巨星" },
      { "label": "所在", "value": "天鹅座" }
    ],
    "facts": ["天鹅座 α", "夏季大三角之一", "极亮蓝白超巨星"]
  },
  {
    "id": "lmc",
    "name": "大麦哲伦云",
    "en": "LARGE MAGELLANIC CLOUD",
    "type": "棒旋矮星系 · 银河系卫星",
    "level": "object",
    "region": "perseus",
    "model": "cluster",
    "color": "#cdd9ff",
    "size": 3.2,
    "pos": [34, -0.35, 20.5],
    "description": "大麦哲伦云是银河系最大的卫星星系，南天肉眼可见。它蕴含活跃的恒星形成区，其中的蜘蛛星云是本地最剧烈的恒星摇篮之一。",
    "stats": [
      { "label": "距离", "value": "约 16.3 万光年" },
      { "label": "直径", "value": "约 1.4 万光年" },
      { "label": "类型", "value": "棒旋矮星系" },
      { "label": "所在", "value": "剑鱼座 / 山案座" }
    ],
    "facts": ["银河系最大卫星星系", "含蜘蛛星云", "南天肉眼可见"]
  },
  {
    "id": "smc",
    "name": "小麦哲伦云",
    "en": "SMALL MAGELLANIC CLOUD",
    "type": "不规则矮星系 · 银河系卫星",
    "level": "object",
    "region": "perseus",
    "model": "cluster",
    "color": "#dbe4ff",
    "size": 2.6,
    "pos": [37.5, -0.45, 15],
    "description": "小麦哲伦云是银河系的又一个卫星星系，形态不规则，与银河系及大麦哲伦云之间存在气体桥，正在被潮汐拉扯。",
    "stats": [
      { "label": "距离", "value": "约 20 万光年" },
      { "label": "直径", "value": "约 7 千光年" },
      { "label": "类型", "value": "矮不规则星系" },
      { "label": "所在", "value": "杜鹃座" }
    ],
    "facts": ["银河系卫星星系", "与大麦哲伦云有气体桥", "受潮汐扰动"]
  }
];

export const ALL_BODIES = SOLAR_BODIES.flatMap((body) => [
  body,
  ...(body.moons || []).map((satellite) => ({ ...satellite, parentId: body.id, parentName: body.name })),
]);

export const BODY_MAP = new Map(ALL_BODIES.map((body) => [body.id, body]));
export const LANDMARK_MAP = new Map([...GALAXY_LANDMARKS, ...GALAXY_OBJECTS].map((item) => [item.id, item]));
export const MAJOR_MOON_COUNT = SOLAR_BODIES.reduce((sum, body) => sum + (body.moons?.length || 0), 0);
