import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { SOLAR_BODIES } from './data.js';
import { createAtmosphere, createGlowTexture } from './threeUtils.js';
import { createOrbitPoints, getOrbitalElements, getOrbitalPosition, getVisualOrbitPeriod } from './orbital.js';
import { SolarEffects } from './solarEffects.js';
import { InteriorModel } from './interiorModel.js';

function createOrbit(data, color = 0x647482, opacity = 0.2, segments = 256) {
  const geometry = new THREE.BufferGeometry().setFromPoints(createOrbitPoints(data, segments));
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  return new THREE.LineLoop(geometry, material);
}

function configureRingUV(geometry, innerRadius, outerRadius) {
  const positions = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < positions.count; i += 1) {
    const radius = Math.sqrt(positions.getX(i) ** 2 + positions.getY(i) ** 2);
    uv.setXY(i, (radius - innerRadius) / (outerRadius - innerRadius), 0.5);
  }
  uv.needsUpdate = true;
}

export class SolarSystem {
  constructor(textureRepository, onBodySelect) {
    this.textures = textureRepository;
    this.onBodySelect = onBodySelect;
    this.group = new THREE.Group();
    this.group.name = 'Solar System';
    this.group.visible = false;
    this.bodies = new Map();
    this.orbits = [];
    this.clickTargets = [];
    this.simulatedDays = 0;
    this.motionTime = 0;
    this.selectedId = null;
    this.showOrbits = true;
    this.showLabels = true;
    this.effects = null;
    this.interiorBodyId = null;
    this.interiorClickTargets = [];
  }

  async build() {
    await Promise.all(SOLAR_BODIES.map((data) => this.createBody(data, this.group)));
    this.effects = new SolarEffects(this.group);
    this.effects.update(0);
    this.updateVisibility();
    return this;
  }

