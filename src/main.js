import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ObservatoryUI } from './ui.js';
import { BODY_MAP, LANDMARK_MAP } from './data.js';
import { Galaxy, createStarfield } from './galaxy.js';
import { SolarSystem } from './solarSystem.js';
import { TextureRepository } from './threeUtils.js';
import { CrustLab } from './crust/CrustLab.js';
import { getLayersForBody } from './crust/earthLayers.js';
import { DeepSkyViewer } from './deepSky.js';

const state = {
  mode: 'galaxy', displayMode: 'galaxy', selectedBodyId: null, selectedLandmarkId: null,
  deepSkyId: null,
  interiorBodyId: null, selectedLayerIndex: -1, crustLabOpen: false,
  paused: false, speed: 1, showOrbits: true, showLabels: true, quality: 'high', ready: false,
};

let scene;
let camera;
let renderer;
let composer;
let bloomPass;
let labelRenderer;
let controls;
let galaxy;
let solar;
let starfield;
let crustLab;
let deepSky;
let cameraTween = null;
let transitionOverlay = null;
let deepSkyLook = null;
const previousFocusPosition = new THREE.Vector3();
const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerStart = { x: 0, y: 0 };
let lastDateUpdate = 0;

// 分场景的曝光/辉光：银河全景略压暗（尤其银心与支臂），太阳系保持原来的观感。
const BASE_LOOK = { strength: 0.64, radius: 0.62, threshold: 0.38, exposure: 1.13 };
const GALAXY_LOOK = { strength: 0.44, radius: 0.46, threshold: 0.6, exposure: 0.92 };
function applySceneLook(look) {
  if (!bloomPass || !renderer) return;
  bloomPass.strength = look.strength;
  bloomPass.radius = look.radius;
  bloomPass.threshold = look.threshold;
  renderer.toneMappingExposure = look.exposure;
}

const ui = new ObservatoryUI(document.querySelector('#app'), {
  onHome: () => changeMode('galaxy'),
  onModeChange: (mode) => changeMode(mode),
  onGalaxyCatalog: (id) => { if (id === 'solar') changeMode('solar'); else selectGalaxyObject(id); },
  onDestination: (id) => {
    if (state.mode === 'solar') focusBody(id);
    else if (id === 'solar') changeMode('solar');
    else focusLandmark(id);
  },
  onBodySelect: (id) => focusBody(id),
  onPrimaryAction: () => {
    if (state.mode === 'solar') { focusBody(state.selectedBodyId || 'earth'); return; }
    const landmark = state.selectedLandmarkId ? LANDMARK_MAP.get(state.selectedLandmarkId) : null;
    if (landmark && state.selectedLandmarkId !== 'core' && landmark.level !== 'object') changeMode('solar');
    else resetView();
  },
  onPanelAction: (id) => {
    if (state.deepSkyId) { enterDeepSkyObject(state.deepSkyId); return; }
    if (state.interiorBodyId) exitInterior();
    else if (id === 'galaxy') changeMode('solar');
    else if (id === 'solar-overview') focusBody('earth');
    else if (state.mode === 'solar') focusBody(id);
    else focusLandmark(id);
  },
  onInteriorToggle: () => toggleInterior(),
  onLayerSelect: (index) => selectInteriorLayer(index),
  onOverview: () => state.interiorBodyId ? exitInterior() : resetView(),
  onReset: () => resetView(),
  onTogglePlay: () => togglePlayback(),
  onCycleSpeed: () => cycleSpeed(),
  onToggleOrbits: () => {
    state.showOrbits = !state.showOrbits;
    solar?.setOrbitsVisible(state.showOrbits);
    syncPlaybackUI();
    ui.showToast(state.showOrbits ? '倾斜轨道线已显示' : '轨道线已隐藏');
  },
  onToggleLabels: () => {
    state.showLabels = !state.showLabels;
    solar?.setLabelsVisible(state.showLabels);
    if (galaxy) {
      galaxy.markers.forEach((marker) => {
        const label = marker.children.find((child) => child.isCSS2DObject);
        if (label) label.visible = state.showLabels;
      });
    }
    syncPlaybackUI();
    ui.showToast(state.showLabels ? '天体标签已显示' : '天体标签已隐藏');
  },
  onQualityChange: () => toggleQuality(),
});

