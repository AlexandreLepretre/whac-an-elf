// Step 2: tap the elves popping out of the windows. They get faster with every catch.
const gctx = $('game').getContext('2d');
const INK = '#2b2320';
const LOOKS = [
  { skin: '#8d5524', style: 'curly', hair: '#1c1512' },
  { skin: '#a9693c', style: 'curly', hair: '#1c1512' },
  { skin: '#c68642', style: 'short', hair: '#4a2c17' },
  { skin: '#f6d3b3', style: 'long', hair: '#ffd95a' },
  { skin: '#e8b58a', style: 'long', hair: '#f5c542' },
  { skin: '#f6d3b3', style: 'short', hair: '#b5562b' },
  { skin: '#f6d3b3', style: 'long', hair: '#c8561e' },
  { skin: '#e8b58a', style: 'long', hair: '#5a3a22' },
  { skin: '#a9693c', style: 'long', hair: '#1c1512' },
];
const FRINGE = new Path2D('M-30 -10Q-8 -15 4 -10Q-15 -8 -29 4ZM4 -10Q20 -14 30 -10L29 3Q22 -8 4 -10Z');
const LONG_HAIR = new Path2D('M-31 -12C-50 10 -34 28 -46 48Q-28 56 -16 42L16 42Q28 56 46 48C34 28 50 10 31 -12Z');
const GLITTER = ['#ffcc00', '#e0a82e', '#ff5c8a', '#2aa9e0', '#3cbf6a', '#a56bd6'];
const MAX_MISSES = 3;

const game = {
  running: false, score: 0, misses: 0, elves: [], sparks: [], floaters: [],
  sinceSpawn: 0, gapFactor: 1, lastWindow: -1, last: 0, frame: 0,
  best: +localStorage.getItem('elf-best') || 0,
};

// Difficulty has no ceiling, so no game can last forever. Two things keep growing with the score:
//  - speed: every elf's pop-up shrinks by 2.1% per point (towards its fixed minimum of ~0.55 s), and
//  - crowd: the spawn rate keeps rising by one extra elf per lifetime for every 72 points.
// Sooner or later new elves arrive faster than anyone can tap them, and the 3 strikes run out.
const PACE_PER_POINT = 0.979;
// Each wait for the next elf is random: anywhere from (1 - SPAWN_JITTER) to (1 + SPAWN_JITTER) times
// the level's average gap, so the average, and the difficulty, stay the same but it's less predictable.
const SPAWN_JITTER = 0.25;
const gapFactor = () => 1 - SPAWN_JITTER + 2 * SPAWN_JITTER * Math.random();
const POINTS_PER_EXTRA_ELF = 72;
const pace = () => Math.pow(PACE_PER_POINT, game.score);
const ease = t => t * t * (3 - 2 * t);

// ---------- Mode switching ----------
// Studio mode shows "Whac-An-Elf (studio mode)"; while playing it is just "Whac-An-Elf".
function setAppTitle(key) {
  const h1 = $('app-title');
  h1.dataset.i18n = key;
  h1.textContent = t(key);
}

function enterGame() {
  writeSave();
  snow.start();
  document.body.classList.add('playing');
  setAppTitle('game');
  $('back').hidden = false;
  showCard(() => ({ brand: true, title: t('start.title'), text: t('start.text'), button: t('start.button') }));
}

function leaveGame() {
  game.running = false;
  cancelAnimationFrame(game.frame);
  gctx.clearRect(0, 0, W, H);
  snow.stop();
  document.body.classList.remove('playing');
  setAppTitle('title');
  $('back').hidden = true;
  $('hud').hidden = $('card').hidden = true;
}

// The card is described by a function, so it can be redrawn when the language changes.
let cardView = null;
function showCard(view) {
  cardView = view;
  renderCard();
  $('card').hidden = false;
}
function renderCard() {
  if (!cardView) return;
  const { brand = false, title, text, button } = cardView();
  $('card-brand').hidden = !brand;
  $('card-title').textContent = title;
  $('card-text').textContent = text;
  $('card-button').textContent = button;
}
document.addEventListener('languagechange', renderCard);

function startGame() {
  Object.assign(game, { running: true, score: 0, misses: 0, elves: [], sparks: [], floaters: [], sinceSpawn: 2000, gapFactor: 1, last: performance.now() });
  $('card').hidden = true;
  $('hud').hidden = false;
  resetLives();
  updateHud();
  game.frame = requestAnimationFrame(tick);
}

