/* LED board. Draws a car as a grid of round lights and tints its bodywork to any paint.
   LED.draw(canvas, { car, paint, price, wipe }) */
(function () {
  'use strict';
  const cache = {};
  const load = (src) => cache[src] || (cache[src] = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }));
  /* 5x7 scoreboard figures, one string per row */
  const F = {
    0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00110 01000 10000 11111',
    3: '01110 10001 00001 00110 00001 10001 01110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
    6: '01110 10000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110',
    9: '01110 10001 10001 01111 00001 00001 01110', $: '00100 01111 10100 01110 00101 11110 00100', ',': '00 00 00 00 00 01 10'
  };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

  async function frame({ car, paint, cols, rows, price }) {
    const c = document.createElement('canvas'); c.width = cols; c.height = rows;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#000'; x.fillRect(0, 0, cols, rows);
    const tint = rgb(RC.PAINTS[paint] || '#ffffff');
    const src = car.image || RC_IMAGES[car.id];
    let img = null; if (src) try { img = await load(src); } catch (e) { /* fall through to the name */ }
    if (img) {
      const s = Math.min((cols - 8) / img.width, (rows - 8) / img.height, 1.4), w = Math.round(img.width * s), h = Math.round(img.height * s);
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, Math.round((cols - w) / 2), Math.round((rows - h) / 2 + (price ? 3 : 0)), w, h);
    } else {
      await document.fonts.ready;
      let size = rows * 0.42; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      do { x.font = '700 ' + size + 'px Saira, sans-serif'; size -= 1; } while (size > 6 && x.measureText(car.name).width > cols - 8);
      x.fillText(car.name, cols / 2, rows / 2);
    }
    const d = x.getImageData(0, 0, cols, rows), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const hi = Math.max(p[i], p[i + 1], p[i + 2]), lo = Math.min(p[i], p[i + 1], p[i + 2]);
      const sat = hi ? (hi - lo) / hi : 0;
      /* Bodywork is bright and close to neutral; glass, tyres and lights are left alone. */
      const k = Math.min(1, Math.max(0, (hi - 45) / 60)) * Math.min(1, Math.max(0, (0.42 - sat) / 0.18));
      for (let j = 0; j < 3; j++) p[i + j] = 255 * Math.pow((p[i + j] * (1 - k) + hi * (tint[j] / 255) * k) / 255, 0.78);
    }
    if (price) {
      let cx = 4;
      for (const ch of '$' + Math.round(price).toLocaleString('en-US')) {
        const g = (F[ch] || '').split(' ');
        g.forEach((r, y) => [...r].forEach((b, dx) => { if (b === '1') { const o = ((y + 4) * cols + cx + dx) * 4; p[o] = 255; p[o + 1] = 176; p[o + 2] = 46; } }));
        cx += (g[0] || '').length + 1;
      }
    }
    return p;
  }

  function paintCols(cv, p, cols, rows, cell, a, b) {
    const x = cv.getContext('2d'), r = cell * 0.47;
    x.fillStyle = '#07050f'; x.fillRect(a * cell, 0, (b - a) * cell, rows * cell);
    for (let cx = a; cx < b; cx++) for (let y = 0; y < rows; y++) {
      const i = (y * cols + cx) * 4, R = Math.max(p[i], 21), G = Math.max(p[i + 1], 16), B = Math.max(p[i + 2], 42);
      if (cell < 4) { /* small boards: soften the gaps so the picture keeps its brightness */
        x.fillStyle = 'rgb(' + R * 0.72 + ',' + G * 0.72 + ',' + B * 0.72 + ')'; x.fillRect(cx * cell, y * cell, cell, cell);
        x.fillStyle = 'rgb(' + R + ',' + G + ',' + B + ')'; x.fillRect(cx * cell, y * cell, Math.max(1, cell - 1), Math.max(1, cell - 1));
      }
      else { x.fillStyle = 'rgb(' + R + ',' + G + ',' + B + ')'; x.beginPath(); x.arc((cx + 0.5) * cell, (y + 0.5) * cell, r, 0, 7); x.fill(); }
    }
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  async function draw(cv, opt) {
    const o = Object.assign({}, opt), run = (cv._run = (cv._run || 0) + 1);
    cv._opt = opt;
    /* About 100 lights across, whatever the size, so the grid always fills its frame. */
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = cv.parentElement.clientWidth * dpr, H = cv.parentElement.clientHeight * dpr;
    if (!W) return;
    const cell = Math.max(1, Math.round(W / 104));
    o.cols = Math.floor(W / cell); o.rows = Math.floor(H / cell);
    const p = await frame(o); if (run !== cv._run) return;
    if (cv.width !== o.cols * cell || cv.height !== o.rows * cell) { cv.width = o.cols * cell; cv.height = o.rows * cell; o.wipe = false; }
    cv.style.width = cv.width / dpr + 'px'; cv.style.height = cv.height / dpr + 'px';
    if (!o.wipe || still.matches) return paintCols(cv, p, o.cols, o.rows, cell, 0, o.cols);
    let done = 0; const t0 = performance.now();
    (function step(t) {
      if (run !== cv._run) return;
      const to = Math.min(o.cols, Math.max(done, Math.ceil((t - t0) / 380 * o.cols)));
      if (to > done) { paintCols(cv, p, o.cols, o.rows, cell, done, to); done = to; }
      if (done < o.cols) requestAnimationFrame(step);
    })(t0);
  }
  const seen = new WeakMap();
  const ro = new ResizeObserver((es) => es.forEach((e) => {
    const cv = e.target.querySelector('canvas'), w = Math.round(e.contentRect.width);
    if (cv && cv._opt && seen.get(e.target) !== w) { seen.set(e.target, w); draw(cv, Object.assign({}, cv._opt, { wipe: false })); }
  }));
  window.LED = { draw(cv, opt) { ro.observe(cv.parentElement); return draw(cv, opt); } };
})();
