import * as THREE from 'three';
import { createGlowTexture } from './threeUtils.js';
import { positionFromEccentricAnomaly, solveEccentricAnomaly, TAU } from './orbital.js';

export class SolarEffects {
  constructor(parent) {
    this.group = new THREE.Group();
    this.group.name = 'Solar dynamic particles';
    parent.add(this.group);
    this.belts = [];
    this.comets = [];
    this.buildBelt(2900, 15.4, 17.3, 0.34, 0xb5a58e, 0.075);
    this.buildBelt(1700, 37.5, 48, 0.65, 0x7793a9, 0.065);
    this.buildComets();
  }

  buildBelt(count, inner, outer, inclinationRange, color, size) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const particles = [];
    const baseColor = new THREE.Color(color);
    for (let i = 0; i < count; i += 1) {
      const radius = inner + Math.random() * (outer - inner);
      const shade = 0.45 + Math.random() * 0.75;
      colors[i * 3] = baseColor.r * shade;
      colors[i * 3 + 1] = baseColor.g * shade;
      colors[i * 3 + 2] = baseColor.b * shade;
      particles.push({
        radius,
        phase: Math.random() * TAU,
        eccentricity: Math.random() * 0.055,
        inclination: (Math.random() - 0.5) * inclinationRange,
        node: Math.random() * TAU,
        speed: 0.065 * Math.pow(inner / radius, 1.5),
      });
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({
      map: createGlowTexture(), size, vertexColors: true, transparent: true, opacity: 0.58,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    this.group.add(points);
    this.belts.push({ points, particles });
  }

  buildComets() {
    const configs = [
      { radius: 22, eccentricity: 0.62, inclination: 24, node: 30, argument: 75, period: 27, phase: 0.4, color: 0xa7d8ff },
      { radius: 31, eccentricity: 0.7, inclination: -37, node: 150, argument: 210, period: 39, phase: 2.7, color: 0xc8edff },
      { radius: 38, eccentricity: 0.58, inclination: 54, node: 250, argument: 310, period: 52, phase: 4.5, color: 0xffdec2 },
    ];
    configs.forEach((config) => {
      const head = new THREE.Sprite(new THREE.SpriteMaterial({
        map: createGlowTexture(), color: config.color, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      head.scale.set(0.65, 0.65, 1);
      this.group.add(head);
      const trailPositions = new Float32Array(42 * 3);
      const trailGeometry = new THREE.BufferGeometry();
      trailGeometry.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      const trail = new THREE.Line(trailGeometry, new THREE.LineBasicMaterial({
        color: config.color, transparent: true, opacity: 0.28,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      this.group.add(trail);
      this.comets.push({
        ...config,
        inclination: THREE.MathUtils.degToRad(config.inclination),
        node: THREE.MathUtils.degToRad(config.node),
        argument: THREE.MathUtils.degToRad(config.argument),
        head, trail,
      });
    });
  }

  update(time) {
    this.belts.forEach(({ points, particles }) => {
      const positions = points.geometry.attributes.position;
      particles.forEach((particle, index) => {
        const angle = particle.phase + time * particle.speed;
        const radius = particle.radius * (1 - particle.eccentricity ** 2) / (1 + particle.eccentricity * Math.cos(angle));
        const flatX = Math.cos(angle) * radius;
        const flatZ = Math.sin(angle) * radius;
        const y = flatZ * Math.sin(particle.inclination);
        const inclinedZ = flatZ * Math.cos(particle.inclination);
        positions.setXYZ(index,
          flatX * Math.cos(particle.node) - inclinedZ * Math.sin(particle.node),
          y,
          flatX * Math.sin(particle.node) + inclinedZ * Math.cos(particle.node));
      });
      positions.needsUpdate = true;
    });

    this.comets.forEach((comet) => {
      const mean = comet.phase + time / comet.period * TAU;
      const eccentric = solveEccentricAnomaly(mean, comet.eccentricity);
      positionFromEccentricAnomaly(comet.radius, eccentric, comet, comet.head.position);
      const positions = comet.trail.geometry.attributes.position;
      for (let i = 0; i < positions.count; i += 1) {
        const trailEccentric = solveEccentricAnomaly(mean - i * 0.0085, comet.eccentricity);
        const point = positionFromEccentricAnomaly(comet.radius, trailEccentric, comet);
        positions.setXYZ(i, point.x, point.y, point.z);
      }
      positions.needsUpdate = true;
      const pulse = 0.58 + Math.sin(time * 2 + comet.phase) * 0.08;
      comet.head.scale.set(pulse, pulse, 1);
    });
  }
}
