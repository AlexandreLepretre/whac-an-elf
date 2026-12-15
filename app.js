// Painting engine. Three stacked canvases: the paint layer, a preview layer for
// the stroke in progress, and the outline on top so line art is never painted over.
const $ = id => document.getElementById(id);
const paint = $('paint'), preview = $('preview'), outline = $('outline');
const W = paint.width, H = paint.height;
const pctx = paint.getContext('2d', { willReadFrequently: true });
const vctx = preview.getContext('2d');
const octx = outline.getContext('2d', { willReadFrequently: true });

drawOutline(octx);

// Walls only: the numbers are their own layer, so the inside of a 0, 6, 8 or 9 is part of its window.
const lineArt = octx.getImageData(0, 0, W, H).data;

// ---------- Numbers that stay readable ----------
const numbersCanvas = $('numbers'), nctx = numbersCanvas.getContext('2d');
const BOARD = [255, 253, 248], DARK = '#2b2320', LIGHT = '#ffffff';

const linear = c => (c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const luminance = (r, g, b) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
const DARK_LUM = luminance(0x2b, 0x23, 0x20);

// The pixels (as offsets inside the window's rectangle) that a window's number covers,
// with a little margin so the digit's edges count too. Worked out once per window.
const glyphMasks = new Map();
function glyphMask(w) {
  if (glyphMasks.has(w)) return glyphMasks.get(w);
  const c = Object.assign(document.createElement('canvas'), { width: w.w, height: w.h });
  const g = c.getContext('2d', { willReadFrequently: true });
  const spot = numberSpot(w);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = spot.font; g.fillStyle = g.strokeStyle = '#000'; g.lineWidth = 6; g.lineJoin = 'round';
  g.fillText(w.day, spot.x - w.x, spot.y - w.y);
  g.strokeText(w.day, spot.x - w.x, spot.y - w.y);
  const d = g.getImageData(0, 0, w.w, w.h).data, mask = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) mask.push(i);
  glyphMasks.set(w, mask);
  return mask;
}

// Black or white, whichever contrasts better with the paint right behind the digits.
function numberColour(w) {
  const d = pctx.getImageData(w.x, w.y, w.w, w.h).data, mask = glyphMask(w);
  let sum = 0;
  for (const i of mask) {
    const a = d[i + 3] / 255;                      // unpainted shows the pale board
    const mix = c => d[i + c] * a + BOARD[c] * (1 - a);
    sum += luminance(mix(0), mix(1), mix(2));
  }
  const L = sum / mask.length;
  return (L + 0.05) / (DARK_LUM + 0.05) >= 1.05 / (L + 0.05) ? DARK : LIGHT;
}

function refreshNumbers() {
  nctx.clearRect(0, 0, W, H);
  drawNumbers(nctx, numberColour);
}

const COLORS = [
  '#8b1e2d', '#c8102e', '#ffb066', '#f26b38', '#ffe066', '#e0b84c',
  'metal:gold', '#7bc47f', '#1f6f43', '#0f3d2e', '#7ec8e3', '#1d4e89',
  '#12213f', '#8e5aa8', '#4b1f6f', '#f4a6b8', '#c2185b', '#ffffff',
  '#9aa5ad', 'metal:silver', '#e8c39e', '#a0622d', '#4a2814', '#1a1a1a',
];

