// Mild snowfall for the game step. Moving the pointer through it makes a swoosh:
// nearby flakes are nudged along the movement and aside, then drift back to falling.
const snow = (() => {
  const canvas = $('snow'), ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const RADIUS = 140;          // how far the wind reaches (px)
  const MAX_DRIFT = 55;        // fastest a flake can be blown sideways (px/s)
  const DENSITY = 1 / 15000;   // flakes per px² — gentle on purpose

  let flakes = [], frame = 0, last = 0, fade = 0, active = false, pointer = null, dpr = 1;

  function resize() {
    dpr = window.devicePixelRatio || 1;
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    const target = Math.round(innerWidth * innerHeight * DENSITY);
    while (flakes.length < target) flakes.push(newFlake(true));
    flakes.length = Math.min(flakes.length, target);
  }

  function newFlake(anywhere) {
    const depth = Math.random();                         // 0 = far and small, 1 = near and larger
    return {
      x: Math.random() * innerWidth,
      y: anywhere ? Math.random() * innerHeight : -10,
      r: 1.2 + depth * 2.2,
      fall: 22 + depth * 38,                             // px/s
      sway: 8 + Math.random() * 14, phase: Math.random() * 6.28, rate: 0.4 + Math.random() * 0.6,
      alpha: 0.35 + depth * 0.5,
      vx: 0, vy: 0,                                      // displacement from the swoosh
    };
  }

  function swoosh(e) {
    if (pointer) {
      // Push by how far the pointer moved, so the wind feels the same at any event rate.
      const mx = e.clientX - pointer.x, my = e.clientY - pointer.y, moved = Math.hypot(mx, my);
      if (moved > 1) {
        const ux = mx / moved, uy = my / moved;
        for (const f of flakes) {
          const dx = f.x - e.clientX, dy = f.y - e.clientY, d = Math.hypot(dx, dy);
          if (d > RADIUS) continue;
          const k = (1 - d / RADIUS) ** 2 * Math.min(moved, 40);
          const side = Math.sign(-dx * uy + dy * ux) || 1;   // which side of the path the flake is on
          f.vx += (ux * 0.9 - uy * side * 0.5) * k;
          f.vy += (uy * 0.9 + ux * side * 0.5) * k;
          const v = Math.hypot(f.vx, f.vy);                  // a breeze, never a kick
          if (v > MAX_DRIFT) { f.vx *= MAX_DRIFT / v; f.vy *= MAX_DRIFT / v; }
        }
      }
    }
    pointer = { x: e.clientX, y: e.clientY };
  }

  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    fade = Math.min(1, Math.max(0, fade + (active ? dt : -dt) / 1.2));   // ease in and out

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.fillStyle = '#fff';
    const damping = Math.exp(-dt * 1.2);   // eases back slowly, like a settling breeze
    for (const f of flakes) {
      f.phase += f.rate * dt;
      f.vx *= damping; f.vy *= damping;
      f.x += (Math.cos(f.phase) * f.sway + f.vx) * dt;
      f.y += (f.fall + f.vy) * dt;
      if (f.y > innerHeight + 10) Object.assign(f, newFlake(false));
      if (f.x < -10) f.x = innerWidth + 10;
      if (f.x > innerWidth + 10) f.x = -10;
      if (f.y < -40) f.y = -40;
      ctx.globalAlpha = f.alpha * fade;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
    frame = fade > 0 || active ? requestAnimationFrame(tick) : 0;
  }

  return {
    flakes: () => flakes,
    start() {
      if (reduced.matches) return;
      active = true; pointer = null;
      canvas.hidden = false;
      resize();
      addEventListener('resize', resize);
      addEventListener('pointermove', swoosh);
      last = performance.now();
      if (!frame) frame = requestAnimationFrame(tick);
    },
    stop() {
      active = false;
      removeEventListener('resize', resize);
      removeEventListener('pointermove', swoosh);
      // keeps animating until it has faded out, then the loop ends itself
    },
  };
})();
