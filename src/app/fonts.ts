// LINE Seed JP вшит в бандл и грузится через FontFace из байтов: так политика CSP сайта (font-src) шрифту не мешает.
import latin400 from '../assets/fonts/line-seed-jp-latin-400-normal.woff2?inline';
import latin700 from '../assets/fonts/line-seed-jp-latin-700-normal.woff2?inline';
import latin800 from '../assets/fonts/line-seed-jp-latin-800-normal.woff2?inline';
import latin_ext400 from '../assets/fonts/line-seed-jp-latin-ext-400-normal.woff2?inline';
import latin_ext700 from '../assets/fonts/line-seed-jp-latin-ext-700-normal.woff2?inline';
import latin_ext800 from '../assets/fonts/line-seed-jp-latin-ext-800-normal.woff2?inline';
import cyrillic400 from '../assets/fonts/line-seed-jp-cyrillic-400-normal.woff2?inline';
import cyrillic700 from '../assets/fonts/line-seed-jp-cyrillic-700-normal.woff2?inline';
import cyrillic800 from '../assets/fonts/line-seed-jp-cyrillic-800-normal.woff2?inline';

const FACES: { src: string; weight: number; range: string }[] = [
  { src: latin400, weight: 400, range: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD' },
  { src: latin700, weight: 700, range: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD' },
  { src: latin800, weight: 800, range: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD' },
  { src: latin_ext400, weight: 400, range: 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF' },
  { src: latin_ext700, weight: 700, range: 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF' },
  { src: latin_ext800, weight: 800, range: 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF' },
  { src: cyrillic400, weight: 400, range: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116' },
  { src: cyrillic700, weight: 700, range: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116' },
  { src: cyrillic800, weight: 800, range: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116' },
];

function toBuffer(dataUrl: string): ArrayBuffer {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

/** Регистрирует шрифт на уровне документа: @font-face внутри Shadow DOM не работают, а FontFace из документа видны и в нём. */
export function loadFonts(): void {
  for (const f of FACES) {
    const face = new FontFace('LINE Seed JP', toBuffer(f.src), { weight: String(f.weight), unicodeRange: f.range, display: 'swap' });
    document.fonts.add(face);
    void face.load().catch(() => {});
  }
}
