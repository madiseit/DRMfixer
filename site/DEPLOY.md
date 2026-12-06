# Публикация сайта DRMfixer на Cloudflare Pages

Сайт собирается как чистая статика (`site/dist`) в отдельном проекте Cloudflare Pages **`drmfixer`** (отдельно от основного сайта `madiseit`).

## Шаги для владельца

1. **Создать проект в Cloudflare Pages**
   - Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git → выбрать `madiseit/DRMfixer`.
   - Имя проекта: **`drmfixer`** (`drmfixer.pages.dev`).
   - Production branch: `main`.
   - Framework preset: `Astro` (или None).
   - Build command: `pnpm install && pnpm --filter site build`
   - Build output directory: `site/dist`
   - Переменная окружения: `NODE_VERSION = 22` (или `24`).

2. **Привязать домен `drmfixer.madiseit.com`**
   - В проекте `drmfixer` → Custom domains → Set up a custom domain → ввести `drmfixer.madiseit.com`.
   - В DNS-зоне `madiseit.com` (если Cloudflare предлагает автоматически — подтвердить) должна появиться запись:
     - Тип: `CNAME`
     - Имя: `drmfixer`
     - Значение: `drmfixer.pages.dev` (Proxied).

3. **Аналитика (опционально, без cookie)**
   - В Cloudflare Web Analytics создать сайт `drmfixer.madiseit.com` и подключить через Cloudflare Pages (One-click Web Analytics) — код сайта менять не нужно.

4. **Локальная проверка перед пушем**
   ```bash
   pnpm --filter site build
   pnpm --filter site preview
   ```
   Маршрут `/download` перенаправляет на `https://github.com/madiseit/DRMfixer/releases/latest` через `site/public/_redirects`.