function syncPlaybackUI() {
  ui.setPlayback(state);
}

function togglePlayback() {
  state.paused = !state.paused;
  syncPlaybackUI();
  ui.showToast(state.paused ? '轨道模拟已暂停，银河星光与剖面仍可操作' : '行星、卫星、彗星与粒子流继续运动');
}

function cycleSpeed() {
  const speeds = [1, 10, 100, 500];
  state.speed = speeds[(speeds.indexOf(state.speed) + 1) % speeds.length];
  syncPlaybackUI();
  ui.showToast(`轨道时间倍率已调整为 ${state.speed}×`);
}

function defaultCameraPosition(mode) {
  return mode === 'galaxy' ? new THREE.Vector3(0, 59, 88) : new THREE.Vector3(0, 28, 55);
}

function applySceneVisibility(mode) {
  state.displayMode = mode;
  galaxy.group.visible = mode === 'galaxy';
  solar.group.visible = mode === 'solar';
}

function startCameraTween({ position, target, duration = 1600, bodyId = null, landmarkId = null, offset = null, onMid = null, onComplete = null }) {
  cameraTween = {
    startTime: performance.now(), duration,
    startPosition: camera.position.clone(), startTarget: controls.target.clone(),
    position: position?.clone(), target: target?.clone(), bodyId, landmarkId, offset,
    onMid, midTriggered: false, onComplete,
  };
  controls.enabled = false;
}

function closeInteriorState() {
  if (!state.interiorBodyId && !state.crustLabOpen) return;
  if (state.crustLabOpen) {
    crustLab?.close();
  } else {
    solar.setInterior(null);
    ui.hideInterior();
  }
  state.crustLabOpen = false;
  state.interiorBodyId = null;
  state.selectedLayerIndex = -1;
}

function changeMode(mode, afterTransition) {
  if (!state.ready || !['galaxy', 'solar'].includes(mode)) return;
  ui.closeModals();
  if (state.mode === mode && !cameraTween) {
    if (afterTransition) afterTransition();
    else resetView();
    return;
  }
  sceneFade(false);
  if (state.deepSkyId) exitDeepSkyState();

  const prevMode = state.mode;
  const focusId = state.selectedLandmarkId;
  closeInteriorState();
  state.mode = mode;
  state.selectedBodyId = null;
  state.selectedLandmarkId = null;
  solar.setSelected(null);
  ui.setMode(mode);
  if (mode === 'solar' && prevMode === 'galaxy') {
    enterSolarCinematic(focusId, afterTransition);
    return;
  }
  galaxy.setRegionFocus(null);
  const destination = defaultCameraPosition(mode);
  const target = new THREE.Vector3();

  startCameraTween({
    position: destination,
    target,
    duration: 1900,
    onMid: () => {
      applySceneVisibility(mode);
      applySceneLook(mode === 'galaxy' ? GALAXY_LOOK : BASE_LOOK);
    },
    onComplete: () => {
      controls.minDistance = mode === 'galaxy' ? 7 : 0.45;
      controls.maxDistance = mode === 'galaxy' ? 175 : 125;
      afterTransition?.();
    },
  });
}

