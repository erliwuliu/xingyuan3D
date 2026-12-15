import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { createGlowTexture } from './threeUtils.js';

// 软圆粒子着色器：逐粒子尺寸 + 闪烁 + 呼吸 + 柔和边缘。
function makeParticleMaterial(opacity = 0.9, scale = 180, blending = THREE.AdditiveBlending) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uScale: { value: scale },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uScale;
      uniform float uPixelRatio;
      uniform float uTime;
      void main() {
        vColor = color;
        float breathe = 0.8 + 0.2 * sin(uTime * (0.35 + aPhase * 0.5) + aPhase * 6.2831);
        vAlpha = breathe;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float size = aSize * (0.85 + 0.3 * sin(uTime * 0.6 + aPhase * 9.0));
        gl_PointSize = clamp(size * uPixelRatio * (uScale / max(1.0, -mv.z)), 1.0, 80.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uOpacity;
      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float d = length(p) * 2.0;
        if (d > 1.0) discard;
        float soft = pow(max(0.0, 1.0 - d), 2.6);
        gl_FragColor = vec4(vColor, soft * vAlpha * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    blending,
  });
}

// 恒星表面：动态程序化噪声（3D 值噪声 + fbm），米粒组织随 uTime 缓慢流动。
function createStarSurfaceMaterial(color) {
  const c = new THREE.Color(color);
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: c },
      uAccent: { value: c.clone().offsetHSL(0.02, 0.06, 0.04) },
      uDeep: { value: c.clone().multiplyScalar(0.62) },
    },
    vertexShader: `
      varying vec3 vPos;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vPos = position;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      varying vec3 vN;
      varying vec3 vV;
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uAccent;
      uniform vec3 uDeep;
      float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise3(vec3 p) {
        vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        float n000 = hash3(i);
        float n100 = hash3(i + vec3(1.0, 0.0, 0.0));
        float n010 = hash3(i + vec3(0.0, 1.0, 0.0));
        float n110 = hash3(i + vec3(1.0, 1.0, 0.0));
        float n001 = hash3(i + vec3(0.0, 0.0, 1.0));
        float n101 = hash3(i + vec3(1.0, 0.0, 1.0));
        float n011 = hash3(i + vec3(0.0, 1.0, 1.0));
        float n111 = hash3(i + vec3(1.0, 1.0, 1.0));
        return mix(mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
                   mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y), f.z);
      }
      float fbm3(vec3 p) {
        float v = 0.0; float a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise3(p); p *= 2.02; a *= 0.5; }
        return v;
      }
      void main() {
        float flow = uTime * 0.05;
        vec3 p = vPos * 1.7 + vec3(0.0, flow, 0.0);
        float gran = fbm3(p * 2.2);
        float fine = fbm3(p * 6.0 + vec3(flow * 1.3));
        float field = gran * 0.68 + fine * 0.32;
        vec3 col = mix(uDeep, uColor, smoothstep(0.28, 0.62, field));
        col = mix(col, uAccent, smoothstep(0.62, 0.9, field));
        col += uAccent * pow(max(0.0, field - 0.78) * 4.0, 2.0) * 0.6;
        float spot = smoothstep(0.72, 0.95, fbm3(vPos * 0.9 + vec3(0.0, flow * 0.4, 0.0)));
        col *= 1.0 - spot * 0.24;
        float fres = 1.0 - abs(dot(normalize(vN), normalize(-vV)));
        col += uAccent * pow(fres, 2.6) * 0.3;
        gl_FragColor = vec4(col * 0.82, 1.0);
      }
    `,
    toneMapped: true,
  });
}

function rimShell(radius, color) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.03, 64, 48),
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) } },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vN = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vV = mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          float rim = pow(1.0 - abs(dot(normalize(vN), normalize(-vV))), 2.4);
          gl_FragColor = vec4(uColor, rim * 0.45);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    }),
  );
}

const COMPANIONS = {
  proxima: { name: 'Proxima b', color: '#9fb4c4', radius: 0.26, orbit: 3.6 },
  sirius: { name: 'Sirius B', color: '#e6ecff', radius: 0.2, orbit: 2.9 },
};