function endGame() {
  game.running = false;
  const record = game.score > game.best;
  if (record) localStorage.setItem('elf-best', game.best = game.score);
  const score = game.score, best = game.best;
  showCard(() => ({
    title: t('over.title'),
    text: t('over.caught', { n: score }) + (record ? t('over.record') : t('over.best', { n: best })),
    button: t('over.button'),
  }));
  game.elves = [];
}

function updateHud() {
  $('score').textContent = game.score;
}

// ---------- Lives ----------
// Each life is its own heart. Losing one breaks it with a burst of glitter, then it goes away.
function resetLives() {
  $('lives').replaceChildren(...Array.from({ length: MAX_MISSES }, () =>
    Object.assign(document.createElement('span'), { className: 'heart', textContent: '❤️' })));
}

function loseLife() {
  const hearts = $('lives').querySelectorAll('.heart:not(.breaking)');
  const heart = hearts[hearts.length - 1];
  if (!heart) return;
  heart.classList.add('breaking');
  heart.textContent = '💔';
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) heartGlitter(heart);
  setTimeout(() => {
    heart.classList.add('gone');
    setTimeout(() => heart.remove(), 400);
  }, 800);
}

// The same four-point sparkles as an elf's burst, as page-level particles so they show above the HUD.
function heartGlitter(heart) {
  const r = heart.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 0; i < 34; i++) {
    const angle = Math.random() * 2 * Math.PI, dist = 30 + Math.random() * 90;
    const dx = Math.cos(angle) * dist, dy = Math.sin(angle) * dist - 20;
    const size = 7 + Math.random() * 12;
    const spark = Object.assign(document.createElement('div'), { className: 'glitter-spark' });
    Object.assign(spark.style, {
      left: cx + 'px', top: cy + 'px', width: size + 'px', height: size + 'px',
      background: GLITTER[Math.floor(Math.random() * GLITTER.length)],
    });
    document.body.append(spark);
    spark.animate([
      { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx * 0.8}px), calc(-50% + ${dy * 0.8}px)) scale(.8) rotate(120deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 70}px)) scale(.1) rotate(240deg)`, opacity: 0 },
    ], { duration: 700 + Math.random() * 700, easing: 'cubic-bezier(.15,.7,.3,1)' }).onfinish = () => spark.remove();
  }
}

// ---------- Elves ----------
// How long an elf stays visible, and how often a new one opens a window. Spawning is a pure
// timer: it never looks at how many elves are showing or at whether you just whacked one.
// The cadence is one elf per "lifetime" at the start (one at a time), and the lifetime itself
// shrinks with the pace. The elves-per-lifetime figure grows smoothly with the score, with no cap.
const lifetime = () => { const f = pace(); return (450 * f + 100) + (1400 * f + 350) + (350 * f + 100); };
const spawnEvery = () => lifetime() / (1 + game.score / POINTS_PER_EXTRA_ELF);

function spawn() {
  const taken = new Set(game.elves.map(e => e.index));
  const free = WINDOWS.map((_, i) => i).filter(i => !taken.has(i) && i !== game.lastWindow);
  if (!free.length) return false;
  const index = free[Math.floor(Math.random() * free.length)];
  const f = pace();
  game.lastWindow = index;
  game.elves.push({
    index, phase: 'rise', t: 0,
    rise: 450 * f + 100, up: 1400 * f + 350, sink: 350 * f + 100,
    look: LOOKS[Math.floor(Math.random() * LOOKS.length)],
    hat: Math.random() < 0.5 ? '#c8102e' : '#1f6f43',
  });
  return true;
}

const visible = e => e.phase === 'up' ? 1 : e.phase === 'rise' ? ease(e.t / e.rise) : ease(1 - e.t / e.sink);

function headCentre(e) {
  const w = WINDOWS[e.index], s = Math.min(w.w / 150, w.h / 120);
  const x = w.x + w.w / 2;
  const rest = w.y + w.h * 0.6;
  return { x, y: rest + (1 - visible(e)) * 110 * s, s };
}

function elfPath(ctx, w, inset = 5) {
  ctx.beginPath();
  if (w.day === 24) {
    const r = w.w / 2 - inset;
    ctx.moveTo(w.x + inset, w.y + w.h);
    ctx.lineTo(w.x + inset, w.y + w.w / 2);
    ctx.arc(w.x + w.w / 2, w.y + w.w / 2, r, Math.PI, 0);
    ctx.lineTo(w.x + w.w - inset, w.y + w.h);
    ctx.closePath();
  } else {
    ctx.rect(w.x + inset, w.y + inset, w.w - 2 * inset, w.h - 2 * inset);
  }
}

// ---------- Eye make-up ----------
// Girls are the long-haired elves; everyone else gets the "boys" settings.
const DEFAULT_EYE = {
  girls: {
    liner:  { width: 2.3, opacity: 1, lift: 9, wing: 0.5 },
    lashes: { count: 3, length: 3.3, width: 1.2, offset: 0, span: 0.35, angleOuter: 66, angleInner: 18, dx: 0.25, dy: -0.75 },
    shadow: { on: false, color: '#c58bd6', opacity: 0.55, rx: 9, ry: 5, y: -6, soft: 0.6 },
  },
  boys: {
    liner:  { width: 2.3, opacity: 0.8, lift: 8.5, wing: 0 },
    lashes: { count: 0, length: 3.3, width: 1.3, offset: 0, span: 0.35, angleOuter: 66, angleInner: 18, dx: 0, dy: 0 },
    shadow: { on: false, color: '#c58bd6', opacity: 0.55, rx: 9, ry: 5, y: -6, soft: 0.6 },
  },
};
const EYE = JSON.parse(JSON.stringify(DEFAULT_EYE));

// The upper eyelid as a quadratic curve from the inner to the outer corner.
function lidCurve(side, wink, P) {
  const cx = side * 12;
  return wink
    ? { p0: [cx - side * 6, 2], c: [cx, -4], p2: [cx + side * 6, 2] }
    : { p0: [cx - side * 6, 1], c: [cx, 1 - P.liner.lift], p2: [cx + side * 6, 1] };
}

function drawShadow(ctx, side, P) {
  const S = P.shadow;
  if (!S.on) return;
  ctx.save();
  ctx.translate(side * 12, 2 + S.y);
  ctx.scale(S.rx, S.ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, S.color);
  g.addColorStop(Math.max(0, 1 - S.soft), S.color);
  g.addColorStop(1, S.color + '00');
  ctx.globalAlpha = S.opacity;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, 1, 0, 2 * Math.PI); ctx.fill();
  ctx.restore();
}

function drawLinerAndLashes(ctx, side, wink, P) {
  const { p0, c, p2 } = lidCurve(side, wink, P);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;

  // Liner (a winking eye is its own liner)
  ctx.globalAlpha = wink ? 1 : P.liner.opacity;
  ctx.lineWidth = wink ? 3 : P.liner.width;
  if (wink || P.liner.width > 0) {
    ctx.beginPath();
    ctx.moveTo(...p0);
    ctx.quadraticCurveTo(...c, ...p2);
    if (!wink && P.liner.wing > 0) ctx.lineTo(p2[0] + side * P.liner.wing, p2[1] - P.liner.wing * 0.45);
    ctx.stroke();
  }

  // Lashes, fanned along the lid from the outer corner inwards
  const L = P.lashes;
  ctx.globalAlpha = 1;
  ctx.lineWidth = L.width;
  ctx.beginPath();
  for (let i = 0; i < L.count; i++) {
    const u = L.count > 1 ? i / (L.count - 1) : 0;
    const t = Math.min(1, Math.max(0, 1 - L.offset - u * L.span));
    const x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p2[0];
    const y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p2[1];
    let tx = 2 * (1 - t) * (c[0] - p0[0]) + 2 * t * (p2[0] - c[0]);   // inner -> outer
    let ty = 2 * (1 - t) * (c[1] - p0[1]) + 2 * t * (p2[1] - c[1]);
    const len = Math.hypot(tx, ty); tx /= len; ty /= len;
    let nx = ty, ny = -tx;                                            // upwards normal
    if (ny > 0) { nx = -nx; ny = -ny; }
    const a = (L.angleOuter + (L.angleInner - L.angleOuter) * u) * Math.PI / 180;
    const dx = nx * Math.cos(a) + tx * Math.sin(a), dy = ny * Math.cos(a) + ty * Math.sin(a);
    const sx = x + side * L.dx, sy = y + L.dy;
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + dx * L.length, sy + dy * L.length);
  }
  if (L.count > 0) ctx.stroke();
  ctx.restore();
}

// Draws one elf with its head centred on the origin, at the scale already set on ctx.
// e = { look, hat, wink }  (wink: the right eye is closed)
function drawElfFigure(ctx, e) {
  const shirt = e.hat === '#c8102e' ? '#1f6f43' : '#c8102e';
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.lineJoin = ctx.lineCap = 'round';

  const { skin, style, hair } = e.look;
  const P = EYE[style === 'long' ? 'girls' : 'boys'];
  const curl = (cx, cy, r) => {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
  };

  // Hair behind the head
  ctx.fillStyle = hair;
  if (style === 'long') { ctx.fill(LONG_HAIR); ctx.stroke(LONG_HAIR); }
  if (style === 'curly') {
    for (const side of [-1, 1]) { curl(side * 31, -9, 11); curl(side * 36, 5, 11); curl(side * 31, 19, 11); }
  }

  // Arms start tucked behind the torso, so the shoulders sit over them
  const t = performance.now() / 130 + (e.index || 0);
  for (const side of [-1, 1]) {
    const wave = Math.sin(t + (side > 0 ? 2 : 0));
    const hx = side * (57 + 3 * wave), hy = 20 + 9 * wave;
    ctx.beginPath(); ctx.moveTo(side * 13, 52); ctx.quadraticCurveTo(side * 50, 50, hx, hy);
    ctx.lineWidth = 15; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 9; ctx.strokeStyle = shirt; ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(hx, hy, 7.5, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
  }

  // Shoulders
  ctx.fillStyle = shirt;
  ctx.beginPath(); ctx.ellipse(0, 62, 27, 34, 0, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.ellipse(0, 36, 14, 7, 0, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();

  // Pointy ears
  ctx.fillStyle = skin;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 26, -4); ctx.lineTo(side * 54, -22); ctx.lineTo(side * 29, 14);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // Head
  ctx.beginPath(); ctx.arc(0, 0, 30, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();

  // Eyes, with their make-up
  for (const side of [-1, 1]) {
    const wink = e.wink && side === 1;
    drawShadow(ctx, side, P);
    if (!wink) {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(side * 12, 2, 5.5, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(side * 12, 2, 3.5, 0, 2 * Math.PI); ctx.fill();
    }
    drawLinerAndLashes(ctx, side, wink, P);
  }

  ctx.fillStyle = '#e8607a73';
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(side * 20, 12, 5, 0, 2 * Math.PI); ctx.fill(); }
  ctx.beginPath(); ctx.arc(0, 10, 9, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();

  // Hair on the forehead
  ctx.fillStyle = hair;
  if (style === 'curly') for (const cx of [-21, -8, 6, 20]) curl(cx, -11, 5.5);
  else { ctx.fill(FRINGE); ctx.stroke(FRINGE); }

  // Hat, with white brim and pompom
  ctx.fillStyle = e.hat;
  ctx.beginPath();
  ctx.moveTo(-31, -14); ctx.quadraticCurveTo(-20, -52, 22, -64); ctx.lineTo(31, -14);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.roundRect(-34, -22, 68, 13, 6); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(22, -64, 7, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
}

function drawElf(ctx, e) {
  const w = WINDOWS[e.index], { x, y, s } = headCentre(e);

  ctx.save();
  elfPath(ctx, w);
  ctx.clip();
  ctx.fillStyle = '#2a1a14';           // dark room behind the elf
  ctx.fillRect(w.x, w.y, w.w, w.h);
  ctx.translate(x, y);
  ctx.scale(s, s);
  drawElfFigure(ctx, e);
  ctx.restore();
}

// ---------- Glitter ----------
function burst(x, y) {
  for (let i = 0; i < 60; i++) {
    const angle = Math.random() * 2 * Math.PI, speed = 120 + Math.random() * 520;
    game.sparks.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 200,
      life: 0, max: 0.7 + Math.random() * 0.8, size: 12 + Math.random() * 22,
      color: GLITTER[Math.floor(Math.random() * GLITTER.length)], spin: Math.random() * 6,
    });
  }
}

// The little "−1" (or a faint ✕ when there was nothing to lose) that floats up from a stray tap.
function drawFloater(ctx, f) {
  const k = f.life / f.max;
  ctx.save();
  ctx.globalAlpha = (f.lost ? 1 : 0.7) * Math.min(1, 2 * (1 - k));
  ctx.font = `800 ${f.lost ? 64 : 48}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = '#fff';
  const y = f.y - 70 * k;
  ctx.strokeText(f.text, f.x, y);
  ctx.fillStyle = f.lost ? '#d0132f' : '#8a8f98';
  ctx.fillText(f.text, f.x, y);
  ctx.restore();
}
function drawSpark(ctx, p) {
  const twinkle = 0.6 + 0.4 * Math.sin(p.life * 30 + p.spin);
  const r = p.size * (1 - p.life / p.max) * twinkle, thin = r * 0.25;
  ctx.globalAlpha = Math.min(1, 2 * (1 - p.life / p.max));
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x + thin, p.y - thin);
  ctx.lineTo(p.x + r, p.y); ctx.lineTo(p.x + thin, p.y + thin);
  ctx.lineTo(p.x, p.y + r); ctx.lineTo(p.x - thin, p.y + thin);
  ctx.lineTo(p.x - r, p.y); ctx.lineTo(p.x - thin, p.y - thin);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
}

