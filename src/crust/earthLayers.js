import { getInteriorLayers } from '../interiors.js';

export const EARTH_RADIUS_KM = 6371;

export const EARTH_CRUST_LAYERS = [
  {
    key: 'inner-core', name: '地球内核', en: 'INNER CORE', ratio: 0.1917, innerRatio: 0,
    color: '#FFF6D6', colorEnd: '#FFE3A3', edge: '#FFF0B8',
    depthRange: '0–1,221 km', state: '固态', temperature: '约 5,200 °C',
    composition: '铁镍合金，含少量硫、氧等轻元素',
    description: '地球内核温度接近太阳表面，却在约 330–360 GPa 的极端压力下保持固态。液态外核中的铁不断在内核边界结晶，缓慢为内核增加质量，也为地磁发电机提供能量。',
    facts: ['半径约 1,221 km', '地震波显示内核具有各向异性', '内核增长与地磁场长期演化有关'],
  },
  {
    key: 'outer-core', name: '地球外核', en: 'OUTER CORE', ratio: 0.5462, innerRatio: 0.1917,
    color: '#FFDE9C', colorEnd: '#FFBC63', edge: '#FFC66C',
    depthRange: '1,221–3,480 km', state: '液态金属', temperature: '约 4,000–5,500 °C',
    composition: '液态铁镍，含硫、氧、硅等轻元素',
    description: '外核是包裹内核的液态金属层。导电液体的自转、热对流与成分对流共同形成地磁发电机，维持保护地球生命的全球磁场。横波无法穿过液态外核，这也是人类认识地球内部的重要证据。',
    facts: ['厚度约 2,259 km', '地球主磁场主要起源于外核', '核幔边界存在复杂热化学结构'],
  },
  {
    key: 'lower-mantle', name: '下地幔', en: 'LOWER MANTLE', ratio: 0.8963, innerRatio: 0.5462,
    color: '#FFA662', colorEnd: '#EF784C', edge: '#F47A4C',
    depthRange: '660–2,891 km', state: '高压固态、可塑性流动', temperature: '约 2,000–3,700 °C',
    composition: '布里奇曼石、铁方镁石、CaSiO₃钙钛矿',
    description: '下地幔占地球体积的一半以上。高压让矿物进入地壳中不存在的晶体结构；在漫长地质时间尺度上，这些岩石仍会以每年厘米级的速度塑性流动，参与全球地幔对流。',
    facts: ['地球体积最大的结构层', '660 km 附近存在全球性地幔不连续面', '核幔边界上方有大型低速省'],
  },
  {
    key: 'upper-mantle', name: '上地幔', en: 'UPPER MANTLE', ratio: 0.9945, innerRatio: 0.8963,
    color: '#DA6248', colorEnd: '#A93A31', edge: '#C34835',
    depthRange: '约 35–660 km', state: '固态、局部软流圈', temperature: '约 500–2,000 °C',
    composition: '橄榄石、辉石、石榴子石',
    description: '上地幔包含刚性岩石圈下部与较易流动的软流圈。软流圈并非全球岩浆海洋，而是接近熔点、可以缓慢变形的热固态岩石，为板块运动提供最重要的深部条件。',
    facts: ['软流圈支撑岩石圈板块运动', '地幔柱上升可形成热点火山', '主要证据来自地震波与地幔包体'],
  },
  {
    key: 'crust', name: '地壳', en: 'CRUST', ratio: 1, innerRatio: 0.9945,
    color: '#C79070', colorEnd: '#6E5145', edge: '#7A594A',
    depthRange: '0–约 35 km（大陆可达 70 km）', state: '固态薄壳', temperature: '表面平均约 15 °C',
    composition: '大陆硅铝质岩石、海洋玄武岩',
    description: '地壳是人类直接生活的最外层。大陆地壳较厚且富含硅铝，海洋地壳较薄、多为玄武岩；它与最上部地幔共同构成刚性岩石圈。真实地壳只占地球半径的约 0.1%–1.1%，交互模型采用加粗的可点击外缘，并在数据中保留真实厚度。',
    facts: ['海洋地壳通常厚 5–10 km', '大陆地壳通常厚 30–50 km', '剖面外缘厚度经过视觉夸张以保证可点击'],
  },
];

export function getLayersForBody(body) {
  if (!body) return [];

  if (body.id === 'earth') return EARTH_CRUST_LAYERS.map((layer, index) => ({
    ...layer,
    id: `${body.id}-${layer.key}`,
    index,
    stats: [
      { label: '深度范围', value: layer.depthRange },
      { label: '主要组成', value: layer.composition },
      { label: '物态', value: layer.state },
      { label: '温度参考', value: layer.temperature },
    ],
  }));

  return getInteriorLayers(body).map((layer) => ({
    ...layer,
    colorEnd: layer.color,
    edge: layer.color,
    depthRange: layer.stats?.[0]?.value || '—',
    state: layer.state,
    temperature: layer.temperature,
    composition: layer.composition,
    description: layer.description,
    facts: layer.facts || [],
    stats: layer.stats,
  }));
}
