import {
  createIcons, Orbit, Telescope, BookOpen, Maximize2, Minimize2, Gauge,
  ArrowUpRight, ArrowRight, ChevronRight, X, Search, Play, Pause, RotateCcw,
  Route, Tags, MousePointer2, Sparkles, Sun, Globe2, Focus, ScanLine,
  CircleHelp, Move3d, Info, Home, CircleDot, Waypoints, Command, Mouse,
  ZoomIn, Check, Navigation, Timer, Eye, SlidersHorizontal, Layers3,
  Scaling, ChevronsUpDown, EyeOff, PanelRightOpen, RefreshCw,
} from 'lucide';
import { ALL_BODIES, SOLAR_BODIES, GALAXY_LANDMARKS, LANDMARK_MAP, MAJOR_MOON_COUNT } from './data.js';
import { streamIntro } from './llm.js';

const ICONS = {
  Orbit, Telescope, BookOpen, Maximize2, Minimize2, Gauge, ArrowUpRight, ArrowRight,
  ChevronRight, X, Search, Play, Pause, RotateCcw, Route, Tags, MousePointer2,
  Sparkles, Sun, Globe2, Focus, ScanLine, CircleHelp, Move3d, Info, Home, CircleDot,
  Waypoints, Command, Mouse, ZoomIn, Check, Navigation, Timer, Eye, SlidersHorizontal, Layers3,
  Scaling, ChevronsUpDown, EyeOff, PanelRightOpen, RefreshCw,
};

const SOLAR_OVERVIEW = {
  id: 'solar-overview', name: '太阳系', en: 'SOLAR SYSTEM', type: '单恒星行星系统', color: '#e8c78e',
  description: '太阳与受其引力约束的行星、矮行星、卫星和小天体共同组成太阳系。选择任意天体即可靠近观察，聚焦巨行星后还能辨认其主要卫星的运动。',
  stats: [{ label: '行星', value: '8 颗' }, { label: '本场景主要卫星', value: `${MAJOR_MOON_COUNT} 颗` }, { label: '系统年龄', value: '约 46 亿年' }, { label: '中心恒星', value: '太阳 · G2V' }],
  facts: ['天体尺寸与距离经过非线性视觉缩放', '点击天体或下方目的地即可聚焦', '主要卫星拥有独立轨道与资料'],
};

function formatOrbit(days) {
  if (days === undefined || days === null || days === 0) return '—';
  const absolute = Math.abs(days);
  let value;
  if (absolute < 2) value = `${(absolute * 24).toFixed(1)} 小时`;
  else if (absolute < 1000) value = `${absolute.toLocaleString('zh-CN')} 天`;
  else value = `约 ${(absolute / 365.25).toFixed(absolute > 30000 ? 0 : 1)} 年`;
  return days < 0 ? `${value} · 逆行` : value;
}

function sourceLabel(body) {
  const id = body?.id;
  if (id === 'pluto' || id === 'charon') return 'NASA 新视野号 · JHUAPL';
  if (id === 'earth') return 'NASA Blue Marble / USGS';
  if (id === 'sun') return 'NASA / SDO';
  if (id === 'solar-overview') return 'NASA Planet Fact Sheet / JPL Horizons';
  if (id === 'core') return 'NASA / EHT';
  if (body?.level === 'object') return 'NASA / ESA / ESO 星云星团资料';
  if (body?.kind === 'moon') return 'NASA / JPL 卫星资料';
  if (body?.kind === 'planet' || body?.kind === 'dwarf' || body?.kind === 'star') return 'NASA Planet Fact Sheet / JPL';
  return 'NASA / ESA';
}

function bodyStats(body) {
  if (body.stats) return body.stats;
  if (body.kind === 'moon') {
    return [
      { label: '直径', value: body.diameter },
      { label: '母行星', value: body.parentName },
      { label: '绕行周期', value: formatOrbit(body.orbitPeriod) },
      { label: '表面温度', value: body.temperature },
    ];
  }
  if (body.kind === 'star') {
    return [
      { label: '直径', value: body.diameter },
      { label: '自转周期', value: body.rotationPeriod },
      { label: '表面温度', value: body.temperature },
      { label: '距地球', value: '约 1 AU' },
    ];
  }
  return [
    { label: '直径', value: body.diameter },
    { label: '距太阳', value: body.distanceFromSun },
    { label: '公转周期', value: formatOrbit(body.orbitPeriod) },
    { label: '自转周期', value: body.rotationPeriod },
  ];
}

function sphereStyle(body) {
  const image = body.texture ? `,url('/textures/${body.texture}')` : '';
  return `--orb-color:${body.color || '#82929d'};--orb-image:radial-gradient(circle at 32% 26%,rgba(255,255,255,.2),transparent 48%)${image}`;
}

export class ObservatoryUI {
  constructor(root, callbacks = {}) {
    this.root = root;
    this.callbacks = callbacks;
    this.mode = 'galaxy';
    this.selectedId = 'galaxy';
    this.atlasFilter = 'all';
    this.interiorMode = false;
    this.currentInteriorLayers = [];
    this.currentInteriorBody = null;
    this.toastTimer = null;
    this.renderLayout();
    this.cacheElements();
    this.bindEvents();
    this.setupPanelControls();
    this.renderDestinations('galaxy');
    this.renderAtlas();
    this.renderGalaxyCatalog();
    this.root.querySelector('#catalog-toggle')?.classList.add('available');
    this.catalog?.classList.add('available');
    this.showInfo(LANDMARK_MAP.get('galaxy'));
    this.refreshIcons();
  }

