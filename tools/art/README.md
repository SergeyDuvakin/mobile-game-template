# 🎨 Арт-пайплайн

**Главное правило:** персонажи и мир — **одна палитра** (`palette.hex`) и **одна пиксельная сетка** (один логический пиксель = один пиксель кадра, масштаб на экран только целый). **Никакого рисования персонажей через сотни `fillRect`** и никакого base64 в JS.

```
tools/art/
  palette.hex                    палитра (по hex на строку) — единственный источник цветов
  frames/                        ИСХОДНЫЕ PNG-кадры (коммитятся в git)
    hero_idle_0.png, hero_idle_1.png, hero_run_0.png ...
  pack-atlas.mjs                 сборщик атласа
  make-placeholder-sprites.mjs   заглушки шаблона (в реальной игре удалить)
public/assets/                   СОБРАННОЕ: atlas.png + atlas.json + manifest.json
```

## Сборка атласа

```bash
npm run art:pack                 # frames/ → public/assets/atlas.png + atlas.json + manifest.json
npm run art:pack -- --strict     # упасть, если есть цвета вне палитры или полупрозрачные пиксели
node tools/art/pack-atlas.mjs --in tools/art/ui --name ui   # второй атлас (UI), добавится в manifest
```

- Имя кадра = имя файла (подпапки через `_`). Анимации собираются по суффиксу `_N`: `hero_run_0..3` → `animations.hero_run`.
- `manifest.json` содержит хеш версии → браузер и Telegram не кэшируют старый арт.
- В коде: `frameAt(atlas, 'hero_run', time, fps)` + `drawFrame(ctx, atlas, name, x, y, { anchorY: 1, scaleX, scaleY, flipX })`.

## Источники арта

### Aseprite (основной редактор)
Рисуй в `.aseprite` (исходники клади в `tools/art/src/`), палитру загружай из `palette.hex`. Экспорт кадров по одному в `frames/`:
```bash
aseprite -b tools/art/src/hero.aseprite --save-as tools/art/frames/hero_{tag}_{tagframe}.png
```
или сразу лист: `aseprite -b hero.aseprite --sheet hero.png --data hero.json --format json-array --sheet-type packed` ([CLI-документация](https://www.aseprite.org/docs/cli/)). Мы предпочитаем отдельные кадры + наш `pack-atlas.mjs` (единый формат и проверка палитры).

### PixelLab (ИИ для пиксель-анимаций)
[PixelLab](https://www.pixellab.ai/docs/tools/animate-with-skeleton): скелетная анимация с режимом **fixed head** (лицо не «плывёт» между кадрами) и **заморозкой кадра 1** → генерация кадра 2 по нему. Экспорт в Aseprite → чистка вручную → строго привести к `palette.hex` → `frames/`. ИИ — черновик, финал всегда в нашей палитре и сетке; никакого «пластикового» вида.

### Kenney (CC0) для прототипов и UI
[kenney.nl/assets](https://kenney.nl/assets) — всё CC0, можно в коммерцию. Хорошо для greybox, иконок UI, шрифтов. Перед релизом — перекрасить в палитру игры (`--strict` подскажет лишние цвета).

### Звук
Процедурный синтез в `src/fx/sfx.ts`. Готовые 8-бит эффекты — [jsfxr](https://sfxr.me/) (`.wav` в `public/assets/sfx/`), с разбросом pitch ±5–8%.

## Чеклист арта перед отправкой Сергею
- [ ] Только цвета палитры, альфа 0/255 (`npm run art:pack -- --strict`)
- [ ] Силуэт читается на маленьком экране; второстепенные персонажи явно отличаются от героя
- [ ] Лица не обрезаны и стабильны во всех кадрах анимации
- [ ] Каждый спрайт отправлен **отдельно и увеличенно** (nearest-neighbour ×8, без размытия)
- [ ] Обложка/иконка собраны из спрайтов игры, в её стиле, квадратная иконка без рамки