// 银河 → 太阳系的连贯“缓慢放大”过渡：先在银河内推近目标，再用柔光
// 遮罩完成场景切换，最后让太阳系从更远处继续推近，形成一路放大的观感。
function enterSolarCinematic(focusId, afterTransition) {
  const landmarkId = focusId && galaxy.markers.get(focusId) ? focusId : 'solar';
  const target = galaxy.getPosition(landmarkId);
  const offset = new THREE.Vector3(0.42, 0.58, 1).normalize().multiplyScalar(9);
  const near = target.clone().add(offset);
  startCameraTween({
    position: near, target: target.clone(), landmarkId, offset: offset.clone(), duration: 900,
    onComplete: () => {
      sceneFade(true);
      window.setTimeout(() => {
        applySceneVisibility('solar');
        applySceneLook(BASE_LOOK);
        controls.minDistance = 0.45;
        controls.maxDistance = 125;
        const home = defaultCameraPosition('solar');
        camera.position.copy(home.clone().multiplyScalar(2.4));
        controls.target.set(0, 0, 0);
        camera.lookAt(0, 0, 0);
        startCameraTween({
          position: home, target: new THREE.Vector3(), duration: 1700,
          onComplete: () => { afterTransition?.(); },
        });
        // 淡入独立于相机补间，避免中途被打断时遮罩卡住。
        window.setTimeout(() => sceneFade(false), 320);
      }, 260);
    },
  });
}

function sceneFade(on) {
  if (!transitionOverlay) {
    transitionOverlay = document.createElement('div');
    transitionOverlay.className = 'scene-fade';
    document.querySelector('#app').appendChild(transitionOverlay);
  }
  transitionOverlay.classList.toggle('on', on);
}

function resetView() {
  if (!state.ready) return;
  ui.closeModals();
  sceneFade(false);
  exitDeepSkyState();
  closeInteriorState();
  galaxy.setRegionFocus(null);
  state.selectedBodyId = null;
  state.selectedLandmarkId = null;
  solar.setSelected(null);
  controls.minDistance = state.mode === 'galaxy' ? 7 : 0.45;
  controls.maxDistance = state.mode === 'galaxy' ? 175 : 125;
  ui.showOverview(state.mode);
  ui.setGalaxySelection?.(null);
  startCameraTween({ position: defaultCameraPosition(state.mode), target: new THREE.Vector3(), duration: 1350 });
}

function focusLandmark(id) {
  if (!state.ready || state.mode !== 'galaxy') return;
  const data = LANDMARK_MAP.get(id);
  if (!data) return;
  if (state.deepSkyId) exitDeepSkyState();
  state.selectedBodyId = null;
  state.selectedLandmarkId = id;
  // 聚焦支臂或具体天体时，显示该星域内部的成员天体标签与模型。
  const region = data.region || (id === 'orion' || id === 'perseus' ? id : id === 'core' ? 'core' : null);
  galaxy.setRegionFocus(region);
  const target = galaxy.getPosition(id);
  const isObject = data.level === 'object';
  const distance = isObject ? Math.max(7, (data.size || 1.4) * 4.6) : (id === 'core' ? 20 : 14);
  const offset = new THREE.Vector3(0.5, 0.62, 1).normalize().multiplyScalar(distance);
  const position = target.clone().add(offset);
  controls.minDistance = 2;
  controls.maxDistance = 175;
  previousFocusPosition.copy(target);
  ui.showLandmark(data);
  startCameraTween({
    position, target: target.clone(), landmarkId: id, offset: offset.clone(), duration: isObject ? 1150 : 1600,
    onComplete: () => previousFocusPosition.copy(galaxy.getPosition(id)),
  });
}

function selectGalaxyObject(id) {
  const data = LANDMARK_MAP.get(id);
  if (!data) return;
  if (data.level === 'object') enterDeepSkyObject(id);
  else focusLandmark(id);
}

