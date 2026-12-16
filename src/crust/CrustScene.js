import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { createGlowTexture } from '../threeUtils.js';
import { depthColor, latLonToVector } from './earthData.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const EARTH_TEXTURE_BASE = '/textures/three-earth';

function makeGlowSprite(color, size = 2.6, opacity = 0.32) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: createGlowTexture(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sprite.scale.set(size, size, 1);
  return sprite;
}

function applySphericalUV(geometry) {
  const positions = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const radius = Math.max(0.000001, Math.hypot(x, y, z));
    const longitude = Math.atan2(-z, x);
    const latitude = Math.asin(THREE.MathUtils.clamp(y / radius, -1, 1));
    uv.setXY(i, (longitude / TAU + 0.5), latitude / Math.PI + 0.5);
  }
  uv.needsUpdate = true;
}

function createCutFaceGeometry(innerRadius, outerRadius, phi, segments = 96) {
  const positions = [];
  const indices = [];
  for (let i = 0; i <= segments; i += 1) {
    const theta = Math.PI * (i / segments);
    const horizontal = Math.sin(theta);
    const vertical = Math.cos(theta);
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);
    positions.push(
      -cosPhi * horizontal * outerRadius, vertical * outerRadius, sinPhi * horizontal * outerRadius,
      -cosPhi * horizontal * innerRadius, vertical * innerRadius, sinPhi * horizontal * innerRadius,
    );
    if (i < segments) {
      const index = i * 2;
      indices.push(index, index + 1, index + 2, index + 1, index + 3, index + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createAtmosphereMaterial(color = 0x70b9f4, intensity = 0.9) {
  return new THREE.ShaderMaterial({
    uniforms: { glowColor: { value: new THREE.Color(color) }, intensity: { value: intensity } },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 glowColor;
      uniform float intensity;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(-vView))), 2.6);
        gl_FragColor = vec4(glowColor, rim * intensity);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
  });
}

