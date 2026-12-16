import {
  createIcons, X, Play, Pause, RotateCcw, MousePointer2, Tag, Move3d, Layers3,
  Map, Activity, Database, ScanLine, ChevronRight, CircleDot, Info, Crosshair,
  ChevronUp, ChevronDown,
} from 'lucide';
import './crustLab.css';
import { CrustScene } from './CrustScene.js';
import { loadCrustData } from './earthData.js';
import { getLayersForBody } from './earthLayers.js';

const ICONS = {
  X, Play, Pause, RotateCcw, MousePointer2, Tag, Move3d, Layers3,
  Map, Activity, Database, ScanLine, ChevronRight, CircleDot, Info, Crosshair,
  ChevronUp, ChevronDown,
};

const VIEWS = [
  { id: 'globe', index: '01', name: '真实地球', en: 'REAL GLOBE' },
  { id: 'cutaway', index: '02', name: '剖切球壳', en: 'CUTAWAY' },
  { id: 'plates', index: '03', name: '板块俯视', en: 'PLATE VIEW' },
  { id: 'section', index: '04', name: '地震剖面', en: 'SEISMIC SECTION' },
];

const SWITCHES = [
  { id: 'boundaries', name: 'PB2002 边界', detail: '241 条' },
  { id: 'earthquakes', name: '地震事件', detail: '7,335 条' },
  { id: 'depth', name: '震源深度', detail: '0–700 km' },
  { id: 'annotations', name: '板块标注', detail: '54 个' },
];

export class CrustLab {
  constructor({ onClose } = {}) {
    this.onClose = onClose;
    this.isOpen = false;
    this.body = null;
    this.layers = [];
    this.progress = 0;
    this.playing = false;
    this.playFrame = null;
    this.playStart = 0;
    this.playFrom = 0;
    this.closeTimer = null;
    this.introTimers = [];
    this.data = null;
    this.switchesState = { boundaries: true, earthquakes: true, depth: true, annotations: false };
    this.labelsVisible = false;
    this.buildLayout();
    this.cacheElements();
    this.scene = new CrustScene(this.canvas, this.labelLayer, {
      onViewChange: (view) => this.setActiveView(view),
      onCutChange: ({ azimuth, opening }) => this.updateCutReadout(azimuth, opening),
      onLayerSelect: (index) => this.selectLayer(index),
      onDataReady: (counts) => this.handleDataReady(counts),
    });
    this.bindEvents();
    this.refreshIcons();
    window.__crustLab = this;
  }