// ---------- Loop ----------
function tick(now) {
  const dt = Math.min(now - game.last, 50);
  game.last = now;

  if (game.running) {
    game.sinceSpawn += dt;
    for (let n = 0; n < 4; n++) {                // a very fast pace may need several per frame
      const wait = spawnEvery() * game.gapFactor;
      if (game.sinceSpawn < wait) break;
      if (spawn()) { game.sinceSpawn -= wait; game.gapFactor = gapFactor(); }
      else { game.sinceSpawn = wait; break; }    // every window busy: try again next frame
    }

    for (const e of game.elves) {
      e.t += dt;
      const length = e[e.phase];
      if (e.t < length) continue;
      e.t = 0;
      if (e.phase === 'rise') e.phase = 'up';
      else if (e.phase === 'up') e.phase = 'sink';
      else e.done = true;
    }
    const escaped = game.elves.filter(e => e.done).length;
    game.elves = game.elves.filter(e => !e.done);
    if (escaped) {
      game.misses += escaped;
      for (let i = 0; i < escaped; i++) loseLife();
      updateHud();
      if (game.misses >= MAX_MISSES) endGame();
    }
  }

  for (const p of game.sparks) {
    p.life += dt / 1000;
    p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000;
    p.vy += 900 * dt / 1000; p.vx *= 0.985;
  }
  game.sparks = game.sparks.filter(p => p.life < p.max);
  for (const f of game.floaters) f.life += dt / 1000;
  game.floaters = game.floaters.filter(f => f.life < f.max);

  gctx.clearRect(0, 0, W, H);
  game.elves.forEach(e => drawElf(gctx, e));
  game.sparks.forEach(p => drawSpark(gctx, p));
  game.floaters.forEach(f => drawFloater(gctx, f));

  if (game.running || game.sparks.length || game.floaters.length) game.frame = requestAnimationFrame(tick);
}

