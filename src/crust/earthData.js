const DATA_URLS = {
  boundaries: '/data/tectonics/PB2002_boundaries.geojson',
  plates: '/data/tectonics/PB2002_plates.geojson',
  earthquakes: '/data/seismic/usgs_1975_2025_7335.geojson',
  manifest: '/data/data-manifest.json',
};

let cache = null;

export function loadCrustData() {
  if (cache) return cache;

  cache = Promise.all([
    fetch(DATA_URLS.boundaries).then((response) => {
      if (!response.ok) throw new Error(`PB2002 边界加载失败：${response.status}`);
      return response.json();
    }),
    fetch(DATA_URLS.plates).then((response) => {
      if (!response.ok) throw new Error(`PB2002 板块加载失败：${response.status}`);
      return response.json();
    }),
    fetch(DATA_URLS.earthquakes).then((response) => {
      if (!response.ok) throw new Error(`USGS 地震数据加载失败：${response.status}`);
      return response.json();
    }),
    fetch(DATA_URLS.manifest).then((response) => response.ok ? response.json() : null),
  ]).then(([boundaryGeo, plateGeo, quakeGeo, manifest]) => {
    const boundaries = boundaryGeo.features.map((feature) => ({
      id: feature.properties?.Name || 'PB2002',
      plateA: feature.properties?.PlateA || '',
      plateB: feature.properties?.PlateB || '',
      lines: feature.geometry?.type === 'LineString' ? [feature.geometry.coordinates] : (feature.geometry?.coordinates || []),
    }));

    const plates = plateGeo.features.map((feature) => ({
      code: feature.properties?.Code || '',
      name: feature.properties?.PlateName || '',
      polygons: feature.geometry?.type === 'Polygon' ? [feature.geometry.coordinates] : (feature.geometry?.coordinates || []),
    }));

    const earthquakes = quakeGeo.features.map((feature) => {
      const coords = feature.geometry?.coordinates || [];
      return {
        id: feature.properties?.code || '',
        lon: Number(coords[0]),
        lat: Number(coords[1]),
        depth: Math.max(-10, Number(coords[2]) || 0),
        mag: Number(feature.properties?.mag) || 0,
        time: Number(feature.properties?.time) || 0,
        place: feature.properties?.place || '',
      };
    }).filter((event) => Number.isFinite(event.lon) && Number.isFinite(event.lat));

    if (boundaries.length !== 241) throw new Error(`PB2002 边界数量异常：${boundaries.length}，预期 241`);
    if (earthquakes.length !== 7335) throw new Error(`USGS 地震数量异常：${earthquakes.length}，预期 7,335`);

    return {
      boundaries,
      plates,
      earthquakes,
      manifest,
      counts: {
        boundaries: boundaries.length,
        plates: plates.length,
        earthquakes: earthquakes.length,
        minMagnitude: manifest?.earthquakes?.minSelectedMagnitude ?? null,
        maxMagnitude: manifest?.earthquakes?.maxSelectedMagnitude ?? null,
      },
    };
  }).catch((error) => {
    cache = null;
    throw error;
  });

  return cache;
}

export function latLonToVector(latitude, longitude, radius = 1, target) {
  const latitudeRad = latitude * Math.PI / 180;
  const longitudePhi = (longitude + 180) * Math.PI / 180;
  const cosLatitude = Math.cos(latitudeRad);
  const x = -radius * cosLatitude * Math.cos(longitudePhi);
  const y = radius * Math.sin(latitudeRad);
  const z = radius * cosLatitude * Math.sin(longitudePhi);
  if (target) return target.set(x, y, z);
  return { x, y, z };
}

export function depthColor(depth) {
  if (depth < 70) return [1.0, 0.62, 0.27];
  if (depth < 300) return [0.95, 0.38, 0.20];
  return [0.67, 0.22, 0.35];
}