  renderLayout() {
    this.root.innerHTML = `
      <div class="experience">
        <div id="scene-container" class="scene-container" aria-label="可交互的三维宇宙场景"></div>
        <div id="label-layer" class="label-layer"></div>
        <div class="scene-vignette"></div>
        <div class="scene-noise"></div>

        <header class="topbar">
          <button class="brand" id="brand-home" aria-label="返回银河全景">
            <span class="brand-symbol"><i data-lucide="orbit"></i></span>
            <span class="brand-name">星渊 <small>CELESTIAL ATLAS</small></span>
          </button>
          <nav class="main-nav" aria-label="主导航">
            <button class="nav-button active" data-nav="explore">探索宇宙</button>
            <button class="nav-button" data-nav="atlas">天体图鉴 <span class="nav-count">${ALL_BODIES.length}</span></button>
            <button class="nav-button" data-nav="guide">观测指南</button>
          </nav>
          <div class="top-actions">
            <span class="live-status"><i class="live-dot"></i>LIVE RENDER</span>
            <button class="icon-button catalog-button" id="catalog-toggle" title="天体目录" aria-label="天体目录"><i data-lucide="book-open"></i></button>
            <button class="icon-button quality-button" id="quality-toggle" title="切换渲染画质" aria-label="切换渲染画质"><i data-lucide="gauge"></i></button>
            <button class="icon-button" id="fullscreen-toggle" title="全屏观测" aria-label="全屏观测"><i data-lucide="maximize-2"></i></button>
          </div>
        </header>

        <aside class="galaxy-catalog" id="galaxy-catalog" aria-label="天体目录" aria-hidden="true">
          <div class="gc-head">
            <span class="gc-overline">CATALOG</span><b>天体目录</b>
            <div class="panel-tools">
              <button class="ptool" id="gc-size" title="切换尺寸" aria-label="切换目录尺寸"><i data-lucide="scaling"></i></button>
              <button class="ptool" id="gc-shrink" title="收起 / 展开" aria-label="收起或展开目录"><i data-lucide="chevrons-up-down"></i></button>
              <button class="gc-close" id="gc-close" aria-label="隐藏目录"><i data-lucide="eye-off"></i></button>
            </div>
          </div>
          <div class="gc-list" id="gc-list"></div>
          <div class="panel-resizer" id="gc-resizer" title="拖动调整大小" aria-hidden="true"></div>
        </aside>

        <main class="interface">
          <div class="view-index" id="view-index">VIEW 01 / LOCAL GROUP</div>
          <div class="mode-switch" role="group" aria-label="场景模式">
            <button class="mode-button active" data-mode="galaxy"><i data-lucide="sparkles"></i>银河全景</button>
            <button class="mode-button" data-mode="solar"><i data-lucide="orbit"></i>太阳系</button>
          </div>

          <section class="hero" id="hero">
            <div class="breadcrumb"><i data-lucide="home"></i><span id="breadcrumb-root">本星系群</span><i data-lucide="chevron-right"></i><span class="current" id="breadcrumb-current">银河系</span></div>
            <div class="eyebrow" id="hero-eyebrow">INTERSTELLAR OBSERVATORY / 01</div>
            <h1 id="hero-title">银河系<span class="hero-title-en" id="hero-title-en">MILKY WAY GALAXY</span></h1>
            <p class="hero-description" id="hero-description">在千亿颗恒星之间，寻找我们的坐标。拖拽旋转银河，滚轮缩放视野，或直接进入太阳系，开启一场近距离的行星探索。</p>
            <button class="primary-button" id="primary-explore"><span>进入太阳系</span><i data-lucide="arrow-up-right"></i></button>
            <div class="hero-meta" id="hero-meta"><span>SBbc SPIRAL</span><i></i><span>100,000 LY</span><i></i><span>13.6 GYR</span></div>
          </section>

          <section class="interior-browser" id="interior-browser" aria-label="内部地层选择">
            <div class="interior-overline"><span><i data-lucide="layers-3"></i>INTERNAL STRUCTURE</span><button id="interior-exit" aria-label="退出内部剖面"><i data-lucide="x"></i></button></div>
            <div class="interior-heading"><span id="interior-body-en">CELESTIAL BODY</span><h2 id="interior-body-name">内部结构</h2><p>EXPLODED CUTAWAY MODEL · 由中心至表面</p></div>
            <div class="interior-layers" id="interior-layers"></div>
            <div class="interior-tip"><i data-lucide="mouse-pointer-2"></i><span>点击模型地层或列表，查看知识卡片</span></div>
          </section>

          <aside class="detail-panel" id="detail-panel" aria-live="polite">
            <div class="panel-overline">
              <span><i data-lucide="scan-line"></i>CELESTIAL FILE / <b id="object-index">000</b></span>
              <div class="panel-tools">
                <button class="ptool" id="dp-size" title="切换尺寸" aria-label="切换知识卡尺寸"><i data-lucide="scaling"></i></button>
                <button class="ptool" id="dp-shrink" title="收起 / 展开" aria-label="收起或展开知识卡"><i data-lucide="chevrons-up-down"></i></button>
                <button class="ptool" id="dp-hide" title="隐藏知识卡" aria-label="隐藏知识卡"><i data-lucide="eye-off"></i></button>
                <button class="panel-close" id="panel-close" aria-label="返回系统全景"><i data-lucide="x"></i></button>
              </div>
            </div>
            <div class="object-heading">
              <div><span class="object-type" id="object-type"></span><h2 id="object-name"></h2><span class="object-en" id="object-en"></span></div>
              <span class="object-swatch" id="object-swatch"></span>
            </div>
            <p class="object-description" id="object-description"></p>
            <button class="desc-regen" id="regen-desc" type="button" title="让大模型换一段介绍"><i data-lucide="refresh-cw"></i><span>换一段</span></button>
            <div class="object-stats" id="object-stats"></div>
            <ul class="fact-list" id="fact-list"></ul>
            <div class="panel-action-row" id="panel-action-row">
              <button class="panel-action" id="panel-action"><span>进入太阳系</span><i data-lucide="arrow-right"></i></button>
              <button class="panel-action interior-action" id="interior-toggle"><i data-lucide="layers-3"></i><span>内部剖面</span></button>
            </div>
            <div class="data-source"><span>DATA · NASA / ESA</span><span>VISUAL SCALE · NONLINEAR</span></div>
            <div class="panel-resizer" id="dp-resizer" title="拖动调整大小" aria-hidden="true"></div>
          </aside>
          <button class="panel-restore" id="dp-restore" hidden aria-label="显示知识卡"><i data-lucide="panel-right-open"></i><span>知识卡</span></button>

          <section class="destination-dock" aria-label="探索目的地">
            <div class="dock-heading"><span>探索目的地</span><small>SELECT DESTINATION</small><i class="dock-rule"></i><button class="dock-view-all" id="view-all">查看全部<i data-lucide="arrow-up-right"></i></button></div>
            <div class="destination-list" id="destination-list"></div>
          </section>

          <div class="playback-bar" role="group" aria-label="模拟控制">
            <button class="play-button" id="play-toggle" title="暂停模拟" aria-label="暂停模拟"><i data-lucide="pause"></i></button>
            <div class="time-display"><span>SIMULATION DATE · UTC</span><strong id="sim-date">2026.01.01 00:00</strong></div>
            <button class="speed-button" id="speed-toggle" title="切换时间倍率">1×</button>
            <i class="control-divider"></i>
            <button class="control-button active" id="orbits-toggle" title="显示或隐藏轨道"><i data-lucide="route"></i><span>轨道</span></button>
            <button class="control-button active" id="labels-toggle" title="显示或隐藏标签"><i data-lucide="tags"></i><span>标签</span></button>
            <button class="control-button reset-button" id="reset-view" title="重置视角"><i data-lucide="rotate-cw"></i></button>
          </div>

          <div class="interaction-hint"><i data-lucide="mouse-pointer-2"></i><span>拖拽旋转</span><i></i><i data-lucide="mouse"></i><span>滚轮缩放</span><i></i><span>点击天体查看</span></div>
          <div class="scale-indicator"><span class="scale-value" id="scale-value">GALACTIC VIEW · 100,000 LY</span><div class="scale-line"></div></div>
        </main>

        <div class="loading-screen" id="loading-screen">
          <div class="loader-orbit"><span class="loader-center"><i data-lucide="sun"></i></span></div>
          <h2 class="loading-title">正在连接深空</h2><span class="loading-subtitle">INITIALIZING CELESTIAL ATLAS</span>
          <div class="loading-progress"><span id="loading-progress"></span></div><div class="loading-text" id="loading-text">构建银河星场 · 04%</div>
        </div>

        <div class="modal-backdrop" id="atlas-backdrop">
          <section class="modal" role="dialog" aria-modal="true" aria-labelledby="atlas-title">
            <header class="modal-header"><div class="modal-title-wrap"><i data-lucide="book-open"></i><div><h2 class="modal-title" id="atlas-title">天体图鉴</h2><span class="modal-subtitle">THE CELESTIAL CATALOGUE</span></div></div><button class="icon-button modal-close" data-close="atlas" aria-label="关闭图鉴"><i data-lucide="x"></i></button></header>
            <div class="atlas-toolbar"><label class="search-box"><i data-lucide="search"></i><input id="atlas-search" type="search" placeholder="搜索行星、卫星或英文名…" autocomplete="off" /></label><div class="atlas-filters"><button class="filter-button active" data-filter="all">全部</button><button class="filter-button" data-filter="planet">行星</button><button class="filter-button" data-filter="moon">卫星</button><button class="filter-button" data-filter="other">恒星 / 矮行星</button></div></div>
            <div class="atlas-meta"><span id="atlas-count"></span><span>点击条目即刻前往</span></div><div class="atlas-grid" id="atlas-grid"></div>
          </section>
        </div>

        <div class="modal-backdrop" id="guide-backdrop">
          <section class="modal guide-modal" role="dialog" aria-modal="true" aria-labelledby="guide-title">
            <header class="modal-header"><div class="modal-title-wrap"><i data-lucide="circle-help"></i><div><h2 class="modal-title" id="guide-title">观测指南</h2><span class="modal-subtitle">A SMALL GUIDE TO THE COSMOS</span></div></div><button class="icon-button modal-close" data-close="guide" aria-label="关闭指南"><i data-lucide="x"></i></button></header>
            <div class="guide-content">
              <section class="guide-section"><h3><i data-lucide="move-3d"></i>自由观察</h3><ul><li>按住鼠标左键拖拽，围绕目标旋转</li><li>滚动滚轮或双指缩放，靠近表面细节</li><li>单击天体、标签或目的地卡片进行聚焦</li><li>点击“内部剖面”或按 <span class="shortcut">I</span> 展开地层</li><li>按 <span class="shortcut">R</span> 返回当前系统全景</li></ul></section>
              <section class="guide-section"><h3><i data-lucide="timer"></i>时间与图层</h3><ul><li>底部控制条可暂停、调整 1× 至 500× 倍率</li><li>独立切换轨道线与天体标签</li><li>按 <span class="shortcut">Space</span> 暂停或继续</li><li>按 <span class="shortcut">Esc</span> 关闭面板或图鉴</li></ul></section>
              <section class="guide-section guide-note"><h3><i data-lucide="info"></i>关于真实感与比例</h3><p><strong>纹理源自公开行星测绘资料，卫星均为独立三维模型。</strong> 轨道保留真实倾角与偏心率；天体尺寸、轨道半径和公转周期采用非线性视觉缩放。内部剖面为科普模型，未直接探测的圈层会明确标注为推测。</p></section>
            </div>
          </section>
        </div>
        <div class="toast" id="toast" role="status"></div>
      </div>`;
  }