// Shiny metals: instead of one flat colour they paint with diagonal bands of light and dark,
// plus a few sparkles, fixed to the canvas so every stroke catches the same "light".
const METALS = {
  gold: { base: '#d4a017', stops: [[0, '#8a6414'], [.18, '#e8c14a'], [.3, '#fff2b0'], [.42, '#d4a017'], [.62, '#9a7016'], [.78, '#f0cf63'], [.88, '#fff6c8'], [1, '#8a6414']] },
  silver: { base: '#aab2b9', stops: [[0, '#7d858c'], [.2, '#d5dbe0'], [.32, '#ffffff'], [.45, '#aab2b9'], [.65, '#868e95'], [.8, '#dfe4e8'], [.9, '#ffffff'], [1, '#7d858c']] },
};
const TILE = 256;
const metalTiles = {};
function metalTile(name) {
  if (metalTiles[name]) return metalTiles[name];
  const { stops } = METALS[name];
  const canvas = Object.assign(document.createElement('canvas'), { width: TILE, height: TILE });
  const cx = canvas.getContext('2d');
  const image = cx.createImageData(TILE, TILE);
  const parse = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const t = ((x + y) % TILE) / TILE;                       // bands run diagonally and repeat seamlessly
      let k = 1;
      while (stops[k][0] < t) k++;
      const [t0, c0] = stops[k - 1], [t1, c1] = stops[k];
      const f = (t - t0) / (t1 - t0), a = parse(c0), b = parse(c1);
      const sparkle = random() < 0.004 ? 90 : 0;               // a few bright specks
      const p = (y * TILE + x) * 4;
      for (let c = 0; c < 3; c++) image.data[p + c] = Math.min(255, a[c] + (b[c] - a[c]) * f + sparkle);
      image.data[p + 3] = 255;
    }
  }
  cx.putImageData(image, 0, 0);
  return (metalTiles[name] = { canvas, data: image.data });
}
const metalCss = name => `linear-gradient(135deg, ${METALS[name].stops.map(([t, c]) => `${c} ${Math.round(t * 100)}%`).join(', ')})`;
const STAMPS = ['⭐', '❄️', '🎄', '🎁', '🔔', '🕯️', '⛄', '🦌', '🎅', '🍬', '❤️', '🌟'];

const state = { tool: 'brush', metal: null, color: '#c8102e', stamp: STAMPS[0], size: 24, opacity: 1, solid: false };

// ---------- History and autosave ----------
// Each undo step is a full-size snapshot, so keep fewer of them on phones and tablets.
const HISTORY_LIMIT = matchMedia('(pointer: coarse)').matches ? 8 : 25;
const undoStack = [], redoStack = [];
const snapshot = () => pctx.getImageData(0, 0, W, H);

function remember(before = snapshot()) {
  undoStack.push(before);
  if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
  redoStack.length = 0;
  updateHistoryButtons();
}

function travel(from, to) {
  if (stroke || !from.length) return;
  to.push(snapshot());
  pctx.putImageData(from.pop(), 0, 0);
  updateHistoryButtons();
  save();
}

function updateHistoryButtons() {
  $('undo').disabled = !undoStack.length;
  $('redo').disabled = !redoStack.length;
}

