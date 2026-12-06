import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const distDir = path.join(rootDir, 'site', 'dist');

function readDist(relPath: string): string {
  const fullPath = path.join(distDir, relPath);
  expect(fs.existsSync(fullPath), `Missing built file: ${relPath}`).toBe(true);
  return fs.readFileSync(fullPath, 'utf8');
}

function extractVisibleText(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractJsonLd(html: string): Array<Record<string, unknown>> {
  const matches = [...html.matchAll(/<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  return matches.map((m) => JSON.parse(m[1]) as Record<string, unknown>);
}

function collectLocalAssetRefs(html: string): string[] {
  const refs = new Set<string>();
  for (const m of html.matchAll(/(?:src|href)="(\/[^"#?]*)"/gi)) {
    refs.add(m[1]);
  }
  for (const m of html.matchAll(/srcset="([^"]+)"/gi)) {
    for (const part of m[1].split(',')) {
      const candidate = part.trim().split(/\s+/)[0];
      if (candidate.startsWith('/')) {
        refs.add(candidate);
      }
    }
  }
  return [...refs];
}

describe('DRMfixer static site build', () => {
  it('contains all required root static files and privacy pages', () => {
    const requiredFiles = [
      'index.html',
      'ru/index.html',
      'en/index.html',
      'ru/privacy/index.html',
      'en/privacy/index.html',
      'favicon.svg',
      'og-ru.png',
      'og-en.png',
      'robots.txt',
      'sitemap.xml',
      '_headers',
      '_redirects',
    ];
    for (const file of requiredFiles) {
      expect(fs.existsSync(path.join(distDir, file)), `Missing ${file}`).toBe(true);
    }
  });

  for (const locale of ['ru', 'en'] as const) {
    describe(`/${locale}/`, () => {
      it('has h1, hreflang tags, valid JSON-LD, all 3 platforms, and no standalone CDM term', () => {
        const html = readDist(`${locale}/index.html`);

        expect(html).toMatch(/<h1\b[^>]*>[\s\S]+?<\/h1>/i);
        expect(html).toContain('hreflang="ru"');
        expect(html).toContain('hreflang="en"');
        expect(html).toContain('hreflang="x-default"');

        const schemas = extractJsonLd(html);
        const types = schemas.map((s) => s['@type']);
        expect(types).toContain('SoftwareApplication');
        expect(types).toContain('FAQPage');

        const visible = extractVisibleText(html);
        expect(visible).not.toMatch(/\bCDM\b/);
        expect(visible).toContain('Windows');
        expect(visible).toContain('macOS');
        expect(visible).toContain('Linux');
      });

      it('references only existing local assets and routes in dist/', () => {
        const html = readDist(`${locale}/index.html`);
        const refs = collectLocalAssetRefs(html);
        expect(refs.length).toBeGreaterThan(0);

        for (const ref of refs) {
          const clean = ref.replace(/^\/+/, '');
          const directPath = path.join(distDir, clean);
          const indexPath = path.join(distDir, clean, 'index.html');
          const exists =
            (clean === '' && fs.existsSync(path.join(distDir, 'index.html'))) ||
            fs.existsSync(directPath) ||
            fs.existsSync(indexPath);
          expect(exists, `Broken local reference ${ref} in /${locale}/index.html`).toBe(true);
        }
      });
    });
  }
});