// ---------- Input ----------
$('game').addEventListener('pointerdown', e => {
  if (!game.running) return;
  const r = $('game').getBoundingClientRect();
  const x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;

  // Generous targets: the whole window counts, plus a margin around it measured in real screen
  // pixels (bigger for a finger than for a mouse), and an elf can be caught from the moment it
  // starts to peek out. Where two windows' margins overlap, the nearest window wins.
  const marginPx = e.pointerType === 'mouse' ? 6 : 16;
  const margin = marginPx * W / r.width;
  let hit = null, nearest = Infinity;
  for (const el of game.elves) {
    if (visible(el) <= 0.08) continue;
    const w = WINDOWS[el.index];
    const gap = Math.hypot(Math.max(w.x - x, 0, x - (w.x + w.w)), Math.max(w.y - y, 0, y - (w.y + w.h)));
    if (gap <= margin && gap < nearest) { nearest = gap; hit = el; }
  }
  if (!hit) {
    // A stray tap costs a point (never below zero), and says so where you tapped.
    const lost = game.score > 0;
    if (lost) { game.score--; updateHud(); }
    game.floaters.push({ x, y, life: 0, max: 0.8, text: lost ? '−1' : '✕', lost });
    return;
  }

  const { x: cx, y: cy } = headCentre(hit);
  game.elves.splice(game.elves.indexOf(hit), 1);
  game.score++;
  updateHud();
  burst(cx, cy);
});

$('next').addEventListener('click', enterGame);
$('back').addEventListener('click', leaveGame);
$('card-button').addEventListener('click', () => {
  cancelAnimationFrame(game.frame);
  startGame();
});