export class DeepSkyViewer {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'Deep sky object';
    this.group.visible = false;
    this.elapsed = 0;
    this.current = null;
    this.companion = null;
    this.materials = [];
    this.spinners = [];
  }

  clear() {
    while (this.group.children.length) {
      const child = this.group.children.pop();
      child.traverse?.((object) => {
        if (object.isCSS2DObject && object.element) object.element.remove();
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) object.material.forEach((m) => m.dispose?.());
        else object.material?.dispose?.();
      });
    }
    this.companion = null;
    this.materials = [];
    this.spinners = [];
    this.surface = null;
  }

  show(obj) {
    this.clear();
    this.current = obj;
    this.elapsed = 0;
    this.build(obj);
    this.group.visible = true;
  }

  hide() {
    this.group.traverse((object) => { if (object.isCSS2DObject && object.element) object.element.remove(); });
    this.group.visible = false;
    this.current = null;
  }

  glowSprite(color, scale, opacity) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: createGlowTexture(), color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    sprite.scale.setScalar(scale);
    return sprite;
  }

  build(obj) {
    if (obj.model === 'nebula') this.buildNebula(obj);
    else if (obj.model === 'cluster') this.buildCluster(obj);
    else this.buildStar(obj);
  }

  buildCloud({ count, radius, flatten, sizeMin, sizeMax, colorFn, opacity, scale = 180, jitter = 0.5, blending }) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      const r = Math.pow(Math.random(), jitter) * radius;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * (flatten || 1);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const c = colorFn(Math.random());
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
      sizes[i] = sizeMin + Math.random() * (sizeMax - sizeMin);
      phases[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    const material = makeParticleMaterial(opacity, scale, blending);
    this.materials.push(material);
    const points = new THREE.Points(geo, material);
    points.renderOrder = 2;
    this.group.add(points);
    return points;
  }

  buildStar(obj) {
    const color = new THREE.Color(obj.color);
    const lum = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
    const display = color.clone();
    if (lum > 0.68) display.offsetHSL(0, 0.12, -0.16); // 高亮度恒星（如天狼星）压亮并保留蓝白色调
    const radius = 1.55 + obj.size * 0.5;
    const surfaceMaterial = createStarSurfaceMaterial(display);
    this.materials.push(surfaceMaterial);
    this.surface = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 80), surfaceMaterial);
    this.group.add(this.surface);
    this.group.add(rimShell(radius, display.clone().lerp(new THREE.Color('#ffffff'), 0.25)));

    this.group.add(this.glowSprite(display.clone().lerp(new THREE.Color('#ffffff'), 0.1), radius * 3.2, 0.2));
    this.group.add(this.glowSprite(display, radius * 4.4, 0.08));
    this.group.add(this.glowSprite(display.clone().lerp(new THREE.Color('#ffffff'), 0.35), radius * 1.4, 0.2));

    if (obj.id === 'proxima') {
      const flare = this.glowSprite(new THREE.Color('#ffd0a0'), radius * 2.4, 0.0);
      flare.position.set(radius * 0.8, radius * 0.6, radius * 0.4);
      this.group.add(flare);
      this.flare = flare;
    }

    const companion = COMPANIONS[obj.id];
    if (companion) {
      const ringPoints = [];
      for (let i = 0; i <= 192; i += 1) {
        const a = (i / 192) * Math.PI * 2;
        ringPoints.push(new THREE.Vector3(Math.cos(a) * companion.orbit, 0, Math.sin(a) * companion.orbit));
      }
      const ring = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(ringPoints),
        new THREE.LineBasicMaterial({ color: 0x7f95ab, transparent: true, opacity: 0.4 }),
      );
      this.group.add(ring);
      const planet = new THREE.Mesh(
        new THREE.SphereGeometry(companion.radius, 32, 24),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(companion.color), roughness: 0.88, metalness: 0,
          emissive: new THREE.Color(companion.color), emissiveIntensity: 0.3,
        }),
      );
      planet.add(this.glowSprite(new THREE.Color(companion.color), companion.radius * 4.2, 0.4));
      const labelEl = document.createElement('span');
      labelEl.className = 'deepsky-label';
      labelEl.textContent = companion.name;
      const label = new CSS2DObject(labelEl);
      label.position.set(0, companion.radius * 2.6, 0);
      planet.add(label);
      this.group.add(planet);
      this.companion = { mesh: planet, orbit: companion.orbit, angle: Math.PI * 0.22 };
    }
  }

  buildFilaments(obj, radius) {
    const color = new THREE.Color(obj.color);
    const positions = [];
    const colors = [];
    const sizes = [];
    const phases = [];
    const curves = 10;
    for (let c = 0; c < curves; c += 1) {
      const a0 = Math.random() * Math.PI * 2;
      const length = 1.5 + Math.random() * 1.6;
      const spin = 0.8 + Math.random() * 1.4;
      const tilt = (Math.random() - 0.5) * 0.9;
      const seg = 220;
      for (let i = 0; i < seg; i += 1) {
        const t = i / seg;
        const ang = a0 + t * spin + Math.sin(t * 7.0) * 0.18;
        const r = radius * (0.15 + t * length * 0.6);
        const x = Math.cos(ang) * r + (Math.random() - 0.5) * 0.12;
        const z = Math.sin(ang) * r + (Math.random() - 0.5) * 0.12;
        const y = Math.sin(t * 3.2 + c) * 0.35 * (radius / 2.6) + tilt * t;
        positions.push(x, y, z);
        const cc = color.clone().lerp(new THREE.Color('#ffffff'), Math.random() * 0.6).offsetHSL((Math.random() - 0.5) * 0.04, 0, 0.06);
        colors.push(cc.r, cc.g, cc.b);
        sizes.push(0.08 + Math.random() * 0.08);
        phases.push(Math.random());
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
    const material = makeParticleMaterial(0.9, 165);
    this.materials.push(material);
    const points = new THREE.Points(geo, material);
    points.renderOrder = 3;
    this.group.add(points);
    return points;
  }

  buildDarkDust(obj, radius) {
    // 暗尘埃带：用普通混合的深色软粒子叠加在发光气体上，形成明显的暗纹/尘埃带。
    const dark = new THREE.Color('#170c12');
    const addBand = (rot, opacity, smin, smax) => {
      const dust = this.buildCloud({
        count: 1100, radius: radius * 1.05, flatten: 0.28, sizeMin: smin, sizeMax: smax, opacity, scale: 210, jitter: 0.7,
        blending: THREE.NormalBlending,
        colorFn: () => dark.clone().offsetHSL(0, 0, Math.random() * 0.05),
      });
      dust.rotation.set(rot[0], rot[1], rot[2]);
      dust.renderOrder = 4;
      this.spinners.push({ object: dust, speed: 0.004 });
    };
    addBand([0.32, 0.6, 0.18], 0.6, 1.4, 3.4);
    addBand([0.95, -0.5, -0.3], 0.4, 1.1, 2.6);
  }

  buildNebula(obj) {
    const color = new THREE.Color(obj.color);
    const radius = 2.7;
    const gas = this.buildCloud({
      count: 1800, radius: radius * 1.05, flatten: 0.62, sizeMin: 0.7, sizeMax: 1.3, opacity: 0.28, scale: 200, jitter: 0.62,
      colorFn: (t) => color.clone().offsetHSL((Math.random() - 0.5) * 0.06, 0.04, -0.14 + t * 0.22),
    });
    const fine = this.buildCloud({
      count: 5200, radius: radius * 0.9, flatten: 0.62, sizeMin: 0.08, sizeMax: 0.26, opacity: 0.82, scale: 160, jitter: 0.7,
      colorFn: () => color.clone().lerp(new THREE.Color('#ffffff'), Math.random() * 0.5).offsetHSL((Math.random() - 0.5) * 0.05, 0, 0),
    });
    const filaments = this.buildFilaments(obj, radius);
    this.spinners.push({ object: gas, speed: 0.01 });
    this.spinners.push({ object: fine, speed: -0.006 });
    this.spinners.push({ object: filaments, speed: 0.008 });
    this.buildDarkDust(obj, radius);

    this.group.add(this.glowSprite(new THREE.Color('#ffffff'), radius * 0.9, 0.22));
    this.group.add(this.glowSprite(color.clone().lerp(new THREE.Color('#ffffff'), 0.15), radius * 2.0, 0.18));
    this.group.add(this.glowSprite(color, radius * 3.2, 0.08));

    for (let i = 0; i < 12; i += 1) {
      const s = this.glowSprite(0xffffff, 0.32 + Math.random() * 0.34, 0.42);
      s.position.set((Math.random() - 0.5) * radius * 1.7, (Math.random() - 0.5) * radius * 0.9, (Math.random() - 0.5) * radius * 1.7);
      this.group.add(s);
      this.group.add(this.glowSprite(new THREE.Color('#bcd4ff'), 0.5 + Math.random() * 0.3, 0.08).translateX(s.position.x).translateY(s.position.y).translateZ(s.position.z));
    }
  }

  buildCluster(obj) {
    const color = new THREE.Color(obj.color);
    const radius = 2.5;
    this.group.add(this.glowSprite(color.clone().lerp(new THREE.Color('#ffffff'), 0.15), radius * 2.2, 0.1));
    const members = this.buildCloud({
      count: 2200, radius, flatten: 1, sizeMin: 0.1, sizeMax: 0.34, opacity: 0.85, scale: 150, jitter: 0.5,
      colorFn: () => color.clone().lerp(new THREE.Color('#ffffff'), 0.08 + Math.random() * 0.42),
    });
    this.spinners.push({ object: members, speed: 0.008 });
    for (let i = 0; i < 9; i += 1) {
      const r = Math.random() * 1.7;
      const a = Math.random() * Math.PI * 2;
      const s = this.glowSprite(color.clone().lerp(new THREE.Color('#ffffff'), 0.35), 0.5 + Math.random() * 0.5, 0.5);
      s.position.set(Math.cos(a) * r, (Math.random() - 0.5) * 1.4, Math.sin(a) * r);
      this.group.add(s);
      this.group.add(this.glowSprite(0xffffff, 0.3 + Math.random() * 0.2, 0.55).translateX(s.position.x).translateY(s.position.y).translateZ(s.position.z));
    }
  }

  update(delta) {
    if (!this.group.visible) return;
    this.elapsed += delta;
    this.materials.forEach((m) => { if (m.uniforms?.uTime) m.uniforms.uTime.value = this.elapsed; });
    this.spinners.forEach((s) => { s.object.rotation.y += delta * s.speed; });
    if (this.surface) this.surface.rotation.y += delta * 0.02;
    if (this.flare) this.flare.material.opacity = Math.max(0, Math.sin(this.elapsed * 1.6) - 0.72) * 1.1;
    if (this.companion) {
      this.companion.angle += delta * 0.32;
      const a = this.companion.angle;
      this.companion.mesh.position.set(Math.cos(a) * this.companion.orbit, 0, Math.sin(a) * this.companion.orbit);
    }
  }
}