// IndexedDB, because a painted canvas can exceed the localStorage quota.
const db = new Promise((resolve, reject) => {
  const req = indexedDB.open('advent-calendar', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('art');
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

let saveTimer;
let restored = false; // never overwrite the saved art before it has loaded

function save() {
  refreshNumbers();           // every paint change ends here, so the numbers follow the paint
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeSave, 400);
}
// Stores raw pixels: encoding to PNG first can lag by seconds and lose work.
async function writeSave() {
  clearTimeout(saveTimer);
  if (!restored) return save();
  const store = (await db).transaction('art', 'readwrite').objectStore('art');
  store.put(snapshot(), 'paint');
}

async function restore() {
  const req = (await db).transaction('art').objectStore('art').get('paint');
  req.onsuccess = async () => {
    if (req.result) {
      const image = await createImageBitmap(req.result);
      // Draw underneath anything painted while the save was loading.
      pctx.globalCompositeOperation = 'destination-over';
      pctx.drawImage(image, 0, 0);
      pctx.globalCompositeOperation = 'source-over';
      refreshNumbers();
    }
    restored = true;
  };
}

// ---------- Drawing ----------
let stroke = null; // { id, start, last, timer }

function toCanvas(e) {
  const r = outline.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}

function styleContext(ctx) {
  ctx.strokeStyle = ctx.fillStyle = state.metal ? ctx.createPattern(metalTile(state.metal).canvas, 'repeat') : state.color;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = state.tool === 'pencil' ? Math.max(1, state.size / 6) : state.size;
}

// Rainbow pen: the hue turns once round the colour wheel every 600 canvas px of stroke,
// and carries on from where the last stroke finished.
let rainbowHue = 0;
function rainbowAdvance(a, b) {
  if (state.tool !== 'rainbow') return;
  rainbowHue = (rainbowHue + Math.hypot(b.x - a.x, b.y - a.y) * 0.6) % 360;
  vctx.strokeStyle = vctx.fillStyle = `hsl(${rainbowHue} 100% 50%)`;
}

function segment(a, b) {
  vctx.beginPath();
  vctx.moveTo(a.x, a.y);
  vctx.lineTo(b.x, b.y);
  vctx.stroke();
}

function spray({ x, y }) {
  const radius = state.size * 1.5;
  for (let i = 0; i < state.size; i++) {
    const a = Math.random() * 2 * Math.PI, r = Math.sqrt(Math.random()) * radius;
    vctx.fillRect(x + r * Math.cos(a), y + r * Math.sin(a), 3, 3);
  }
}

// Glitter: tiny flecks in shades of the chosen colour, with the odd white four-point sparkle.
function mix(hex, other, amount) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${c.map((v, i) => Math.round(v + (other[i] - v) * amount)).join(',')})`;
}

function glitter({ x, y }) {
  const radius = state.size * 1.4;
  const shades = [state.color, mix(state.color, [255, 255, 255], 0.5), mix(state.color, [255, 255, 255], 0.85), mix(state.color, [0, 0, 0], 0.3)];
  for (let i = 0; i < Math.max(3, state.size / 1.1); i++) {
    const a = Math.random() * 2 * Math.PI, r = Math.sqrt(Math.random()) * radius;
    const px = x + r * Math.cos(a), py = y + r * Math.sin(a);
    const size = 3 + Math.random() * 4;
    vctx.save();
    vctx.translate(px, py);
    if (Math.random() < 0.12) {
      vctx.fillStyle = '#fff';
      const long = size * 2.2, thin = size * 0.35;
      vctx.beginPath();
      vctx.moveTo(0, -long); vctx.lineTo(thin, -thin); vctx.lineTo(long, 0); vctx.lineTo(thin, thin);
      vctx.lineTo(0, long); vctx.lineTo(-thin, thin); vctx.lineTo(-long, 0); vctx.lineTo(-thin, -thin);
      vctx.closePath();
      vctx.fill();
    } else {
      vctx.fillStyle = shades[Math.floor(Math.random() * shades.length)];
      vctx.rotate(Math.random() * Math.PI);
      vctx.fillRect(-size / 2, -size / 2, size, size * (0.5 + Math.random() * 0.5));
    }
    vctx.restore();
  }
}

// Spray and glitter keep emitting while the pointer is held down.
const SPRAYS = { spray, glitter };

function shape(a, b) {
  vctx.clearRect(0, 0, W, H);
  if (state.tool === 'line') return segment(a, b);
  vctx.beginPath();
  if (state.tool === 'rect') {
    vctx.rect(a.x, a.y, b.x - a.x, b.y - a.y);
  } else {
    vctx.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2,
      Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2, 0, 0, 2 * Math.PI);
  }
  state.solid ? vctx.fill() : vctx.stroke();
}

const isShape = () => ['line', 'rect', 'ellipse'].includes(state.tool);

// Merge the preview layer into the paint layer.
function commit() {
  pctx.globalAlpha = state.opacity;
  pctx.drawImage(preview, 0, 0);
  pctx.globalAlpha = 1;
  vctx.clearRect(0, 0, W, H);
  preview.style.opacity = 1;
}

function erase(a, b) {
  segment(a, b);
  clipToArea();
  pctx.globalCompositeOperation = 'destination-out';
  pctx.globalAlpha = state.opacity;
  pctx.drawImage(preview, 0, 0);
  pctx.globalCompositeOperation = 'source-over';
  pctx.globalAlpha = 1;
  vctx.clearRect(0, 0, W, H);
}

function stamp({ x, y }) {
  remember();
  vctx.font = `${state.size * 4}px serif`;
  vctx.textAlign = 'center';
  vctx.textBaseline = 'middle';
  vctx.fillText(state.stamp, x, y);
  clipToArea();
  commit();
  save();
}

const isLine = i => lineArt[i * 4 + 3] > 128;

// Pixel index under a point, or -1 if it is off the canvas or on a black line.
function seedAt({ x, y }) {
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return -1;
  return isLine(y * W + x) ? -1 : y * W + x;
}

// All pixels reachable from start without crossing a black line.
function findRegion(start, matches = () => true) {
  const filled = new Uint8Array(W * H);
  const region = [start];
  filled[start] = 1;
  for (let k = 0; k < region.length; k++) {
    const i = region[k], col = i % W;
    for (const n of [col > 0 ? i - 1 : -1, col < W - 1 ? i + 1 : -1, i - W, i + W]) {
      if (n >= 0 && n < W * H && !filled[n] && !isLine(n) && matches(n)) {
        filled[n] = 1;
        region.push(n);
      }
    }
  }

  // Grow by 2px, under the line art, so no pale fringe shows along the edges.
  let edge = region.slice();
  for (let pass = 0; pass < 2; pass++) {
    const next = [];
    for (const i of edge) {
      for (const n of [i - 1, i + 1, i - W, i + W]) {
        if (n >= 0 && n < W * H && !filled[n]) { filled[n] = 1; next.push(n); region.push(n); }
      }
    }
    edge = next;
  }
  return region;
}

// Safeguard: each stroke is locked to the area where it started.
const mask = Object.assign(document.createElement('canvas'), { width: W, height: H });
const mctx = mask.getContext('2d');

function lockTo(start) {
  const image = mctx.createImageData(W, H);
  for (const i of findRegion(start)) image.data[i * 4 + 3] = 255;
  mctx.putImageData(image, 0, 0);
}

// Discard whatever the preview layer has outside the locked area.
function clipToArea() {
  vctx.globalCompositeOperation = 'destination-in';
  vctx.drawImage(mask, 0, 0);
  vctx.globalCompositeOperation = 'source-over';
}

// Flood fill bounded by the line art and by changes in painted colour.
function floodFill(p) {
  const start = seedAt(p);
  if (start < 0) return;

  const before = snapshot();
  const image = snapshot();
  const data = image.data, source = before.data;
  const seed = source.slice(start * 4, start * 4 + 4);
  const region = findRegion(start, i => {
    for (let c = 0; c < 4; c++) {
      if (Math.abs(source[i * 4 + c] - seed[c]) > 48) return false;
    }
    return true;
  });

  const rgb = [1, 3, 5].map(i => parseInt(state.color.slice(i, i + 2), 16));
  const tile = state.metal && metalTile(state.metal).data;
  const a = state.opacity;
  for (const i of region) {
    const p = i * 4;
    const under = data[p + 3] / 255;
    const out = a + under * (1 - a);
    if (tile) {                                               // metals take their colour from the pattern
      const t = (((i / W) | 0) % TILE * TILE + (i % W) % TILE) * 4;
      rgb[0] = tile[t]; rgb[1] = tile[t + 1]; rgb[2] = tile[t + 2];
    }
    for (let c = 0; c < 3; c++) data[p + c] = (rgb[c] * a + data[p + c] * under * (1 - a)) / out;
    data[p + 3] = out * 255;
  }
  remember(before);
  pctx.putImageData(image, 0, 0);
  save();
}

function pickColor({ x, y }) {
  const [r, g, b, a] = pctx.getImageData(x, y, 1, 1).data;
  if (a) setColor('#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''));
  setTool('brush');
}

// ---------- Pointer input ----------
outline.addEventListener('pointerdown', e => {
  if (stroke || e.button !== 0) return;
  const p = toCanvas(e);
  if (state.tool === 'fill') return floodFill(p);
  if (state.tool === 'picker') return pickColor(p);

  const start = seedAt(p);
  if (start < 0) return;
  lockTo(start);
  styleContext(vctx);
  if (state.tool === 'stamp') return stamp(p);

  outline.setPointerCapture(e.pointerId);
  remember();
  stroke = { id: e.pointerId, start: p, last: p };
  // The eraser never shows its preview; it cuts straight into the paint.
  preview.style.opacity = state.tool === 'eraser' ? 0 : state.opacity;

  if (state.tool === 'eraser') erase(p, p);
  else if (SPRAYS[state.tool]) {
    const emit = SPRAYS[state.tool];
    emit(p);
    clipToArea();
    stroke.timer = setInterval(() => { emit(stroke.last); clipToArea(); }, 40);
  } else if (!isShape()) {
    rainbowAdvance(p, p);
    segment(p, p);
    clipToArea();
  }
});

outline.addEventListener('pointermove', e => {
  if (stroke?.id !== e.pointerId) return;
  const p = toCanvas(e);
  if (state.tool === 'eraser') erase(stroke.last, p);
  else {
    if (isShape()) shape(stroke.start, p);
    else if (SPRAYS[state.tool]) SPRAYS[state.tool](p);
    else { rainbowAdvance(stroke.last, p); segment(stroke.last, p); }
    clipToArea();
  }
  stroke.last = p;
});

function endStroke(e) {
  if (stroke?.id !== e.pointerId) return;
  clearInterval(stroke.timer);
  stroke = null;
  commit();
  save();
}
outline.addEventListener('pointerup', endStroke);
outline.addEventListener('pointercancel', endStroke);

// ---------- Toolbox ----------
function press(container, match) {
  for (const b of container.children) b.setAttribute('aria-pressed', match(b));
}
function setTool(tool) {
  if (stroke) return;
  state.tool = tool;
  press($('tools'), b => b.dataset.tool === tool);
  $('stamp-section').hidden = tool !== 'stamp';
}
function setColor(color) {
  const metal = color.startsWith('metal:') ? color.slice(6) : null;
  state.metal = metal;
  state.color = $('color').value = metal ? METALS[metal].base : color;
  press($('palette'), b => b.dataset.color === color);
}
function setSize(size) {
  state.size = Math.min(120, Math.max(2, size));
  $('size').value = state.size;
  $('size-out').value = state.size + ' px';
}

function addButton(container, props, onClick) {
  const b = Object.assign(document.createElement('button'), props);
  b.addEventListener('click', onClick);
  container.append(b);
  return b;
}
for (const color of COLORS) {
  const b = addButton($('palette'), { title: color }, () => setColor(color));
  b.dataset.color = color;
  if (color.startsWith('metal:')) {
    const name = color.slice(6);
    b.style.setProperty('--c', metalCss(name));
    b.dataset.i18nTitle = b.dataset.i18nAria = 'colour.' + name;
    b.classList.add('metal');
  } else {
    b.style.setProperty('--c', color);
    b.setAttribute('aria-label', color);
  }
}
for (const s of STAMPS) {
  addButton($('stamps'), { textContent: s }, () => {
    state.stamp = s;
    press($('stamps'), b => b.textContent === s);
  });
}
press($('stamps'), b => b.textContent === state.stamp);

$('tools').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b) setTool(b.dataset.tool);
});
$('color').addEventListener('input', e => setColor(e.target.value));
$('size').addEventListener('input', e => setSize(+e.target.value));
$('opacity').addEventListener('input', e => {
  state.opacity = e.target.value / 100;
  $('opacity-out').value = e.target.value + '%';
});
$('solid').addEventListener('change', e => { state.solid = e.target.checked; });

$('undo').addEventListener('click', () => travel(undoStack, redoStack));
$('redo').addEventListener('click', () => travel(redoStack, undoStack));
$('clear').addEventListener('click', () => {
  if (!confirm(t('confirm.clear'))) return;
  remember();
  pctx.clearRect(0, 0, W, H);
  save();
});
$('download').addEventListener('click', () => {
  const out = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(paint, 0, 0);
  ctx.drawImage(numbersCanvas, 0, 0);
  ctx.drawImage(outline, 0, 0);
  Object.assign(document.createElement('a'), {
    href: out.toDataURL('image/png'), download: 'whac-an-elf.png',
  }).click();
});

const KEYS = { b: 'brush', p: 'pencil', a: 'spray', g: 'glitter', w: 'rainbow', f: 'fill', e: 'eraser', i: 'picker', l: 'line', r: 'rect', o: 'ellipse', s: 'stamp' };
document.addEventListener('keydown', e => {
  if (document.body.classList.contains('playing')) return;
  const key = e.key.toLowerCase();
  if (e.metaKey || e.ctrlKey) {
    if (key === 'z') e.shiftKey ? travel(redoStack, undoStack) : travel(undoStack, redoStack);
    else if (key === 'y') travel(redoStack, undoStack);
    else return;
    e.preventDefault();
  } else if (KEYS[key]) setTool(KEYS[key]);
  else if (key === '[') setSize(state.size - 4);
  else if (key === ']') setSize(state.size + 4);
});

// Flush a pending save if the tab is closed or hidden.
document.addEventListener('visibilitychange', () => { if (document.hidden) writeSave(); });

refreshNumbers();
setTool(state.tool);
setColor(state.color);
setSize(state.size);
$('opacity-out').value = '100%';
updateHistoryButtons();
restore();

initLanguageSelect();
applyLanguage();
