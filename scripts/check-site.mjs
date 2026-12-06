import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const siteDir = path.join(rootDir, 'site');
const distDir = path.join(siteDir, 'dist');
const scratchDir = path.join(os.tmpdir(), 'drmfixer-site-check');

const siteRequire = createRequire(path.join(siteDir, 'package.json'));
const { chromium } = siteRequire('playwright');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function checkLocalRefs() {
  const pages = ['ru/index.html', 'en/index.html', 'ru/privacy/index.html', 'en/privacy/index.html'];
  const broken = [];
  let checked = 0;

  for (const page of pages) {
    const html = fs.readFileSync(path.join(distDir, page), 'utf8');
    const refs = new Set();
    for (const m of html.matchAll(/(?:src|href)="(\/[^"#?]*)"/gi)) {
      refs.add(m[1]);
    }
    for (const m of html.matchAll(/srcset="([^"]+)"/gi)) {
      for (const part of m[1].split(',')) {
        const candidate = part.trim().split(/\s+/)[0];
        if (candidate.startsWith('/')) refs.add(candidate);
      }
    }

    for (const ref of refs) {
      checked += 1;
      const clean = ref.replace(/^\/+/, '');
      const exists =
        fs.existsSync(path.join(distDir, clean)) ||
        fs.existsSync(path.join(distDir, clean, 'index.html'));
      if (!exists) {
        broken.push(`${page}: ${ref}`);
      }
    }
  }

  if (broken.length > 0) {
    throw new Error(`Broken local refs:\n${broken.join('\n')}`);
  }
  console.log(`Verified ${checked} local references across ${pages.length} pages.`);
}

async function captureMobileScreenshots() {
  fs.mkdirSync(scratchDir, { recursive: true });
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  try {
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport: { width: 375, height: 812 },
        deviceScaleFactor: 2,
        colorScheme: theme,
      });
      const page = await context.newPage();
      await page.addInitScript((t) => {
        localStorage.setItem('drmfixer-site-theme', t);
      }, theme);
      await page.goto('http://127.0.0.1:4321/ru/', { waitUntil: 'networkidle' });
      // Scroll once to trigger lazy-loaded screenshots before fullPage capture
      await page.evaluate(async () => {
        for (let y = 0; y <= document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 80));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(400);
      const outPath = path.join(scratchDir, `mobile-ru-${theme}.png`);
      await page.screenshot({ path: outPath, fullPage: true });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      console.log(`Captured ${outPath} (horizontal overflow: ${overflow})`);
      if (overflow) {
        throw new Error(`Horizontal overflow detected at 375px in ${theme} theme`);
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

checkLocalRefs();
if (process.argv.includes('--mobile')) {
  await captureMobileScreenshots();
}