  buildLayout() {
    this.root = document.createElement('section');
    this.root.className = 'crust-lab';
    this.root.setAttribute('aria-hidden', 'true');
    this.root.innerHTML = `
      <div class="cl-ambient" aria-hidden="true"><span class="cl-nebula cl-nebula-a"></span><span class="cl-nebula cl-nebula-b"></span><span class="cl-noise"></span></div>
      <header class="cl-header">
        <button class="cl-brand" id="cl-brand" aria-label="返回太阳系">
          <span class="cl-brand-mark"><i data-lucide="crosshair"></i></span>
          <span>星渊 <small>CELESTIAL ATLAS</small></span>
        </button>
        <div class="cl-header-center"><span>EARTH CRUST LAB</span><i></i><b>地壳实验室</b></div>
        <div class="cl-header-actions">
          <span class="cl-live"><i></i><span id="cl-data-state">REAL DATA</span></span>
          <button class="cl-icon-button" id="cl-close" title="退出实验室" aria-label="退出实验室"><i data-lucide="x"></i></button>
        </div>
      </header>

      <div class="cl-stage" id="cl-stage">
        <canvas id="cl-canvas" aria-label="可交互地球剖面"></canvas>
        <div class="cl-label-layer" id="cl-label-layer"></div>
        <div class="cl-stage-note"><i data-lucide="mouse-pointer-2"></i><span>拖拽旋转 · 滚轮缩放 · 拖动剖切环改变剖角</span></div>
        <div class="cl-version">BUILD 03 / TRUE THREE.JS GEOMETRY</div>
        <div class="cl-loading" id="cl-loading">
          <span class="cl-spinner"></span>
          <b id="cl-loading-title">正在构建真实球壳</b>
          <small id="cl-loading-detail">TEXTURES · SHELLS · PLATE DATA</small>
        </div>
      </div>

      <aside class="cl-title-panel" id="cl-title-panel">
        <div class="cl-breadcrumb">本星系群 <i></i> 太阳系 <i></i> <b id="cl-breadcrumb-body">地球</b></div>
        <span class="cl-overline" id="cl-overline">EARTH / CRUST LAB · 01</span>
        <h1><span id="cl-title-name">地壳</span><em>实验室</em></h1>
        <p class="cl-title-en" id="cl-title-en">EARTH CRUST LAB</p>
        <p class="cl-summary" id="cl-summary">切开真实地球，在五层暖色结构中阅读 46 亿年的热与压力。</p>
        <div class="cl-title-rule"></div>
        <div class="cl-data-grid">
          <div><span>PB2002 BOUNDARIES</span><strong id="cl-stat-plates">241</strong><small>真实板块线段</small></div>
          <div><span>USGS EVENTS</span><strong id="cl-stat-quakes">7,335</strong><small>1975–2025 快照</small></div>
        </div>
        <div class="cl-source-stack">
          <span><i data-lucide="database"></i>Three.js Earth imagery</span>
          <span><i data-lucide="map"></i>Bird 2003 · PB2002</span>
          <span><i data-lucide="activity"></i>USGS ComCat</span>
        </div>
      </aside>

      <aside class="cl-console" id="cl-console" aria-label="地壳控制台">
        <div class="cl-console-head">
          <div><span class="cl-console-overline">CONTROL DECK</span><h2>剖面控制台</h2></div>
          <div class="cl-console-actions">
            <span class="cl-console-status"><i></i>LIVE</span>
            <div class="cl-console-grip" id="cl-console-resizer" title="拖动调整控制台高度" aria-hidden="true"><i></i><i></i><i></i></div>
            <button class="cl-console-toggle" id="cl-console-toggle" title="收起控制台" aria-label="收起控制台" aria-expanded="true"><i data-lucide="chevron-up"></i></button>
          </div>
        </div>

        <section class="cl-section cl-view-section">
          <div class="cl-section-heading"><span>视角</span><small>FOUR VIEWS</small></div>
          <div class="cl-view-grid" id="cl-view-grid">
            ${VIEWS.map((view) => `<button class="cl-view-button ${view.id === 'cutaway' ? 'active' : ''}" data-view="${view.id}"><span class="cl-view-index">${view.index}</span><span><b>${view.name}</b><small>${view.en}</small></span></button>`).join('')}
          </div>
        </section>

        <section class="cl-section">
          <div class="cl-section-heading"><span>剖切与剥离</span><small>CUT & PEEL</small></div>
          <div class="cl-readout"><span>方位 <b id="cl-azimuth">38°</b></span><span><span id="cl-open-readout-label">开口</span> <b id="cl-opening">90°</b></span></div>
          <label class="cl-slider-row"><span id="cl-open-slider-label">剖切开口</span><input id="cl-opening-range" type="range" min="18" max="112" step="1" value="90" /><em id="cl-opening-value">90°</em></label>
          <label class="cl-slider-row"><span>剥离进度</span><input id="cl-peel-range" type="range" min="0" max="100" step="1" value="0" /><em id="cl-peel-value">0%</em></label>
          <div class="cl-drag-hint"><i data-lucide="move-3d"></i><span>拖动球缘剖切环，改变剖切方位</span></div>
        </section>

        <section class="cl-section cl-earth-only" id="cl-plate-section">
          <div class="cl-section-heading"><span>板块与地震</span><small>REAL PB2002 / USGS</small></div>
          <div class="cl-switch-list" id="cl-switch-list">
            ${SWITCHES.map((item) => `<button class="cl-switch-row active" data-switch="${item.id}"><span class="cl-switch-track"><i></i></span><span class="cl-switch-copy"><b>${item.name}</b><small>${item.detail}</small></span></button>`).join('')}
          </div>
        </section>

        <section class="cl-section">
          <div class="cl-section-heading"><span>地层图例</span><small>CENTRE → SURFACE</small></div>
          <div class="cl-layer-legend" id="cl-layer-legend"></div>
        </section>

        <div class="cl-console-foot"><span>DATA SNAPSHOT · VERIFIED</span><span id="cl-data-badge">PB2002 / USGS</span></div>
      </aside>

      <div class="cl-bottom" id="cl-bottom">
        <div class="cl-bottom-main">
          <button class="cl-play" id="cl-play" aria-label="播放剖面"><i data-lucide="play"></i></button>
          <div class="cl-timeline-wrap">
            <div class="cl-timeline-head"><span>剖面播控 / SECTION PLAYBACK</span><strong id="cl-timecode">00:00</strong></div>
            <input id="cl-timeline" class="cl-timeline" type="range" min="0" max="100" step="1" value="0" />
            <div class="cl-timeline-ticks" id="cl-timeline-ticks">${this.layersMarkup()}</div>
          </div>
          <span class="cl-timeline-percent" id="cl-timeline-percent">0%</span>
        </div>
        <div class="cl-bottom-quick">
          <button class="cl-quiet-button" id="cl-labels-toggle"><i data-lucide="tag"></i><span>地层标注</span><em>OFF</em></button>
          <button class="cl-quiet-button" id="cl-reset"><i data-lucide="rotate-ccw"></i><span>重置视角</span></button>
          <i class="cl-quick-divider"></i>
          <span class="cl-interaction"><i data-lucide="mouse-pointer-2"></i>拖转 / 缩放</span>
          <button class="cl-exit" id="cl-exit-button"><span>退出实验室</span><i data-lucide="chevron-right"></i></button>
        </div>
      </div>

      <article class="cl-layer-card" id="cl-layer-card" aria-live="polite">
        <div class="cl-card-head"><span class="cl-card-overline"><i data-lucide="scan-line"></i>LAYER FILE / <b id="cl-card-index">01</b></span><button class="cl-card-close" id="cl-card-close"><i data-lucide="x"></i></button></div>
        <div class="cl-card-title"><span class="cl-card-swatch" id="cl-card-swatch"></span><div><span id="cl-card-type">内部地层</span><h3 id="cl-card-name">地球内核</h3><small id="cl-card-en">INNER CORE</small></div></div>
        <p class="cl-card-desc" id="cl-card-desc"></p>
        <div class="cl-card-stats" id="cl-card-stats"></div>
        <ul class="cl-card-facts" id="cl-card-facts"></ul>
      </article>

      <div class="cl-toast" id="cl-toast" role="status"></div>
    `;
    document.querySelector('#app').appendChild(this.root);
  }