  cacheElements() {
    const $ = (selector) => this.root.querySelector(selector);
    this.sceneContainer = $('#scene-container');
    this.labelLayer = $('#label-layer');
    this.hero = $('#hero');
    this.detailPanel = $('#detail-panel');
    this.interiorBrowser = $('#interior-browser');
    this.destinationList = $('#destination-list');
    this.atlasBackdrop = $('#atlas-backdrop');
    this.guideBackdrop = $('#guide-backdrop');
    this.atlasSearch = $('#atlas-search');
    this.loadingScreen = $('#loading-screen');
    this.catalog = $('#galaxy-catalog');
    this.catalogList = $('#gc-list');
  }

  renderGalaxyCatalog() {
    if (!this.catalogList) return;
    const row = (item, tag) => `<button class="gc-item" data-cat-id="${item.id}"><span class="gc-name">${item.name}</span><span class="gc-tag">${tag || item.en || ''}</span></button>`;
    const groups = [
      { title: '恒星 · STARS', ids: ['sirius', 'betelgeuse', 'rigel', 'vega', 'polaris', 'antares', 'aldebaran', 'deneb', 'stephenson', 'proxima', 'hd140283'] },
      { title: '星云 · NEBULA', ids: ['m42', 'crab', 'carina'] },
      { title: '星团 · CLUSTER', ids: ['pleiades'] },
      { title: '星系 · GALAXY', ids: ['lmc', 'smc'] },
      { title: '结构 · STRUCTURE', ids: ['core', 'orion', 'perseus'] },
    ];
    let html = `<div class="gc-group"><span class="gc-group-title">系统 · SYSTEM</span>${row({ id: 'solar', name: '太阳系', en: 'SOLAR SYSTEM' }, 'G2V')}</div>`;
    groups.forEach((group) => {
      const items = group.ids.map((id) => LANDMARK_MAP.get(id)).filter(Boolean);
      if (!items.length) return;
      html += `<div class="gc-group"><span class="gc-group-title">${group.title}</span>${items.map((item) => row(item, item.type)).join('')}</div>`;
    });
    this.catalogList.innerHTML = html;
    this.catalogList.querySelectorAll('[data-cat-id]').forEach((button) => {
      button.addEventListener('click', () => {
        this.setGalaxySelection(button.dataset.catId);
        this.callbacks.onGalaxyCatalog?.(button.dataset.catId);
      });
    });
  }

