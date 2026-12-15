import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const baseURL = process.env.TEST_URL || 'http://localhost:5173';
await mkdir('test-results', { recursive: true });
const browser = await chromium.launch({
  channel: 'msedge', headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()} @ ${message.location().url || 'unknown'}`);
});

async function waitForScene() {
  await page.locator('.loading-screen.loaded').waitFor({ timeout: 90000 });
  await page.waitForTimeout(900);
}

async function openEarthLab() {
  await page.locator('.mode-button[data-mode="solar"]').click();
  await page.waitForTimeout(2100);
  await page.locator('.destination-card[data-id="earth"]').click();
  await page.waitForTimeout(1600);
  await page.locator('#interior-toggle').click();
  await page.locator('.crust-lab.open').waitFor({ timeout: 10000 });
  await page.waitForFunction(() => document.querySelector('#cl-data-state')?.textContent === 'REAL DATA', { timeout: 60000 });
  await page.waitForTimeout(900);
}

async function focusAndCheck(id, name, moonLabel) {
  await page.locator(`.destination-card[data-id="${id}"]`).click();
  await page.waitForTimeout(1650);
  assert.equal(await page.locator('#object-name').textContent(), name);
  if (moonLabel) {
    const labels = await page.locator('.body-label.moon-label:visible').allTextContents();
    assert.ok(labels.includes(moonLabel), `${name}应显示卫星 ${moonLabel}`);
  }
}

try {
  await page.goto(baseURL, { waitUntil: 'domcontentloaded' });
  await waitForScene();
  assert.match(await page.title(), /星渊/);
  assert.equal(await page.locator('#object-name').textContent(), '银河系');
  await page.screenshot({ path: 'test-results/01-galaxy.png' });

  await page.locator('.mode-button[data-mode="solar"]').click();
  await page.waitForTimeout(2200);
  const timeA = await page.locator('#sim-date').textContent();
  await page.waitForTimeout(800);
  assert.notEqual(await page.locator('#sim-date').textContent(), timeA, '真实轨道时间应持续前进');
  assert.equal(await page.locator('.destination-card').count(), 10);
  await page.screenshot({ path: 'test-results/02-solar-system.png' });

  await openEarthLab();
  assert.equal(await page.locator('#cl-stat-plates').textContent(), '241');
  assert.equal(await page.locator('#cl-stat-quakes').textContent(), '7,335');
  assert.equal(await page.locator('.cl-legend-row').count(), 5);
  const visibleLabelsBefore = await page.evaluate(() => [...document.querySelectorAll('.layer-3d-label')].filter((el) => getComputedStyle(el).display !== 'none').length);
  assert.equal(visibleLabelsBefore, 0, '地层标签默认应隐藏');
  await page.screenshot({ path: 'test-results/20-crust-cutaway.png' });

  // 四视角切换
  for (const view of ['globe', 'plates', 'section']) {
    await page.locator(`[data-view="${view}"]`).click();
    await page.waitForTimeout(900);
    assert.ok((await page.locator(`[data-view="${view}"]`).getAttribute('class')).includes('active'));
    await page.screenshot({ path: `test-results/21-crust-${view}.png` });
  }
  await page.locator('[data-view="cutaway"]').click();
  await page.waitForTimeout(950);

  // 四开关独立生效
  const switchStates = await page.evaluate(() => ({
    boundaries: window.__crustLab.scene.boundaryLine?.visible,
    earthquakes: window.__crustLab.scene.quakePoints?.visible,
    depth: window.__crustLab.scene.switches.depth,
    annotations: window.__crustLab.scene.switches.annotations,
  }));
  assert.deepEqual(switchStates, { boundaries: true, earthquakes: true, depth: true, annotations: false });
  await page.locator('[data-switch="earthquakes"]').click();
  assert.equal(await page.evaluate(() => window.__crustLab.scene.quakePoints.visible), false);
  await page.locator('[data-switch="earthquakes"]').click();
  assert.equal(await page.evaluate(() => window.__crustLab.scene.quakePoints.visible), true);

  // 拖拽剖切环
  const oldAzimuth = Number((await page.locator('#cl-azimuth').textContent()).replace('°', ''));
  const knob = await page.evaluate(() => {
    const scene = window.__crustLab.scene;
    const V = scene.camera.position.constructor;
    const p = scene.cutKnob.getWorldPosition(new V()).project(scene.camera);
    return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight };
  });
  await page.mouse.move(knob.x, knob.y);
  await page.mouse.down();
  await page.mouse.move(knob.x + 90, knob.y, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  const newAzimuth = Number((await page.locator('#cl-azimuth').textContent()).replace('°', ''));
  assert.notEqual(newAzimuth, oldAzimuth, '拖拽剖切环应改变方位角');

  // 3D 点层弹卡
  await page.locator('#cl-reset').click();
  await page.waitForTimeout(950);
  await page.mouse.click(720, 500);
  await page.waitForTimeout(300);
  assert.ok((await page.locator('#cl-layer-card').getAttribute('class')).includes('visible'), '点击 3D 地层应弹出知识卡');
  await page.locator('.cl-legend-row[data-layer="0"]').click();
  await page.waitForTimeout(250);
  assert.equal(await page.locator('#cl-card-name').textContent(), '地球内核');
  assert.match(await page.locator('#cl-card-stats').textContent(), /0–1,221 km/);
  await page.screenshot({ path: 'test-results/22-crust-layer-card.png' });

  // 标注开关
  await page.locator('#cl-labels-toggle').click();
  await page.waitForTimeout(300);
  const visibleLabelsAfter = await page.evaluate(() => [...document.querySelectorAll('.layer-3d-label')].filter((el) => getComputedStyle(el).display !== 'none').length);
  assert.ok(visibleLabelsAfter > 0, '开启地层标注后应显示标签');
  await page.locator('#cl-labels-toggle').click();

  // 剖面播控
  const beforePlay = Number(await page.locator('#cl-timeline').inputValue());
  await page.locator('#cl-play').click();
  await page.waitForTimeout(1200);
  const afterPlay = Number(await page.locator('#cl-timeline').inputValue());
  assert.ok(afterPlay > beforePlay, '剖面播放进度应前进');
  await page.locator('#cl-play').click();
  assert.ok((await page.locator('#cl-play svg').getAttribute('class')).includes('lucide-play'));

  // 退出并恢复太阳系
  await page.locator('#cl-exit-button').click();
  await page.waitForTimeout(700);
  assert.ok(!(await page.locator('.crust-lab').getAttribute('class')).includes('open'));
  assert.equal(await page.locator('#object-name').textContent(), '地球');

  // 其他天体：无同源数据时明确禁用
  await focusAndCheck('jupiter', '木星', '木卫一');
  await page.locator('#interior-toggle').click();
  await page.locator('.crust-lab.open').waitFor({ timeout: 10000 });
  await page.waitForTimeout(1500);
  assert.match(await page.locator('#cl-title-en').textContent(), /INTERIOR LAB/);
  assert.ok(await page.locator('[data-view="plates"]').isDisabled());
  assert.ok(await page.locator('[data-view="section"]').isDisabled());
  assert.equal(await page.locator('#cl-data-badge').textContent(), 'STRUCTURE ONLY');
  assert.equal(await page.locator('.cl-legend-row').count(), 4);
  await page.screenshot({ path: 'test-results/23-jupiter-lab.png' });
  await page.locator('#cl-exit-button').click();
  await page.waitForTimeout(650);

  // 原有太阳系卫星、图鉴和控制回归
  await focusAndCheck('saturn', '土星', '土卫六');
  await focusAndCheck('neptune', '海王星', '海卫一');
  await page.locator('[data-nav="atlas"]').click();
  await page.locator('#atlas-search').fill('木卫二');
  assert.equal(await page.locator('.atlas-card').count(), 1);
  await page.locator('.atlas-card').click();
  await page.waitForTimeout(1650);
  assert.equal(await page.locator('#object-name').textContent(), '木卫二');
  await page.locator('#play-toggle').click();
  await page.locator('#speed-toggle').click();
  assert.equal(await page.locator('#speed-toggle').textContent(), '10×');
  await page.locator('[data-nav="guide"]').click();
  assert.ok((await page.locator('#guide-backdrop').getAttribute('class')).includes('open'));
  await page.keyboard.press('Escape');

  // 移动端
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForScene();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await openEarthLab();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.equal(await page.locator('.cl-legend-row').count(), 5);
  assert.ok(!(await page.locator('.cl-visible-legend')?.count()));
  await page.screenshot({ path: 'test-results/24-mobile-lab.png' });

  assert.deepEqual(errors, [], `浏览器不应有运行错误：\n${errors.join('\n')}`);
  console.log('地壳实验室完整测试通过：真实数据 241/7335、四视角、拖拽剖切、四开关、3D 层卡、播控、标签默认隐藏、非地球降级与移动端均正常。');
  console.log('截图已保存至 test-results/');
} catch (error) {
  console.log(`TEST_FAILURE: ${error.stack || error.message}`);
  console.log(`Browser errors:\n${errors.join('\n')}`);
  await page.screenshot({ path: 'test-results/crust-error.png' }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