  async createBody(data, parentGroup, parent = null) {
    const anchor = new THREE.Group();
    anchor.name = data.name;
    parentGroup.add(anchor);

    const axialGroup = new THREE.Group();
    axialGroup.rotation.z = THREE.MathUtils.degToRad(data.axialTilt || 0);
    anchor.add(axialGroup);

    const body = {
      data, anchor, axialGroup, mesh: null, label: null, parent,
      moons: [], clouds: null, ring: null, systemRadius: data.radius * 1.5,
    };
    this.bodies.set(data.id, body);

    const labelElement = document.createElement('button');
    labelElement.className = `body-label ${data.kind === 'moon' ? 'moon-label' : ''}`;
    labelElement.textContent = data.name;
    labelElement.setAttribute('aria-label', `查看${data.name}详情`);
    labelElement.addEventListener('click', (event) => {
      event.stopPropagation();
      this.onBodySelect(data.id);
    });
    const label = new CSS2DObject(labelElement);
    label.position.set(0, data.radius + (data.kind === 'moon' ? 0.17 : 0.32), 0);
    anchor.add(label);
    body.label = label;

    if (parent) {
      const orbit = createOrbit(data, 0x7b858c, 0.19, 192);
      parentGroup.add(orbit);
      this.orbits.push({ line: orbit, bodyId: data.id, parentId: parent.data.id, kind: 'moon' });
    } else if (data.orbitRadius > 0) {
      const orbit = createOrbit(data, 0x6a7786, data.kind === 'dwarf' ? 0.12 : 0.18);
      this.group.add(orbit);
      this.orbits.push({ line: orbit, bodyId: data.id, parentId: null, kind: 'planet' });
    }

    const style = ['jupiter', 'saturn', 'sun'].includes(data.id) ? 'gas' : ['uranus', 'neptune'].includes(data.id) ? 'ice' : 'rocky';
    const texture = await this.textures.load(data.texture, { color: data.color, style });
    const geometry = new THREE.SphereGeometry(data.radius, data.kind === 'moon' ? 32 : 64, data.kind === 'moon' ? 24 : 48);
    let material;

    if (data.kind === 'star') {
      material = new THREE.MeshBasicMaterial({ map: texture, color: 0xffe0b0 });
    } else if (data.id === 'earth') {
      const [normalMap, specularMap] = await Promise.all([
        this.textures.load('earth_normal_2048.jpg', { srgb: false }),
        this.textures.load('earth_specular_2048.jpg', { srgb: false }),
      ]);
      material = new THREE.MeshPhongMaterial({
        map: texture, normalMap, normalScale: new THREE.Vector2(0.75, 0.75),
        specularMap, specular: new THREE.Color(0x606060), shininess: 17,
      });
    } else {
      material = new THREE.MeshStandardMaterial({
        map: texture,
        color: data.id === 'pluto' ? 0xffead8 : data.id === 'charon' ? 0xffffff : (data.tint || 0xffffff),
        roughness: data.kind === 'moon' ? 0.94 : 0.84,
        metalness: 0,
        emissive: data.id === 'pluto' ? new THREE.Color(0xb58b70) : data.id === 'charon' ? new THREE.Color(0x9a9aa0) : new THREE.Color(0x000000),
        emissiveMap: data.id === 'pluto' ? texture : null,
        emissiveIntensity: data.id === 'pluto' ? 0.58 : data.id === 'charon' ? 0.5 : 0,
      });
    }

    // 水星、金星视觉上略偏亮，稍微压低一点亮度（幅度不大，保留原始质感）。
    if (data.id === 'mercury' || data.id === 'venus') {
      const dim = data.id === 'mercury' ? 0.85 : 0.88;
      material.color?.multiplyScalar(dim);
    }

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = data.en;
    mesh.userData.bodyId = data.id;
    mesh.rotation.y = data.phase || 0;
    axialGroup.add(mesh);
    body.mesh = mesh;
    this.clickTargets.push(mesh);

    if (data.kind === 'star') this.decorateSun(body);
    if (data.id === 'earth') await this.decorateEarth(body);
    if (data.id === 'venus') await this.decorateVenus(body);
    if (data.rings) await this.decorateRings(body);

    if (data.moons?.length) {
      body.moons = await Promise.all(data.moons.map((satellite) => this.createBody({ ...satellite, parentId: data.id, parentName: data.name }, anchor, body)));
      body.systemRadius = Math.max(body.systemRadius, data.rings?.outer || 0, ...data.moons.map((satellite) => satellite.orbitRadius * (1 + getOrbitalElements(satellite).eccentricity) + satellite.radius));
    }
    return body;
  }

  decorateSun(body) {
    const outerGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: createGlowTexture(), color: 0xff9d45, transparent: true, opacity: 0.62,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    outerGlow.scale.set(12, 12, 1);
    body.anchor.add(outerGlow);
    const innerGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: createGlowTexture(), color: 0xffd08a, transparent: true, opacity: 0.8,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    innerGlow.scale.set(6.5, 6.5, 1);
    body.anchor.add(innerGlow);
    body.innerGlow = innerGlow;
    const light = new THREE.PointLight(0xffead0, 340, 120, 2);
    body.anchor.add(light);
    body.glow = outerGlow;
  }

