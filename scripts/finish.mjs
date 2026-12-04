// Копирует статику в dist и рисует PNG-иконки без зависимостей.
import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';

function crc32(buf) {
  let crc = ~0;
  for (let i = 0; i < buf.length; i++) {
    let c = (crc ^ buf[i]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return ~crc >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

// Скруглённый квадрат с градиентом бирюзовый → индиго и белой линией графика.
function icon(size) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  const r = size * 0.22;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const o = y * stride + 1 + x * 4;
      const dx = Math.max(r - x, 0, x - (size - 1 - r));
      const dy = Math.max(r - y, 0, y - (size - 1 - r));
      const inside = Math.hypot(dx, dy) <= r;
      const t = (x + y) / (2 * size);
      let [R, G, B] = [94 + (99 - 94) * t, 234 + (102 - 234) * t, 212 + (241 - 212) * t];
      const nx = x / size, ny = y / size;
      const curve = 0.7 - 0.4 * Math.sin(((nx - 0.18) * Math.PI) / 0.64);
      if (nx > 0.18 && nx < 0.82 && Math.abs(ny - curve) < 0.05) [R, G, B] = [255, 255, 255];
      raw[o] = R; raw[o + 1] = G; raw[o + 2] = B; raw[o + 3] = inside ? 255 : 0;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8 бит на канал
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

await mkdir('dist/icons', { recursive: true });
await cp('public/manifest.json', 'dist/manifest.json');
await cp('src/popup/popup.html', 'dist/popup.html');
for (const s of [16, 32, 48, 128]) await writeFile(`dist/icons/${s}.png`, icon(s));
console.log('dist готов: загрузите папку dist через chrome://extensions → Load unpacked');

// Chrome отвергает content script, если в нём есть «нехарактеры» Unicode (U+FFFF и т. п.), а CodeMirror кладёт такой символ в строку.
// Заменяем их экранированием: внутри строковых литералов это тот же символ.
for (const f of await readdir('dist')) {
  if (!f.endsWith('.js')) continue;
  const text = await readFile(`dist/${f}`, 'utf8');
  const fixed = text.replace(/[\uFDD0-\uFDEF\uFFFE\uFFFF]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
  if (fixed !== text) await writeFile(`dist/${f}`, fixed);
}