  layersMarkup() {
    return ['内核', '外核', '下地幔', '上地幔', '地壳'].map((name, index) => `<span data-tick="${index}"><i></i><small>${name}</small></span>`).join('');
  }

  cacheElements() {
    const $ = (selector) => this.root.querySelector(selector);
    this.canvas = $('#cl-canvas');
    this.labelLayer = $('#cl-label-layer');
    this.loading = $('#cl-loading');
    this.loadingTitle = $('#cl-loading-title');
    this.loadingDetail = $('#cl-loading-detail');
    this.layerLegend = $('#cl-layer-legend');
    this.layerCard = $('#cl-layer-card');
    this.dataState = $('#cl-data-state');
    this.dataBadge = $('#cl-data-badge');
    this.openingRange = $('#cl-opening-range');
    this.openingValue = $('#cl-opening-value');
    this.peelRange = $('#cl-peel-range');
    this.peelValue = $('#cl-peel-value');
    this.timeline = $('#cl-timeline');
    this.timelinePercent = $('#cl-timeline-percent');
    this.timelineTicks = $('#cl-timeline-ticks');
    this.timecode = $('#cl-timecode');
    this.playButton = $('#cl-play');
    this.labelsToggle = $('#cl-labels-toggle');
    this.consoleEl = $('#cl-console');
    this.consoleToggle = $('#cl-console-toggle');
    this.consoleResizer = $('#cl-console-resizer');
  }