  setGalaxySelection(id = null) {
    this.catalogList?.querySelectorAll('[data-cat-id]').forEach((button) => {
      button.classList.toggle('active', button.dataset.catId === id);
    });
  }

  refreshIcons() {
    createIcons({ icons: ICONS, attrs: { 'aria-hidden': 'true' } });
  }

  // 给左侧「天体目录」与右侧「知识卡」加上：隐藏 / 收起-展开 独立按钮、尺寸档位切换，以及拖拽边缘自由缩放。
  setupPanelControls() {
    const $ = (selector) => this.root.querySelector(selector);
    const cycle = (index, length) => (index + 1) % length;

    // —— 左侧：天体目录 ——
    const gc = this.catalog;
    if (gc) {
      const sizes = ['', 'gc-sz-s', 'gc-sz-l'];
      let sizeIdx = 0;
      $('#gc-size')?.addEventListener('click', () => {
        sizeIdx = cycle(sizeIdx, sizes.length);
        gc.classList.remove('gc-sz-s', 'gc-sz-l');
        if (sizes[sizeIdx]) gc.classList.add(sizes[sizeIdx]);
        gc.style.width = ''; // 档位切换时清除手动拖拽宽度
      });
      $('#gc-shrink')?.addEventListener('click', (event) => {
        const on = gc.classList.toggle('gc-collapsed');
        event.currentTarget.classList.toggle('active', on);
      });
      // 重新打开目录时恢复展开态
      $('#catalog-toggle')?.addEventListener('click', () => {
        gc.classList.remove('gc-collapsed');
        $('#gc-shrink')?.classList.remove('active');
      });
      this.enableEdgeResize(gc, $('#gc-resizer'), { minW: 168, maxW: 460, minH: 150 });
    }

    // —— 右侧：知识卡（天体档案）——
    const dp = this.detailPanel;
    if (dp) {
      const sizes = ['', 'dp-sz-s', 'dp-sz-l'];
      let sizeIdx = 0;
      $('#dp-size')?.addEventListener('click', () => {
        sizeIdx = cycle(sizeIdx, sizes.length);
        dp.classList.remove('dp-sz-s', 'dp-sz-l');
        if (sizes[sizeIdx]) dp.classList.add(sizes[sizeIdx]);
        dp.style.width = '';
        dp.style.height = '';
      });
      $('#dp-shrink')?.addEventListener('click', (event) => {
        const on = dp.classList.toggle('dp-collapsed');
        event.currentTarget.classList.toggle('active', on);
      });
      const restore = $('#dp-restore');
      const setHidden = (hidden) => {
        dp.classList.toggle('dp-user-hidden', hidden);
        if (restore) restore.hidden = !hidden;
      };
      $('#dp-hide')?.addEventListener('click', () => setHidden(true));
      restore?.addEventListener('click', () => setHidden(false));
      this.enableEdgeResize(dp, $('#dp-resizer'), { minW: 220, maxW: 560, minH: 220 });
    }
  }

