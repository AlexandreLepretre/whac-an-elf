// TEMPORARY colour-order lab: drag the swatches into the order you like, then copy the
// list from the panel and send it over. Delete this file and its <script> tag in
// index.html once the final order is in COLORS (app.js).
(() => {
  const KEY = 'colour-lab-order';
  const palette = document.getElementById('palette');
  const swatches = () => [...palette.querySelectorAll('button[data-color]')];
  const order = () => swatches().map(b => b.dataset.color);

  // Re-apply a saved order (colours missing from it keep their place at the end).
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
    for (const colour of saved) palette.append(...swatches().filter(b => b.dataset.color === colour));
    const rest = swatches().filter(b => !saved.includes(b.dataset.color));
    palette.append(...rest);
  } catch {}

  // ---- Panel ----
  const panel = document.createElement('details');
  panel.id = 'colour-lab';
  panel.innerHTML = `
    <summary>🎨 Colour order</summary>
    <label class="lab-row"><input type="checkbox" id="lab-on"> Reorder (drag the colours)</label>
    <textarea id="lab-out" readonly rows="7" wrap="off"></textarea>
    <div class="lab-row"><button id="lab-copy">Copy</button><button id="lab-reset">Reset</button><span id="lab-msg"></span></div>`;
  document.body.append(panel);
  const out = panel.querySelector('#lab-out'), msg = panel.querySelector('#lab-msg');

  const text = () => {
    const list = order().map(c => `'${c}'`);
    const rows = [];
    for (let i = 0; i < list.length; i += 6) rows.push('  ' + list.slice(i, i + 6).join(', ') + ',');
    return 'const COLORS = [\n' + rows.join('\n') + '\n];';
  };
  const refresh = () => { out.value = text(); localStorage.setItem(KEY, JSON.stringify(order())); };
  refresh();

  panel.querySelector('#lab-on').addEventListener('change', e => {
    palette.classList.toggle('lab-reorder', e.target.checked);
  });
  panel.querySelector('#lab-copy').addEventListener('click', async () => {
    out.select();
    try { await navigator.clipboard.writeText(out.value); msg.textContent = 'Copied!'; }
    catch { document.execCommand('copy'); msg.textContent = 'Copied!'; }
    setTimeout(() => (msg.textContent = ''), 1500);
  });
  panel.querySelector('#lab-reset').addEventListener('click', () => {
    localStorage.removeItem(KEY);
    location.reload();
  });

  // ---- Dragging (mouse or touch) ----
  let drag = null;
  palette.addEventListener('click', e => {            // while reordering, taps must not pick a colour
    if (palette.classList.contains('lab-reorder')) e.stopImmediatePropagation();
  }, true);
  palette.addEventListener('pointerdown', e => {
    if (!palette.classList.contains('lab-reorder')) return;
    const b = e.target.closest('button[data-color]');
    if (!b) return;
    drag = b;
    b.setPointerCapture(e.pointerId);
    b.classList.add('lab-drag');
    e.preventDefault();
  });
  palette.addEventListener('pointermove', e => {
    if (!drag) return;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('#palette button[data-color]');
    if (!over || over === drag) return;
    const all = swatches();
    if (all.indexOf(drag) < all.indexOf(over)) over.after(drag); else over.before(drag);
  });
  const drop = () => { if (!drag) return; drag.classList.remove('lab-drag'); drag = null; refresh(); };
  palette.addEventListener('pointerup', drop);
  palette.addEventListener('pointercancel', drop);
})();