// 进入深空天体的“独立个体”场景：隐藏银河与太阳系，仅保留遥远星场，
// 把目标天体放大成单独主体进行渲染，并保留右侧百科信息。
function enterDeepSkyObject(id) {
  if (!state.ready) return;
  const data = LANDMARK_MAP.get(id);
  if (!data) return;
  closeInteriorState();
  state.selectedBodyId = null;
  state.selectedLandmarkId = id;
  state.deepSkyId = id;
  ui.showLandmark(data);
  deepSky.show(data);
  sceneFade(true);
  window.setTimeout(() => {
    cameraTween = null;
    galaxy.group.visible = false;
    galaxy.setOverlayVisible(false);
    solar.group.visible = false;
    controls.enabled = true;
    controls.minDistance = 3;
    controls.maxDistance = 26;
    controls.target.set(0, 0, 0);
    camera.up.set(0, 1, 0);
    camera.position.set(5.4, 2.7, 6.8);
    camera.lookAt(0, 0, 0);
    controls.update();
    // 深空独立场景降低辉光强度与曝光，避免叠加自发光导致过曝。
    if (bloomPass) {
      deepSkyLook = {
        strength: bloomPass.strength, radius: bloomPass.radius, threshold: bloomPass.threshold,
        exposure: renderer.toneMappingExposure,
      };
      bloomPass.strength = 0.18;
      bloomPass.radius = 0.34;
      bloomPass.threshold = 0.78;
    }
    renderer.toneMappingExposure = 0.9;
    sceneFade(false);
  }, 240);
}

function exitDeepSkyState() {
  if (!state.deepSkyId) return;
  state.deepSkyId = null;
  deepSky?.hide();
  applySceneVisibility(state.mode);
  galaxy.setOverlayVisible(true);
  if (deepSkyLook && bloomPass) {
    bloomPass.strength = deepSkyLook.strength;
    bloomPass.radius = deepSkyLook.radius;
    bloomPass.threshold = deepSkyLook.threshold;
    renderer.toneMappingExposure = deepSkyLook.exposure;
    deepSkyLook = null;
  }
}

function transitionToBody(id, distance, duration = 1450) {
  const target = solar.getPosition(id);
  const direction = new THREE.Vector3(0.88, 0.52, 1.35).normalize();
  const offset = direction.multiplyScalar(distance);
  const position = target.clone().add(offset);
  previousFocusPosition.copy(target);
  startCameraTween({
    position, target, bodyId: id, offset: offset.clone(), duration,
    onComplete: () => previousFocusPosition.copy(solar.getPosition(id)),
  });
}

function focusBody(id) {
  if (!state.ready || !BODY_MAP.has(id)) return;
  if (state.mode !== 'solar') {
    changeMode('solar', () => focusBody(id));
    return;
  }
  const body = solar.getBody(id);
  const data = BODY_MAP.get(id);
  if (!body || !data) return;
  closeInteriorState();
  state.selectedBodyId = id;
  state.selectedLandmarkId = null;
  solar.setSelected(id);
  ui.showBody(data);
  controls.minDistance = Math.max(0.12, data.radius * 1.28);
  controls.maxDistance = Math.max(90, body.systemRadius * 8);
  transitionToBody(id, solar.getFocusDistance(id));
}

function toggleInterior() {
  if (!state.ready || state.mode !== 'solar') return;
  if (state.crustLabOpen) {
    crustLab.close();
    return;
  }
  if (!state.selectedBodyId) {
    ui.showToast('请先选择一个行星或卫星，再打开内部剖面');
    return;
  }
  enterInterior(state.selectedBodyId);
}

function enterInterior(id) {
  const data = BODY_MAP.get(id);
  if (!data || !crustLab) return;
  state.interiorBodyId = id;
  state.selectedBodyId = id;
  state.selectedLayerIndex = -1;
  state.crustLabOpen = true;
  solar.setSelected(id);
  crustLab.open(data, getLayersForBody(data));
}

function exitInterior() {
  if (state.crustLabOpen) {
    crustLab?.close();
    return;
  }
  const id = state.interiorBodyId;
  if (!id) return;
  closeInteriorState();
  ui.showBody(BODY_MAP.get(id));
  const body = solar.getBody(id);
  controls.minDistance = Math.max(0.12, body.data.radius * 1.28);
  controls.maxDistance = Math.max(90, body.systemRadius * 8);
  transitionToBody(id, solar.getFocusDistance(id), 1150);
}

