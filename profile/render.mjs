import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as icons from 'simple-icons';

const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const cfg = JSON.parse(await readFile(root + 'profile/config.json'));
const fontDir = require.resolve('jetbrains-mono/package.json').replace('package.json', 'fonts/webfonts/');
const FONTS = {
  400: await readFile(fontDir + 'JetBrainsMono-Regular.woff2'),
  700: await readFile(fontDir + 'JetBrainsMono-Bold.woff2'),
};

const THEMES = {
  light: { card: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', sub: '#7A5E5A', sq: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'] },
  dark: { card: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', sub: '#A98F8B', sq: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'] },
};

// ---------- data ----------
function sample() {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const start = Date.UTC(2025, 11, 28); // a Sunday
  const weeks = Array.from({ length: 53 }, (_, w) => Array.from({ length: w === 52 ? 2 : 7 }, (_, d) => {
    const level = rnd() < 0.4 ? 0 : 1 + Math.floor(rnd() * 4);
    return { date: new Date(start + (w * 7 + d) * 864e5).toISOString().slice(0, 10), count: level * 2, level, weekday: d };
  }));
  return {
    sample: true, commits: 420, prs: 24, issues: 9, stars: 5, repos: 12, followers: 8,
    total: weeks.flat().reduce((a, d) => a + d.count, 0), weeks,
    languages: [['Java', '#b07219', 55], ['JavaScript', '#f1e05a', 25], ['TypeScript', '#3178c6', 12], ['CSS', '#663399', 8]]
      .map(([name, color, size]) => ({ name, color, size })),
  };
}
let data;
try { data = JSON.parse(await readFile(root + 'profile/data/github.json')); }
catch (e) { if (e.code !== 'ENOENT') throw e; data = sample(); }

// ---------- drawing ----------
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const n2 = n => Math.round(n * 100) / 100;
const FROM = {
  pop: 'opacity:0;transform:scale(0)', drop: 'opacity:0;transform:translateY(-90px)',
  flip: 'opacity:0;transform:scaleX(0)', grow: 'transform:scaleY(0)', fade: 'opacity:0',
};

class Card {
  constructor(w, h, theme, { T = 12, label = false, alt = '' } = {}) {
    Object.assign(this, { w, h, t: THEMES[theme], T, alt, body: '', keys: new Map(), chars: { 400: new Set(), 700: new Set() } });
    this.add(`<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="14" fill="${this.t.card}" stroke="${this.t.border}" stroke-width="2"/>`);
    if (label) this.text(w - 20, h - 14, 'Sample data', { size: w > 700 ? 18 : 16, fill: this.t.sub, anchor: 'end' });
  }
  add(s) { this.body += s; }
  // class for an element that appears at `at` seconds, holds, then clears
  anim(at, type = 'pop', dur = 0.4) {
    const id = `${type}${Math.round(at * 20)}_${Math.round(dur * 20)}`;
    if (!this.keys.has(id)) {
      const p = s => n2((s / this.T) * 100);
      this.keys.set(id, `@keyframes ${id}{0%,${p(at)}%{${FROM[type]}}${p(at + dur)}%,93%{opacity:1;transform:none}97%,100%{${FROM[type]}}}.${id}{animation-name:${id}}`);
    }
    return `a ${id}`;
  }
  rect(x, y, s, fill, cls, extra = '') {
    this.add(`<rect x="${n2(x)}" y="${n2(y)}" width="${n2(s)}" height="${n2(s)}" rx="${n2(s * 0.18)}" fill="${fill}"${cls ? ` class="${cls}"` : ''} ${extra}/>`);
  }
  text(x, y, str, { size = 22, weight = 400, fill = this.t.text, anchor = 'start', cls = '' } = {}) {
    for (const c of String(str)) this.chars[weight].add(c);
    this.add(`<text x="${n2(x)}" y="${n2(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${cls ? ` class="${cls}"` : ''}>${esc(str)}</text>`);
  }
  async svg() {
    let faces = '';
    for (const w of [400, 700]) {
      if (!this.chars[w].size) continue;
      const buf = await subsetFont(FONTS[w], [...this.chars[w]].join(''), { targetFormat: 'woff2' });
      faces += `@font-face{font-family:JBM;font-weight:${w};src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2')}`;
    }
    const css = `${faces}text{font-family:JBM,monospace}.a{transform-box:fill-box;transform-origin:center;animation:${this.T}s ease-out infinite both}${[...this.keys.values()].join('')}@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}" role="img" aria-label="${esc(this.alt)}"><style>${css}</style>${this.body}</svg>`;
  }
}

// ---------- icons ----------
const LINE = {
  csharp: 'M10 7a6 6 0 1 0 0 10M14 8v8M18 8v8M12.5 10.5h7M12.5 13.5h7',
  linkedin: 'M4 4h16v16H4zM8 11v5M8 8v.1M12 16v-5M12 13c1-3 4-3 4 0v3',
  mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
  other: 'M8 6l-5 6 5 6M16 6l5 6-5 6',
};
function icon(card, slug, x, y, s, fill, cls = '') {
  const si = Object.values(icons).find(i => i?.slug === slug);
  const g = si
    ? `<path d="${si.path}" fill="${fill}"/>`
    : `<path d="${LINE[slug] ?? LINE.other}" fill="none" stroke="${fill}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  card.add(`<g class="${cls}"><g transform="translate(${n2(x)} ${n2(y)}) scale(${n2(s / 24)})">${g}</g></g>`);
}

// ---------- 5x7 font ----------
const GLYPHS = Object.fromEntries(('A:0e11111f111111 B:1e11111e11111e C:0e11101010110e D:1e11111111111e E:1f10101e10101f F:1f10101e101010 ' +
  'G:0e11101713110f H:1111111f111111 I:0e04040404040e J:0702020202120c K:11121418141211 L:1010101010101f M:111b1515111111 ' +
  'N:11191513111111 O:0e11111111110e P:1e11111e101010 Q:0e11111115120d R:1e11111e141211 S:0f10100e01011e T:1f040404040404 ' +
  'U:1111111111110e V:11111111110a04 W:1111111515150a X:11110a040a1111 Y:11110a04040404 Z:1f01020408101f 0:0e11131519110e ' +
  '1:040c040404040e 2:0e11010204081f 3:1f02040201110e 4:02060a121f0202 5:1f101e0101110e 6:0608101e11110e 7:1f010204080808 ' +
  '8:0e11110e11110e 9:0e11110f01020c -:0000001f000000').split(' ').map(g => {
  const [c, hex] = g.split(':');
  return [c, hex.match(/../g).map(h => parseInt(h, 16))];
}));

// ---------- photo ----------
async function portrait() {
  try {
    const img = sharp(root + cfg.photo).rotate();
    const { hasAlpha } = await img.metadata();
    const px = await img.resize(40, 40, { fit: 'cover', position: sharp.strategy.attention })
      .sharpen({ sigma: 1, m1: 1.5, m2: 3 }).toColourspace('srgb').ensureAlpha().raw().toBuffer();
    const rgb = i => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
    // transparent photos use their alpha; others treat colours near the top corners as background
    const bg = [0, 1, 2].map(k => (rgb(0)[k] + rgb(39)[k]) / 2);
    const lum = i => { const [r, g, b] = rgb(i); return 0.299 * r + 0.587 * g + 0.114 * b; };
    const isBg = i => hasAlpha ? px[i * 4 + 3] < 128 : Math.hypot(...rgb(i).map((v, k) => v - bg[k])) < 34;
    const fg = [...Array(1600).keys()].filter(i => !isBg(i)).map(lum).sort((a, b) => a - b);
    // clip the extreme 4% at each end so the face keeps its contrast
    const lo = fg[Math.floor(fg.length * 0.04)], hi = fg[Math.floor(fg.length * 0.96)];
    // half linear, half ranked: ranking spreads the skin tones so eyes and mouth stay visible
    return [...Array(1600).keys()].map(i => isBg(i) ? null
      : (Math.min(1, Math.max(0, (lum(i) - lo) / (hi - lo || 1))) + fg.findIndex(v => v >= lum(i)) / fg.length) / 2);
  } catch (e) {
    console.warn(`Photo not used (${cfg.photo}): ${e.message.split('\n')[0]}`);
    return null;
  }
}
const face = await portrait();
const mix = (a, b, f) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');

// ---------- cards ----------
function header(theme) {
  const c = new Card(1280, 420, theme, { T: 12, alt: `${cfg.name}, ${cfg.role}` });
  const { sq } = c.t;
  const shades = [sq[1], mix(sq[1], sq[2], 0.5), sq[2], mix(sq[2], sq[3], 0.5), sq[3], mix(sq[3], sq[4], 0.5), sq[4]];
  const name = cfg.name.replace(/[đĐ]/g, 'D').normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().slice(0, 8);
  const lit = [];
  [...name].forEach((ch, i) => (GLYPHS[ch] ?? []).forEach((row, y) => {
    for (let x = 0; x < 5; x++) if (row & (16 >> x)) lit.push([i * 6 + x + 1, y + 2]);
  }));
  // left: photo, or the first letter as a placeholder
  for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
    const px = 30 + x * 9, py = 30 + y * 9;
    let v = face?.[y * 40 + x] ?? null;
    if (!face) {
      const gx = Math.floor((x - 7.5) / 5), gy = Math.floor((y - 3) / 5);
      if (gx >= 0 && gx < 5 && gy >= 0 && gy < 7 && (GLYPHS[name[0]]?.[gy] & (16 >> gx))) v = 0.7;
    }
    c.rect(px, py, 8, sq[0]);
    // light: dark pixels are strongest; dark mode: bright pixels are strongest
    if (v !== null) c.rect(px, py, 8, shades[Math.round((theme === 'dark' ? v : 1 - v) * 6)], c.anim(0.1 + (x + y) * 0.035));
  }
  const cols = Math.max(name.length * 6 + 1, 25), s = Math.min(16.4, 820 / cols), ox = 430, oy = 60;
  let seed = 3;
  for (let x = 0; x < cols; x++) for (let y = 0; y < 11; y++) {
    seed = (seed * 75) % 65537;
    c.rect(ox + x * s, oy + y * s, s - 2.5, sq[0]);
    c.rect(ox + x * s, oy + y * s, s - 2.5, sq[seed % 4], 'noise', 'opacity="0"');
  }
  c.keys.set('noise', `@keyframes noise{0%,14%{opacity:1}22%,100%{opacity:0}}.noise{animation:noise ${c.T}s infinite}`);
  lit.forEach(([x, y]) => c.rect(ox + x * s, oy + y * s, s - 2.5, sq[3], c.anim(1.8 + x * 0.05)));
  c.add(`<clipPath id="n">${lit.map(([x, y]) => `<rect x="${n2(ox + x * s)}" y="${n2(oy + y * s)}" width="${n2(s - 2.5)}" height="${n2(s - 2.5)}" rx="2"/>`).join('')}</clipPath>`);
  c.add(`<g clip-path="url(#n)"><rect class="sweep" x="${ox - 120}" y="${oy}" width="90" height="${n2(11 * s)}" fill="#fff" opacity="0"/></g>`);
  c.keys.set('sweep', `@keyframes sweep{0%,38%{opacity:.6;transform:translateX(0)}54%{opacity:.6;transform:translateX(960px)}55%,100%{opacity:0}}.sweep{animation:sweep ${c.T}s linear infinite}`);
  const size = Math.min(26, 820 / (cfg.role.length * 0.6));
  c.text(ox, 300, cfg.role, { size: n2(size), weight: 700, cls: c.anim(3.4, 'fade') });
  if (cfg.location) c.text(ox, 345, cfg.location, { size: 22, fill: c.t.sub, cls: c.anim(3.8, 'fade') });
  return c;
}

function about(theme) {
  const list = cfg.about, step = 76;
  const c = new Card(1280, 100 + list.length * step, theme, { alt: 'About me: ' + list.map(a => `${a.message} (${a.date})`).join('; ') });
  c.text(40, 54, 'git log --graph', { size: 24, weight: 700 });
  c.add(`<rect class="${c.anim(0.4, 'grow', list.length * 0.7)}" style="transform-origin:top" x="56" y="102" width="6" height="${(list.length - 1) * step}" fill="${c.t.sq[2]}"/>`);
  list.forEach((a, i) => {
    const y = 102 + i * step, at = 0.4 + i * 0.7, cls = c.anim(at, 'fade');
    const hash = createHash('sha1').update(a.message).digest('hex').slice(0, 7);
    c.rect(47, y - 12, 24, c.t.sq[i ? 2 : 3], c.anim(at));
    c.text(96, y + 7, hash, { fill: c.t.sq[3], cls });
    const head = i ? '' : '(HEAD -> main) ';
    if (head) c.text(204, y + 7, head, { weight: 700, fill: c.t.sq[3], cls });
    c.text(204 + head.length * 13.2, y + 7, a.message, { cls });
    c.text(1240, y + 7, a.date, { size: 20, fill: c.t.sub, anchor: 'end', cls });
  });
  return c;
}

function stack(theme) {
  const list = cfg.stack.slice(0, 16), rows = Math.ceil(list.length / 8);
  const c = new Card(1280, 36 + rows * 154, theme, { alt: 'Stack: ' + list.map(s => s[0]).join(', ') });
  list.forEach(([label, slug], i) => {
    const x = 26 + (i % 8) * 156, y = 26 + Math.floor(i / 8) * 154, cls = c.anim(0.3 + i * 0.16, 'flip');
    c.add(`<g class="${cls}">`);
    c.rect(x, y, 136, c.t.sq[0]);
    icon(c, slug, x + 41, y + 24, 54, c.t.sq[3]);
    c.text(x + 68, y + 112, label, { size: 18, anchor: 'middle' });
    c.add('</g>');
  });
  return c;
}

function stats(theme) {
  const items = [['commits', data.commits], ['PRs', data.prs], ['issues', data.issues], ['stars', data.stars], ['repos', data.repos]];
  const c = new Card(630, 400, theme, { label: data.sample, alt: 'GitHub stats: ' + items.map(([k, v]) => `${v} ${k}`).join(', ') });
  c.text(30, 46, 'Stats', { size: 26, weight: 700 });
  c.text(600, 46, `${data.followers} followers`, { size: 18, fill: c.t.sub, anchor: 'end' });
  const max = Math.log(1 + Math.max(...items.map(i => i[1]), 1));
  items.forEach(([label, v], i) => {
    const x = 50 + i * 115, h = v ? Math.max(1, Math.round(Math.log(1 + v) / max * 10)) : 0;
    for (let k = 0; k < h; k++) c.rect(x + 14, 314 - k * 23, 21, c.t.sq[1 + Math.min(3, Math.floor(k / 2.5))], c.anim(0.3 + i * 0.3 + k * 0.1, 'drop'));
    for (let k = 0; k < h; k++) c.rect(x + 37, 314 - k * 23, 21, c.t.sq[1 + Math.min(3, Math.floor(k / 2.5))], c.anim(0.35 + i * 0.3 + k * 0.1, 'drop'));
    c.text(x + 36, 326 - h * 23, v, { weight: 700, anchor: 'middle', cls: c.anim(0.8 + i * 0.3 + h * 0.1, 'fade') });
    c.text(x + 36, 358, label, { size: 18, fill: c.t.sub, anchor: 'middle' });
  });
  return c;
}

function languages(theme) {
  const total = data.languages.reduce((a, l) => a + l.size, 0);
  let top = data.languages.slice(0, 5);
  const rest = total - top.reduce((a, l) => a + l.size, 0);
  if (rest > 0) top = [...top, { name: 'Other', color: '#8b8b8b', size: rest }];
  // largest remainder, so the squares always add to 100
  const parts = top.map(l => ({ ...l, pct: total ? l.size / total * 100 : 0 }));
  parts.forEach(p => p.n = Math.floor(p.pct));
  if (total) [...parts].sort((a, b) => (b.pct % 1) - (a.pct % 1)).slice(0, 100 - parts.reduce((a, p) => a + p.n, 0)).forEach(p => p.n++);
  const c = new Card(630, 400, theme, { label: data.sample, alt: 'Languages: ' + (parts.map(p => `${p.name} ${p.pct.toFixed(1)}%`).join(', ') || 'none yet') });
  c.text(30, 46, 'Languages', { size: 26, weight: 700 });
  const cells = parts.flatMap(p => Array(p.n).fill(p.color || '#8b8b8b'));
  for (let i = 0; i < 100; i++) {
    const x = 30 + (i % 10) * 31, y = 68 + Math.floor(i / 10) * 31;
    c.rect(x, y, 27, c.t.sq[0]);
    if (cells[i]) c.rect(x, y, 27, cells[i], c.anim(0.3 + i * 0.035));
  }
  parts.forEach((p, i) => {
    const y = 90 + i * 46, cls = c.anim(0.5 + i * 0.4, 'fade');
    c.rect(360, y - 15, 18, p.color || '#8b8b8b', cls);
    c.text(388, y, p.name.slice(0, 12), { size: 18, cls });
    c.text(600, y, `${p.pct.toFixed(p.pct < 10 ? 1 : 0)}%`, { size: 18, fill: c.t.sub, anchor: 'end', cls });
  });
  return c;
}

function streaks(days) {
  let run = [], best = [];
  for (const d of days) { run = d.count ? [...run, d] : []; if (run.length > best.length) best = run; }
  // a day with nothing yet (today) does not break the current streak
  let i = days.length - 1;
  if (i >= 0 && !days[i].count) i--;
  const current = [];
  while (i >= 0 && days[i].count) current.unshift(days[i--]);
  return { best, current };
}
const fmt = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const range = a => !a.length ? 'no active days' : a.length === 1 ? fmt(a[0].date) : `${fmt(a[0].date)} to ${fmt(a.at(-1).date)}`;

function streak(theme) {
  const days = data.weeks.flat(), { best, current } = streaks(days);
  const c = new Card(1280, 300, theme, { T: 14, label: data.sample, alt: `${data.total} contributions in the last year, current streak ${current.length} days, longest streak ${best.length} days` });
  c.text(30, 46, 'The last year', { size: 26, weight: 700 });
  const pos = {};
  data.weeks.forEach((w, x) => w.forEach(d => {
    pos[d.date] = [30 + x * 15.6, 78 + d.weekday * 15.6];
    c.rect(...pos[d.date], 13, c.t.sq[d.level], c.anim(0.2 + x * 0.05));
  }));
  const gap = Math.min(0.2, 4 / (best.length || 1));
  best.forEach((d, i) => c.rect(...pos[d.date], 13, 'none', c.anim(3.6 + i * gap, 'pop', 0.25), `stroke="${c.t.text}" stroke-width="2.5"`));
  [[`${data.total} contributions`, range(days)], [`${current.length} day current streak`, range(current)], [`${best.length} day longest streak`, range(best)]]
    .forEach(([a, b], i) => {
      const cls = c.anim(1 + i * 0.6, 'fade');
      c.text(878, 92 + i * 68, a, { size: 22, weight: 700, cls });
      c.text(878, 117 + i * 68, b, { size: 16, fill: c.t.sub, cls });
    });
  return c;
}

function heading(theme) {
  const c = new Card(1280, 90, theme, { T: 10, alt: 'Projects' });
  [1, 2, 3, 4].forEach((l, i) => c.rect(30 + i * 30, 34, 22, c.t.sq[l], c.anim(0.2 + i * 0.2)));
  c.text(164, 55, 'Projects', { size: 30, weight: 700 });
  return c;
}

const LANG = { Java: '#b07219', JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', 'C#': '#178600' };
function wrap(str, width, max = 3) {
  const lines = [''];
  for (const w of str.split(/\s+/)) {
    if (lines.at(-1) && (lines.at(-1) + ' ' + w).length > width) lines.push(w);
    else lines[lines.length - 1] = `${lines.at(-1)} ${w}`.trim();
  }
  if (lines.length > max) lines.splice(max, Infinity), lines[max - 1] += '…';
  return lines;
}
function project(p, theme) {
  const c = new Card(630, 280, theme, { T: 11, alt: `${p.name}: ${p.description}` });
  for (let i = 0; i < 6; i++) c.rect(470 + i * 22, 26, 16, c.t.sq[i % 5], c.anim(0.2 + i * 0.12));
  c.text(30, 78, p.name, { size: n2(Math.min(30, 570 / (p.name.length * 0.6))), weight: 700, cls: c.anim(0.4, 'fade') });
  wrap(p.description, 46).forEach((l, i) => c.text(30, 124 + i * 30, l, { size: 20, fill: c.t.sub, cls: c.anim(0.9 + i * 0.25, 'fade') }));
  c.rect(30, 228, 18, LANG[p.language] ?? '#8b8b8b', c.anim(1.7));
  c.text(56, 243, p.language, { size: 18 });
  let x = 70 + p.language.length * 11;
  p.tags.forEach((tag, i) => {
    const w = tag.length * 9.6 + 22, cls = c.anim(1.9 + i * 0.2);
    c.add(`<rect class="${cls}" x="${n2(x)}" y="220" width="${n2(w)}" height="34" rx="6" fill="${c.t.sq[0]}"/>`);
    c.text(x + 11, 243, tag, { size: 16, cls });
    x += w + 10;
  });
  return c;
}

function link(l, theme) {
  const c = new Card(295, 90, theme, { T: 10, alt: l.name });
  const x = (295 - (50 + l.name.length * 13.2)) / 2;
  icon(c, l.icon, x, 27, 36, c.t.sq[3], c.anim(0.2));
  c.text(x + 50, 53, l.name, { weight: 700 });
  for (let i = 0; i < 12; i++) c.rect(62 + i * 14.5, 74, 9, c.t.sq[1 + (i % 4)], c.anim(0.4 + i * 0.08));
  return c;
}

function footer(theme) {
  const c = new Card(1280, 150, theme, { alt: 'git push origin main: Everything up-to-date' });
  c.text(40, 50, '$ git push origin main', { weight: 700, cls: c.anim(0.2, 'fade') });
  for (let i = 0; i < 50; i++) {
    c.rect(40 + i * 24, 70, 20, c.t.sq[0]);
    c.rect(40 + i * 24, 70, 20, c.t.sq[3], c.anim(1 + i * 0.07, 'pop', 0.2));
  }
  c.text(40, 126, 'Everything up-to-date', { fill: c.t.sub, cls: c.anim(4.8, 'fade') });
  return c;
}

// ---------- write ----------
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const cards = [
  ['header', header], ['about', about], ['stack', stack], ['stats', stats], ['languages', languages], ['streak', streak], ['projects', heading],
  ...cfg.projects.map(p => [`project-${slug(p.name)}`, t => project(p, t)]),
  ...cfg.links.map(l => [`link-${slug(l.name)}`, t => link(l, t)]),
  ['footer', footer],
];
const out = root + 'profile/cards/';
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const alts = {};
for (const [id, make] of cards) for (const theme of ['light', 'dark']) {
  const c = make(theme);
  alts[id] = c.alt;
  await writeFile(`${out}${id}-${theme}.svg`, await c.svg());
}
const pic = (id, width, url) => {
  const p = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${id}-dark.svg"><img src="profile/cards/${id}-light.svg" width="${width}" alt="${esc(alts[id])}"></picture>`;
  return url ? `<a href="${esc(url)}">${p}</a>` : p;
};
const row = (...x) => `<p align="center">\n  ${x.join('\n  ')}\n</p>`;
const projects = cfg.projects.map(p => pic(`project-${slug(p.name)}`, '49%', p.url));
await writeFile(root + 'README.md', [
  row(pic('header', '100%')), row(pic('about', '100%')), row(pic('stack', '100%')),
  row(pic('stats', '49%'), pic('languages', '49%')), row(pic('streak', '100%')), row(pic('projects', '100%')),
  row(...projects.slice(0, 2)), row(...projects.slice(2)),
  row(...cfg.links.map(l => pic(`link-${slug(l.name)}`, '23%', l.url))),
  row(pic('footer', '100%')),
].join('\n\n') + '\n');
console.log(`Wrote ${cards.length * 2} cards${data.sample ? ' (sample data)' : ''} and README.md`);
