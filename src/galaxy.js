import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { createGlowTexture } from './threeUtils.js';
import { GALAXY_OBJECTS } from './data.js';

const randomNormal = () => {
  const u = Math.max(Math.random(), 0.00001);
  const v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

function makeStarMaterial(opacity = 1, scale = 210) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uOpacity: { value: opacity },
      uScale: { value: scale },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uScale;
      void main() {
        vColor = color;
        float radialWave = sin(uTime * 0.85 - length(position.xz) * 0.24 + aPhase * 2.0);
        vAlpha = (0.76 + sin(uTime * (0.7 + aPhase * 0.15) + aPhase * 6.2831) * 0.24) * (0.9 + radialWave * 0.1);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio * (uScale / max(1.0, -mvPosition.z)), 0.7, 22.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uOpacity;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 5.0);
        float halo = pow(max(0.0, 1.0 - d), 2.4) * 0.5;
        float alpha = (core + halo) * vAlpha * uOpacity;
        gl_FragColor = vec4(vColor * (0.9 + core * 0.65), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
  });
}

function pointsFromArrays(positions, colors, sizes, phases, material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
  return new THREE.Points(geometry, material);
}

export const GALAXY_POSITIONS = {
  galaxy: new THREE.Vector3(0, 0, 0),
  core: new THREE.Vector3(0, 0.4, 0),
  orion: new THREE.Vector3(22, 0.4, 13),
  perseus: new THREE.Vector3(-29, 0.3, -17),
  solar: new THREE.Vector3(25, 0.55, 15),
};

export function createStarfield() {
  const positions = [];
  const colors = [];
  const sizes = [];
  const phases = [];
  const palette = [new THREE.Color('#ffffff'), new THREE.Color('#c4d8ff'), new THREE.Color('#ffe1be'), new THREE.Color('#a6b8e8')];

  for (let i = 0; i < 5200; i += 1) {
    const radius = 130 + Math.random() * 190;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions.push(radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.sin(theta));
    const color = palette[Math.floor(Math.random() * palette.length)].clone().multiplyScalar(0.45 + Math.random() * 0.7);
    colors.push(color.r, color.g, color.b);
    sizes.push(Math.random() < 0.025 ? 2.8 + Math.random() * 2 : 0.45 + Math.random() * 1.35);
    phases.push(Math.random());
  }

  const material = makeStarMaterial(0.9, 190);
  const points = pointsFromArrays(positions, colors, sizes, phases, material);
  points.name = ' distant-stars';
  return points;
}

export class Galaxy {
  constructor(onSolarSelect, onLandmarkSelect) {
    this.group = new THREE.Group();
    this.group.name = 'Milky Way';
    this.materials = [];
    this.markers = new Map();
    this.objects = [];
    this.activeRegion = null;
    this.overlayHidden = false;
    this.elapsed = 0;
    this.buildStars();
    this.buildDust();
    this.buildCore();
    this.buildMarkers(onSolarSelect, onLandmarkSelect);
    this.buildObjects(onLandmarkSelect);
  }

  buildStars() {
    const positions = [];
    const colors = [];
    const sizes = [];
    const phases = [];
    const warm = new THREE.Color('#ffd2a1');
    const white = new THREE.Color('#f4f0ff');
    const blue = new THREE.Color('#91b8ff');
    const violet = new THREE.Color('#c1a4ff');
    const pink = new THREE.Color('#f2a6c6');

    for (let i = 0; i < 56000; i += 1) {
      let x; let y; let z; let radius;
      if (i < 11000) {
        radius = Math.pow(Math.random(), 1.9) * 11;
        const theta = Math.random() * Math.PI * 2;
        x = Math.cos(theta) * radius * 1.25;
        z = Math.sin(theta) * radius * 0.8;
        y = randomNormal() * (1.45 - radius * 0.07);
      } else {
        radius = 3 + Math.pow(Math.random(), 0.67) * 52;
        const arm = i % 4;
        const angle = arm * Math.PI * 0.5 + radius * 0.185 + randomNormal() * (0.075 + radius * 0.0015);
        const spread = 0.45 + radius * 0.043;
        x = Math.cos(angle) * radius + randomNormal() * spread;
        z = Math.sin(angle) * radius + randomNormal() * spread;
        y = randomNormal() * (0.16 + (1 - radius / 60) * 0.38);
      }

      positions.push(x, y, z);
      let color;
      const mix = Math.random();
      if (radius < 9) color = warm.clone().lerp(white, mix * 0.55);
      else if (mix < 0.45) color = white.clone().lerp(blue, mix);
      else if (mix < 0.78) color = blue.clone().lerp(violet, (mix - 0.45) * 2.2);
      else if (mix < 0.9) color = warm.clone().lerp(white, mix);
      else color = pink.clone().lerp(white, Math.random() * 0.4);
      const dim = i < 11000 ? 0.58 : (radius < 14 ? 0.78 : 1);
      color.multiplyScalar((0.52 + Math.random() * 0.85) * dim);
      colors.push(color.r, color.g, color.b);
      sizes.push(Math.random() < 0.012 ? 2.8 + Math.random() * 2.8 : 0.35 + Math.random() * 1.25);
      phases.push(Math.random());
    }

    const material = makeStarMaterial(1, 235);
    const stars = pointsFromArrays(positions, colors, sizes, phases, material);
    this.materials.push(material);
    this.group.add(stars);
  }

