# 🎮 mobile-game-template

Шаблон мобильных HTML5-игр Сергея Дувакина: **Vite + TypeScript (strict) + Canvas + Game Feel + тесты + Telegram / Яндекс Игры**.

Внутри уже есть играбельная greybox-заглушка (бегай, прыгай, лови монетки, уворачивайся от камней) с полным циклом **title → play → gameover → «Заново»** — шаблон сразу запускается, тестируется и деплоится.

> 🤖 Новый чат-бот для новой игры: «Зайди на мой GitHub, там есть `sergeyduvakin/mobile-game-template`». Первым делом агент читает **[AGENTS.md](AGENTS.md)**.

## Быстрый старт

```bash
npm ci                 # зависимости
npx playwright install chromium webkit   # один раз, для e2e
npm run dev            # http://localhost:5173 (и по IP в локальной сети — открывать с iPhone)
```

| Команда | Что делает |
|---|---|
| `npm run dev` | dev-сервер с горячей перезагрузкой |
| `npm run typecheck` | TypeScript strict |
| `npm run lint` | ESLint (в т.ч. запрет DOM в `sim/` и файлов > 400 строк) |
| `npm test` | юнит-тесты Vitest (симуляция, детерминизм, бот, FX, сейвы) |
| `npm run build` | сборка в `dist/` (относительные пути, без base64) |
| `npm run check:budget` | потолок `dist/` ≤ 2 MB и gzip JS ≤ 150 KB (lazy debug chunk отдельно) |
| `npm run test:e2e` | Playwright: Chromium 414×896 / 390×844 + WebKit 390×844, хит-таргеты ≥ 44px, скриншоты в `test-results/screens/` |
| `npm run check` | всё вышеперечисленное подряд — должно быть 100% зелёным |
| `npm run art:pack` | PNG-кадры из `tools/art/frames/` → `public/assets/atlas.png/json + manifest.json` |
| `npm run pack:yandex` | ZIP из `dist/` для загрузки в Яндекс Игры |

## Как сделать новую игру из шаблона

1. На GitHub: **Use this template → Create a new repository** (или `gh repo create sergeyduvakin/my-game --template sergeyduvakin/mobile-game-template --public --clone`).
2. Settings → Pages → Source: **GitHub Actions** — после пуша в `main` игра появится на `https://sergeyduvakin.github.io/my-game/`.
3. Переименуй игру: `package.json`, `index.html`, `public/manifest.webmanifest`, `SAVE_KEY` в `src/save.ts`.
4. Скопируй `docs/GAME_SPEC_TEMPLATE.md` → `docs/GAME_SPEC.md` и заполни ТЗ.
5. Иди по фазам из [AGENTS.md](AGENTS.md): greybox → арт и juice → контент и баланс → тесты и деплой.

## Структура

```
src/config.ts      все числа геймплея/физики/FX
src/sim/           чистая детерминированная симуляция 60 Гц + бот-проходилка
src/render/        пиксель-чёткий Canvas, атласы, палитра
src/fx/            hitStop, screenShake, squashStretch, particles, sfx
src/platform.ts    Telegram Mini App / Яндекс Игры / Web + сохранения
src/debug.ts       ?debug=1 панель тюнинга, URL-хуки, window.__GAME__
tools/art/         палитра, исходные кадры, сборщик атласа, инструкция по арту
tests/             unit (Vitest) + e2e (Playwright)
docs/              шаблон ТЗ
.github/workflows/ CI (проверки) + деплой на GitHub Pages
```

## Отладка на телефоне

- `?debug=1` — панель тюнинга: крути физику прямо на iPhone, жми **📋 Copy JSON** и отправь JSON агенту. **📋 Copy Bug / State** копирует seed, tick, viewport, ошибки и последние 15 с ввода.
- `?grid=1` — оверлей: px-сетка, safe-area, хитбоксы, тач-зоны, FPS.
- Каждый PR получает Preview URL `https://<owner>.github.io/<repo>/pr-<номер>/` (и `?debug=1&grid=1`).
- `?bot=1&speed=4` — бот играет сам (проверка баланса).
- `?seed=42` — воспроизводимый забег; `?level=5` — старт с 5-го уровня.

## Площадки

- **GitHub Pages / Safari** — прямая ссылка + «На экран Домой».
- **Telegram Mini App** — укажи URL Pages в @BotFather (Bot Settings → Menu Button / Web App). SDK подключится сам.
- **Яндекс Игры** — `npm run build && npm run pack:yandex` → загрузи `game-yandex.zip` в [консоль разработчика](https://games.yandex.ru/console/). Требования: [yandex.ru/dev/games](https://yandex.ru/dev/games/doc/ru/concepts/requirements).

## Лицензии

Код шаблона — MIT. Палитра — Sweetie 16 by GrafxKid. Спрайты-заглушки нарисованы для шаблона (CC0), в своей игре замени их на настоящий арт.
