
/* termkit.js: pixel objects, long shadow, LED text. Shared by graphics.html and the site. */
const TK = (() => {
  const THEMES = {
    paper: { bg:"#f0e7d8", shadow:"#dcd2bf", ink:"#2b2a26", muted:"#8b8474", accent:"#2f9e4f", red:"#c9452e", card:"#f8f3ea", line:"#3a372f",
      outline:"#2e2a23", body:"#ece2c9", hi:"#faf5e8", shade:"#cdbf9f", dark:"#a39372", screen:"#16211a", glare:"#24372b", glow:"#45e07f", led:"#45e07f", slot:"#4a4337", glowBlur:0 },
    phosphor: { bg:"#050806", shadow:"#020302", ink:"#d6ffe2", muted:"#5d8a6b", accent:"#4cf28d", red:"#ff3b30", card:"#0b120d", line:"#1f3b29",
      outline:"#0d0f0c", body:"#e6dcc0", hi:"#f6f0de", shade:"#c4b693", dark:"#9a8a68", screen:"#0b1a10", glare:"#173323", glow:"#5cff9a", led:"#5cff9a", slot:"#3b352a", glowBlur:.9 },
    graphite: { bg:"#131210", shadow:"#0a0908", ink:"#efe7d8", muted:"#6f6a60", accent:"#efe7d8", red:"#e0533d", card:"#1a1916", line:"#33302a",
      outline:"#0a0908", body:"#ece4d3", hi:"#faf6ec", shade:"#c9bfa9", dark:"#9d927b", screen:"#1b1a17", glare:"#2b2925", glow:"#efe7d8", led:"#7fe0a0", slot:"#3d3a33", glowBlur:.5 },
  };

  // 3x5 pixel font (M, N, W wider). Rows top to bottom.
  const FONT = {
    A:["010","101","111","101","101"],B:["110","101","110","101","110"],C:["011","100","100","100","011"],D:["110","101","101","101","110"],
    E:["111","100","110","100","111"],F:["111","100","110","100","100"],G:["011","100","101","101","011"],H:["101","101","111","101","101"],
    I:["111","010","010","010","111"],J:["001","001","001","101","010"],K:["101","101","110","101","101"],L:["100","100","100","100","111"],
    M:["10001","11011","10101","10001","10001"],N:["1001","1101","1011","1001","1001"],O:["010","101","101","101","010"],P:["110","101","110","100","100"],
    Q:["010","101","101","110","011"],R:["110","101","110","101","101"],S:["011","100","010","001","110"],T:["111","010","010","010","010"],
    U:["101","101","101","101","111"],V:["101","101","101","101","010"],W:["10001","10001","10101","11011","10001"],X:["101","101","010","101","101"],
    Y:["101","101","010","010","010"],Z:["111","001","010","100","111"],
    0:["111","101","101","101","111"],1:["010","110","010","010","111"],2:["110","001","010","100","111"],3:["110","001","010","001","110"],
    4:["101","101","111","001","001"],5:["111","100","110","001","110"],6:["011","100","111","101","111"],7:["111","001","010","010","010"],
    8:["111","101","111","101","111"],9:["111","101","111","001","110"]," ":["0","0","0","0","0"],"-":["000","000","111","000","000"],
    ".":["0","0","0","0","1"],"+":["000","010","111","010","000"],"%":["101","001","010","100","101"],">":["100","010","001","010","100"],"_":["000","000","000","000","111"],
  };
  const glyph = ch => FONT[ch.toUpperCase()] || FONT[" "];
  const textWidth = (s, k = 1) => [...s].reduce((w, ch, i) => w + glyph(ch)[0].length * k + (i ? k : 0), 0);

  function Grid(w, h) {
    const c = new Array(w * h).fill(null);
    return {
      w, h, c,
      get(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? null : c[y * w + x]; },
      set(x, y, v) { if (x >= 0 && y >= 0 && x < w && y < h) c[y * w + x] = v; },
      rect(x, y, rw, rh, v) { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) this.set(x + i, y + j, v); },
      text(s, x, y, v, k = 1) {
        let cx = x;
        for (const ch of s) { const g = glyph(ch);
          g.forEach((row, j) => [...row].forEach((b, i) => { if (b === "1") this.rect(cx + i * k, y + j * k, k, k, v); }));
          cx += g[0].length * k + k; }
      },
      outline(v = "outline") { // 1-cell outline around everything that is filled
        const add = [];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
          if (!this.get(x, y) && (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1))) add.push([x, y]);
        add.forEach(([x, y]) => this.set(x, y, v));
      },
    };
  }

  // fill a screen region with a rising pixel tide (glow line, darker water under it)
  function tideFill(g, sx, sy, sw, sh, base, amp) {
    let prev = null;
    for (let i = 0; i < sw; i++) {
      const y = Math.round(base - i * (2.8 / sw) + amp * Math.sin(i * .5 + .9));
      for (let yy = y + 1; yy < sy + sh; yy++) g.set(sx + i, yy, "glare");
      g.set(sx + i, y, "glow");
      if (prev !== null && Math.abs(prev - y) > 1) for (let yy = Math.min(prev, y) + 1; yy < Math.max(prev, y); yy++) g.set(sx + i - (prev > y ? 0 : 1), yy, "glow");
      prev = y;
    }
  }

  // ---------- Objects. Each returns a Grid of palette keys. Build inside a 1-cell margin, then outline. ----------
  const OBJECTS = {
    computer({ ticker = "" } = {}) {
      const t = ticker.replace(/^\$/, "").toUpperCase();
      const k = t.length <= 4 ? 2 : 1;
      const tw = textWidth(t, k);
      const sw = Math.max(24, tw + 8);                    // screen width grows with the ticker
      const sh = Math.max(16, Math.round(sw * .52));      // and keeps a CRT-ish ratio
      const mw = sw + 10, mh = sh + 13;                   // monitor housing
      const W = mw + 6, H = mh + 18, g = Grid(W, H);
      const mx = 3, my = 1, sx = mx + 4, sy = my + 3;
      // monitor housing
      g.rect(mx, my, mw, mh, "body"); g.set(mx, my, null); g.set(mx + mw - 1, my, null);
      g.rect(mx + 1, my + 1, mw - 2, 1, "hi"); g.rect(mx + 1, my + 1, 1, mh - 3, "hi");
      g.rect(mx + mw - 2, my + 1, 1, mh - 2, "shade"); g.rect(mx + 1, my + mh - 2, mw - 2, 1, "shade");
      // bezel + screen
      g.rect(sx - 1, sy - 1, sw + 2, sh + 2, "shade"); g.rect(sx - 1, sy - 1, sw + 2, 1, "dark"); g.rect(sx - 1, sy - 1, 1, sh + 2, "dark");
      g.rect(sx, sy, sw, sh, "screen");
      [[sx, sy], [sx + sw - 1, sy], [sx, sy + sh - 1], [sx + sw - 1, sy + sh - 1]].forEach(([x, y]) => g.set(x, y, "shade"));
      // screen content: ticker, then a prompt (big ticker) or a little bar chart (long ticker)
      const th = 5 * k, ty = sy + Math.max(2, Math.floor((sh - th - 5) / 2));
      g.text(t, sx + Math.floor((sw - tw) / 2), ty, "glow", k);
      const by = sy + sh - 3;
      if (k === 2) { g.set(sx + 3, by - 1, "glow"); g.set(sx + 4, by, "glow"); g.set(sx + 3, by + 1, "glow"); g.rect(sx + 6, by + 1, 3, 1, "glow"); }
      else { [1, 2, 1, 3, 2, 3, 2, 4, 3, 4].forEach((b, i) => g.rect(sx + Math.floor((sw - 19) / 2) + i * 2, by + 2 - b, 1, b, i === 4 ? "red" : "glow")); }
      // front panel
      const py = my + mh - 5;
      g.rect(mx + 4, py, 2, 1, "led"); g.set(mx + 7, py, "red");
      const fw = Math.min(12, mw - 16); g.rect(mx + mw - 4 - fw, py, fw, 1, "slot"); g.rect(mx + mw - 4 - fw, py + 1, fw, 1, "hi");
      // neck (3 rows so the outlines of monitor and keyboard stay separate)
      const ny = my + mh, nx = mx + Math.floor(mw / 2) - 6;
      g.rect(nx, ny, 12, 3, "shade"); g.rect(nx, ny, 12, 1, "dark");
      // keyboard slab
      const kx = 1, kw = W - 2, ky = ny + 3, kh = 10;
      g.rect(kx, ky, kw, kh, "body"); g.set(kx, ky, null); g.set(kx + kw - 1, ky, null);
      g.rect(kx + 1, ky + 1, kw - 2, 1, "hi"); g.rect(kx + 1, ky + kh - 1, kw - 2, 1, "shade");
      const k0 = kx + 3 + ((kw - 6) % 2 ? 1 : 0), k1 = kx + kw - 3;
      for (let x = k0; x < k1; x += 2) { g.set(x, ky + 3, "dark"); g.set(x, ky + 5, "dark"); }
      const mid = kx + Math.floor(kw / 2);
      for (let x = k0; x < k1; x += 2) if (x < mid - 9 || x > mid + 8) g.set(x, ky + 7, "dark");
      g.rect(mid - 8, ky + 7, 16, 1, "dark");
      g.outline();
      return g;
    },
    // TIDE: the same 80s computer, but the screen shows the ticker over a rising pixel tide.
    tide({ ticker = "" } = {}) {
      const g = OBJECTS.computer({ ticker });
      const t = ticker.replace(/^\$/, "").toUpperCase(), k = t.length <= 4 ? 2 : 1, tw = textWidth(t, k);
      const sw = Math.max(24, tw + 8), sh = Math.max(16, Math.round(sw * .52)), sx = 7, sy = 4;
      g.rect(sx, sy, sw, sh, "screen");
      g.text(t, sx + Math.floor((sw - tw) / 2), sy + 2, "glow", k);
      const base = sy + sh - 4;                                   // the water line, rising left to right
      let prev = null;
      for (let i = 0; i < sw; i++) {
        const y = Math.round(base - i * (2.6 / sw) + 1.5 * Math.sin(i * .5 + .9));
        for (let yy = y + 1; yy < sy + sh; yy++) g.set(sx + i, yy, "glare");
        g.set(sx + i, y, "glow");
        if (prev !== null && Math.abs(prev - y) > 1) for (let yy = Math.min(prev, y) + 1; yy < Math.max(prev, y); yy++) g.set(sx + i - (prev > y ? 0 : 1), yy, "glow");
        prev = y;
      }
      [[sx, sy], [sx + sw - 1, sy], [sx, sy + sh - 1], [sx + sw - 1, sy + sh - 1]].forEach(([x, y]) => g.set(x, y, "shade"));
      return g;
    },
    // PFP options without the computer.
    // A: the screen alone as a square tile: ticker over the rising tide.
    screen({ ticker = "" } = {}) {
      const t = ticker.replace(/^\$/, "").toUpperCase(), k = 2, tw = textWidth(t, k);
      const sw = Math.max(30, tw + 8), sh = sw - 6, b = 4, W = sw + b * 2 + 2, H = sh + b * 2 + 2, g = Grid(W, H), x0 = 1, y0 = 1;
      g.rect(x0, y0, sw + b * 2, sh + b * 2, "body"); [[x0, y0], [x0 + sw + b * 2 - 1, y0], [x0, y0 + sh + b * 2 - 1], [x0 + sw + b * 2 - 1, y0 + sh + b * 2 - 1]].forEach(([x, y]) => g.set(x, y, null));
      g.rect(x0 + 1, y0 + 1, sw + b * 2 - 2, 1, "hi"); g.rect(x0 + 1, y0 + 1, 1, sh + b * 2 - 2, "hi");
      g.rect(x0 + sw + b * 2 - 2, y0 + 1, 1, sh + b * 2 - 2, "shade"); g.rect(x0 + 1, y0 + sh + b * 2 - 2, sw + b * 2 - 2, 1, "shade");
      const sx = x0 + b, sy = y0 + b;
      g.rect(sx - 1, sy - 1, sw + 2, sh + 2, "shade"); g.rect(sx - 1, sy - 1, sw + 2, 1, "dark"); g.rect(sx - 1, sy - 1, 1, sh + 2, "dark");
      g.rect(sx, sy, sw, sh, "screen");
      g.text(t, sx + Math.floor((sw - tw) / 2), sy + 4, "glow", k);
      tideFill(g, sx, sy, sw, sh, sy + sh - 8, 1.6);
      [[sx, sy], [sx + sw - 1, sy], [sx, sy + sh - 1], [sx + sw - 1, sy + sh - 1]].forEach(([x, y]) => g.set(x, y, "shade"));
      g.outline(); return g;
    },
    // B: the same tile, no text: three rising waves, one symbol.
    waves() {
      const sw = 30, sh = 30, b = 4, W = sw + b * 2 + 2, H = sh + b * 2 + 2, g = Grid(W, H), x0 = 1, y0 = 1;
      g.rect(x0, y0, sw + b * 2, sh + b * 2, "body"); [[x0, y0], [x0 + sw + b * 2 - 1, y0], [x0, y0 + sh + b * 2 - 1], [x0 + sw + b * 2 - 1, y0 + sh + b * 2 - 1]].forEach(([x, y]) => g.set(x, y, null));
      g.rect(x0 + 1, y0 + 1, sw + b * 2 - 2, 1, "hi"); g.rect(x0 + 1, y0 + 1, 1, sh + b * 2 - 2, "hi");
      g.rect(x0 + sw + b * 2 - 2, y0 + 1, 1, sh + b * 2 - 2, "shade"); g.rect(x0 + 1, y0 + sh + b * 2 - 2, sw + b * 2 - 2, 1, "shade");
      const sx = x0 + b, sy = y0 + b;
      g.rect(sx - 1, sy - 1, sw + 2, sh + 2, "shade"); g.rect(sx - 1, sy - 1, sw + 2, 1, "dark"); g.rect(sx - 1, sy - 1, 1, sh + 2, "dark");
      g.rect(sx, sy, sw, sh, "screen");
      // three waves, each higher than the last: the tide coming in. bands alternate dark and light under each line
      [[sy + 23, "glare", .2], [sy + 17, "screen", 1.4], [sy + 11, "glare", 2.6]].reverse().forEach(([base, fill, ph]) => {
        let prev = null;
        for (let x = 0; x < sw; x++) { const y = Math.round(base - x * (5 / sw) + 1.5 * Math.sin(x * .42 + ph));
          for (let yy = y + 1; yy < sy + sh; yy++) g.set(sx + x, yy, fill);
          g.set(sx + x, y, "glow");
          if (prev !== null && Math.abs(prev - y) > 1) for (let yy = Math.min(prev, y) + 1; yy < Math.max(prev, y); yy++) g.set(sx + x - (prev > y ? 0 : 1), yy, "glow");
          prev = y; }
      });
      [[sx, sy], [sx + sw - 1, sy], [sx, sy + sh - 1], [sx + sw - 1, sy + sh - 1]].forEach(([x, y]) => g.set(x, y, "shade"));
      g.outline(); return g;
    },
    // C: no tile: one dark pixel wave curling over, green crest, on the paper.
    crest() {
      const W = 36, H = 30, g = Grid(W, H), floor = H - 2, cx = 22, cy = 11, R = 9.5;
      const spiral = new Set();
      for (let t = 0; t <= 1; t += .002) {
        const th = Math.PI + t * 2.15 * Math.PI, r = R * (1 - .62 * t), w = 2.6 * (1 - .55 * t) + .6;
        const px = cx + r * Math.cos(th), py = cy + r * Math.sin(th);
        for (let y = Math.floor(py - w); y <= py + w; y++) for (let x = Math.floor(px - w); x <= px + w; x++)
          if ((x - px) ** 2 + (y - py) ** 2 <= w * w && x > 0 && x < W - 1 && y > 0 && y < H - 1) spiral.add(x + "," + y);
      }
      spiral.forEach(k => { const [x, y] = k.split(",").map(Number); g.set(x, y, "screen"); });
      for (let x = 1; x < W - 1; x++) {               // the wave face under the curl, and the slope that leads into it
        let low = -1; for (let y = 0; y < H; y++) if (spiral.has(x + "," + y) && y >= cy) low = y;
        const slope = x < cx - R + 1 ? Math.round(floor - 3 - (x - 1) * ((floor - 3 - cy) / (cx - R))) : -1;
        const from = low >= 0 ? low + 1 : slope >= 0 ? slope : -1;
        if (from >= 0) for (let y = from; y < floor; y++) if (!g.get(x, y)) g.set(x, y, "screen");
      }
      for (let y = 1; y < floor; y++) for (let x = 1; x < W - 1; x++) if (g.get(x, y) === "screen" && y > cy + 4 && (y - floor) % 4 === 0 && (x + y) % 6 < 3) g.set(x, y, "glare");
      for (let x = 1; x < W - 1; x++) { for (let y = 0; y < H; y++) if (g.get(x, y)) { g.set(x, y, "glow"); break; } }   // crest line on top
      g.outline();
      return g;
    },
    // Banner art: a basket of 20 coins as pixel columns. The tide line rides the tops; one boat sank (red).
    basket({ n = 20 } = {}) {
      const bw = 3, gap = 1, W = n * (bw + gap) + 3, H = 44, g = Grid(W, H), floor = H - 2;
      const tops = [];
      for (let i = 0; i < n; i++) {
        const h = Math.round(9 + i * 1.15 + 3.2 * Math.sin(i * .9 + .6));
        const sunk = i === 6, hh = sunk ? 4 : h, x = 2 + i * (bw + gap), top = floor - hh;
        g.rect(x, top, bw, hh, "body"); g.rect(x, top, 1, hh, "hi"); g.rect(x + bw - 1, top, 1, hh, "shade");
        g.rect(x, top, bw, 1, sunk ? "red" : "glow");
        tops.push([x, top, sunk]);
      }
      g.outline();
      return g;
    },
    // Example of a custom object: a framed token with a halo. Copy this pattern for new narratives.
    frame({ ticker = "" } = {}) {
      const g = Grid(30, 38), t = ticker.replace(/^\$/, "").toUpperCase().slice(0, 1);
      g.rect(2, 8, 26, 28, "body"); g.rect(3, 9, 24, 1, "hi"); g.rect(3, 9, 1, 26, "hi"); g.rect(26, 9, 1, 26, "shade"); g.rect(3, 34, 24, 1, "shade");
      g.rect(6, 12, 18, 20, "screen");
      g.rect(10, 16, 10, 12, "shade"); g.rect(9, 17, 12, 10, "shade"); g.rect(11, 17, 8, 10, "body"); g.rect(10, 18, 10, 8, "body");
      g.text(t, 14, 20, "dark");
      g.outline();
      // details drawn after the outline stay thin: a halo ring floating above
      g.rect(11, 1, 8, 1, "hi"); g.rect(8, 2, 3, 1, "hi"); g.rect(19, 2, 3, 1, "hi"); g.set(7, 3, "hi"); g.set(22, 3, "shade");
      g.rect(8, 4, 3, 1, "shade"); g.rect(19, 4, 3, 1, "shade"); g.rect(11, 5, 8, 1, "shade");
      return g;
    },
  };

  // ---------- Rendering ----------
  function draw(ctx, grid, o) {
    const th = typeof o.theme === "string" ? THEMES[o.theme] : o.theme;
    const cell = o.cell, ox = Math.round(o.x), oy = Math.round(o.y);
    if (o.shadow !== false) {
      const len = o.shadowLen ?? 2000, dir = o.shadowDir ?? [1, 1];
      const sil = document.createElement("canvas"); sil.width = grid.w * cell; sil.height = grid.h * cell;
      const s = sil.getContext("2d"); s.fillStyle = o.shadowColor || th.shadow;
      for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) if (grid.get(x, y)) s.fillRect(x * cell, y * cell, cell, cell);
      for (let i = 1; i <= len; i++) ctx.drawImage(sil, ox + dir[0] * i, oy + dir[1] * i);
    }
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const v = grid.get(x, y); if (!v) continue;
      ctx.fillStyle = th[v] || v;
      const glowing = (v === "glow" || v === "led") && th.glowBlur;
      if (glowing) { ctx.shadowColor = th[v]; ctx.shadowBlur = cell * 2.2 * th.glowBlur; } else ctx.shadowBlur = 0;
      ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
    }
    ctx.shadowBlur = 0;
    return { w: grid.w * cell, h: grid.h * cell };
  }

  // Big LED-matrix text (WIM-style). Square dots with a gap, optional glow.
  function led(ctx, s, o) {
    const k = o.cell, gap = o.gap ?? Math.max(1, Math.round(k * .18));
    let cx = o.x;
    ctx.fillStyle = o.color; ctx.shadowColor = o.color; ctx.shadowBlur = o.glow ? k * 1.4 : 0;
    for (const ch of s.toUpperCase()) { const g = glyph(ch);
      g.forEach((row, j) => [...row].forEach((b, i) => {
        const sub = o.sub ?? 2; // each font pixel is drawn as sub×sub dots
        if (b === "1") for (let a = 0; a < sub; a++) for (let c = 0; c < sub; c++)
          ctx.fillRect(cx + (i * sub + c) * k, o.y + (j * sub + a) * k, k - gap, k - gap);
        else if (o.dim) { ctx.save(); ctx.globalAlpha = .07; ctx.shadowBlur = 0;
          for (let a = 0; a < sub; a++) for (let c = 0; c < sub; c++) ctx.fillRect(cx + (i * sub + c) * k, o.y + (j * sub + a) * k, k - gap, k - gap); ctx.restore(); }
      }));
      cx += (g[0].length + 1) * (o.sub ?? 2) * k; }
    ctx.shadowBlur = 0;
    return cx - o.x;
  }

  // Fit a canvas to an element at device pixel ratio and return a ctx in CSS pixels.
  function canvasFor(el) {
    const c = document.createElement("canvas"), r = el.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    c.width = Math.round(r.width * d); c.height = Math.round(r.height * d);
    c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated";
    el.prepend(c); const ctx = c.getContext("2d"); ctx.scale(d, d); ctx.imageSmoothingEnabled = false; return ctx;
  }

  return { THEMES, FONT, OBJECTS, Grid, draw, led, canvasFor, textWidth };
})();
if (typeof module !== "undefined") module.exports = TK;