  bindEvents() {
    this.root.querySelector('#cl-brand').addEventListener('click', () => this.close());
    this.root.querySelector('#cl-close').addEventListener('click', () => this.close());
    this.root.querySelector('#cl-exit-button').addEventListener('click', () => this.close());
    this.root.querySelector('#cl-card-close').addEventListener('click', () => this.hideLayerCard());
    this.root.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => this.changeView(button.dataset.view)));
    this.root.querySelectorAll('[data-switch]').forEach((button) => button.addEventListener('click', () => this.toggleSwitch(button.dataset.switch)));
    this.root.querySelector('#cl-play').addEventListener('click', () => this.togglePlayback());
    this.root.querySelector('#cl-reset').addEventListener('click', () => this.reset());
    this.root.querySelector('#cl-labels-toggle').addEventListener('click', () => this.toggleLabels());
    this.consoleToggle?.addEventListener('click', () => {
      this.setConsoleCollapsed(!this.consoleEl.classList.contains('cl-collapsed'));
    });
    this.bindConsoleResize();
    this.openingRange.addEventListener('input', () => {
      this.pausePlayback();
      const value = Number(this.openingRange.value);
      this.scene.setOpening(value);
      this.updateCutReadout(this.scene.azimuth, value);
    });
    this.peelRange.addEventListener('input', () => {
      this.pausePlayback();
      this.setProgress(Number(this.peelRange.value) / 100);
    });
    this.timeline.addEventListener('input', () => {
      this.pausePlayback();
      this.setProgress(Number(this.timeline.value) / 100);
    });
    window.addEventListener('keydown', (event) => {
      if (!this.isOpen) return;
      this.handleKey(event);
    });
  }

  refreshIcons() {
    createIcons({ icons: ICONS, attrs: { 'aria-hidden': 'true' } });
  }

  handleKey(event) {
    if (!this.isOpen) return;
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName) && event.code !== 'Space') return;
    if (event.key === 'Escape') {
      if (this.layerCard.classList.contains('visible')) this.hideLayerCard();
      else this.close();
      return;
    }
    if (['1', '2', '3', '4'].includes(event.key)) {
      const view = VIEWS[Number(event.key) - 1];
      if (view && !this.root.querySelector(`[data-view="${view.id}"]`).disabled) this.changeView(view.id);
    }
    if (event.code === 'Space') {
      event.preventDefault();
      this.togglePlayback();
    }
    if (event.key.toLowerCase() === 'l') this.toggleLabels();
    if (event.key.toLowerCase() === 'r') this.reset();
  }

  async open(body, layers) {
    if (this.isOpen) return;
    clearTimeout(this.closeTimer);
    this.isOpen = true;
    this.body = body;
    this.layers = layers?.length ? layers : getLayersForBody(body);
    this.progress = 0;
    this.playing = false;
    this.root.classList.remove('closing');
    this.root.classList.add('open');
    this.root.setAttribute('aria-hidden', 'false');
    this.renderTitle(body);
    this.renderLayerLegend();
    this.syncViewAvailability(body);
    this.resetControls();
    this.showLoading('正在构建真实球壳', 'GEOMETRY · FIVE LAYERS · TEXTURES');
    this.hideLayerCard();
    this.refreshIcons();
    requestAnimationFrame(() => this.scene.resize());
    try {
      await this.scene.setBody(body, this.layers);
      if (!this.isOpen) return;
      const half = body.id !== 'earth';
      const defaultAzimuth = half ? 90 : 38;
      this.scene.setCutAzimuth(defaultAzimuth);
      this.scene.setOpening(half ? 100 : 90);
      this.updateCutReadout(defaultAzimuth, half ? 100 : 90);
      this.scene.setPeel(0);
      this.setProgress(0);
      this.scene.start();
      this.scene.resize();
      this.scene.setLabelsVisible(false);
      this.scene.setSwitch('boundaries', true);
      this.scene.setSwitch('earthquakes', true);
      this.scene.setSwitch('depth', true);
      this.scene.setSwitch('annotations', false);
      if (body.id === 'earth') {
        // 先在加载层内把真实板块/地震数据构建完，再进行“入场动画”，
        // 避免在剖面揭示动画进行时主线程被数据构建卡住（造成“卡一下”）。
        this.dataState.textContent = 'LOADING DATA';
        this.dataState.parentElement.classList.add('loading');
        await this.loadData();
      } else {
        this.dataState.textContent = 'NASA MODEL';
        this.dataState.parentElement.classList.remove('loading');
        this.setNonEarthDataState(body);
      }
      if (!this.isOpen) return;
      // 预热剖面渲染：加载遮罩仍在时先渲染几帧剖面，提前编译着色器、上传几何，
      // 避免“揭开切口”动画开始时的首次渲染卡顿（地球数据量大，这一帧最重）。
      this.scene.setView('cutaway', true);
      await new Promise((resolve) => {
        let n = 0;
        const step = () => { n += 1; if (n >= 3) resolve(); else requestAnimationFrame(step); };
        requestAnimationFrame(step);
      });
      if (!this.isOpen) return;
      this.hideLoading();
      this.startIntro();
    } catch (error) {
      console.error('Crust lab scene failed:', error);
      this.showError('地壳模型初始化失败');
    }
  }

  async loadData() {
    try {
      this.loading.classList.add('inline');
      this.loading.style.display = 'flex';
      this.loadingTitle.textContent = '载入真实板块与地震';
      this.loadingDetail.textContent = 'PB2002 · USGS COM CAT · VERIFYING COUNTS';
      this.loading.classList.remove('hidden');
      const data = await loadCrustData();
      if (!this.isOpen || this.body?.id !== 'earth') return;
      this.data = data;
      await this.scene.setEarthData(data);
      this.root.querySelector('#cl-stat-plates').textContent = data.counts.boundaries.toLocaleString('en-US');
      this.root.querySelector('#cl-stat-quakes').textContent = data.counts.earthquakes.toLocaleString('en-US');
      this.dataBadge.textContent = `${data.counts.boundaries} / ${data.counts.earthquakes.toLocaleString('en-US')}`;
      this.dataState.textContent = 'REAL DATA';
      this.dataState.parentElement.classList.remove('loading');
      this.hideLoading();
    } catch (error) {
      console.error('Crust data failed:', error);
      this.dataState.textContent = 'DATA ERROR';
      this.dataState.parentElement.classList.remove('loading');
      this.dataBadge.textContent = '加载失败 · 未生成假数据';
      this.showToast('真实数据加载失败，未使用任何替代或伪造数据');
      this.hideLoading();
    }
  }

  bindConsoleResize() {
    const panel = this.consoleEl;
    const handle = this.consoleResizer;
    if (!panel || !handle) return;
    let dragging = false;
    let startY = 0;
    let startHeight = 0;
    let bottomAnchored = false;
    const onMove = (event) => {
      if (!dragging) return;
      const maxHeight = Math.min(window.innerHeight * 0.6, window.innerHeight - 150);
      const delta = event.clientY - startY;
      const next = bottomAnchored ? startHeight - delta : startHeight + delta;
      const height = Math.max(150, Math.min(maxHeight, next));
      panel.style.height = `${height}px`;
      panel.style.maxHeight = '60vh';
    };
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      document.body.classList.remove('cl-resizing');
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', endDrag);
    };
    handle.addEventListener('pointerdown', (event) => {
      if (panel.classList.contains('cl-collapsed')) return;
      event.preventDefault();
      event.stopPropagation();
      const rect = panel.getBoundingClientRect();
      dragging = true;
      startY = event.clientY;
      startHeight = rect.height;
      bottomAnchored = window.innerWidth <= 650;
      document.body.classList.add('cl-resizing');
      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', endDrag);
    });
  }

  setConsoleCollapsed(collapsed) {
    const panel = this.consoleEl;
    const toggle = this.consoleToggle;
    if (!panel || !toggle) return;
    if (collapsed) {
      this._consoleRestoreHeight = panel.getBoundingClientRect().height;
      panel.classList.add('cl-collapsed');
      panel.style.height = '';
      panel.style.maxHeight = '';
      toggle.innerHTML = '<i data-lucide="chevron-down"></i>';
      toggle.title = '展开控制台';
      toggle.setAttribute('aria-expanded', 'false');
      // 控制台收起后，把 3D 视图推近一些，让球体铺满可用空间。
      this.scene.zoomBy?.(1.18);
    } else {
      panel.classList.remove('cl-collapsed');
      const restore = this._consoleRestoreHeight
        ? Math.min(this._consoleRestoreHeight, window.innerHeight * 0.6)
        : 0;
      if (restore) panel.style.height = `${restore}px`;
      toggle.innerHTML = '<i data-lucide="chevron-up"></i>';
      toggle.title = '收起控制台';
      toggle.setAttribute('aria-expanded', 'true');
      this.scene.zoomBy?.(1 / 1.18);
    }
    this.refreshIcons();
    requestAnimationFrame(() => this.scene.resize());
  }

  renderTitle(body) {
    const isEarth = body.id === 'earth';
    this.root.querySelector('#cl-breadcrumb-body').textContent = body.name;
    this.root.querySelector('#cl-overline').textContent = `${body.en} / ${isEarth ? 'CRUST' : 'INTERIOR'} LAB · 01`;
    this.root.querySelector('#cl-title-name').textContent = isEarth ? '地壳' : body.name;
    this.root.querySelector('#cl-title-en').textContent = isEarth ? 'EARTH CRUST LAB' : `${body.en} INTERIOR LAB`;
    this.root.querySelector('#cl-summary').textContent = isEarth
      ? '切开真实地球，在五层暖色结构中阅读 46 亿年的热与压力。真实地表、PB2002 板块边界与 USGS 震源共同组成这幅可操作的剖面。'
      : body.description || '从完整外观进入分层内部结构，点击任意圈层读取知识卡片。';
    this.root.querySelector('.cl-console-overline').textContent = `${body.en} / CONTROL DECK`;
    this.root.querySelector('.cl-console-head h2').textContent = isEarth ? '地球剖面控制台' : `${body.name}剖面控制台`;
    this.root.querySelector('#cl-title-panel').classList.toggle('non-earth', !isEarth);
    this.root.querySelector('.cl-header-center > span').textContent = `${body.en} ${isEarth ? 'CRUST LAB' : 'INTERIOR LAB'}`;
    this.root.querySelector('.cl-header-center > b').textContent = `${isEarth ? '地壳' : body.name}实验室`;
    this.root.querySelector('#cl-view-grid [data-view="globe"] b').textContent = isEarth ? '真实地球' : '真实外观';
    this.root.querySelector('#cl-view-grid [data-view="globe"] small').textContent = isEarth ? 'REAL GLOBE' : 'REAL BODY';
    this.root.querySelector('#cl-view-grid [data-view="cutaway"] b').textContent = isEarth ? '剖切球壳' : '内部剖面';
    const sourceStack = this.root.querySelector('.cl-source-stack');
    sourceStack.innerHTML = isEarth
      ? '<span><i data-lucide="database"></i>Three.js Earth imagery</span><span><i data-lucide="map"></i>Bird 2003 · PB2002</span><span><i data-lucide="activity"></i>USGS ComCat</span>'
      : `<span><i data-lucide="database"></i>${body.name} · NASA / ESA structure references</span><span><i data-lucide="layers-3"></i>Visualised interior model</span>`;
    if (isEarth) {
      const platesCard = this.root.querySelector('#cl-stat-plates').parentElement;
      const quakesCard = this.root.querySelector('#cl-stat-quakes').parentElement;
      platesCard.querySelector('span').textContent = 'PB2002 BOUNDARIES';
      platesCard.querySelector('small').textContent = '真实板块线段';
      quakesCard.querySelector('span').textContent = 'USGS EVENTS';
      quakesCard.querySelector('small').textContent = '1975–2025 快照';
      this.root.querySelector('.cl-console-foot').innerHTML = '<span>DATA SNAPSHOT · VERIFIED</span><span id="cl-data-badge">PB2002 / USGS</span>';
      this.dataBadge = this.root.querySelector('#cl-data-badge');
    }
    const sliderLabel = this.root.querySelector('#cl-open-slider-label');
    const readoutLabel = this.root.querySelector('#cl-open-readout-label');
    if (sliderLabel) sliderLabel.textContent = isEarth ? '剖切开口' : '层间展开';
    if (readoutLabel) readoutLabel.textContent = isEarth ? '开口' : '展开';
    if (this.openingRange) {
      this.openingRange.min = isEarth ? '18' : '20';
      this.openingRange.max = isEarth ? '112' : '160';
    }
    this.refreshIcons();
  }

  syncViewAvailability(body) {
    const isEarth = body.id === 'earth';
    this.root.querySelectorAll('[data-view]').forEach((button) => {
      const disabled = !isEarth && ['plates', 'section'].includes(button.dataset.view);
      button.disabled = disabled;
      button.title = disabled ? '当前天体暂无同源板块与地震数据' : '';
      button.classList.toggle('disabled', disabled);
    });
    this.root.querySelector('#cl-plate-section').classList.toggle('disabled', !isEarth);
    this.root.querySelector('#cl-plate-section').style.display = isEarth ? '' : 'none';
    this.root.querySelector('#cl-plate-section').querySelectorAll('button').forEach((button) => { button.disabled = !isEarth; });
    this.root.querySelector('#cl-plate-section').title = isEarth ? '' : '当前天体暂无 PB2002 板块与 USGS 地震同源数据';
  }

  setNonEarthDataState(body) {
    this.root.querySelector('#cl-stat-plates').textContent = '—';
    this.root.querySelector('#cl-stat-quakes').textContent = '—';
    this.root.querySelector('#cl-stat-plates').parentElement.querySelector('span').textContent = 'STRUCTURE MODEL';
    this.root.querySelector('#cl-stat-quakes').parentElement.querySelector('span').textContent = 'DATA STATUS';
    this.root.querySelector('#cl-stat-plates').parentElement.querySelector('small').textContent = 'NASA / ESA 结构资料';
    this.root.querySelector('#cl-stat-quakes').parentElement.querySelector('small').textContent = '无同源板块/地震数据';
    this.root.querySelector('.cl-console-foot').innerHTML = '<span>STRUCTURE MODEL · NON-EARTH</span><span id="cl-data-badge">STRUCTURE ONLY</span>';
    this.dataBadge = this.root.querySelector('#cl-data-badge');
  }

  renderLayerLegend() {
    this.layerLegend.innerHTML = this.layers.map((layer, index) => `
      <button class="cl-legend-row" data-layer="${index}" style="--layer-color:${layer.color};--layer-color-end:${layer.colorEnd || layer.color}">
        <span class="cl-legend-line"></span>
        <span class="cl-legend-name"><b>${layer.name}</b><small>${layer.en}</small></span>
        <span class="cl-legend-depth">${layer.ratio ? `${Math.round(layer.ratio * 100)}% R` : ''}</span>
        <i data-lucide="chevron-right"></i>
      </button>`).join('');
    this.layerLegend.querySelectorAll('[data-layer]').forEach((button) => button.addEventListener('click', () => this.selectLayer(Number(button.dataset.layer))));
    this.rebuildTimelineTicks();
  }

  rebuildTimelineTicks() {
    this.timelineTicks.innerHTML = this.layers.map((layer, index) => `<span data-tick="${index}"><i></i><small>${layer.name.replace(/^地球/, '')}</small></span>`).join('');
    const width = 100 / this.layers.length;
    this.timelineTicks.querySelectorAll('[data-tick]').forEach((tick) => { tick.style.width = `${width}%`; });
  }

  updateViewUI(view) {
    this.root.querySelectorAll('[data-view]').forEach((button) => button.classList.toggle('active', button.dataset.view === view));
  }

  setActiveView(view) {
    this.updateViewUI(view);
    if (view !== 'cutaway') this.hideLayerCard();
  }

  changeView(view) {
    if (!this.isOpen) return;
    this.clearIntro();
    this.pausePlayback();
    this.scene.setLidReveal(0);
    const button = this.root.querySelector(`[data-view="${view}"]`);
    if (!button || button.disabled) return;
    this.scene.setView(view);
    this.hideLayerCard();
  }

  toggleSwitch(name) {
    if (!this.isOpen || this.root.querySelector('#cl-plate-section').classList.contains('disabled')) return;
    this.switchesState[name] = !this.switchesState[name];
    const button = this.root.querySelector(`[data-switch="${name}"]`);
    button?.classList.toggle('active', this.switchesState[name]);
    this.scene.setSwitch(name, this.switchesState[name]);
  }

  selectLayer(index) {
    if (!this.isOpen) return;
    const layer = this.layers[index];
    if (!layer) return;
    if (this.scene.view !== 'cutaway') this.changeView('cutaway');
    this.scene.setSelectedLayer(index);
    this.scene.setHoveredLayer(index);
    this.showLayerCard(layer, index);
  }

  showLayerCard(layer, index) {
    this.layerCard.classList.add('visible');
    this.root.querySelector('#cl-card-index').textContent = String(index + 1).padStart(2, '0');
    this.root.querySelector('#cl-card-swatch').style.setProperty('--card-color', layer.color);
    this.root.querySelector('#cl-card-type').textContent = layer.depthRange || '内部地层';
    this.root.querySelector('#cl-card-name').textContent = layer.name;
    this.root.querySelector('#cl-card-en').textContent = layer.en;
    this.root.querySelector('#cl-card-desc').textContent = layer.description;
    const stats = layer.stats || [
      { label: '深度范围', value: layer.depthRange || '—' },
      { label: '主要组成', value: layer.composition || '—' },
      { label: '物态', value: layer.state || '—' },
      { label: '温度参考', value: layer.temperature || '—' },
    ];
    this.root.querySelector('#cl-card-stats').innerHTML = stats.map((stat) => `<div><span>${stat.label}</span><strong>${stat.value}</strong></div>`).join('');
    this.root.querySelector('#cl-card-facts').innerHTML = (layer.facts || []).map((fact) => `<li>${fact}</li>`).join('');
    this.layerLegend.querySelectorAll('[data-layer]').forEach((button) => button.classList.toggle('active', Number(button.dataset.layer) === index));
    this.updateTimelineSelection(index);
  }

  hideLayerCard() {
    this.layerCard.classList.remove('visible');
  }

  isHalfBody() {
    return !!this.body && this.body.id !== 'earth';
  }

  updateCutReadout(azimuth, opening) {
    const isHalf = this.isHalfBody();
    this.root.querySelector('#cl-azimuth').textContent = `${Math.round(azimuth)}°`;
    this.root.querySelector('#cl-opening').textContent = isHalf ? `${Math.round(opening)}%` : `${Math.round(opening)}°`;
    this.openingRange.value = String(Math.round(opening));
    this.openingValue.textContent = isHalf ? `${Math.round(opening)}%` : `${Math.round(opening)}°`;
    const min = isHalf ? 20 : 18;
    const max = isHalf ? 160 : 112;
    this.updateRangeFill(this.openingRange, (opening - min) / (max - min) * 100);
  }

  updateRangeFill(input, percent) {
    if (input) input.style.setProperty('--range-fill', `${Math.max(0, Math.min(100, percent))}%`);
  }

  resetControls() {
    this.switchesState = { boundaries: true, earthquakes: true, depth: true, annotations: false };
    this.labelsVisible = false;
    this.progress = 0;
    this.playing = false;
    const openDefault = this.isHalfBody() ? 100 : 90;
    this.openingRange.value = String(openDefault);
    this.openingValue.textContent = this.isHalfBody() ? `${openDefault}%` : `${openDefault}°`;
    this.peelRange.value = '0';
    this.peelValue.textContent = '0%';
    this.timeline.value = '0';
    this.timelinePercent.textContent = '0%';
    this.timecode.textContent = '00:00';
    this.updateRangeFill(this.peelRange, 0);
    this.updateRangeFill(this.timeline, 0);
    this.updateCutReadout(this.isHalfBody() ? 90 : 38, openDefault);
    this.labelLayer.classList.remove('show-labels');
    this.root.querySelectorAll('[data-switch]').forEach((button) => button.classList.toggle('active', button.dataset.switch !== 'annotations'));
    this.labelsToggle.classList.remove('active');
    this.labelsToggle.querySelector('em').textContent = 'OFF';
    this.updateViewUI('cutaway');
    this.updateTimelineSelection(-1);
    this.updatePlayButton();
  }

  setProgress(progress) {
    this.progress = THREE_CLAMP(progress, 0, 1);
    this.scene.setPeel(this.progress);
    const index = this.progress >= 1 ? this.layers.length - 1 : Math.max(-1, Math.floor(this.progress * this.layers.length) - (this.progress === 0 ? 1 : 0));
    this.scene.setSelectedLayer(index);
    this.peelRange.value = String(Math.round(this.progress * 100));
    this.peelValue.textContent = `${Math.round(this.progress * 100)}%`;
    this.timeline.value = String(Math.round(this.progress * 100));
    this.timelinePercent.textContent = `${Math.round(this.progress * 100)}%`;
    this.timecode.textContent = `00:${String(Math.round(this.progress * 9)).padStart(2, '0')}`;
    this.updateRangeFill(this.peelRange, this.progress * 100);
    this.updateRangeFill(this.timeline, this.progress * 100);
    this.updateTimelineSelection(index);
  }

  updateTimelineSelection(index) {
    this.timelineTicks.querySelectorAll('[data-tick]').forEach((tick) => tick.classList.toggle('active', Number(tick.dataset.tick) === index));
    this.layerLegend.querySelectorAll('[data-layer]').forEach((row) => row.classList.toggle('active', Number(row.dataset.layer) === index));
  }

  togglePlayback() {
    if (!this.isOpen) return;
    if (this.playing) {
      this.pausePlayback();
      return;
    }
    if (this.scene.view !== 'cutaway') this.changeView('cutaway');
    this.playing = true;
    this.playFrom = this.progress >= 0.999 ? 0 : this.progress;
    this.playStart = performance.now();
    this.updatePlayButton();
    const tick = (now) => {
      if (!this.playing) return;
      const next = Math.min(1, this.playFrom + (now - this.playStart) / 10500);
      this.setProgress(next);
      if (next >= 1) {
        this.pausePlayback();
        return;
      }
      this.playFrame = requestAnimationFrame(tick);
    };
    this.playFrame = requestAnimationFrame(tick);
  }

  pausePlayback() {
    this.playing = false;
    if (this.playFrame) cancelAnimationFrame(this.playFrame);
    this.playFrame = null;
    this.updatePlayButton();
  }

  updatePlayButton() {
    this.playButton.innerHTML = `<i data-lucide="${this.playing ? 'pause' : 'play'}"></i>`;
    this.playButton.setAttribute('aria-label', this.playing ? '暂停剖面' : '播放剖面');
    this.refreshIcons();
  }

  toggleLabels() {
    this.labelsVisible = !this.labelsVisible;
    this.scene.setLabelsVisible(this.labelsVisible);
    this.labelLayer.classList.toggle('show-labels', this.labelsVisible);
    this.labelsToggle.classList.toggle('active', this.labelsVisible);
    this.labelsToggle.querySelector('em').textContent = this.labelsVisible ? 'ON' : 'OFF';
  }

  startIntro() {
    this.clearIntro();
    if (!this.isOpen) return;
    // 阶段一：真实外表（完整球体）停留约 2 秒。
    // 先把“切口盖片”盖好，保证随后切入剖面视角时仍是一个完整球体，避免突然出现剖面的突兀感。
    this.scene.setLidReveal(1);
    this.scene.setView('globe', true);
    this.updateViewUI('globe');
    this.hideLayerCard();
    this.scene.setPeel(0);
    this.setProgress(0);
    this.pausePlayback();
    this.introTimers.push(
      window.setTimeout(() => {
        if (!this.isOpen) return;
        // 阶段二：切入剖面视角（此时盖片仍盖住缺口，看起来还是完整星球），再平滑揭开 → 先出现一个切口
        this.scene.setView('cutaway');
        this.updateViewUI('cutaway');
        this.hideLayerCard();
        this.animateLid(1, 0, 760).then(() => {
          if (!this.isOpen || this.playing) return;
          if (this.scene.view !== 'cutaway') return;
          // 阶段三：从 0% 逐层剥出，播放到 100%
          this.setProgress(0);
          this.togglePlayback();
        });
      }, 2000)
    );
  }

  animateLid(from, to, duration) {
    return new Promise((resolve) => {
      let elapsed = 0;
      let last = performance.now();
      const tick = (now) => {
        if (!this.isOpen) { resolve(); return; }
        // 限制单帧步进，避免偶发卡顿时动画直接跳到结尾
        elapsed += Math.min(48, Math.max(0, now - last));
        last = now;
        const t = Math.min(1, elapsed / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        this.scene.setLidReveal(from + (to - from) * eased);
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
  }

  clearIntro() {
    if (!this.introTimers) return;
    this.introTimers.forEach((timer) => clearTimeout(timer));
    this.introTimers = [];
  }

  reset() {
    this.clearIntro();
    this.hideLayerCard();
    this.pausePlayback();
    this.scene.setLidReveal(0);
    const half = this.isHalfBody();
    this.scene.setCutAzimuth(half ? 90 : 38);
    this.scene.setOpening(half ? 100 : 90);
    this.scene.setPeel(0);
    this.scene.setLabelsVisible(false);
    this.resetControls();
    this.changeView('cutaway');
    this.showToast('视角与剖面已重置');
  }

  handleDataReady(counts) {
    this.root.querySelector('#cl-stat-plates').textContent = counts.boundaries.toLocaleString('en-US');
    this.root.querySelector('#cl-stat-quakes').textContent = counts.earthquakes.toLocaleString('en-US');
  }

  showLoading(title, detail) {
    this.loading.classList.remove('hidden', 'inline');
    this.loading.style.display = 'flex';
    this.loadingTitle.textContent = title;
    this.loadingDetail.textContent = detail;
  }

  hideLoading() {
    this.loading.classList.add('hidden');
    this.loading.style.display = 'none';
  }

  showError(message) {
    this.dataState.textContent = 'ERROR';
    this.showToast(message);
    this.loadingTitle.textContent = message;
    this.loadingDetail.textContent = 'PLEASE RETRY';
    this.loading.classList.remove('hidden');
  }

  showToast(message) {
    const toast = this.root.querySelector('#cl-toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.clearIntro();
    this.pausePlayback();
    this.hideLayerCard();
    this.root.classList.add('closing');
    this.root.setAttribute('aria-hidden', 'true');
    clearTimeout(this.closeTimer);
    this.closeTimer = setTimeout(() => {
      this.scene.stop();
      this.root.classList.remove('open', 'closing');
      this.onClose?.();
    }, 360);
  }
}

function THREE_CLAMP(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
