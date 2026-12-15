import * as THREE from 'three';

export const TAU = Math.PI * 2;
const rad = THREE.MathUtils.degToRad;

const elements = (eccentricity, inclination, node, perihelion) => ({
  eccentricity,
  inclination: rad(inclination),
  node: rad(node),
  argument: rad(perihelion - node),
});

// J2000 轨道根数的视觉近似；半径与周期另行缩放，方向、偏心率和倾角保留。
export const PLANETARY_ELEMENTS = {
  mercury: elements(0.2056, 7.005, 48.331, 77.456),
  venus: elements(0.0068, 3.394, 76.680, 54.884),
  earth: elements(0.0167, 0.0, -11.260, 102.947),
  mars: elements(0.0934, 1.850, 49.558, 286.502),
  jupiter: elements(0.0489, 1.303, 100.464, 273.867),
  saturn: elements(0.0565, 2.485, 113.665, 339.392),
  uranus: elements(0.0463, 0.773, 74.006, 96.998),
  neptune: elements(0.0097, 1.770, 131.784, 273.187),
  pluto: elements(0.2488, 17.16, 110.299, 113.834),
};

const MOON_ELEMENTS = {
  moon: elements(0.0549, 5.145, 125.08, 318.15),
  phobos: elements(0.0151, 26.2, 42, 12),
  deimos: elements(0.0002, 27.0, 170, 80),
  io: elements(0.0041, 3.17, 20, 40),
  europa: elements(0.0094, 3.60, 125, 240),
  ganymede: elements(0.0013, 3.33, 210, 130),
  callisto: elements(0.0074, 3.32, 280, 20),
  amalthea: elements(0.0032, 3.50, 65, 190),
  mimas: elements(0.0196, 28.3, 40, 100),
  enceladus: elements(0.0047, 26.74, 120, 210),
  tethys: elements(0.0001, 26.9, 200, 20),
  dione: elements(0.0022, 26.76, 280, 130),
  rhea: elements(0.0013, 27.08, 330, 250),
  titan: elements(0.0288, 27.08, 30, 180),
  hyperion: elements(0.1042, 27.16, 170, 260),
  iapetus: elements(0.0286, 15.47, 260, 70),
  miranda: elements(0.0013, 101.9, 30, 90),
  ariel: elements(0.0012, 98.0, 90, 180),
  umbriel: elements(0.0039, 97.9, 150, 240),
  titania: elements(0.0011, 97.85, 210, 300),
  oberon: elements(0.0014, 97.83, 270, 30),
  triton: elements(0.000016, 156.865, 180, 270),
  proteus: elements(0.0005, 28.8, 230, 40),
  nereid: elements(0.7507, 7.23, 320, 180),
  charon: elements(0.0002, 112.8, 60, 140),
};

export function getOrbitalElements(data) {
  if (PLANETARY_ELEMENTS[data.id]) return PLANETARY_ELEMENTS[data.id];
  if (MOON_ELEMENTS[data.id]) return MOON_ELEMENTS[data.id];
  const seed = [...data.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return elements(0.01 + (seed % 7) * 0.003, 2 + (seed % 8), seed % 360, (seed * 3) % 360);
}

export function getVisualOrbitPeriod(data) {
  if (data.kind === 'moon') return Math.max(5.5, Math.sqrt(Math.abs(data.orbitPeriod)) * 5.2);
  return 4 + 15 * Math.pow(Math.abs(data.orbitPeriod) / 365.25, 0.28);
}

export function solveEccentricAnomaly(meanAnomaly, eccentricity) {
  const mean = Math.atan2(Math.sin(meanAnomaly), Math.cos(meanAnomaly));
  let eccentric = eccentricity < 0.6 ? mean : Math.PI * Math.sign(mean || 1);
  for (let i = 0; i < 6; i += 1) {
    eccentric -= (eccentric - eccentricity * Math.sin(eccentric) - mean) / (1 - eccentricity * Math.cos(eccentric));
  }
  return eccentric;
}

export function positionFromEccentricAnomaly(radius, eccentricAnomaly, orbit, target = new THREE.Vector3()) {
  const e = orbit.eccentricity;
  const planeX = radius * (Math.cos(eccentricAnomaly) - e);
  const planeZ = radius * Math.sqrt(1 - e * e) * Math.sin(eccentricAnomaly);
  const cosArgument = Math.cos(orbit.argument);
  const sinArgument = Math.sin(orbit.argument);
  const argumentX = planeX * cosArgument - planeZ * sinArgument;
  const argumentZ = planeX * sinArgument + planeZ * cosArgument;
  const inclinedZ = argumentZ * Math.cos(orbit.inclination);
  const y = argumentZ * Math.sin(orbit.inclination);
  const cosNode = Math.cos(orbit.node);
  const sinNode = Math.sin(orbit.node);
  return target.set(
    argumentX * cosNode - inclinedZ * sinNode,
    y,
    argumentX * sinNode + inclinedZ * cosNode,
  );
}

export function getOrbitalPosition(data, time, target = new THREE.Vector3()) {
  const orbit = getOrbitalElements(data);
  const period = getVisualOrbitPeriod(data);
  const meanAnomaly = data.phase + (time / period) * TAU;
  const eccentricAnomaly = solveEccentricAnomaly(meanAnomaly, orbit.eccentricity);
  return positionFromEccentricAnomaly(data.orbitRadius, eccentricAnomaly, orbit, target);
}

export function createOrbitPoints(data, segments = 256) {
  const orbit = getOrbitalElements(data);
  const points = [];
  for (let i = 0; i < segments; i += 1) {
    points.push(positionFromEccentricAnomaly(data.orbitRadius, (i / segments) * TAU, orbit));
  }
  return points;
}