  buildDust() {
    const positions = [];
    const colors = [];
    const sizes = [];
    const phases = [];
    const dustColors = [new THREE.Color('#644d85'), new THREE.Color('#35577e'), new THREE.Color('#9a617e')];
    for (let i = 0; i < 22000; i += 1) {
      const radius = 5 + Math.pow(Math.random(), 0.72) * 51;
      const arm = i % 4;
      const angle = arm * Math.PI * 0.5 + radius * 0.185 + 0.09 + randomNormal() * 0.09;
      const spread = 1.3 + radius * 0.06;
      positions.push(
        Math.cos(angle) * radius + randomNormal() * spread,
        randomNormal() * 0.24 - 0.16,
        Math.sin(angle) * radius + randomNormal() * spread,
      );
      const color = dustColors[i % dustColors.length].clone().multiplyScalar(0.25 + Math.random() * 0.32);
      colors.push(color.r, color.g, color.b);
      sizes.push(1.6 + Math.random() * 4.2);
      phases.push(Math.random());
    }
    const material = makeStarMaterial(0.24, 175);
    const dust = pointsFromArrays(positions, colors, sizes, phases, material);
    this.materials.push(material);
    this.group.add(dust);
    this.dust = dust;
  }

  buildCore() {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: createGlowTexture(), color: 0xffc58d, transparent: true, opacity: 0.24,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.scale.set(18, 18, 1);
    this.group.add(glow);
    this.coreGlow = glow;

    const ringGeometry = new THREE.RingGeometry(55.8, 55.86, 240);
    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x73809e, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    this.group.add(ring);
  }

  createMarker(id, title, subtitle, position, className, onClick) {
    const anchor = new THREE.Group();
    anchor.position.copy(position);
    const element = document.createElement('button');
    element.className = `space-marker ${className || ''}`;
    element.innerHTML = `<span class="marker-target"><i></i></span><span class="marker-copy"><b>${title}</b><small>${subtitle}</small></span>`;
    element.addEventListener('click', (event) => {
      event.stopPropagation();
      onClick();
    });
    const label = new CSS2DObject(element);
    label.userData.baseVisible = true;
    anchor.add(label);
    this.group.add(anchor);
    this.markers.set(id, anchor);
  }

  buildMarkers(onSolarSelect, onLandmarkSelect) {
    this.createMarker('solar', '太阳系', 'YOU ARE HERE', GALAXY_POSITIONS.solar, 'marker-solar', onSolarSelect);
    this.createMarker('core', '银心', 'SAGITTARIUS A*', GALAXY_POSITIONS.core, 'marker-core', () => onLandmarkSelect('core'));
    this.createMarker('orion', '猎户座支臂', 'ORION SPUR', GALAXY_POSITIONS.orion, 'marker-muted', () => onLandmarkSelect('orion'));
    this.createMarker('perseus', '英仙座旋臂', 'PERSEUS ARM', GALAXY_POSITIONS.perseus, 'marker-muted', () => onLandmarkSelect('perseus'));
  }