export class CrustScene {
  constructor(canvas, labelContainer, callbacks = {}) {
    this.canvas = canvas;
    this.labelContainer = labelContainer;
    this.callbacks = callbacks;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.01, 30);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.domElement.style.position = 'absolute';
    this.labelRenderer.domElement.style.inset = '0';
    this.labelRenderer.domElement.style.pointerEvents = 'none';
    this.labelContainer.appendChild(this.labelRenderer.domElement);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.rotateSpeed = 0.48;
    this.controls.zoomSpeed = 0.65;
    this.controls.minDistance = 1.45;
    this.controls.maxDistance = 8;
    this.controls.enablePan = true;
    this.controls.panSpeed = 0.35;
    this.controls.target.set(0, 0, 0);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb5c8d6, 1.35));
    const keyLight = new THREE.DirectionalLight(0xfff0d8, 3.2);
    keyLight.position.set(-3.5, 2.8, 4.2);
    this.scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x96c6ed, 1.15);
    fillLight.position.set(3.2, -1.4, -2.5);
    this.scene.add(fillLight);

    this.fullEarth = new THREE.Group();
    this.fullEarth.name = 'Full body';
    this.cutRoot = new THREE.Group();
    this.cutRoot.name = 'Rebuilt spherical cutaway';
    this.cutRoot.rotation.y = 135 * DEG;
    this.dataGroup = new THREE.Group();
    this.dataGroup.name = 'Plate and earthquake data';
    this.crossGroup = new THREE.Group();
    this.crossGroup.name = 'True earthquake cross section';
    this.gizmoGroup = new THREE.Group();
    this.gizmoGroup.name = 'Cut angle gizmo';
    this.scene.add(this.fullEarth, this.cutRoot, this.dataGroup, this.crossGroup, this.gizmoGroup);

    this.layerItems = [];
    this.layerLabels = [];
    this.plateLabels = [];
    this.body = null;
    this.layers = [];
    this.earthData = null;
    this.view = 'cutaway';
    this.azimuth = 38;
    this.opening = 90;
    this.spreadScale = 1;
    this.peel = 0;
    this.cutLid = null;
    this.lidReveal = 0;
    this.switches = { boundaries: true, earthquakes: true, depth: true, annotations: false };
    this.labelsVisible = false;
    this.quakePoints = null;
    this.quakeData = [];
    this.boundaryLine = null;
    this.crossQuakePoints = null;
    this.crossPlateLine = null;
    this.crossLabels = [];
    this.selectedLayer = -1;
    this.hoveredLayer = -1;
    this.cameraTween = null;
    this.lastTime = performance.now();
    this.clockTime = 0;
    this.textureLoader = new THREE.TextureLoader();
    this.textureCache = new Map();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.cutDrag = null;
    this.pointerStart = { x: 0, y: 0 };
    this.pointerDown = false;
    this.animationId = null;
    this.running = false;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement);
    this.bindPointer();
  }

  async loadTexture(path, srgb = true) {
    const key = `${path}:${srgb}`;
    if (!this.textureCache.has(key)) {
      this.textureCache.set(key, this.textureLoader.loadAsync(path).then((texture) => {
        if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        return texture;
      }));
    }
    return this.textureCache.get(key);
  }

  async setBody(body, layers) {
    this.body = body;
    this.layers = layers;
    this.selectedLayer = -1;
    this.hoveredLayer = -1;
    this.clearGroup(this.fullEarth);
    this.clearGroup(this.cutRoot);
    this.clearGroup(this.gizmoGroup);
    this.clearGroup(this.dataGroup);
    this.clearGroup(this.crossGroup);
    this.layerItems = [];
    this.layerLabels = [];
    this.plateLabels = [];
    this.quakePoints = null;
    this.boundaryLine = null;
    this.crossQuakePoints = null;
    this.earthData = null;
    if (body.id !== 'earth') {
      this.dataGroup.visible = false;
      this.crossGroup.visible = false;
    }

    let earthMaps = null;
    let bodyTexture = null;
    if (body.id === 'earth') {
      const [day, normal, specular, clouds, lights] = await Promise.all([
        this.loadTexture(`${EARTH_TEXTURE_BASE}/earth_atmos_2048.jpg`),
        this.loadTexture(`${EARTH_TEXTURE_BASE}/earth_normal_2048.jpg`, false),
        this.loadTexture(`${EARTH_TEXTURE_BASE}/earth_specular_2048.jpg`, false),
        this.loadTexture(`${EARTH_TEXTURE_BASE}/earth_clouds_1024.png`),
        this.loadTexture(`${EARTH_TEXTURE_BASE}/earth_lights_2048.png`),
      ]);
      earthMaps = { day, normal, specular, clouds, lights };
    } else if (body.texture) {
      bodyTexture = await this.loadTexture(`/textures/${body.texture}`).catch(() => null);
    }

    this.earthMaps = earthMaps;
    this.bodyTexture = bodyTexture;
    this.buildFullBody(earthMaps, bodyTexture);
    this.buildCutaway(earthMaps, bodyTexture);
    this.buildGizmo();
    this.setView('cutaway', true);
    this.applySwitchState();
  }

  buildFullBody(earthMaps, bodyTexture) {
    const isEarth = this.body.id === 'earth';
    const baseMaterial = isEarth
      ? new THREE.MeshPhongMaterial({
        map: earthMaps.day, normalMap: earthMaps.normal, normalScale: new THREE.Vector2(0.7, 0.7),
        specularMap: earthMaps.specular, specular: new THREE.Color(0x536577), shininess: 18,
        emissiveMap: earthMaps.lights, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.08,
      })
      : new THREE.MeshStandardMaterial({
        map: bodyTexture, color: this.body.tint || 0xffffff,
        roughness: this.body.kind === 'star' ? 1 : 0.82, metalness: 0,
        emissive: new THREE.Color(this.body.kind === 'star' ? 0xffb15c : 0x000000),
        emissiveIntensity: this.body.kind === 'star' ? 0.65 : 0,
      });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 96), baseMaterial);
    globe.rotation.y = -0.38;
    this.fullEarth.add(globe);

    if (isEarth) {
      const cloudMaterial = new THREE.MeshPhongMaterial({
        map: earthMaps.clouds, alphaMap: earthMaps.clouds, transparent: true, opacity: 0.62,
        depthWrite: false, specular: new THREE.Color(0x222222), shininess: 4,
      });
      const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.008, 128, 72), cloudMaterial);
      clouds.name = 'Earth clouds';
      globe.add(clouds);
      this.cloudMesh = clouds;
      const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(1.055, 96, 64), createAtmosphereMaterial(0x68b8f2, 0.85));
      this.fullEarth.add(atmosphere);
      this.fullEarth.add(makeGlowSprite(0x84c9ff, 3.4, 0.18));
    } else {
      this.fullEarth.add(makeGlowSprite(this.body.kind === 'star' ? 0xffbd6b : 0x8bc6ee, 2.7, 0.12));
    }
    this.fullEarth.rotation.z = this.body.id === 'earth' ? 23.44 * DEG : THREE.MathUtils.degToRad(this.body.axialTilt || 0);
  }

  createLayerSurfaceMaterial(layer, isSurface) {
    if (isSurface && this.body.id === 'earth' && this.earthMaps) {
      return new THREE.MeshPhongMaterial({
        map: this.earthMaps.day,
        normalMap: this.earthMaps.normal,
        normalScale: new THREE.Vector2(0.6, 0.6),
        specularMap: this.earthMaps.specular,
        specular: new THREE.Color(0x3c4b58), shininess: 14,
        emissiveMap: this.earthMaps.lights, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.08,
        side: THREE.DoubleSide,
      });
    }
    return new THREE.MeshStandardMaterial({
      map: isSurface ? this.bodyTexture : null,
      color: isSurface && this.bodyTexture ? 0xffffff : new THREE.Color(layer.color),
      roughness: 0.66,
      metalness: 0.03,
      emissive: new THREE.Color(layer.color),
      emissiveIntensity: this.body.kind === 'star' ? 0.45 : 0.14,
      side: THREE.DoubleSide,
    });
  }

  buildCutaway(earthMaps, bodyTexture) {
    this.cutRoot.rotation.y = this.azimuth * DEG;
    // 非地球天体采用“半剖切”：保留一半球体并留下一个完整的平面剖面，
    // 各圈层可沿剖面法线干净地逐层抽出（几何上绝不穿过外层实体）。
    // 地球保留原有楔形剖切，以便真实板块/震中数据贴合在完整半球表面上。
    const isHalf = this.isHalfCut();
    const opening = isHalf ? Math.PI : THREE.MathUtils.degToRad(THREE.MathUtils.clamp(this.opening, 18, 112));
    const phiStart = opening * 0.5;
    const phiLength = TAU - opening;

    this.layers.forEach((layer, index) => {
      const outerRadius = Math.max(0.005, layer.ratio);
      const innerRadius = Math.max(0, layer.innerRatio);
      const layerGroup = new THREE.Group();
      layerGroup.name = `${layer.name} shell`;
      layerGroup.userData.layerIndex = index;
      const materials = [];

      const outerGeometry = new THREE.SphereGeometry(outerRadius, 128, 64, phiStart, phiLength);
      applySphericalUV(outerGeometry);
      const outerMaterial = this.createLayerSurfaceMaterial(layer, index === this.layers.length - 1);
      const outerMesh = new THREE.Mesh(outerGeometry, outerMaterial);
      outerMesh.userData.layerIndex = index;
      layerGroup.add(outerMesh);
      materials.push(outerMaterial);

      if (innerRadius > 0.0001) {
        const innerMaterial = new THREE.MeshStandardMaterial({
          color: new THREE.Color(layer.colorEnd),
          roughness: 0.72,
          metalness: 0.02,
          emissive: new THREE.Color(layer.colorEnd),
          emissiveIntensity: this.body.kind === 'star' ? 0.38 : 0.1,
          side: THREE.DoubleSide,
        });
        const innerGeometry = new THREE.SphereGeometry(innerRadius, 128, 64, phiStart, phiLength);
        applySphericalUV(innerGeometry);
        const innerMesh = new THREE.Mesh(innerGeometry, innerMaterial);
        innerMesh.userData.layerIndex = index;
        layerGroup.add(innerMesh);
        materials.push(innerMaterial);
      }

      const faceColor = new THREE.Color(layer.edge);
      // 剖面统一使用受光材质 + 正常深度测试：转到球体背面时，
      // 剖面会被球体本身正确遮挡，不再“透出”到正面形成突出的剥离画面。
      const faceMaterialA = new THREE.MeshStandardMaterial({
        color: faceColor, side: THREE.DoubleSide, roughness: 0.9, metalness: 0.02,
        emissive: faceColor, emissiveIntensity: 0.05,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      });
      const faceMaterialB = faceMaterialA.clone();
      const faceGeometryA = createCutFaceGeometry(innerRadius, outerRadius, phiStart);
      const faceGeometryB = createCutFaceGeometry(innerRadius, outerRadius, -opening * 0.5);
      const faceA = new THREE.Mesh(faceGeometryA, faceMaterialA);
      const faceB = new THREE.Mesh(faceGeometryB, faceMaterialB);
      faceA.userData.layerIndex = index;
      faceB.userData.layerIndex = index;
      layerGroup.add(faceA, faceB);
      const edgeMaterial = new THREE.LineBasicMaterial({
        color: new THREE.Color(layer.edge).multiplyScalar(0.6),
        transparent: true, opacity: 0.8, depthWrite: false,
      });
      const edgeA = new THREE.LineSegments(new THREE.EdgesGeometry(faceGeometryA), edgeMaterial);
      const edgeB = new THREE.LineSegments(new THREE.EdgesGeometry(faceGeometryB), edgeMaterial.clone());
      edgeA.userData.layerIndex = index;
      edgeB.userData.layerIndex = index;
      layerGroup.add(edgeA, edgeB);
      materials.push(faceMaterialA, faceMaterialB);

      this.cutRoot.add(layerGroup);
      this.layerItems.push({ layer, group: layerGroup, materials, index });

      const labelElement = document.createElement('span');
      labelElement.className = 'cl-3d-label layer-3d-label';
      labelElement.textContent = layer.name;
      const label = new CSS2DObject(labelElement);
      label.position.set(-outerRadius * 0.75, outerRadius * 0.72, 0);
      label.visible = true;
      layerGroup.add(label);
      this.layerLabels.push({ label, element: labelElement, index });
    });
    // “切口盖片”：在缺口（楔形/半剖）位置补一块与外层地表同材质的曲面。
    // 入场时先盖住缺口呈现完整星球，再平滑揭开 → 形成“先出现一个切口”的过渡。
    const surfaceLayer = this.layers[this.layers.length - 1];
    if (surfaceLayer) {
      const surfaceRadius = Math.max(0.005, surfaceLayer.ratio);
      const lidMaterial = this.createLayerSurfaceMaterial(surfaceLayer, true);
      lidMaterial.transparent = true;
      lidMaterial.opacity = 1;
      const lidGeometry = new THREE.SphereGeometry(surfaceRadius, 96, 48, -opening * 0.5, opening);
      applySphericalUV(lidGeometry);
      const lid = new THREE.Mesh(lidGeometry, lidMaterial);
      lid.name = 'Cut lid';
      this.cutLid = lid;
      this.cutRoot.add(lid);
      this.setLidReveal(this.lidReveal || 0);
    } else {
      this.cutLid = null;
    }
    this.updatePeel();
    this.updateLayerHighlight();
  }

  isHalfCut() {
    return !!this.body && this.body.id !== 'earth';
  }

  clearCutaway() {
    this.clearGroup(this.cutRoot);
    this.layerItems = [];
    this.layerLabels = [];
    this.cutLid = null;
  }

  buildGizmo() {
    this.clearGroup(this.gizmoGroup);
    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x2f75b5, transparent: true, opacity: 0.48, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.33, 0.018, 8, 160), ringMaterial);
    ring.rotation.x = Math.PI / 2;
    ring.userData.cutRing = true;
    this.gizmoGroup.add(ring);
    this.cutRing = ring;

    const knobMaterial = new THREE.MeshBasicMaterial({ color: 0xf58a42 });
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.052, 20, 16), knobMaterial);
    knob.userData.cutRing = true;
    this.gizmoGroup.add(knob);
    this.cutKnob = knob;

    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xf58a42, transparent: true, opacity: 0.11, depthWrite: false }),
    );
    halo.userData.cutRing = true;
    this.gizmoGroup.add(halo);
    this.cutKnobHalo = halo;
    this.updateGizmo();
  }

  updateGizmo() {
    if (!this.cutKnob) return;
    const angle = (this.azimuth - 180) * DEG;
    const x = -Math.cos(this.azimuth * DEG) * 1.33;
    const z = Math.sin(this.azimuth * DEG) * 1.33;
    this.cutKnob.position.set(x, 0, z);
    this.cutKnobHalo.position.copy(this.cutKnob.position);
    this.cutKnobHalo.scale.setScalar(1 + Math.sin(this.clockTime * 2.5) * 0.12);
    this.cutKnob.rotation.y = angle;
  }

  async setEarthData(data) {
    this.earthData = data;
    this.clearGroup(this.dataGroup);
    this.plateLabels = [];
    this.quakePoints = null;
    this.boundaryLine = null;
    this.crossQuakePoints = null;
    this.buildPlateBoundaries();
    this.buildQuakes();
    this.buildPlateLabels();
    this.buildCrossSection();
    this.applySwitchState();
    this.applyViewVisibility();
    this.callbacks.onDataReady?.(data.counts);
  }

  buildPlateBoundaries() {
    const positions = [];
    this.earthData.boundaries.forEach((boundary) => {
      boundary.lines.forEach((line) => {
        for (let index = 1; index < line.length; index += 1) {
          const a = line[index - 1];
          const b = line[index];
          const va = latLonToVector(a[1], a[0], 1.011);
          const vb = latLonToVector(b[1], b[0], 1.011);
          positions.push(va.x, va.y, va.z, vb.x, vb.y, vb.z);
        }
      });
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const material = new THREE.LineBasicMaterial({ color: 0x0f4778, transparent: true, opacity: 0.88, depthWrite: false });
    this.boundaryLine = new THREE.LineSegments(geometry, material);
    this.boundaryLine.renderOrder = 3;
    this.dataGroup.add(this.boundaryLine);
  }

  createQuakeMaterial(normalBlending = false) {
    return new THREE.ShaderMaterial({
      uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) } },
      vertexShader: `
        attribute float aSize;
        varying vec3 vColor;
        uniform float uPixelRatio;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uPixelRatio * (260.0 / max(1.2, -mv.z)), 1.5, 13.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        void main() {
          vec2 p = gl_PointCoord - vec2(0.5);
          float d = length(p) * 2.0;
          if (d > 1.0) discard;
          float core = smoothstep(1.0, 0.18, d);
          float halo = smoothstep(1.0, 0.62, d) * 0.28;
          gl_FragColor = vec4(vColor + core * 0.22, (core + halo) * 0.85);
        }
      `,
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      blending: normalBlending ? THREE.NormalBlending : THREE.AdditiveBlending,
    });
  }

  buildQuakes() {
    this.quakeData = this.earthData.earthquakes;
    const count = this.quakeData.length;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    this.quakeData.forEach((event, index) => {
      const [r, g, b] = depthColor(event.depth);
      colors[index * 3] = r;
      colors[index * 3 + 1] = g;
      colors[index * 3 + 2] = b;
      sizes[index] = 0.038 + Math.min(0.065, (Math.max(0, event.mag - 5.8) / 3.3) * 0.065);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.quakePoints = new THREE.Points(geometry, this.createQuakeMaterial());
    this.quakePoints.renderOrder = 4;
    this.dataGroup.add(this.quakePoints);
    this.updateQuakePositions(this.view === 'section');
    this.updateQuakeColors();
  }

  updateQuakePositions(surfaceMode = false) {
    if (!this.quakePoints) return;
    const positions = this.quakePoints.geometry.attributes.position;
    this.quakeData.forEach((event, index) => {
      const depthRadius = surfaceMode ? 1.012 : 1.006 - (Math.min(700, event.depth) / 700) * 0.075;
      const vector = latLonToVector(event.lat, event.lon, depthRadius);
      positions.setXYZ(index, vector.x, vector.y, vector.z);
    });
    positions.needsUpdate = true;
  }

  updateQuakeColors() {
    if (!this.quakePoints) return;
    const colors = this.quakePoints.geometry.attributes.color;
    this.quakeData.forEach((event, index) => {
      const color = this.switches.depth ? depthColor(event.depth) : [0.18, 0.46, 0.71];
      colors.setXYZ(index, color[0], color[1], color[2]);
    });
    colors.needsUpdate = true;
  }

  buildPlateLabels() {
    this.earthData.plates.forEach((plate) => {
      const ring = plate.polygons?.[0]?.[0] || plate.polygons?.[0];
      if (!ring?.length) return;
      let vx = 0; let vy = 0; let vz = 0;
      ring.forEach((coordinate) => {
        const v = latLonToVector(coordinate[1], coordinate[0], 1);
        vx += v.x; vy += v.y; vz += v.z;
      });
      const length = Math.hypot(vx, vy, vz) || 1;
      const element = document.createElement('span');
      element.className = 'cl-3d-label plate-3d-label';
      element.textContent = plate.name;
      const label = new CSS2DObject(element);
      label.position.set(vx / length * 1.035, vy / length * 1.035, vz / length * 1.035);
      label.visible = this.labelsVisible && this.switches.annotations && this.view === 'plates';
      this.dataGroup.add(label);
      this.plateLabels.push({ label, element });
    });
  }

  buildCrossSection() {
    this.clearGroup(this.crossGroup);
    this.crossLabels = [];
    const meridian = 160;
    this.crossMeridian = meridian;
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.3),
      new THREE.MeshBasicMaterial({ color: 0xfbf7ef, transparent: true, opacity: 0.5, depthWrite: false }),
    );
    plane.position.set(0, -0.18, -0.06);
    this.crossGroup.add(plane);

    const sectionShape = new THREE.Shape();
    sectionShape.moveTo(-1, 0);
    sectionShape.absarc(0, 0, 1, Math.PI, TAU, false);
    sectionShape.lineTo(1, 0);
    sectionShape.lineTo(-1, 0);
    const sectionFill = new THREE.Mesh(
      new THREE.ShapeGeometry(sectionShape, 80),
      new THREE.MeshBasicMaterial({ color: 0xdcEEFB, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
    );
    sectionFill.position.z = -0.04;
    this.crossGroup.add(sectionFill);

    const surfacePoints = [new THREE.Vector3(-1, 0, 0), new THREE.Vector3(1, 0, 0)];
    const surfaceLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(surfacePoints),
      new THREE.LineBasicMaterial({ color: 0x1a4f82 }),
    );
    this.crossGroup.add(surfaceLine);

    const depthGeometry = [];
    [200, 400, 660].forEach((depth) => {
      const y = -(depth / 700) * 0.46;
      depthGeometry.push(new THREE.Vector3(-1, y, 0), new THREE.Vector3(1, y, 0));
      const label = this.makeCrossLabel(`${depth} km`, -1.08, y);
      this.crossGroup.add(label);
    });
    const grid = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(depthGeometry),
      new THREE.LineBasicMaterial({ color: 0x557d99, transparent: true, opacity: 0.24 }),
    );
    this.crossGroup.add(grid);
    const bottomLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1, -0.46, 0), new THREE.Vector3(1, -0.46, 0)]),
      new THREE.LineBasicMaterial({ color: 0x8fa8b6, transparent: true, opacity: 0.28 }),
    );
    this.crossGroup.add(bottomLine);
    this.crossGroup.add(this.makeCrossLabel('0 km · 地表', -1.08, 0.035));
    this.crossGroup.add(this.makeCrossLabel('深度 / DEPTH', -1.08, -0.23));
    this.crossGroup.add(this.makeCrossLabel('700 km', -1.08, -0.46));
    this.crossGroup.add(this.makeCrossLabel(`剖面经线 ${meridian}°E · 真实 USGS 震源`, 0, 0.22));
    this.crossGroup.add(this.makeCrossLabel('震源颜色：浅源 / 中源 / 深源', 0.2, -0.545));

    const surfaceQuakes = [];
    const colors = [];
    const sizes = [];
    const normal = new THREE.Vector3(Math.sin(meridian * DEG), 0, Math.cos(meridian * DEG));
    const along = new THREE.Vector3(Math.cos(meridian * DEG), 0, -Math.sin(meridian * DEG));
    this.earthData.earthquakes.forEach((event) => {
      const raw = latLonToVector(event.lat, event.lon, 1);
      const vector = new THREE.Vector3(raw.x, raw.y, raw.z);
      const distance = Math.abs(vector.dot(normal)) * 6371;
      if (distance > 650) return;
      const x = THREE.MathUtils.clamp(vector.dot(along) * 1.32, -1.18, 1.18);
      const y = -(Math.min(700, event.depth) / 700) * 0.46;
      surfaceQuakes.push(x, y, 0);
      const [r, g, b] = depthColor(event.depth);
      colors.push(r, g, b);
      sizes.push(0.075 + Math.min(0.12, event.mag / 9 * 0.12));
    });
    const crossGeometry = new THREE.BufferGeometry();
    crossGeometry.setAttribute('position', new THREE.Float32BufferAttribute(surfaceQuakes, 3));
    crossGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    crossGeometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
    this.crossQuakePoints = new THREE.Points(crossGeometry, this.createQuakeMaterial(true));
    this.crossQuakePoints.renderOrder = 4;
    this.crossGroup.add(this.crossQuakePoints);

    const boundaryTicks = [];
    this.earthData.boundaries.forEach((boundary) => {
      boundary.lines.forEach((line) => {
        line.forEach((coordinate) => {
          const lonDistance = Math.min(Math.abs(coordinate[0] - meridian), 360 - Math.abs(coordinate[0] - meridian));
          if (lonDistance > 0.65) return;
          const raw = latLonToVector(coordinate[1], coordinate[0], 1);
          const vector = new THREE.Vector3(raw.x, raw.y, raw.z);
          const x = THREE.MathUtils.clamp(vector.dot(along) * 1.32, -1.18, 1.18);
          boundaryTicks.push(x, 0, 0, x, 0.07, 0);
        });
      });
    });
    this.crossPlateLine = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(this.floatArrayToVectors(boundaryTicks)),
      new THREE.LineBasicMaterial({ color: 0xf58a42, transparent: true, opacity: 0.85 }),
    );
    this.crossGroup.add(this.crossPlateLine);
    this.crossGroup.visible = false;
  }

  floatArrayToVectors(array) {
    const result = [];
    for (let i = 0; i < array.length; i += 3) result.push(new THREE.Vector3(array[i], array[i + 1], array[i + 2]));
    return result;
  }

  makeCrossLabel(text, x, y) {
    const element = document.createElement('span');
    element.className = 'cl-3d-label cross-3d-label';
    element.textContent = text;
    const label = new CSS2DObject(element);
    label.position.set(x, y, 0.02);
    this.crossLabels.push({ label, element, x, y });
    return label;
  }

  // 控制台收起/展开时轻微推近或拉远，让 3D 视图铺满可用空间。
  zoomBy(factor = 1) {
    if (!this.camera || !this.controls || this.cameraTween) return;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const distance = offset.length();
    if (!Number.isFinite(distance) || distance < 1e-4) return;
    const min = Number.isFinite(this.controls.minDistance) ? this.controls.minDistance : 0.1;
    const max = Number.isFinite(this.controls.maxDistance) ? this.controls.maxDistance : 100;
    const next = THREE.MathUtils.clamp(distance / factor, min, max);
    offset.setLength(next);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  setView(view, immediate = false) {
    if (!['globe', 'cutaway', 'plates', 'section'].includes(view)) return;
    this.view = view;
    this.applyViewVisibility();
    this.applySwitchState();
    const configs = {
      globe: { position: new THREE.Vector3(3.3, 1.35, 4.15), target: new THREE.Vector3(0, 0, 0), up: new THREE.Vector3(0, 1, 0) },
      cutaway: { position: new THREE.Vector3(3.05, 1.25, 3.95), target: new THREE.Vector3(0, 0.02, 0), up: new THREE.Vector3(0, 1, 0) },
      plates: { position: new THREE.Vector3(0, 4.25, 0.001), target: new THREE.Vector3(0, 0, 0), up: new THREE.Vector3(0, 0, -1) },
      section: { position: new THREE.Vector3(0, -0.14, 4.35), target: new THREE.Vector3(0, -0.16, 0), up: new THREE.Vector3(0, 1, 0) },
    };
    const config = configs[view];
    this.controls.enableRotate = view !== 'section';
    this.controls.enablePan = view === 'section';
    if (immediate || !this.cameraTween) {
      this.camera.position.copy(config.position);
      this.camera.up.copy(config.up);
      this.controls.target.copy(config.target);
      this.camera.lookAt(config.target);
      this.cameraTween = null;
    } else {
      this.cameraTween = {
        start: performance.now(), duration: 620,
        fromPosition: this.camera.position.clone(), toPosition: config.position.clone(),
        fromTarget: this.controls.target.clone(), toTarget: config.target.clone(),
        fromUp: this.camera.up.clone(), toUp: config.up.clone(),
      };
      this.controls.enabled = false;
    }
    this.callbacks.onViewChange?.(view);
  }

  applyViewVisibility() {
    const view = this.view;
    this.fullEarth.visible = view === 'globe' || view === 'plates';
    this.cutRoot.visible = view === 'cutaway';
    this.gizmoGroup.visible = view === 'cutaway';
    this.dataGroup.visible = view === 'cutaway' || view === 'plates';
    this.crossGroup.visible = view === 'section';
    this.layerLabels.forEach(({ label }) => { label.visible = view === 'cutaway'; });
    this.plateLabels.forEach(({ label }) => {
      label.visible = this.switches.annotations && view === 'plates';
    });
    if (this.quakePoints) this.updateQuakePositions(view === 'plates');
  }

  setCutAzimuth(degrees) {
    this.azimuth = ((degrees % 360) + 360) % 360;
    this.cutRoot.rotation.y = this.azimuth * DEG;
    this.updateGizmo();
  }

  setOpening(degrees) {
    if (this.isHalfCut()) {
      // 非地球：半剖切几何固定，滑杆改为控制层间展开幅度（20%–160%）。
      const next = THREE.MathUtils.clamp(degrees, 20, 160);
      if (Math.abs(next - this.opening) < 0.5) return;
      this.opening = next;
      this.spreadScale = next / 100;
      this.updatePeel();
      return;
    }
    const next = THREE.MathUtils.clamp(degrees, 18, 112);
    if (Math.abs(next - this.opening) < 0.5) return;
    this.opening = next;
    const peel = this.peel;
    const selected = this.selectedLayer;
    this.clearCutaway();
    this.buildCutaway(this.earthMaps, this.bodyTexture);
    this.peel = peel;
    this.selectedLayer = selected;
    this.updatePeel();
    this.updateLayerHighlight();
  }

  setPeel(value) {
    this.peel = THREE.MathUtils.clamp(value, 0, 1);
    this.updatePeel();
  }

  // 揭开量：1 = 盖片完全就位（呈现完整星球/无切口），0 = 盖片完全揭开（露出剖面）。
  setLidReveal(value) {
    this.lidReveal = THREE.MathUtils.clamp(value, 0, 1);
    const lid = this.cutLid;
    if (!lid) return;
    const gone = 1 - this.lidReveal;
    lid.visible = this.lidReveal > 0.002;
    if (!lid.visible) return;
    // 沿缺口法线（本地 -X）向外滑出并后段淡出，像把这一块取下。
    lid.position.set(-gone * 0.9, gone * 0.1, 0);
    if (lid.material) {
      lid.material.transparent = true;
      lid.material.opacity = this.lidReveal >= 0.5 ? 1 : Math.max(0, this.lidReveal / 0.5);
      lid.material.depthWrite = lid.material.opacity > 0.98;
    }
  }

  updatePeel() {
    const peel = THREE.MathUtils.clamp(this.peel, 0, 1);
    const count = this.layers.length;
    // 地球：贴附真实板块/震中数据，保留原有楔形剖切与平移式展开。
    if (this.body && this.body.id === 'earth') {
      this.layerItems.forEach((item, index) => {
        // 收窄层间位移：让各层始终停留在球体轮廓以内，
        // 从背面观察时不会被外壳遮挡不佳而“突出”到球体之外。
        const distance = (count - index - 1) * 0.16 * peel;
        const selectedBoost = index === this.selectedLayer ? 1.03 : 1;
        item.group.scale.setScalar(1);
        item.group.position.set(-distance * 0.95 * selectedBoost, distance * 0.12 * selectedBoost, 0);
      });
      return;
    }
    // 非地球：半剖切后各层沿剖面法线（-X）逐层向外抽出。最外层保持不动以保留
    // 真实表面，越靠内的层抽出越远。所有层都沿同一法线滑出完整平面开口，
    // 几何上绝不穿过外层实体，因此任意角度旋转观察都不会穿模、也不会层间黏连。
    const step = 0.34 * (this.spreadScale || 1);
    this.layerItems.forEach((item, index) => {
      const distance = (count - 1 - index) * step * peel;
      item.group.scale.setScalar(1);
      item.group.position.set(-distance, 0, 0);
    });
  }

  setSelectedLayer(index) {
    this.selectedLayer = index;
    this.updatePeel();
    this.updateLayerHighlight();
  }

  setHoveredLayer(index) {
    if (index === this.hoveredLayer) return;
    this.hoveredLayer = index;
    this.updateLayerHighlight();
    this.canvas.style.cursor = index >= 0 && !this.cutDrag ? 'pointer' : 'grab';
  }

  updateLayerHighlight() {
    this.layerItems.forEach((item, index) => {
      const selected = index === this.selectedLayer;
      const hovered = index === this.hoveredLayer;
      item.materials.forEach((material) => {
        if (!material.emissive) return;
        material.emissiveIntensity = selected ? (this.body.kind === 'star' ? 0.75 : 0.48) : hovered ? 0.28 : (this.body.kind === 'star' ? 0.45 : 0.14);
      });
    });
  }

  setLabelsVisible(visible) {
    this.labelsVisible = visible;
    this.applyViewVisibility();
  }

  setSwitch(name, value) {
    if (!(name in this.switches)) return;
    this.switches[name] = value;
    this.applySwitchState();
    this.applyViewVisibility();
  }

  applySwitchState() {
    if (this.boundaryLine) {
      this.boundaryLine.visible = this.switches.boundaries;
      this.boundaryLine.material.opacity = this.view === 'cutaway' ? 0.24 : 0.68;
    }
    if (this.quakePoints) {
      this.quakePoints.visible = this.switches.earthquakes;
      this.updateQuakeColors();
    }
    if (this.crossQuakePoints) this.crossQuakePoints.visible = this.switches.earthquakes;
    if (this.crossPlateLine) this.crossPlateLine.visible = this.switches.boundaries;
  }

  updateCameraTween(now) {
    if (!this.cameraTween) return;
    const tween = this.cameraTween;
    const raw = Math.min(1, (now - tween.start) / tween.duration);
    const eased = raw < 0.5 ? 4 * raw ** 3 : 1 - ((-2 * raw + 2) ** 3) / 2;
    this.camera.position.lerpVectors(tween.fromPosition, tween.toPosition, eased);
    this.controls.target.lerpVectors(tween.fromTarget, tween.toTarget, eased);
    this.camera.up.lerpVectors(tween.fromUp, tween.toUp, eased).normalize();
    this.camera.lookAt(this.controls.target);
    if (raw >= 1) {
      this.cameraTween = null;
      this.controls.enabled = true;
      this.controls.update();
    }
  }

  setPointer(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  getLayerIntersection(event) {
    this.setPointer(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    if (!this.cutRoot.visible) return null;
    const meshes = [];
    this.layerItems.forEach((item) => item.group.traverse((child) => { if (child.isMesh) meshes.push(child); }));
    const hits = this.raycaster.intersectObjects(meshes, false);
    for (const hit of hits) {
      if (Number.isInteger(hit.object.userData.layerIndex)) return hit.object.userData.layerIndex;
    }
    return null;
  }

  getCutRingHit(event) {
    if (!this.gizmoGroup.visible) return false;
    this.setPointer(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return this.raycaster.intersectObjects([this.cutRing, this.cutKnob, this.cutKnobHalo], false).length > 0;
  }

  updateCutDrag(event) {
    const deltaX = event.clientX - this.cutDrag.lastX;
    const deltaY = event.clientY - this.cutDrag.lastY;
    this.cutDrag.lastX = event.clientX;
    this.cutDrag.lastY = event.clientY;
    if (Math.abs(deltaY) > Math.abs(deltaX) * 0.7) {
      this.setOpening(this.opening + deltaY * 0.35);
      this.callbacks.onCutChange?.({ azimuth: this.azimuth, opening: this.opening });
    } else {
      this.setCutAzimuth(this.azimuth - deltaX * 0.55);
      this.callbacks.onCutChange?.({ azimuth: this.azimuth, opening: this.opening });
    }
  }

  bindPointer() {
    this.canvas.addEventListener('pointerdown', (event) => {
      this.pointerDown = true;
      this.pointerStart = { x: event.clientX, y: event.clientY };
      if (this.getCutRingHit(event)) {
        this.cutDrag = { lastX: event.clientX, lastY: event.clientY };
        this.controls.enabled = false;
        this.canvas.setPointerCapture?.(event.pointerId);
        this.canvas.style.cursor = 'grabbing';
      }
    });
    this.canvas.addEventListener('pointermove', (event) => {
      if (this.cutDrag) {
        this.updateCutDrag(event);
        return;
      }
      if (!this.pointerDown && this.cutRoot.visible) {
        const ring = this.getCutRingHit(event);
        if (ring) {
          this.canvas.style.cursor = 'grab';
          return;
        }
        this.setHoveredLayer(this.getLayerIntersection(event));
      }
    });
    this.canvas.addEventListener('pointerup', (event) => {
      this.pointerDown = false;
      if (this.cutDrag) {
        this.cutDrag = null;
        this.controls.enabled = true;
        this.canvas.style.cursor = 'grab';
        return;
      }
      const movement = Math.hypot(event.clientX - this.pointerStart.x, event.clientY - this.pointerStart.y);
      if (movement < 5) {
        const index = this.getLayerIntersection(event);
        if (index !== null) this.callbacks.onLayerSelect?.(index);
      }
    });
    this.canvas.addEventListener('pointerleave', () => {
      if (!this.cutDrag) this.setHoveredLayer(-1);
    });
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const width = Math.max(1, parent.clientWidth);
    const height = Math.max(1, parent.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
    this.renderer.setSize(width, height, false);
    this.labelRenderer.setSize(width, height);
  }

  clearGroup(group) {
    while (group.children.length) {
      const child = group.children.pop();
      child.traverse?.((object) => {
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose?.());
        else object.material?.dispose?.();
      });
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const delta = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.clockTime += delta;
      this.updateCameraTween(now);
      if (this.fullEarth.visible) this.fullEarth.rotation.y += delta * 0.035;
      if (this.cloudMesh) this.cloudMesh.rotation.y += delta * 0.016;
      if (this.cutRoot.visible) {
        this.updateGizmo();
        if (this.fullEarth.visible) this.fullEarth.rotation.y += delta * 0.02;
      }
      if (this.crossGroup.visible) this.crossGroup.position.y = Math.sin(this.clockTime * 0.4) * 0.005;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.labelRenderer.render(this.scene, this.camera);
      this.animationId = requestAnimationFrame(loop);
    };
    this.animationId = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.animationId) cancelAnimationFrame(this.animationId);
    this.animationId = null;
  }

  dispose() {
    this.stop();
    this.resizeObserver.disconnect();
    this.clearGroup(this.fullEarth);
    this.clearGroup(this.cutRoot);
    this.clearGroup(this.dataGroup);
    this.clearGroup(this.crossGroup);
    this.renderer.dispose();
  }
}