function selectInteriorLayer(index) {
  if (!state.interiorBodyId) return;
  const layer = solar.selectInteriorLayer(index);
  if (!layer) return;
  state.selectedLayerIndex = index;
  ui.showLayer(layer, BODY_MAP.get(state.interiorBodyId));
}

function toggleQuality() {
  state.quality = state.quality === 'high' ? 'eco' : 'high';
  const pixelRatio = state.quality === 'high' ? Math.min(window.devicePixelRatio, 1.75) : 1;
  renderer.setPixelRatio(pixelRatio);
  composer.setPixelRatio(pixelRatio);
  bloomPass.enabled = state.quality === 'high';
  [...galaxy.materials, starfield.material].forEach((material) => {
    if (material.uniforms?.uPixelRatio) material.uniforms.uPixelRatio.value = pixelRatio;
  });
  onResize();
  ui.showToast(state.quality === 'high' ? '高画质 · 辉光与高密度像素已开启' : '流畅模式 · 已降低像素密度与后期效果');
}

function updateCameraTween(now) {
  if (!cameraTween) return;
  const tween = cameraTween;
  const rawProgress = Math.min(1, (now - tween.startTime) / tween.duration);
  const progress = rawProgress < 0.5 ? 4 * rawProgress ** 3 : 1 - ((-2 * rawProgress + 2) ** 3) / 2;
  if (rawProgress >= 0.43 && !tween.midTriggered) {
    tween.midTriggered = true;
    tween.onMid?.();
  }

  let target = tween.target;
  let position = tween.position;
  if (tween.bodyId) {
    target = solar.getPosition(tween.bodyId);
    position = target.clone().add(tween.offset);
  } else if (tween.landmarkId) {
    target = galaxy.getPosition(tween.landmarkId);
    position = target.clone().add(tween.offset);
  }
  camera.position.lerpVectors(tween.startPosition, position, progress);
  controls.target.lerpVectors(tween.startTarget, target, progress);
  camera.lookAt(controls.target);

  if (rawProgress >= 1) {
    cameraTween = null;
    controls.enabled = true;
    controls.update();
    tween.onComplete?.();
  }
}

function trackFocusedTarget() {
  if (cameraTween) return;
  if (state.deepSkyId) return;
  let current = null;
  if (state.displayMode === 'solar' && state.selectedBodyId) current = solar.getPosition(state.selectedBodyId);
  else if (state.displayMode === 'galaxy' && state.selectedLandmarkId) current = galaxy.getPosition(state.selectedLandmarkId);
  if (!current) return;
  const movement = current.clone().sub(previousFocusPosition);
  camera.position.add(movement);
  controls.target.add(movement);
  previousFocusPosition.copy(current);
}

function onResize() {
  if (!renderer || !camera) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  composer?.setSize(width, height);
  labelRenderer?.setSize(width, height);
}

function onPointerUp(event) {
  renderer.domElement.style.cursor = 'grab';
  if (!state.ready || state.mode !== 'solar' || cameraTween || state.displayMode !== 'solar') return;
  const movement = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
  if (movement > 5 || event.button !== 0) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  if (state.interiorBodyId) {
    const hit = solar.getInteriorClickTarget(raycaster.intersectObjects(solar.interiorClickTargets, false));
    if (hit) selectInteriorLayer(hit.layerIndex);
    return;
  }
  const bodyId = solar.getClickTarget(raycaster.intersectObjects(solar.clickTargets, false));
  if (bodyId) focusBody(bodyId);
}

