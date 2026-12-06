# Translation review

Translations are machine-generated and need review by native speakers. These strings and terminology choices are the least certain:

- **es:** `settings.watchBg` (“Vigilar en segundo plano”) may sound more like watching than monitoring; `empty.noTargetsBody` is comparatively long.
- **pt-BR:** `home.lead` (“Ative”) relies on the surrounding context to make clear what to enable; review the legal trademark wording in `about.legal`.
- **de:** `home.title` uses the singular “Geschütztes Video” to match the glossary; review the wording of `empty.noTargetsBody`.
- **fr:** `rowDetails.source` uses “Source”; confirm that this is clear as the origin of the protection.
- **it:** `settings.watchBg` (“Controlla in background”) may read as checking rather than continuous monitoring.
- **pl:** `home.title` (“Chronione wideo”) and `settings.watchBg` (“Monitoruj w tle”) need a native tone check.
- **tr:** `settings.watchBg` (“Arka planda izle”) may suggest watching content rather than monitoring.
- **uk:** Review the legal trademark wording in `about.legal` and the formal tone of `settings.watchBg`.
- **zh-CN:** Review the legal trademark wording in `about.legal`; `settings.watchBg` uses “监控” for background monitoring.
- **ja:** `rowDetails.verify` (“確認”) may mean confirmation rather than verification; review `settings.watchBg` for natural system-settings wording.
- **ru:** Review consistency between the short “Включите” in `home.lead` and the specific action described in context.
- **en:** Review the concise action “Turn it on” in `home.lead` for clarity when shown without additional context.

## T10d.1 — Verb wording

- Replaced the Polish `Pobiera` with `Kopiuje`, the French `récupère` with `copie`, and Japanese `取得` and Chinese `获取` with `コピー` / `复制` when describing the local Widevine copy. The sentences still state that nothing is downloaded from the internet.
- Checked all 10 added locales: `DRM` remains the acronym and is not translated as “hack” or “bypass.” FAQ questions that ask whether the app bypasses DRM retain the source meaning and explicitly answer no.
