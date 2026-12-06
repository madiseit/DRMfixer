# Спайк T0: стратегия S1 (component) на Helium

Дата: 05.12.2026. Windows 11 Pro, x64.

## Окружение
- Донор: Google Chrome 158.0.8127.91, CDM `C:\Program Files\Google\Chrome\Application\158.0.8127.91\WidevineCdm` (Widevine 4.10.3112.0).
- Цель: Helium 0.22.6.1, `%LOCALAPPDATA%\imput\Helium\`.
- До спайка: `User Data\WidevineCdm\` пустая; в `Local State` → `updateclientdata.apps.oimompecagnajdejgnnjijobebaeigek` без `pv`.

## Что сделано
1. Содержимое донорской `WidevineCdm` скопировано в `%LOCALAPPDATA%\imput\Helium\User Data\WidevineCdm\4.10.3112.0\` (`LICENSE`, `manifest.json`, `_platform_specific\win_x64\widevinecdm.dll`, `widevinecdm.dll.sig`). SHA-256 всех файлов совпадают с источником.
2. Копирование выполнено при **запущенном** Helium: ошибок нет, файлы не залочены.
3. Helium перезапущен пользователем.

## Результат
- `helium://components`: **«Widevine Content Decryption Module — Версия: 4.10.3112.0»**. **S1 работает.**
- Внутренний URL у Helium: `helium://components` (`chrome://components` перенаправляется туда).
- Сразу после перезапуска `pv` в `Local State` ещё не появился (файл пишется отложенно). Поэтому `pv` **нельзя** использовать как признак успешной установки; признак установки — валидный пакет в `User Data\WidevineCdm\<ver>\`.
- `widevinecdm.dll` не загружен ни в один процесс, пока не открыта страница с EME. Это нормально: CDM грузится лениво в отдельном utility-процессе.
- Воспроизведение: **видео на https://bitmovin.com/demos/drm играет** (подтверждено пользователем).
- Во время воспроизведения процесс Helium (utility) загрузил `...\Helium\User Data\WidevineCdm\4.10.3112.0\_platform_specific\win_x64\widevinecdm.dll`: CDM берётся именно из скопированной папки.

## Выводы для архитектуры
- Дефолтная стратегия для Helium и подобных форков с зарегистрированным компонентом: **S1 `component`**. Права администратора не нужны, обновления Helium путь не затрагивают.
- Нужен перезапуск браузера: компонент регистрируется при старте. При запущенном браузере писать файлы можно → состояние `needs-restart`.
- `detectStrategy`: признак S1 — **наличие ключа** `oimompecagnajdejgnnjijobebaeigek` в `updateclientdata.apps` (с `pv` или без).
- Подтверждение «реально работает» — только EME-проверка (T9), а не `Local State` и не загруженные модули.

## Откат
Удалить `%LOCALAPPDATA%\imput\Helium\User Data\WidevineCdm\4.10.3112.0\` и перезапустить Helium.