  createObjectModel(obj) {
    const group = new THREE.Group();
    const color = new THREE.Color(obj.color);
    if (obj.model === 'cluster') {
      const positions = []; const colors = []; const sizes = []; const phases = [];
      const count = 300;
      for (let i = 0; i < count; i += 1) {
        const r = Math.pow(Math.random(), 0.6) * obj.size;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions.push(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
        const tint = color.clone().lerp(new THREE.Color('#ffffff'), Math.random() * 0.65);
        colors.push(tint.r, tint.g, tint.b);
        sizes.push(0.4 + Math.random() * 1.1);
        phases.push(Math.random());
      }
      const material = makeStarMaterial(1, 190);
      this.materials.push(material);
      group.add(pointsFromArrays(positions, colors, sizes, phases, material));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: createGlowTexture(), color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.setScalar(obj.size * 2.4);
      group.add(glow);
    } else if (obj.model === 'nebula') {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: createGlowTexture(), color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.setScalar(obj.size * 2.8);
      group.add(glow);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: createGlowTexture(), color: color.clone().offsetHSL(0.06, 0.05, 0.06), transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.scale.setScalar(obj.size * 4.2);
      halo.position.set(obj.size * 0.5, -obj.size * 0.35, -obj.size * 0.3);
      group.add(halo);
      const positions = []; const colors = []; const sizes = []; const phases = [];
      const count = 220;
      for (let i = 0; i < count; i += 1) {
        const r = Math.pow(Math.random(), 0.65) * obj.size;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions.push(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) * 0.75, r * Math.sin(phi) * Math.sin(theta));
        const tint = color.clone().offsetHSL((Math.random() - 0.5) * 0.08, 0.05, (Math.random() - 0.5) * 0.18);
        colors.push(tint.r, tint.g, tint.b);
        sizes.push(0.3 + Math.random() * 0.9);
        phases.push(Math.random());
      }
      const material = makeStarMaterial(0.9, 170);
      this.materials.push(material);
      group.add(pointsFromArrays(positions, colors, sizes, phases, material));
    } else {
      const core = new THREE.Mesh(new THREE.SphereGeometry(obj.size * 0.34, 24, 20), new THREE.MeshBasicMaterial({ color }));
      group.add(core);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: createGlowTexture(), color, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.setScalar(obj.size * 3.4);
      group.add(glow);
      const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: createGlowTexture(), color: color.clone().lerp(new THREE.Color('#ffffff'), 0.4), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
      ring.scale.setScalar(obj.size * 5.6);
      group.add(ring);
    }
    return group;
  }

  buildObjects(onSelect) {
    GALAXY_OBJECTS.forEach((obj) => {
      const anchor = new THREE.Group();
      anchor.position.set(obj.pos[0], obj.pos[1], obj.pos[2]);
      const model = this.createObjectModel(obj);
      anchor.add(model);
      const element = document.createElement('button');
      element.className = `space-marker marker-object marker-${obj.model}`;
      element.style.setProperty('--marker-color', obj.color);
      element.innerHTML = `<span class="marker-target"><i></i></span><span class="marker-copy"><b>${obj.name}</b><small>${obj.en}</small></span>`;
      element.addEventListener('click', (event) => { event.stopPropagation(); onSelect?.(obj.id); });
      const label = new CSS2DObject(element);
      label.position.set(0, obj.size * 0.9 + 0.5, 0);
      label.visible = false;
      label.userData.baseVisible = false;
      anchor.add(label);
      this.group.add(anchor);
      this.markers.set(obj.id, anchor);
      this.objects.push({ obj, anchor, model, label, element });
    });
  }

  setRegionFocus(region = null) {
    this.activeRegion = region || null;
    this.objects.forEach(({ obj, label, model }) => {
      const focused = this.activeRegion ? obj.region === this.activeRegion : false;
      label.userData.baseVisible = focused;
      label.visible = this.overlayHidden ? false : focused;
      model.scale.setScalar(focused ? 1.15 : 1);
    });
    if (this.dust && this.dust.material.uniforms?.uOpacity) {
      this.dust.material.uniforms.uOpacity.value = region ? 0.14 : 0.24;
    }
  }

  setOverlayVisible(visible) {
    this.overlayHidden = !visible;
    this.markers.forEach((anchor) => {
      anchor.children.forEach((child) => {
        if (child.isCSS2DObject) child.visible = visible && child.userData.baseVisible !== false;
      });
    });
  }

  update(delta) {
    this.elapsed += delta;
    this.group.rotation.y += delta * 0.0032;
    if (this.dust) this.dust.rotation.y += delta * 0.0011;
    this.materials.forEach((material) => { material.uniforms.uTime.value = this.elapsed; });
    if (this.coreGlow) {
      const base = this.activeRegion ? 8 : 18;
      const corePulse = base * (1 + Math.sin(this.elapsed * 0.72) * 0.055);
      this.coreGlow.scale.set(corePulse, corePulse, 1);
      this.coreGlow.material.opacity = (this.activeRegion ? 0.14 : 0.22) + Math.sin(this.elapsed * 0.5) * 0.026;
    }
    const solar = this.markers.get('solar');
    if (solar) {
      const pulse = 1 + Math.sin(this.elapsed * 1.8) * 0.04;
      solar.scale.setScalar(pulse);
    }
  }

  getPosition(id) {
    const marker = this.markers.get(id);
    if (!marker) return new THREE.Vector3();
    return marker.getWorldPosition(new THREE.Vector3());
  }
}