  async decorateEarth(body) {
    const { radius } = body.data;
    const [cloudTexture, nightTexture] = await Promise.all([
      this.textures.load('2k_earth_clouds.jpg', { srgb: false }),
      this.textures.load('2k_earth_nightmap.jpg', { color: '#18241f' }),
    ]);
    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.012, 64, 48),
      new THREE.MeshStandardMaterial({
        color: 0xffffff, alphaMap: cloudTexture, transparent: true, opacity: 0.67,
        depthWrite: false, alphaTest: 0.018, roughness: 1,
      }),
    );
    body.axialGroup.add(clouds);
    body.clouds = clouds;

    const nightMaterial = new THREE.ShaderMaterial({
      uniforms: { nightMap: { value: nightTexture } },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPosition;
        void main() {
          vUv = uv;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D nightMap;
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPosition;
        void main() {
          vec3 lightDirection = normalize(-vWorldPosition);
          float light = dot(normalize(vWorldNormal), lightDirection);
          float night = 1.0 - smoothstep(-0.18, 0.16, light);
          vec3 lights = texture2D(nightMap, vUv).rgb;
          float brightness = max(lights.r, max(lights.g, lights.b));
          gl_FragColor = vec4(lights * vec3(1.35, 1.15, 0.8) * night * 1.8, brightness * night);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const nightLights = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.004, 64, 48), nightMaterial);
    body.axialGroup.add(nightLights);
    body.nightLights = nightLights;
    body.atmosphere = createAtmosphere(radius, 0x579dff, 0.95);
    body.axialGroup.add(body.atmosphere);
  }

  async decorateVenus(body) {
    const texture = await this.textures.load('2k_venus_atmosphere.jpg', { color: '#c9a46a', style: 'gas' });
    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(body.data.radius * 1.018, 64, 48),
      new THREE.MeshStandardMaterial({ map: texture, color: 0xe8d09b, transparent: true, opacity: 0.76, roughness: 1, depthWrite: false }),
    );
    body.axialGroup.add(clouds);
    body.clouds = clouds;
    body.atmosphere = createAtmosphere(body.data.radius, 0xffc873, 0.32);
    body.axialGroup.add(body.atmosphere);
  }

  async decorateRings(body) {
    const { inner, outer, faint } = body.data.rings;
    const geometry = new THREE.RingGeometry(inner, outer, 192, 1);
    configureRingUV(geometry, inner, outer);
    let material;
    if (faint) {
      material = new THREE.MeshBasicMaterial({ color: 0xa9d7d4, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false });
    } else {
      const ringTexture = await this.textures.load('2k_saturn_ring_alpha.png', { color: '#b8a78b', srgb: true });
      material = new THREE.MeshBasicMaterial({
        map: ringTexture, color: 0xf1e4c8, transparent: true,
        opacity: 0.94, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.008,
      });
    }
    const ring = new THREE.Mesh(geometry, material);
    ring.rotation.x = -Math.PI / 2;
    ring.userData.bodyId = body.data.id;
    body.axialGroup.add(ring);
    body.ring = ring;
    this.clickTargets.push(ring);
  }

  setSelected(id) {
    this.selectedId = id;
    this.updateVisibility();
  }

  setOrbitsVisible(visible) {
    this.showOrbits = visible;
    this.updateVisibility();
  }

  setLabelsVisible(visible) {
    this.showLabels = visible;
    this.updateVisibility();
  }

  restoreBodyAppearance(body) {
    if (!body) return;
    ['mesh', 'clouds', 'nightLights', 'atmosphere', 'ring', 'glow', 'innerGlow'].forEach((key) => {
      if (body[key]) body[key].visible = true;
    });
    body.moons.forEach((satellite) => { satellite.anchor.visible = true; });
    if (body.interior) body.interior.setVisible(false);
  }

  setInterior(id = null) {
    if (this.interiorBodyId === id) return this.bodies.get(id)?.interior || null;
    this.restoreBodyAppearance(this.bodies.get(this.interiorBodyId));
    this.interiorBodyId = id;
    this.interiorClickTargets = [];
    const body = this.bodies.get(id);
    if (body) {
      if (!body.interior) body.interior = new InteriorModel(body);
      ['mesh', 'clouds', 'nightLights', 'atmosphere', 'ring', 'glow', 'innerGlow'].forEach((key) => {
        if (body[key]) body[key].visible = false;
      });
      body.moons.forEach((satellite) => { satellite.anchor.visible = false; });
      body.interior.setVisible(true);
      this.interiorClickTargets = body.interior.clickTargets;
    }
    this.updateVisibility();
    return body?.interior || null;
  }

  selectInteriorLayer(index) {
    const interior = this.bodies.get(this.interiorBodyId)?.interior;
    if (!interior || !interior.layers[index]) return null;
    interior.select(index);
    return interior.layers[index];
  }

  getInteriorLayers(id = this.interiorBodyId) {
    return this.bodies.get(id)?.interior?.layers || [];
  }

  updateVisibility() {
    if (this.interiorBodyId) {
      this.orbits.forEach((orbit) => { orbit.line.visible = false; });
      this.bodies.forEach((body, id) => { body.label.visible = this.showLabels && id === this.interiorBodyId; });
      return;
    }
    const selected = this.bodies.get(this.selectedId);
    const systemId = selected?.data.kind === 'moon' ? selected.data.parentId : this.selectedId;
    this.orbits.forEach((orbit) => {
      if (!this.showOrbits) {
        orbit.line.visible = false;
        return;
      }
      if (orbit.kind === 'moon') orbit.line.visible = orbit.parentId === systemId;
      else {
        orbit.line.visible = !this.selectedId || orbit.bodyId === this.selectedId;
        orbit.line.material.opacity = orbit.bodyId === this.selectedId ? 0.36 : 0.18;
      }
    });

    this.bodies.forEach((body, id) => {
      let visible = this.showLabels;
      if (visible && this.selectedId) {
        visible = id === this.selectedId || id === systemId || body.data.parentId === systemId;
      } else if (visible) {
        visible = body.data.kind !== 'moon';
      }
      body.label.visible = visible;
      body.label.element.classList.toggle('selected', id === this.selectedId);
    });
  }

  update(delta, speed = 1, paused = false) {
    if (!paused) this.motionTime += delta * Math.min(speed, 16);
    this.simulatedDays = this.motionTime * (365.25 / getVisualOrbitPeriod({ kind: 'planet', orbitPeriod: 365.25 }));

    this.bodies.forEach((body) => {
      const { data } = body;
      if (data.orbitRadius > 0) getOrbitalPosition(data, this.motionTime, body.anchor.position);
      if (!paused) {
        const rotationSpeed = data.rotationSpeed || (data.kind === 'moon' ? 0.045 : 0.07);
        body.mesh.rotation.y += delta * rotationSpeed * Math.min(speed, 4);
        if (body.nightLights) body.nightLights.rotation.y = body.mesh.rotation.y;
        if (body.clouds) body.clouds.rotation.y += delta * (data.id === 'venus' ? 0.055 : 0.018) * Math.min(speed, 4);
      }
    });
    this.effects?.update(this.motionTime);
    this.bodies.get(this.interiorBodyId)?.interior?.update(delta, this.motionTime);
    if (this.bodies.get('sun')?.glow) {
      const sun = this.bodies.get('sun');
      const pulse = 12 + Math.sin(this.motionTime * 0.7) * 0.5;
      sun.glow.scale.set(pulse, pulse, 1);
      sun.mesh.material.map.offset.x = (this.motionTime * 0.0025) % 1;
    }
  }

  getBody(id) {
    return this.bodies.get(id);
  }

  getPosition(id) {
    return this.bodies.get(id)?.anchor.getWorldPosition(new THREE.Vector3()) || new THREE.Vector3();
  }

  getFocusDistance(id) {
    const body = this.bodies.get(id);
    if (!body) return 20;
    const { data } = body;
    if (data.kind === 'star') return 8.5;
    if (data.kind === 'moon') return Math.max(0.8, data.radius * 5.6);
    return Math.max(data.radius * 5.2, body.systemRadius * 1.52 + data.radius * 0.8);
  }

  getInteriorFocusDistance(id) {
    const body = this.bodies.get(id);
    return body ? Math.max(0.9, body.data.radius * 4.6) : 4;
  }

  getInteriorClickTarget(intersects) {
    for (const hit of intersects) {
      const bodyId = hit.object.userData.interiorBodyId;
      const layerIndex = hit.object.userData.interiorLayerIndex;
      if (bodyId === this.interiorBodyId && Number.isInteger(layerIndex)) return { bodyId, layerIndex };
    }
    return null;
  }

  getClickTarget(intersects) {
    for (const hit of intersects) {
      const id = hit.object.userData.bodyId;
      if (id && this.bodies.has(id)) return id;
    }
    return null;
  }
}