  enableEdgeResize(panel, handle, { minW = 160, maxW = 640, minH = 120 } = {}) {
    if (!panel || !handle) return;
    let resizing = false;
    let startX = 0;
    let startY = 0;
    let startW = 0;
    let startH = 0;
    const onMove = (event) => {
      if (!resizing) return;
      const width = Math.min(maxW, Math.max(minW, startW + (event.clientX - startX)));
      const height = Math.max(minH, startH + (event.clientY - startY));
      panel.style.width = `${width}px`;
      panel.style.height = `${height}px`;
      panel.style.maxHeight = 'none';
      // 手动缩放后清掉档位类，避免与档位冲突
      panel.classList.remove('gc-sz-s', 'gc-sz-l', 'dp-sz-s', 'dp-sz-l');
    };
    const onUp = () => {
      resizing = false;
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
    };
    handle.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const rect = panel.getBoundingClientRect();
      resizing = true;
      startX = event.clientX;
      startY = event.clientY;
      startW = rect.width;
      startH = rect.height;
      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);
    });
  }

  bindEvents() {
    this.root.querySelector('#brand-home').addEventListener('click', () => this.callbacks.onHome?.());
    this.root.querySelector('[data-nav="explore"]').addEventListener('click', () => this.callbacks.onHome?.());
    this.root.querySelector('[data-nav="atlas"]').addEventListener('click', () => this.openAtlas());
    this.root.querySelector('[data-nav="guide"]').addEventListener('click', () => this.openGuide());
    this.root.querySelectorAll('[data-mode]').forEach((button) => button.addEventListener('click', () => this.callbacks.onModeChange?.(button.dataset.mode)));
    this.root.querySelector('#primary-explore').addEventListener('click', () => this.callbacks.onPrimaryAction?.());
    this.root.querySelector('#panel-action').addEventListener('click', () => this.callbacks.onPanelAction?.(this.selectedId));
    this.root.querySelector('#interior-toggle').addEventListener('click', () => this.callbacks.onInteriorToggle?.());
    this.root.querySelector('#interior-exit').addEventListener('click', () => this.callbacks.onInteriorToggle?.());
    this.root.querySelector('#panel-close').addEventListener('click', () => this.callbacks.onOverview?.());
    this.root.querySelector('#view-all').addEventListener('click', () => this.openAtlas());
    this.root.querySelector('#play-toggle').addEventListener('click', () => this.callbacks.onTogglePlay?.());
    this.root.querySelector('#speed-toggle').addEventListener('click', () => this.callbacks.onCycleSpeed?.());
    this.root.querySelector('#orbits-toggle').addEventListener('click', () => this.callbacks.onToggleOrbits?.());
    this.root.querySelector('#labels-toggle').addEventListener('click', () => this.callbacks.onToggleLabels?.());
    this.root.querySelector('#reset-view').addEventListener('click', () => this.callbacks.onReset?.());
    this.root.querySelector('#regen-desc')?.addEventListener('click', () => {
      if (this._regenBody) this.generateDescription(this._regenBody, this._regenOriginal || this._regenBody.description || '');
    });
    this.root.querySelector('#quality-toggle').addEventListener('click', () => this.callbacks.onQualityChange?.());
    this.root.querySelector('#fullscreen-toggle').addEventListener('click', () => this.toggleFullscreen());
    this.root.querySelector('#catalog-toggle').addEventListener('click', () => {
      if (this.mode !== 'galaxy') return;
      this.catalog.classList.toggle('open');
      this.catalog.setAttribute('aria-hidden', this.catalog.classList.contains('open') ? 'false' : 'true');
    });
    this.root.querySelector('#gc-close').addEventListener('click', () => {
      this.catalog.classList.remove('open');
      this.catalog.setAttribute('aria-hidden', 'true');
    });
    this.root.querySelectorAll('.modal-close').forEach((button) => button.addEventListener('click', () => this.closeModals()));
    [this.atlasBackdrop, this.guideBackdrop].forEach((backdrop) => backdrop.addEventListener('click', (event) => { if (event.target === backdrop) this.closeModals(); }));
    this.atlasSearch.addEventListener('input', () => this.renderAtlas());
    this.root.querySelectorAll('[data-filter]').forEach((button) => button.addEventListener('click', () => {
      this.atlasFilter = button.dataset.filter;
      this.root.querySelectorAll('[data-filter]').forEach((item) => item.classList.toggle('active', item === button));
      this.renderAtlas();
    }));
    document.addEventListener('fullscreenchange', () => {
      const button = this.root.querySelector('#fullscreen-toggle');
      button.innerHTML = `<i data-lucide="${document.fullscreenElement ? 'minimize-2' : 'maximize-2'}"></i>`;
      this.refreshIcons();
    });
  }

  renderDestinations(mode) {
    if (mode === 'galaxy') {
      const destinations = [
        { id: 'solar', name: '太阳系', en: 'SOLAR SYSTEM', icon: 'globe-2' },
        { id: 'core', name: '银河中心', en: 'GALACTIC CORE', icon: 'sparkles' },
        { id: 'orion', name: '猎户座支臂', en: 'ORION SPUR', icon: 'waypoints' },
        { id: 'perseus', name: '英仙座旋臂', en: 'PERSEUS ARM', icon: 'orbit' },
      ];
      this.destinationList.innerHTML = destinations.map((item) => `
        <button class="destination-card ${this.selectedId === item.id ? 'active' : ''}" data-id="${item.id}"><span class="destination-orb landmark"><i data-lucide="${item.icon}"></i></span><span class="destination-name">${item.name}</span><span class="destination-en">${item.en}</span></button>`).join('');
    } else {
      this.destinationList.innerHTML = SOLAR_BODIES.map((body) => `
        <button class="destination-card ${this.selectedId === body.id ? 'active' : ''}" data-id="${body.id}" title="${body.name} · ${body.type}"><span class="destination-orb" style="${sphereStyle(body)}"></span><span class="destination-name">${body.name}</span><span class="destination-en">${body.en}</span></button>`).join('');
    }
    this.destinationList.querySelectorAll('.destination-card').forEach((button) => button.addEventListener('click', () => this.callbacks.onDestination?.(button.dataset.id)));
    this.refreshIcons();
  }

  setMode(mode) {
    this.mode = mode;
    this.selectedId = mode === 'galaxy' ? 'galaxy' : 'solar-overview';
    this.root.querySelectorAll('[data-mode]').forEach((button) => button.classList.toggle('active', button.dataset.mode === mode));
    this.root.querySelector('#view-index').textContent = mode === 'galaxy' ? 'VIEW 01 / LOCAL GROUP' : 'VIEW 02 / SOLAR SYSTEM';
    this.root.querySelector('#scale-value').textContent = mode === 'galaxy' ? 'GALACTIC VIEW · 100,000 LY' : 'SYSTEM VIEW · VISUAL SCALE';
    this.renderDestinations(mode);
    this.showOverview(mode);
    const catBtn = this.root.querySelector('#catalog-toggle');
    if (catBtn) catBtn.classList.toggle('available', mode === 'galaxy');
    if (this.catalog) {
      this.catalog.classList.toggle('available', mode === 'galaxy');
      if (mode !== 'galaxy') {
        this.catalog.classList.remove('open');
        this.catalog.setAttribute('aria-hidden', 'true');
      }
    }
  }

  showOverview(mode = this.mode) {
    this.hideInterior();
    this.hero.classList.remove('is-minimized');
    this.root.querySelector('#panel-close').classList.remove('visible');
    this.detailPanel.classList.toggle('mobile-visible', mode === 'solar' && window.innerWidth <= 650 && this.selectedId !== 'solar-overview');
    if (mode === 'galaxy') {
      this.selectedId = 'galaxy';
      this.setHero({ name: '银河系', en: 'MILKY WAY GALAXY', description: '在千亿颗恒星之间，寻找我们的坐标。拖拽旋转银河，滚轮缩放视野，或直接进入太阳系，开启一场近距离的行星探索。' }, { root: '本星系群', eyebrow: 'INTERSTELLAR OBSERVATORY / 01', action: '进入太阳系', meta: '<span>SBbc SPIRAL</span><i></i><span>100,000 LY</span><i></i><span>13.6 GYR</span>' });
      this.showInfo(GALAXY_LANDMARKS[0]);
    } else {
      this.selectedId = 'solar-overview';
      this.setHero({ name: '太阳系', en: 'SOLAR SYSTEM', description: '八颗行星，无数卫星，一颗普通的恒星，以及我们唯一的家园。选择天体靠近观察，让遥远的轨道成为眼前的风景。' }, { root: '银河系 · 猎户座支臂', eyebrow: 'PLANETARY OBSERVATORY / 02', action: '造访地球', meta: `<span>8 PLANETS</span><i></i><span>${MAJOR_MOON_COUNT} MAJOR MOONS</span><i></i><span>4.6 GYR</span>` });
      this.showInfo(SOLAR_OVERVIEW);
    }
    this.updateActiveDestination();
  }

  setHero(data, options = {}) {
    this.root.querySelector('#hero-title').childNodes[0].nodeValue = data.name;
    this.root.querySelector('#hero-title-en').textContent = data.en;
    this.root.querySelector('#hero-description').textContent = data.description;
    this.root.querySelector('#breadcrumb-root').textContent = options.root || (this.mode === 'galaxy' ? '本星系群' : '银河系 · 猎户座支臂');
    this.root.querySelector('#breadcrumb-current').textContent = data.name;
    this.root.querySelector('#hero-eyebrow').textContent = options.eyebrow || 'DEEP SPACE OBJECT / OBSERVATION';
    this.root.querySelector('#primary-explore span').textContent = options.action || '返回银河全景';
    this.root.querySelector('#hero-meta').innerHTML = options.meta || '<span>DEEP SPACE</span><i></i><span>LIVE OBSERVATION</span>';
  }

  showInfo(body) {
    this.selectedId = body.id;
    const index = ALL_BODIES.findIndex((item) => item.id === body.id);
    this.root.querySelector('#object-index').textContent = index >= 0 ? String(index + 1).padStart(3, '0') : body.id === 'solar-overview' ? 'SYS' : `G${Math.max(0, GALAXY_LANDMARKS.findIndex((item) => item.id === body.id))}`;
    this.root.querySelector('#object-type').textContent = body.type;
    this.root.querySelector('#object-name').textContent = body.name;
    this.root.querySelector('#object-en').textContent = body.en;
    // 介绍文字：先显示固定原文（同时作为失败回退），再由大模型异步生成一段替换。
    const descEl = this.root.querySelector('#object-description');
    const originalDesc = body.description || '';
    descEl.textContent = originalDesc;
    descEl.classList.remove('is-llm');
    this._regenBody = body;
    this._regenOriginal = originalDesc;
    const shouldGenerate = !!originalDesc && body.id !== 'galaxy' && body.id !== 'solar-overview'
      && !String(body.type || '').includes('内部地层知识');
    const regenBtn = this.root.querySelector('#regen-desc');
    if (regenBtn) {
      regenBtn.hidden = !shouldGenerate;
      regenBtn.classList.remove('loading');
      regenBtn.disabled = false;
    }
    if (shouldGenerate) this.generateDescription(body, originalDesc);
    else this._descToken = (this._descToken || 0) + 1;
    this.root.querySelector('#object-swatch').style.setProperty('--swatch', body.color || '#c5af96');
    this.root.querySelector('#object-stats').innerHTML = bodyStats(body).map((stat) => `<div class="stat"><span class="stat-label">${stat.label}</span><span class="stat-value">${stat.value}</span></div>`).join('');
    this.root.querySelector('#fact-list').innerHTML = (body.facts || []).map((fact) => `<li>${fact}</li>`).join('');

    let action = '进入太阳系';
    if (this.mode === 'solar') action = body.id === 'solar-overview' ? '聚焦地球' : '重新聚焦观察';
    else if (body.id !== 'galaxy') action = '定位观察';
    this.root.querySelector('#panel-action span').textContent = action;
    this.root.querySelector('#panel-close').classList.toggle('visible', body.id !== 'galaxy' && body.id !== 'solar-overview');
    if (window.innerWidth <= 650) this.detailPanel.classList.toggle('mobile-visible', this.mode === 'solar' || body.id !== 'galaxy');
    const interiorButton = this.root.querySelector('#interior-toggle');
    const interiorAvailable = this.mode === 'solar' && (this.interiorMode || ALL_BODIES.some((item) => item.id === body.id));
    interiorButton.hidden = !interiorAvailable;
    interiorButton.querySelector('span').textContent = this.interiorMode ? '恢复外观' : '内部剖面';
    this.root.querySelector('#panel-action-row').classList.toggle('single', !interiorAvailable);
    const sourceEl = this.root.querySelector('.data-source span');
    if (sourceEl) sourceEl.textContent = `DATA · ${sourceLabel(body)}`;
    this.updateActiveDestination();
  }

  // 请求大模型流式生成 80 字以内口语化介绍：先清空原文，再随内容逐段显示（打字机效果）；
  // 接口失败 / 超时时回退显示原有固定文字。
  async generateDescription(body, fallback) {
    const token = (this._descToken = (this._descToken || 0) + 1);
    const el = this.root.querySelector('#object-description');
    const btn = this.root.querySelector('#regen-desc');
    if (el) {
      el.textContent = ''; // 先清空原有介绍
      el.classList.remove('is-llm');
    }
    if (btn) {
      btn.classList.add('loading');
      btn.disabled = true;
    }
    let text = null;
    try {
      text = await streamIntro(body, {
        onDelta: (partial) => {
          if (token !== this._descToken || !el) return;
          el.textContent = partial; // 逐段显示
        },
      });
    } catch (error) {
      text = null;
    }
    if (token !== this._descToken) return; // 期间切换了天体，丢弃旧结果
    if (text) {
      el.textContent = text;
      el.classList.add('is-llm');
    } else {
      el.textContent = fallback || ''; // 失败 / 超时回退固定文案
      el.classList.remove('is-llm');
    }
    if (btn) {
      btn.classList.remove('loading');
      btn.disabled = false;
    }
  }

  showBody(body) {
    this.hero.classList.add('is-minimized');
    this.showInfo(body);
    this.root.querySelector('#breadcrumb-current').textContent = body.name;
    this.root.querySelector('#scale-value').textContent = `${body.en} · ${body.diameter || 'FOCUS VIEW'}`;
  }

  showInterior(body, layers) {
    this.interiorMode = true;
    this.currentInteriorBody = body;
    this.currentInteriorLayers = layers;
    this.hero.classList.add('is-minimized');
    this.interiorBrowser.classList.add('visible');
    this.root.querySelector('.experience').classList.add('is-interior-mode');
    this.detailPanel.classList.add('interior-detail');
    this.root.querySelector('#interior-body-name').textContent = `${body.name} · 内部结构`;
    this.root.querySelector('#interior-body-en').textContent = `${body.en} / CUTAWAY`;
    this.renderInteriorLayers(layers);
    this.showInfo({
      ...body,
      type: '交互式内部结构模型',
      description: `${body.name}的外层已被局部切开，各内部圈层正在展开。选择任意地层，可查看其组成、物态、温度与形成机制；拖动模型仍可改变观察方向。`,
      stats: [{ label: '结构圈层', value: `${layers.length} 层` }, { label: '当前状态', value: '展开剖面' }, { label: '天体直径', value: body.diameter }, { label: '模型性质', value: '科普结构示意' }],
      facts: ['内部圈层厚度经过适度视觉夸张', '未直接探测的结构依据物理模型推定', '再次点击“恢复外观”返回完整天体'],
    });
    this.selectedId = body.id;
    this.root.querySelector('#object-index').textContent = 'INT';
    this.root.querySelector('#panel-action span').textContent = '退出内部剖面';
    this.root.querySelector('#scale-value').textContent = `${body.en} · INTERNAL STRUCTURE`;
    this.updateActiveDestination();
  }

  renderInteriorLayers(layers, selectedIndex = -1) {
    const list = this.root.querySelector('#interior-layers');
    list.innerHTML = layers.map((item, index) => `
      <button class="interior-layer ${index === selectedIndex ? 'active' : ''}" data-layer-index="${index}">
        <span class="layer-swatch" style="--layer-color:${item.color}"></span>
        <span class="layer-copy"><strong>${item.name}</strong><small>${item.en}</small></span>
        <span class="layer-ratio">${Math.round(item.ratio * 100)}%<small>R</small></span>
      </button>`).join('');
    list.querySelectorAll('[data-layer-index]').forEach((button) => button.addEventListener('click', () => this.callbacks.onLayerSelect?.(Number(button.dataset.layerIndex))));
  }

  showLayer(layer, body) {
    this.showInfo({ ...layer, type: `${body.name} · 内部地层知识`, color: layer.color });
    this.selectedId = body.id;
    this.root.querySelector('#object-index').textContent = `L${String(layer.index + 1).padStart(2, '0')}`;
    this.root.querySelector('#panel-action span').textContent = '退出内部剖面';
    this.root.querySelector('#scale-value').textContent = `${body.en} / ${layer.en}`;
    this.renderInteriorLayers(this.currentInteriorLayers, layer.index);
    this.updateActiveDestination();
  }

  hideInterior() {
    this.interiorMode = false;
    this.currentInteriorBody = null;
    this.currentInteriorLayers = [];
    this.interiorBrowser?.classList.remove('visible');
    this.root.querySelector('.experience').classList.remove('is-interior-mode');
    this.detailPanel.classList.remove('interior-detail');
    const button = this.root.querySelector('#interior-toggle');
    if (button) button.querySelector('span').textContent = '内部剖面';
  }

  showLandmark(body) {
    this.showInfo(body);
    this.setGalaxySelection?.(body.id);
    const isObject = body.level === 'object';
    const action = (body.id === 'core' || isObject) ? '返回银河全景' : '进入太阳系';
    const meta = isObject
      ? '<span>MILKY WAY</span><i></i><span>CATALOGUE OBJECT</span>'
      : '<span>MILKY WAY</span><i></i><span>LANDMARK LOCKED</span>';
    this.setHero(body, { root: '银河系', action, meta });
    this.root.querySelector('#scale-value').textContent = `${body.en} · ${isObject ? 'OBJECT' : 'TARGET LOCKED'}`;
  }

  updateActiveDestination() {
    this.destinationList.querySelectorAll('.destination-card').forEach((button) => button.classList.toggle('active', button.dataset.id === this.selectedId));
    const active = this.destinationList.querySelector('.destination-card.active');
    active?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  setPlayback({ paused, speed, showOrbits, showLabels }) {
    const playButton = this.root.querySelector('#play-toggle');
    playButton.innerHTML = `<i data-lucide="${paused ? 'play' : 'pause'}"></i>`;
    playButton.title = paused ? '继续模拟' : '暂停模拟';
    this.root.querySelector('#speed-toggle').textContent = `${speed}×`;
    this.root.querySelector('#orbits-toggle').classList.toggle('active', showOrbits);
    this.root.querySelector('#labels-toggle').classList.toggle('active', showLabels);
    this.refreshIcons();
  }

  updateDate(days) {
    const date = new Date(Date.UTC(2026, 0, 1) + days * 86400000);
    const pad = (value) => String(value).padStart(2, '0');
    this.root.querySelector('#sim-date').textContent = `${date.getUTCFullYear()}.${pad(date.getUTCMonth() + 1)}.${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
  }

  setLoading(progress, text) {
    this.root.querySelector('#loading-progress').style.width = `${Math.max(4, progress)}%`;
    this.root.querySelector('#loading-text').textContent = `${text} · ${String(Math.round(progress)).padStart(2, '0')}%`;
  }

  finishLoading() {
    this.setLoading(100, '星场连接完成');
    window.setTimeout(() => this.loadingScreen.classList.add('loaded'), 320);
  }

  openAtlas() {
    this.closeModals();
    this.atlasBackdrop.classList.add('open');
    this.renderAtlas();
    window.setTimeout(() => this.atlasSearch.focus(), 220);
  }

  openGuide() {
    this.closeModals();
    this.guideBackdrop.classList.add('open');
  }

  closeModals() {
    this.atlasBackdrop.classList.remove('open');
    this.guideBackdrop.classList.remove('open');
  }

  get anyModalOpen() {
    return this.atlasBackdrop.classList.contains('open') || this.guideBackdrop.classList.contains('open');
  }

  renderAtlas() {
    const query = (this.atlasSearch?.value || '').trim().toLowerCase();
    const bodies = ALL_BODIES.filter((body) => {
      const category = body.kind === 'planet' ? 'planet' : body.kind === 'moon' ? 'moon' : 'other';
      const matchesFilter = this.atlasFilter === 'all' || this.atlasFilter === category;
      const matchesSearch = !query || `${body.name} ${body.en} ${body.parentName || ''}`.toLowerCase().includes(query);
      return matchesFilter && matchesSearch;
    });
    this.root.querySelector('#atlas-count').textContent = `找到 ${bodies.length} 个天体 · 收录 ${MAJOR_MOON_COUNT} 颗主要卫星`;
    this.root.querySelector('#atlas-grid').innerHTML = bodies.length ? bodies.map((body) => `
      <button class="atlas-card" data-body-id="${body.id}"><span class="atlas-sphere" style="${sphereStyle(body)}"></span><span class="atlas-card-copy"><strong>${body.name}</strong><small>${body.en}</small><em>${body.kind === 'moon' ? `${body.parentName} · ${body.type}` : body.type}</em></span></button>`).join('') : '<div class="empty-state">没有找到匹配的天体，试试“地球”或“Europa”。</div>';
    this.root.querySelectorAll('[data-body-id]').forEach((button) => button.addEventListener('click', () => {
      this.closeModals();
      this.callbacks.onBodySelect?.(button.dataset.bodyId);
    }));
  }

  async toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      this.showToast('当前浏览器不支持全屏模式');
    }
  }

  showToast(message) {
    const toast = this.root.querySelector('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2300);
  }
}
