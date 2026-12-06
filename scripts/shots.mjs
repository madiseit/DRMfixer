import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const siteRequire = createRequire(path.join(ROOT, 'site', 'package.json'));
const { chromium } = siteRequire('playwright');
const astroRequire = createRequire(siteRequire.resolve('astro'));
const sharp = astroRequire('sharp');
const OUT_ROOT = path.join(ROOT, 'site', 'public', 'shots');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE_URL = 'http://localhost:1420/';

async function isPortReady(url) {
  try {
    const res = await fetch(url);
    return res.ok;
  } catch {
    return false;
  }
}

async function ensureDevUi() {
  if (await isPortReady(BASE_URL)) {
    return null;
  }
  const child = spawn('cmd.exe', ['/c', 'pnpm', 'dev:ui'], {
    cwd: ROOT,
    stdio: 'ignore',
    windowsHide: true,
  });
  for (let i = 0; i < 60; i++) {
    if (await isPortReady(BASE_URL)) {
      return child;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  child.kill();
  throw new Error('Timed out waiting for pnpm dev:ui on port 1420');
}

async function saveWebpVariants(pngBuffer, outDir, name) {
  fs.mkdirSync(outDir, { recursive: true });
  await sharp(pngBuffer)
    .resize({ width: 1600, withoutEnlargement: false })
    .webp({ quality: 88 })
    .toFile(path.join(outDir, `${name}.webp`));

  await sharp(pngBuffer)
    .resize({ width: 640 })
    .webp({ quality: 84 })
    .toFile(path.join(outDir, `${name}-sm.webp`));
}

function buildBeforeErrorHtml(lang) {
  const isRu = lang === 'ru';
  const title = isRu
    ? 'Не удалось воспроизвести защищённое видео'
    : 'Playback of protected content is not enabled';
  const sub = isRu
    ? 'В этом браузере отсутствует модуль Widevine. Видео недоступно.'
    : 'Widevine is required to play this media in your browser.';
  const urlText = isRu ? 'video.example/watch?v=drm-stream' : 'stream.example/watch?v=protected';
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 800px; height: 450px; overflow: hidden;
    background: #141416; color: #f3f3f1;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
    display: flex; flex-direction: column;
  }
  .bar {
    height: 40px; background: #1e1e22; border-bottom: 1px solid rgba(255,255,255,0.08);
    display: flex; align-items: center; gap: 12px; padding: 0 16px;
  }
  .dots { display: flex; gap: 6px; }
  .dot { width: 10px; height: 10px; border-radius: 999px; background: rgba(255,255,255,0.18); }
  .addr {
    flex: 1; height: 24px; border-radius: 999px; background: rgba(255,255,255,0.06);
    display: flex; align-items: center; padding: 0 12px; font-size: 12px; color: #9c9ca6;
  }
  .stage {
    flex: 1; background: #070709;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding: 32px; text-align: center; gap: 14px;
  }
  .badge {
    width: 48px; height: 48px; border-radius: 14px;
    background: rgba(255, 69, 58, 0.16); color: #ff6961;
    display: flex; align-items: center; justify-content: center;
    font-size: 22px; font-weight: 700;
  }
  h1 { font-size: 21px; font-weight: 600; letter-spacing: -0.01em; max-width: 560px; }
  p { font-size: 14px; color: #9c9ca6; max-width: 480px; line-height: 1.45; }
  .controls {
    height: 44px; background: #111114; border-top: 1px solid rgba(255,255,255,0.08);
    display: flex; align-items: center; gap: 14px; padding: 0 18px;
  }
  .play { width: 12px; height: 12px; border-radius: 2px; background: rgba(255,255,255,0.28); }
  .track { flex: 1; height: 4px; border-radius: 999px; background: rgba(255,255,255,0.12); }
  .time { font-size: 11px; color: #7a7a85; font-variant-numeric: tabular-nums; }
</style></head><body>
  <div class="bar">
    <div class="dots"><span class="dot"></span><span class="dot"></span><span class="dot"></span></div>
    <div class="addr">${urlText}</div>
  </div>
  <div class="stage">
    <div class="badge">!</div>
    <h1>${title}</h1>
    <p>${sub}</p>
  </div>
  <div class="controls">
    <div class="play"></div>
    <div class="track"></div>
    <div class="time">0:00 / 1:42:18</div>
  </div>
</body></html>`;
}

function buildTrayHtml(lang, iconDataUri) {
  const isRu = lang === 'ru';
  const statusText = isRu
    ? 'DRMfixer — защита видео работает'
    : 'DRMfixer — video protection is working';
  const items = isRu
    ? ['Проверить сейчас', 'Открыть DRMfixer', 'Выход']
    : ['Check now', 'Open DRMfixer', 'Exit'];
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 480px; height: 320px; overflow: hidden;
    background: linear-gradient(145deg, #1b1b1f 0%, #101013 100%);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
    display: flex; flex-direction: column; justify-content: flex-end; align-items: flex-end;
    padding: 0; color: #f3f3f1;
  }
  .menu {
    width: 240px; margin: 0 24px 12px 0;
    background: #232327; border: 1px solid rgba(255,255,255,0.12);
    border-radius: 14px; padding: 6px;
    box-shadow: 0 18px 40px rgba(0,0,0,0.45);
  }
  .item {
    padding: 9px 12px; border-radius: 8px; font-size: 13px; font-weight: 500;
  }
  .item.active { background: rgba(255,255,255,0.08); }
  .sep { height: 1px; background: rgba(255,255,255,0.08); margin: 4px 6px; }
  .taskbar {
    width: 100%; height: 48px; background: #141417;
    border-top: 1px solid rgba(255,255,255,0.1);
    display: flex; align-items: center; justify-content: flex-end; padding: 0 22px; gap: 14px;
  }
  .tip { font-size: 12px; color: #a3a3ad; }
  .tray-btn {
    width: 32px; height: 32px; border-radius: 8px;
    background: rgba(255,255,255,0.08);
    display: flex; align-items: center; justify-content: center;
  }
  .tray-btn img { width: 18px; height: 18px; image-rendering: pixelated; }
</style></head><body>
  <div class="menu">
    <div class="item active">${items[0]}</div>
    <div class="item">${items[1]}</div>
    <div class="sep"></div>
    <div class="item">${items[2]}</div>
  </div>
  <div class="taskbar">
    <span class="tip">${statusText}</span>
    <span class="tray-btn"><img src="${iconDataUri}" alt="" /></span>
  </div>
</body></html>`;
}

const devChild = await ensureDevUi();
const launchOpts = fs.existsSync(CHROME_PATH)
  ? { executablePath: CHROME_PATH, headless: true }
  : { headless: true };
const browser = await chromium.launch(launchOpts);

try {
  const trayIconBuf = fs.readFileSync(
    path.join(ROOT, 'app', 'src-tauri', 'icons', 'tray', 'tray-dark-ok.png'),
  );
  const trayIconUri = `data:image/png;base64,${trayIconBuf.toString('base64')}`;

  for (const lang of ['ru', 'en']) {
    const outDir = path.join(OUT_ROOT, lang);

    // 1. App scenes (480x480 @ 4x DPR = 1920x1920 -> 1600w / 640w webp)
    const appCtx = await browser.newContext({
      viewport: { width: 480, height: 480 },
      deviceScaleFactor: 4,
    });
    const page = await appCtx.newPage();

    // Hide DEV nav link ("Витрина"/"Gallery") in marketing shots
    const hideDevChrome = async () => {
      await page.addStyleTag({
        content: 'header a[href^="#/"] { display: none !important; }',
      });
    };

    // hero-home-light & hero-home-dark (enable 2nd browser so 2 are active with green status)
    for (const theme of ['light', 'dark']) {
      await page.goto(`${BASE_URL}?lang=${lang}&theme=${theme}&mock=ok#/`, {
        waitUntil: 'networkidle',
      });
      await hideDevChrome();
      await page.waitForSelector('[role="switch"]');
      const switches = page.locator('[role="switch"]');
      const count = await switches.count();
      for (let i = 0; i < count; i++) {
        const checked = await switches.nth(i).getAttribute('aria-checked');
        if (checked !== 'true' && i === 2) {
          await switches.nth(i).click();
          await page.waitForTimeout(750);
          break;
        }
      }
      const buf = await page.screenshot({ type: 'png' });
      await saveWebpVariants(buf, outDir, `hero-home-${theme}`);
    }

    // row-expanded-light
    await page.goto(`${BASE_URL}?lang=${lang}&theme=light&expand=helium#/`, {
      waitUntil: 'networkidle',
    });
    await hideDevChrome();
    await page.waitForTimeout(350);
    await saveWebpVariants(await page.screenshot({ type: 'png' }), outDir, 'row-expanded-light');

    // failed-light
    await page.goto(`${BASE_URL}?lang=${lang}&theme=light&mock=failed&expand=ungoogled-chromium#/`, {
      waitUntil: 'networkidle',
    });
    await hideDevChrome();
    await page.waitForTimeout(350);
    await saveWebpVariants(await page.screenshot({ type: 'png' }), outDir, 'failed-light');

    // settings-light
    await page.goto(`${BASE_URL}?lang=${lang}&theme=light&open=settings#/`, {
      waitUntil: 'networkidle',
    });
    await hideDevChrome();
    await page.waitForTimeout(350);
    await saveWebpVariants(await page.screenshot({ type: 'png' }), outDir, 'settings-light');

    // help-light & help-dark
    for (const theme of ['light', 'dark']) {
      await page.goto(`${BASE_URL}?lang=${lang}&theme=${theme}&open=help#/`, {
        waitUntil: 'networkidle',
      });
      await hideDevChrome();
      await page.waitForTimeout(350);
      await saveWebpVariants(await page.screenshot({ type: 'png' }), outDir, `help-${theme}`);
    }

    await appCtx.close();

    // 2. "Before" black player error mockup (800x450 @ 2x = 1600x900)
    const beforeCtx = await browser.newContext({
      viewport: { width: 800, height: 450 },
      deviceScaleFactor: 2,
    });
    const beforePage = await beforeCtx.newPage();
    await beforePage.setContent(buildBeforeErrorHtml(lang));
    await saveWebpVariants(await beforePage.screenshot({ type: 'png' }), outDir, 'before-error-dark');
    await beforeCtx.close();

    // 3. Tray menu scene (480x320 @ 3.33x)
    const trayCtx = await browser.newContext({
      viewport: { width: 480, height: 320 },
      deviceScaleFactor: 3.333,
    });
    const trayPage = await trayCtx.newPage();
    await trayPage.setContent(buildTrayHtml(lang, trayIconUri));
    await saveWebpVariants(await trayPage.screenshot({ type: 'png' }), outDir, 'tray-light');
    await trayCtx.close();
  }
} finally {
  await browser.close();
  if (devChild) {
    spawn('taskkill', ['/PID', String(devChild.pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true,
    });
  }
}

console.log('Generated RU/EN screenshots in site/public/shots/{ru,en}/');
