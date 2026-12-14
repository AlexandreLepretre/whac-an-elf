// The unpainted calendar: a gingerbread-style house with 24 windows.
// WINDOWS holds each window's position so later steps (opening them) can reuse it.
const WINDOWS = (() => {
  const list = [];
  // Shuffled, as on a traditional calendar. 24 is the front door.
  const numbers = [7, 19, 3, 12, 22, 5, 16, 9, 1, 14, 20, 11, 18, 4, 23, 8, 2, 15, 10, 21, 13, 6, 17];
  const add = (x, y, w, h) => list.push({ day: numbers[list.length], x, y, w, h });

  [420, 600, 780].forEach(cx => add(cx - 60, 345, 120, 115));       // attic
  for (let row = 0; row < 5; row++) {                               // main floors
    [250, 483, 717, 950].forEach(cx => add(cx - 75, 535 + row * 150, 150, 120));
  }
  list.push({ day: 24, x: 480, y: 1290, w: 240, h: 230 });          // door
  return list;
})();

// withNumbers = false draws only the walls, roof and window frames (used for fill and clipping).
function drawOutline(ctx, withNumbers = true) {
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = '#2b2320';
  ctx.lineWidth = 6;
  ctx.lineJoin = ctx.lineCap = 'round';

  const path = points => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  };

  // Chimney, stopping where it meets the roof.
  path([[850, 255], [850, 130], [950, 130], [950, 333]]); ctx.stroke();
  ctx.strokeRect(835, 100, 130, 30);

  // Roof
  path([[40, 500], [600, 60], [1160, 500]]); ctx.closePath(); ctx.stroke();
  // Scalloped snow along the roof edges
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(600, 110);
    for (let i = 1; i <= 8; i++) {
      const x = 600 + side * i * 62, y = 110 + i * 48.7;
      ctx.quadraticCurveTo(x - side * 45, y + 8, x, y);
    }
    ctx.stroke();
  }

  // Walls and ground
  path([[110, 500], [110, 1520], [1090, 1520], [1090, 500]]); ctx.stroke();
  path([[20, 1520], [1180, 1520]]); ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const { day, x, y, w, h } of WINDOWS) {
    const door = day === 24;
    ctx.beginPath();
    if (door) {
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + w / 2);
      ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
      ctx.lineTo(x + w, y + h);
    } else {
      ctx.rect(x, y, w, h);
    }
    ctx.stroke();
    if (!door) ctx.strokeRect(x - 8, y + h, w + 16, 10); // sill
    if (!withNumbers) continue;
    ctx.font = `bold ${door ? 72 : 48}px Georgia, serif`;
    ctx.fillText(day, x + w / 2, y + h / 2 + (door ? 10 : 0));
  }
  ctx.restore();
}
