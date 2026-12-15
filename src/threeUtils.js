import * as THREE from 'three';

let glowTexture;

export function createGlowTexture() {
  if (glowTexture) return glowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.08, 'rgba(255,255,255,.95)');
  gradient.addColorStop(0.24, 'rgba(255,255,255,.35)');
  gradient.addColorStop(0.55, 'rgba(255,255,255,.08)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  glowTexture = new THREE.CanvasTexture(canvas);
  return glowTexture;
}

export function createSelectionTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.translate(128, 128);
  ctx.strokeStyle = 'rgba(157,239,220,.8)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([3, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, 88, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(190,255,239,.95)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    ctx.save();
    ctx.rotate(i * Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(-13, -104);
    ctx.lineTo(-13, -94);
    ctx.moveTo(-13, -104);
    ctx.lineTo(-3, -104);
    ctx.stroke();
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function seededRandom(seedText) {
  let seed = [...seedText].reduce((acc, char) => ((acc << 5) - acc + char.charCodeAt(0)) | 0, 0);
  return () => {
    seed |= 0;
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createProceduralTexture(key, baseColor = '#999999', style = 'rocky') {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(key);
  const color = new THREE.Color(baseColor);
  const image = ctx.createImageData(canvas.width, canvas.height);
  const bands = style === 'gas' || style === 'ice';

  for (let y = 0; y < canvas.height; y += 1) {
    const wave = Math.sin(y * 0.095) * 0.06 + Math.sin(y * 0.027) * 0.1;
    for (let x = 0; x < canvas.width; x += 1) {
      const index = (y * canvas.width + x) * 4;
      const grain = (random() - 0.5) * (bands ? 0.12 : 0.3);
      const band = bands ? wave + Math.sin(y * 0.42 + x * 0.004) * 0.025 : 0;
      const shade = 0.82 + grain + band;
      image.data[index] = Math.min(255, color.r * 255 * shade);
      image.data[index + 1] = Math.min(255, color.g * 255 * shade);
      image.data[index + 2] = Math.min(255, color.b * 255 * shade);
      image.data[index + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  if (!bands) {
    for (let i = 0; i < 150; i += 1) {
      const x = random() * canvas.width;
      const y = random() * canvas.height;
      const radius = 1 + random() ** 3 * 32;
      const gradient = ctx.createRadialGradient(x - radius * 0.2, y - radius * 0.2, 0, x, y, radius);
      gradient.addColorStop(0, `rgba(255,255,255,${0.04 + random() * 0.08})`);
      gradient.addColorStop(0.65, 'rgba(0,0,0,.05)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

export class TextureRepository {
  constructor(manager, renderer) {
    this.loader = new THREE.TextureLoader(manager);
    this.cache = new Map();
    this.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }

  load(filename, options = {}) {
    const { color = '#999999', style = 'rocky', srgb = true } = options;
    const key = `${filename || 'procedural'}:${color}:${style}:${srgb}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const promise = (filename
      ? this.loader.loadAsync(`/textures/${filename}`).catch(() => createProceduralTexture(filename, color, style))
      : Promise.resolve(createProceduralTexture(key, color, style))
    ).then((texture) => {
      if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = this.anisotropy;
      texture.wrapS = THREE.RepeatWrapping;
      return texture;
    });
    this.cache.set(key, promise);
    return promise;
  }
}

export function createAtmosphere(radius, color = 0x66aaff, intensity = 0.7) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: new THREE.Color(color) },
      intensity: { value: intensity },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vPosition;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vPosition = mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 glowColor;
      uniform float intensity;
      varying vec3 vNormal;
      varying vec3 vPosition;
      void main() {
        vec3 viewDir = normalize(-vPosition);
        float rim = pow(1.0 - max(abs(dot(vNormal, viewDir)), 0.0), 3.0);
        gl_FragColor = vec4(glowColor, rim * intensity);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius * 1.09, 48, 48), material);
}
