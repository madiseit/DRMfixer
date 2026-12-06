# Security Policy

## Русский

### Поддерживаемые версии

Обновления безопасности выпускаются только для последней опубликованной версии. Перед отправкой сообщения установите последний релиз.

### Как сообщить об уязвимости

Напишите на [madiseit.kz@gmail.com](mailto:madiseit.kz@gmail.com). Укажите версию DRMfixer, затронутую систему, описание влияния и шаги для воспроизведения. Не публикуйте сведения об уязвимости до согласования с автором. Не прикладывайте личные данные и содержимое браузера, если они не нужны для проверки.

### Что считается уязвимостью

- Возможность обойти проверку подписи Widevine и скопировать неподписанный или подменённый модуль.
- Неожиданная запись или изменение файлов за пределами предназначенных для этого папок данных браузеров и локального хранилища самого приложения.
- Другая ошибка, позволяющая приложению выполнять действия с файлами или данными пользователя без его ожидаемого разрешения.

### Не входит в область безопасности проекта

Обход DRM и получение ключей не являются функциями DRMfixer. Программа копирует уже установленный модуль Widevine с проверенной подписью и не снимает защиту с контента.

## English

### Supported versions

Security updates are provided only for the latest published release. Please install the latest release before reporting an issue.

### Reporting a vulnerability

Email [madiseit.kz@gmail.com](mailto:madiseit.kz@gmail.com) with the DRMfixer version, affected system, impact, and reproduction steps. Please do not disclose the issue publicly before coordinating with the author. Do not include personal data or browser contents unless needed to investigate.

### What qualifies as a vulnerability

- Bypassing Widevine signature verification to copy an unsigned or tampered component.
- Unexpectedly writing or modifying files outside the intended browser data folders and the application's own local storage.
- Another flaw that lets the application access or change user files or data without the expected authorization.

### Out of scope

DRM bypass and key retrieval are not features of DRMfixer. The app copies an already installed, signature-verified Widevine component and does not remove protection from content.