function bindSceneEvents() {
  window.addEventListener('resize', onResize);
  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointerdown', (event) => {
    pointerStart = { x: event.clientX, y: event.clientY };
    renderer.domElement.style.cursor = 'grabbing';
  });
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointercancel', () => { renderer.domElement.style.cursor = 'grab'; });
  document.addEventListener('keydown', (event) => {
    if (state.crustLabOpen) return;
    const isTyping = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
    if (event.key === 'Escape') {
      if (ui.anyModalOpen) ui.closeModals();
      else if (state.interiorBodyId) exitInterior();
      else if (state.selectedBodyId || state.selectedLandmarkId) resetView();
    }
    if (isTyping) return;
    if (event.code === 'Space') {
      event.preventDefault();
      togglePlayback();
    }
    if (event.key.toLowerCase() === 'r') resetView();
    if (event.key.toLowerCase() === 'i') toggleInterior();
  });
}

function animate(now = performance.now()) {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  galaxy.update(delta);
  solar.update(delta, state.speed, state.paused);
  deepSky?.update(delta);
  starfield.rotation.y += delta * 0.0012;
  if (starfield.material.uniforms?.uTime) starfield.material.uniforms.uTime.value += delta;
  updateCameraTween(now);
  trackFocusedTarget();
  controls.update();
  composer.render();
  labelRenderer.render(scene, camera);
  if (now - lastDateUpdate > 180) {
    ui.updateDate(solar.simulatedDays);
    lastDateUpdate = now;
  }
}

async function init() {
  ui.setLoading(8, '初始化 WebGL 星场');
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020308);
  camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.02, 750);
  camera.position.copy(defaultCameraPosition('galaxy'));

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.13;
  ui.sceneContainer.appendChild(renderer.domElement);

  labelRenderer = new CSS2DRenderer();
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.domElement.style.position = 'absolute';
  labelRenderer.domElement.style.inset = '0';
  labelRenderer.domElement.style.pointerEvents = 'none';
  ui.labelLayer.appendChild(labelRenderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.rotateSpeed = 0.48;
  controls.zoomSpeed = 0.72;
  controls.panSpeed = 0.4;
  controls.minDistance = 7;
  controls.maxDistance = 175;
  controls.maxPolarAngle = Math.PI * 0.9;
  controls.target.set(0, 0, 0);

  scene.add(new THREE.AmbientLight(0x65738c, 0.58));
  scene.add(new THREE.HemisphereLight(0x8799b8, 0x1d1721, 0.38));
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.64, 0.62, 0.38);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  starfield = createStarfield();
  scene.add(starfield);
  galaxy = new Galaxy(() => changeMode('solar'), (id) => selectGalaxyObject(id));
  scene.add(galaxy.group);
  ui.setLoading(14, '生成旋臂、轨道与动态粒子');

  const loadingManager = new THREE.LoadingManager();
  loadingManager.onProgress = (_url, loaded, total) => {
    const progress = 14 + (loaded / Math.max(total, 1)) * 75;
    ui.setLoading(progress, '加载真实行星纹理');
  };
  const textures = new TextureRepository(loadingManager, renderer);
  solar = new SolarSystem(textures, (id) => focusBody(id));
  scene.add(solar.group);
  await solar.build();

  deepSky = new DeepSkyViewer();
  scene.add(deepSky.group);

  crustLab = new CrustLab({
    onClose: () => {
      state.crustLabOpen = false;
      state.interiorBodyId = null;
      state.selectedLayerIndex = -1;
      if (state.mode === 'solar' && state.selectedBodyId) ui.showBody(BODY_MAP.get(state.selectedBodyId));
    },
  });

  applySceneVisibility('galaxy');
  applySceneLook(GALAXY_LOOK);
  state.ready = true;
  syncPlaybackUI();
  bindSceneEvents();
  ui.finishLoading();
  animate();
}

init().catch((error) => {
  console.error('Unable to initialize celestial atlas:', error);
  ui.setLoading(100, '场景初始化失败，请确认浏览器支持 WebGL 后刷新');
  ui.root.querySelector('.loading-title').textContent = '暂时无法连接深空';
  ui.root.querySelector('.loading-subtitle').textContent = 'WEBGL INITIALIZATION FAILED';
});
