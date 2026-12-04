/*
 * Vignettes: small, live canvas sketches of each project.
 *
 *   <div data-vignette="track:quality"><canvas></canvas><span data-vg-readout></span><span data-vg-hint></span></div>
 *
 * Each scene is a toy illustration of the idea behind a project, not real output.
 * - Only sketches on screen animate; everything pauses when the tab is hidden.
 * - Follows the site theme (light / dark) and re-reads it when the theme changes.
 * - Reduced motion: a still frame that still responds to the pointer.
 * - A host's scene can be swapped at runtime: host.vignette.set("xylem").
 *
 * Also wires up the Research page "lab benches" (tabs + card hover switch the stage),
 * the sticky theme bar, and the card → project page morph (view transitions).
 */
(function () {
  "use strict";
  var root = document.documentElement;
  var mqReduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  var mqDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
  var reduce = !!(mqReduce && mqReduce.matches);
  var SCENES = {};
  var all = [];
  var MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";

  /* ------------------------------------------------------------------ utils */
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function pad(n, k) { return String(n).padStart(k || 4, "0"); }
  function isDark() {
    var s = root.getAttribute("data-theme");
    if (s) return s === "dark";
    return !!(mqDark && mqDark.matches);
  }
  function palette() {
    var cs = getComputedStyle(root), d = isDark();
    function v(n, f) { return (cs.getPropertyValue(n) || "").trim() || f; }
    return {
      dark: d,
      accent: v("--accent", "#0f7b5f"), ink: v("--accent-ink", "#0b5e49"),
      text: v("--text", "#141a18"), muted: v("--muted", "#5b6662"),
      border: v("--border", "#e3e8e5"), surface: v("--surface", "#f6f8f7"),
      field: d ? "#0b1512" : "#ebe6d2", soil: d ? "rgba(140,105,70,.12)" : "rgba(150,105,60,.14)",
      greens: d ? ["#1f6b45", "#25804f", "#2e8f57", "#1b5e3d", "#357f4a"] : ["#3f9b4f", "#4caf5a", "#2f8a46", "#5bbf62", "#3a8f3f"],
      box: d ? "#7ce0bf" : "#0b6550", boxInk: d ? "#06231a" : "#ffffff",
      amber: d ? "#fbbf24" : "#d97706", rose: d ? "#fb7185" : "#e11d48",
      paper: d ? "#0f1513" : "#fbfaf6"
    };
  }
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function tag(c, text, x, y, bg, fg, size) {
    size = size || 10;
    c.font = "600 " + size + "px " + MONO;
    var w = c.measureText(text).width + 8, h = size + 6;
    c.fillStyle = bg; rr(c, x, y - h, w, h, 3); c.fill();
    c.fillStyle = fg; c.textBaseline = "middle"; c.fillText(text, x + 4, y - h / 2 + 0.5);
    return w;
  }
  function blob(c, x, y, r, cols, seed) {
    for (var k = 0; k < 5; k++) {
      var a = seed + k * 1.7, e = r * 0.35;
      c.fillStyle = cols[(k + ((seed * 10) | 0)) % cols.length];
      c.beginPath(); c.arc(x + Math.cos(a) * e, y + Math.sin(a) * e, r * 0.62, 0, 6.283); c.fill();
    }
  }

  /* ------------------------------------------------------------------ engine */
  function Inst(host) {
    this.host = host;
    this.canvas = host.querySelector("canvas") || host.appendChild(document.createElement("canvas"));
    this.canvas.setAttribute("aria-hidden", "true");
    this.ctx = this.canvas.getContext("2d");
    this.readout = host.querySelector("[data-vg-readout]");
    this.hintEl = host.querySelector("[data-vg-hint]");
    this.ptr = { x: -1, y: -1, inside: false, down: false, dx: 0, dy: 0, clicked: false };
    this.visible = false; this.w = 0; this.h = 0; this.t = 0;
    this.pal = palette();
    var self = this;
    host.vignette = { set: function (n) { self.set(n); } };
    this.bindPointer();
    this.resize();
    this.set(host.getAttribute("data-vignette"));
  }
  Inst.prototype.set = function (spec) {
    spec = spec || "track";
    var parts = spec.split(":"), def = SCENES[parts[0]] || SCENES.track;
    this.spec = spec; this.def = def; this.variant = parts[1] || "";
    this.s = {}; this.t = 0; this.lastRead = "";
    this.host.setAttribute("data-vignette", spec);
    if (this.hintEl) this.hintEl.textContent = def.hint || "";
    if (this.w && this.h) { def.init.call(this, this.s); this.warm(); }
  };
  Inst.prototype.warm = function () {
    for (var i = 0; i < 40; i++) this.step(1 / 30);
    this.draw();
  };
  Inst.prototype.resize = function () {
    var r = this.canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(r.width), h = Math.round(r.height);
    if (!w || !h || (w === this.w && h === this.h)) return false;
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = w * dpr; this.canvas.height = h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.def) { this.s = {}; this.def.init.call(this, this.s); this.warm(); }
    return true;
  };
  Inst.prototype.step = function (dt) { this.t += dt; if (this.def.step) this.def.step.call(this, this.s, dt); };
  Inst.prototype.draw = function () {
    if (!this.w) return;
    var c = this.ctx;
    c.save(); this.def.draw.call(this, c, this.s, this.pal); c.restore();
    var txt = this.def.read ? this.def.read.call(this, this.s) : "";
    if (this.readout && txt !== this.lastRead) { this.readout.textContent = txt; this.lastRead = txt; }
    this.ptr.clicked = false;
  };
  Inst.prototype.bindPointer = function () {
    var self = this, p = this.ptr, lx = 0, ly = 0;
    function pos(e) { var r = self.canvas.getBoundingClientRect(); p.x = e.clientX - r.left; p.y = e.clientY - r.top; }
    this.canvas.addEventListener("pointermove", function (e) {
      pos(e); p.inside = true;
      if (p.down) { p.dx += e.clientX - lx; p.dy += e.clientY - ly; lx = e.clientX; ly = e.clientY; }
      if (reduce) self.draw();
    });
    this.canvas.addEventListener("pointerleave", function () { p.inside = false; p.down = false; if (reduce) self.draw(); });
    this.canvas.addEventListener("pointerdown", function (e) {
      pos(e); p.down = true; p.clicked = true; lx = e.clientX; ly = e.clientY;
      if (self.def.drag) { try { self.canvas.setPointerCapture(e.pointerId); } catch (x) {} }
      if (reduce) { self.step(0.016); self.draw(); }
    });
    window.addEventListener("pointerup", function () { p.down = false; });
  };

  var running = false, last = 0;
  function loop(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
    var any = false;
    for (var i = 0; i < all.length; i++) {
      var v = all[i];
      if (!v.visible) continue;
      any = true; v.step(dt); v.draw();
    }
    if (any && !document.hidden) requestAnimationFrame(loop); else running = false;
  }
  function kick() {
    if (reduce || running || document.hidden) return;
    running = true; last = performance.now(); requestAnimationFrame(loop);
  }
  function retheme() {
    all.forEach(function (v) { v.pal = palette(); v.draw(); });
  }

  function boot() {
    var hosts = document.querySelectorAll("[data-vignette]");
    if (!hosts.length) return;
    var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.__vg.visible = e.isIntersecting; });
      kick();
    }, { rootMargin: "80px" }) : null;
    var ro = "ResizeObserver" in window ? new ResizeObserver(function (es) {
      es.forEach(function (e) { var v = e.target.__vg; if (v && v.resize()) v.draw(); });
    }) : null;
    hosts.forEach(function (h) {
      var v = new Inst(h); h.__vg = v; all.push(v);
      if (io) io.observe(h); else v.visible = true;
      if (ro) ro.observe(v.canvas);
    });
    if (!io) kick();
    document.addEventListener("visibilitychange", kick);
    new MutationObserver(retheme).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    if (mqDark && mqDark.addEventListener) mqDark.addEventListener("change", retheme);
    if (mqReduce && mqReduce.addEventListener) mqReduce.addEventListener("change", function (e) { reduce = e.matches; kick(); });
  }

  /* =================================================================== SCENES */

  /* --- track: nursery bed scrolls past a scan line; plants get IDs (KBTrack).
         :motion  camera shake that the tracker compensates for (ONurMOT)
         :quality plants are graded A/B/C instead of counted (Inventory QA)          */
  SCENES.track = {
    hint: "hover a plant",
    init: function (s) {
      var w = this.w, h = this.h, gap = clamp(h / 3.4, 46, 70);
      s.rows = []; s.n = 0; s.grades = { A: 0, B: 0, C: 0 }; s.scan = w * 0.62; s.cam = { x: 0, y: 0 };
      var nr = Math.max(2, Math.floor((h - 20) / gap));
      for (var r = 0; r < nr; r++) {
        var y = (h - (nr - 1) * gap) / 2 + r * gap, row = [];
        for (var x = -20; x < w + 80; x += gap * 0.92) row.push(this.def.plant(x + rand(-6, 6), y + rand(-5, 5), gap));
        s.rows.push(row);
      }
      s.span = Math.ceil((w + 100) / (gap * 0.92)) * gap * 0.92; s.gap = gap;
    },
    plant: function (x, y, gap) {
      var q = Math.random(), r = gap * (q > 0.75 ? 0.24 : q > 0.25 ? 0.33 : 0.38);
      return { x: x, y: y, r: r, seed: rand(0, 6), id: 0, conf: rand(0.82, 0.99), grade: q > 0.75 ? "C" : q > 0.25 ? "B" : "A", bloom: Math.random() < 0.35 };
    },
    step: function (s, dt) {
      var v = 28, self = this;
      if (this.variant === "motion") { s.cam.x = Math.sin(this.t * 1.7) * 7 + Math.sin(this.t * 4.1) * 2; s.cam.y = Math.cos(this.t * 1.3) * 5; }
      s.rows.forEach(function (row) {
        row.forEach(function (p) {
          p.x -= v * dt;
          if (p.x < -p.r - 10) { var np = self.def.plant(p.x + s.span, p.y, s.gap); for (var k in np) p[k] = np[k]; }
          if (!p.id && p.x < s.scan) { p.id = ++s.n; s.grades[p.grade]++; }
        });
      });
    },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, q = this.variant === "quality", m = this.variant === "motion", ptr = this.ptr, hover = null;
      c.fillStyle = P.field; c.fillRect(0, 0, w, h);
      c.save(); c.translate(s.cam.x, s.cam.y);
      s.rows.forEach(function (row) { c.fillStyle = P.soil; c.fillRect(-20, row[0].y - s.gap * 0.42, w + 40, s.gap * 0.84); });
      s.rows.forEach(function (row) {
        row.forEach(function (p) {
          var cols = q && p.grade === "C" ? (P.dark ? ["#6b7a35", "#7d8a3c", "#5e6b2e"] : ["#9aa84a", "#a8b553", "#8c9a40"]) : P.greens;
          c.fillStyle = P.dark ? "rgba(0,0,0,.35)" : "rgba(70,50,25,.18)"; c.beginPath(); c.arc(p.x + 2, p.y + 3, p.r * 0.9, 0, 6.283); c.fill();
          blob(c, p.x, p.y, p.r, cols, p.seed);
          if (p.bloom && !q) { c.fillStyle = "#f472b6"; for (var k = 0; k < 4; k++) { c.beginPath(); c.arc(p.x + Math.cos(p.seed + k * 1.6) * p.r * 0.5, p.y + Math.sin(p.seed + k * 1.6) * p.r * 0.5, 2, 0, 6.283); c.fill(); } }
          if (ptr.inside && Math.hypot(ptr.x - s.cam.x - p.x, ptr.y - s.cam.y - p.y) < p.r) hover = p;
        });
      });
      // boxes
      s.rows.forEach(function (row) {
        row.forEach(function (p) {
          if (!p.id) return;
          var a = clamp((p.x + p.r) / (s.scan * 0.5), 0.15, 1), b = p.r * 1.15;
          c.globalAlpha = a; c.strokeStyle = q ? (p.grade === "A" ? P.box : p.grade === "B" ? P.amber : P.rose) : P.box; c.lineWidth = 1.5;
          c.strokeRect(p.x - b, p.y - b, b * 2, b * 2);
          var small = w < 520;
          tag(c, q ? (small ? p.grade : "grade " + p.grade) : (small ? "#" + p.id : "#" + pad(p.id) + " " + p.conf.toFixed(2)), p.x - b, p.y - b, c.strokeStyle, P.boxInk, small ? 8 : 9);
          c.globalAlpha = 1;
        });
      });
      if (hover) {
        c.strokeStyle = P.amber; c.lineWidth = 2; c.setLineDash([4, 3]);
        c.beginPath(); c.arc(hover.x, hover.y, hover.r * 1.05, 0, 6.283); c.stroke(); c.setLineDash([]);
        c.fillStyle = P.dark ? "rgba(251,191,36,.18)" : "rgba(217,119,6,.16)"; c.fill();
        tag(c, hover.id ? (q ? "grade " + hover.grade + " · canopy " + Math.round(hover.r * 2.4) + " cm" : "track #" + pad(hover.id) + " · seen once") : "not counted yet", hover.x - hover.r, hover.y + hover.r + 16, P.amber, "#1a1206", 10);
      }
      c.restore();
      // scan line
      var g = c.createLinearGradient(s.scan - 40, 0, s.scan, 0);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, P.dark ? "rgba(124,224,191,.14)" : "rgba(11,101,80,.10)");
      c.fillStyle = g; c.fillRect(s.scan - 40, 0, 40, h);
      c.strokeStyle = P.box; c.globalAlpha = 0.7; c.lineWidth = 1.5; c.beginPath(); c.moveTo(s.scan, 0); c.lineTo(s.scan, h); c.stroke(); c.globalAlpha = 1;
      if (m) { // ego-motion arrow
        var cx = w - 46, cy = 34;
        c.strokeStyle = P.amber; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, 18, 0, 6.283); c.globalAlpha = .35; c.stroke(); c.globalAlpha = 1;
        c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + s.cam.x * 2.2, cy + s.cam.y * 2.2); c.stroke();
        c.fillStyle = P.amber; c.beginPath(); c.arc(cx + s.cam.x * 2.2, cy + s.cam.y * 2.2, 3, 0, 6.283); c.fill();
        c.font = "600 9px " + MONO; c.textAlign = "center"; c.fillText("camera motion", cx, cy + 30); c.textAlign = "left";
      }
    },
    read: function (s) {
      if (this.variant === "quality") return "A " + s.grades.A + " · B " + s.grades.B + " · C " + s.grades.C;
      return (this.variant === "motion" ? "ego-motion compensated · " : "") + "count " + pad(s.n);
    }
  };

  /* --- points: a plant as a rotating point cloud / splats.
         :azalea    multi-view cameras orbiting a dense azalea (MV-Diffusion)
         :blueberry fixed multi-camera rig, soft splats, berries (3DGS Blueberry)  */
  SCENES.points = {
    hint: "drag to orbit",
    drag: true,
    init: function (s) {
      var blue = this.variant === "blueberry";
      s.pts = []; s.yaw = 0.6; s.pitch = 0.32; s.vy = 0;
      var N = blue ? 900 : 1300, H = blue ? 1.25 : 0.8;
      for (var i = 0; i < N; i++) {
        var u = Math.random() * 6.283, v = Math.acos(rand(-1, 1)), rad = Math.pow(Math.random(), 0.25);
        var rx = blue ? 0.55 : 0.85, x = Math.sin(v) * Math.cos(u) * rx * rad, z = Math.sin(v) * Math.sin(u) * rx * rad;
        var y = (Math.cos(v) * 0.5 + 0.5) * H * rad + (blue ? 0.15 : 0.08) + (blue ? Math.abs(x) * 0.2 : 0);
        var kind = Math.random() < (blue ? 0.09 : 0.16) ? "f" : "l";
        s.pts.push({ x: x, y: y, z: z, k: kind, g: Math.random() });
      }
      for (var j = 0; j < 60; j++) s.pts.push({ x: rand(-0.04, 0.04), y: rand(0, 0.2), z: rand(-0.04, 0.04), k: "s", g: 0 });
      s.H = H; s.R = blue ? 0.55 : 0.85;
    },
    step: function (s, dt) {
      var p = this.ptr;
      if (p.dx || p.dy) { s.yaw += p.dx * 0.01; s.pitch = clamp(s.pitch + p.dy * 0.006, -0.1, 0.9); s.vy = p.dx * 0.01 / Math.max(dt, 0.016); p.dx = p.dy = 0; }
      else if (!p.down) { s.vy = lerp(s.vy, 0.35, 0.03); s.yaw += s.vy * dt; }
    },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, blue = this.variant === "blueberry", sc = Math.min(w, h) * 0.42, cx = w * 0.5, cy = h * 0.74;
      var cy0 = Math.cos(s.yaw), sy0 = Math.sin(s.yaw), cp = Math.cos(s.pitch), sp = Math.sin(s.pitch);
      function proj(x, y, z) {
        var X = x * cy0 - z * sy0, Z = x * sy0 + z * cy0;
        var Y = y * cp - Z * sp, D = y * sp + Z * cp;
        var f = 3.2 / (3.2 + D);
        return { x: cx + X * sc * f, y: cy - Y * sc * f, d: D, f: f };
      }
      var bg = c.createRadialGradient(cx, cy - sc * 0.5, 10, cx, cy - sc * 0.4, Math.max(w, h) * 0.7);
      bg.addColorStop(0, P.dark ? "#13201b" : "#f4f6f1"); bg.addColorStop(1, P.dark ? "#090f0d" : "#e3e9e3");
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      // ground grid
      c.strokeStyle = P.dark ? "rgba(124,224,191,.10)" : "rgba(11,101,80,.12)"; c.lineWidth = 1;
      for (var g = -1.2; g <= 1.21; g += 0.3) {
        var a = proj(g, 0, -1.2), b = proj(g, 0, 1.2), a2 = proj(-1.2, 0, g), b2 = proj(1.2, 0, g);
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.moveTo(a2.x, a2.y); c.lineTo(b2.x, b2.y); c.stroke();
      }
      // cameras
      var cams = [];
      if (blue) { for (var k = 0; k < 3; k++) cams.push({ x: -1.1, y: 0.35 + k * 0.45, z: 0.0, look: true }); }
      else { for (var k2 = 0; k2 < 6; k2++) { var an = k2 / 6 * 6.283 + this.t * 0.25; cams.push({ x: Math.cos(an) * 1.35, y: 0.75, z: Math.sin(an) * 1.35 }); } }
      // pot
      var pot = proj(0, 0, 0);
      c.fillStyle = P.dark ? "rgba(0,0,0,.45)" : "rgba(40,30,20,.18)";
      c.beginPath(); c.ellipse(pot.x, pot.y, s.R * sc * 0.9, s.R * sc * 0.9 * Math.max(0.12, sp), 0, 0, 6.283); c.fill();
      // points (depth sorted)
      var arr = s.pts.map(function (p) { var q = proj(p.x, p.y, p.z); q.p = p; return q; }).sort(function (a, b) { return b.d - a.d; });
      for (var i = 0; i < arr.length; i++) {
        var q = arr[i], p = q.p, lit = clamp(0.55 + (-q.d) * 0.35 + p.y * 0.2, 0.25, 1);
        var col = p.k === "s" ? (P.dark ? "#6b5136" : "#7a5a3a") : p.k === "f" ? (blue ? "#3b4fa8" : "#f472b6") : P.greens[(p.g * P.greens.length) | 0];
        c.globalAlpha = blue ? 0.55 * lit + 0.2 : lit;
        c.fillStyle = col;
        var r = (blue ? (p.k === "f" ? 3.2 : 4.2) : 1.8) * q.f * (sc / 120);
        c.beginPath(); c.arc(q.x, q.y, Math.max(0.8, r), 0, 6.283); c.fill();
      }
      c.globalAlpha = 1;
      // camera glyphs
      cams.forEach(function (cm) {
        var q = proj(cm.x, cm.y, cm.z), t = proj(0, s.H * 0.5, 0);
        c.strokeStyle = P.box; c.globalAlpha = 0.25; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(t.x, t.y); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
        c.fillStyle = P.box; rr(c, q.x - 6, q.y - 4, 12, 8, 2); c.fill();
        c.beginPath(); c.moveTo(q.x + (t.x > q.x ? 6 : -6), q.y); c.lineTo(q.x + (t.x > q.x ? 11 : -11), q.y - 4); c.lineTo(q.x + (t.x > q.x ? 11 : -11), q.y + 4); c.fill();
      });
      // height ruler
      var top = proj(s.R + 0.25, s.H + 0.1, 0), bot = proj(s.R + 0.25, 0, 0);
      var rx = Math.max(top.x, bot.x, cx + s.R * sc) + 18;
      c.strokeStyle = P.amber; c.lineWidth = 1.5; c.beginPath(); c.moveTo(rx, bot.y); c.lineTo(rx, top.y); c.stroke();
      c.beginPath(); c.moveTo(rx - 5, bot.y); c.lineTo(rx + 5, bot.y); c.moveTo(rx - 5, top.y); c.lineTo(rx + 5, top.y); c.stroke();
      c.save(); c.translate(rx + 12, (top.y + bot.y) / 2); c.rotate(-Math.PI / 2); c.fillStyle = P.amber; c.font = "600 10px " + MONO; c.textAlign = "center"; c.fillText("height", 0, 0); c.restore();
    },
    read: function () { return this.variant === "blueberry" ? "multi-camera rig · gaussian splats" : "6 views · fused 3D canopy"; }
  };

  /* --- spectral: a peach leaf seen one wavelength at a time (SpotNeSy). */
  function spectrum(l, lesion) {
    // toy reflectance curves (0..1) for healthy tissue vs. bacterial spot lesions
    if (!lesion) {
      var g = 0.11 * Math.exp(-Math.pow((l - 550) / 35, 2));
      var edge = 0.5 / (1 + Math.exp(-(l - 712) / 14));
      return 0.04 + g + edge;
    }
    return 0.07 + 0.12 * (l - 400) / 600 + 0.12 / (1 + Math.exp(-(l - 700) / 30)) + 0.03 * Math.exp(-Math.pow((l - 600) / 60, 2));
  }
  function bandColor(l, a) {
    var c = bandRGB(l); return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
  }
  function bandRGB(l) {
    var r = 0, g = 0, b = 0;
    if (l < 440) { r = (440 - l) / 60; b = 1; } else if (l < 490) { g = (l - 440) / 50; b = 1; } else if (l < 510) { g = 1; b = (510 - l) / 20; }
    else if (l < 580) { r = (l - 510) / 70; g = 1; } else if (l < 645) { r = 1; g = (645 - l) / 65; } else if (l <= 700) { r = 1; } else { r = 0.75; g = 0.25; b = 0.6; }
    return [(r * 255) | 0, (g * 255) | 0, (b * 255) | 0];
  }
  SCENES.spectral = {
    hint: "hover the chart to pick a band",
    init: function (s) {
      var w = this.w, h = this.h;
      s.cell = Math.max(5, Math.round(Math.min(w, h) / 38));
      s.leafW = w * 0.56; s.cx = s.leafW * 0.5 + 6; s.cy = h * 0.5;
      s.spots = []; for (var i = 0; i < 7; i++) s.spots.push({ x: rand(-0.55, 0.55), y: rand(-0.35, 0.35), r: rand(0.05, 0.11) });
      s.px = []; var L = s.leafW * 0.46, Hh = h * 0.36, n = 0, les = 0;
      for (var y = -Hh; y <= Hh; y += s.cell) for (var x = -L; x <= L; x += s.cell) {
        var u = x / L, v = y / Hh, width = Math.pow(Math.max(0, 1 - u * u), 0.55) * (1 - 0.28 * u);
        if (Math.abs(v) > width) continue;
        var lesion = 0; s.spots.forEach(function (sp) { var d = Math.hypot(u - sp.x, (v - sp.y) * 0.8); if (d < sp.r) lesion = Math.max(lesion, 1 - d / sp.r); });
        var vein = Math.abs(v) < 0.04 || (Math.abs(Math.abs(v) - Math.abs(u + 0.2) * 0.6) < 0.035 && Math.abs(v) < width * 0.8);
        s.px.push({ x: s.cx + x, y: s.cy + y, les: lesion > 0.15, vein: vein, n: rand(0.9, 1.1) }); n++; if (lesion > 0.15) les++;
      }
      s.sev = Math.round(les / n * 100); s.l = 700; s.dir = 1; s.hover = null;
      s.ch = { x: s.leafW + 14, y: h * 0.16, w: w - s.leafW - 30, h: h * 0.62 };
    },
    step: function (s, dt) {
      var p = this.ptr, ch = s.ch;
      if (p.inside && p.x > ch.x && p.x < ch.x + ch.w) s.l = 400 + clamp((p.x - ch.x) / ch.w, 0, 1) * 600;
      else { s.l += s.dir * 70 * dt; if (s.l > 990) s.dir = -1; if (s.l < 410) s.dir = 1; }
    },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, l = s.l, ptr = this.ptr, hl = null;
      c.fillStyle = P.dark ? "#0a0f0d" : "#f3f4f0"; c.fillRect(0, 0, w, h);
      var maxH = spectrum(1000, false), cs = s.cell - 0.6, bc = bandRGB(l), tint = 0.32;
      for (var i = 0; i < s.px.length; i++) {
        var p = s.px[i], R = spectrum(l, p.les) * (p.vein ? 0.85 : 1) * p.n, v = clamp(R / maxH, 0, 1);
        var g = 30 + v * 225;
        c.fillStyle = "rgb(" + ((g * (1 - tint) + bc[0] * v * tint) | 0) + "," + ((g * (1 - tint) + bc[1] * v * tint) | 0) + "," + ((g * (1 - tint) + bc[2] * v * tint) | 0) + ")";
        c.fillRect(p.x, p.y, cs, cs);
        if (ptr.inside && ptr.x >= p.x && ptr.x < p.x + s.cell && ptr.y >= p.y && ptr.y < p.y + s.cell) hl = p;
      }
      if (hl) { c.strokeStyle = P.amber; c.lineWidth = 2; c.strokeRect(hl.x - 1, hl.y - 1, s.cell + 1, s.cell + 1); }
      // chart
      var ch = s.ch;
      c.strokeStyle = P.border; c.lineWidth = 1; c.strokeRect(ch.x, ch.y, ch.w, ch.h);
      function curve(les, col, wdt) {
        c.strokeStyle = col; c.lineWidth = wdt; c.beginPath();
        for (var k = 0; k <= 60; k++) { var lam = 400 + k * 10, yy = ch.y + ch.h - spectrum(lam, les) / 0.68 * ch.h; if (k) c.lineTo(ch.x + k / 60 * ch.w, yy); else c.moveTo(ch.x, yy); }
        c.stroke();
      }
      curve(false, P.box, hl && !hl.les ? 3 : 1.8); curve(true, P.amber, hl && hl.les ? 3 : 1.8);
      var bx = ch.x + (l - 400) / 600 * ch.w;
      c.fillStyle = bandColor(l, 0.25); c.fillRect(bx - 3, ch.y, 6, ch.h);
      c.strokeStyle = P.text; c.globalAlpha = 0.6; c.beginPath(); c.moveTo(bx, ch.y); c.lineTo(bx, ch.y + ch.h); c.stroke(); c.globalAlpha = 1;
      c.font = "600 9px " + MONO; c.fillStyle = P.muted;
      c.fillText("400", ch.x, ch.y + ch.h + 12); c.textAlign = "right"; c.fillText("1000 nm", ch.x + ch.w, ch.y + ch.h + 12); c.textAlign = "left";
      c.fillStyle = P.box; c.fillText("healthy", ch.x + 6, ch.y + 13); c.fillStyle = P.amber; c.fillText("lesion", ch.x + 6, ch.y + 25);
    },
    read: function (s) { return "λ " + Math.round(s.l) + " nm · severity " + s.sev + "%"; }
  };

  /* --- xylem: a root cross-section; vessels are found and measured (XylemVision). */
  SCENES.xylem = {
    hint: "hover a vessel",
    init: function (s) {
      var w = this.w, h = this.h, R = Math.min(w, h) * 0.44;
      s.c = { x: w * 0.5, y: h * 0.5 }; s.R = R; s.cells = []; s.ves = []; s.k = 0; s.timer = 0; s.hold = 0;
      var tries = 0;
      while (s.cells.length < 260 && tries++ < 5000) {
        var a = rand(0, 6.283), d = rand(R * 0.47, R * 0.94), r = rand(R * 0.035, R * 0.06);
        var x = s.c.x + Math.cos(a) * d, y = s.c.y + Math.sin(a) * d, ok = true;
        for (var i = 0; i < s.cells.length && ok; i++) { var q = s.cells[i]; if (Math.hypot(q.x - x, q.y - y) < q.r + r + 1) ok = false; }
        if (ok) s.cells.push({ x: x, y: y, r: r });
      }
      var nv = 7 + ((Math.random() * 3) | 0);
      for (var j = 0; j < nv; j++) {
        var an = j / nv * 6.283 + rand(-0.2, 0.2), dd = R * rand(0.18, 0.3), rv = R * rand(0.055, 0.085);
        s.ves.push({ x: s.c.x + Math.cos(an) * dd, y: s.c.y + Math.sin(an) * dd, r: rv, um: Math.round(rv / R * 640) });
      }
      s.ves.sort(function (a, b) { return Math.atan2(a.y - s.c.y, a.x - s.c.x) - Math.atan2(b.y - s.c.y, b.x - s.c.x); });
    },
    step: function (s, dt) {
      s.timer += dt;
      if (s.k < s.ves.length) { if (s.timer > 0.7) { s.k++; s.timer = 0; } }
      else { s.hold += dt; if (s.hold > 3.5) { s.k = 0; s.hold = 0; s.timer = 0; } }
    },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, R = s.R, o = s.c, ptr = this.ptr, hv = null;
      c.fillStyle = P.dark ? "#0c0a10" : "#f6f1f6"; c.fillRect(0, 0, w, h);
      var tissue = P.dark ? "#3a2a44" : "#e9d3ea", wall = P.dark ? "#a98bbf" : "#9b5fa6";
      c.fillStyle = tissue; c.beginPath(); c.arc(o.x, o.y, R, 0, 6.283); c.fill();
      c.strokeStyle = wall; c.lineWidth = 2.5; c.stroke();
      c.lineWidth = 1;
      s.cells.forEach(function (q) { c.fillStyle = P.dark ? "#241a2c" : "#fbf4fb"; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 6.283); c.fill(); c.strokeStyle = wall; c.globalAlpha = 0.6; c.stroke(); c.globalAlpha = 1; });
      c.fillStyle = P.dark ? "#2e2238" : "#dcc0df"; c.beginPath(); c.arc(o.x, o.y, R * 0.42, 0, 6.283); c.fill();
      c.strokeStyle = wall; c.lineWidth = 2; c.stroke();
      s.ves.forEach(function (v) {
        c.fillStyle = P.dark ? "#120d16" : "#ffffff"; c.beginPath(); c.arc(v.x, v.y, v.r, 0, 6.283); c.fill();
        c.strokeStyle = wall; c.lineWidth = 2; c.stroke();
        if (ptr.inside && Math.hypot(ptr.x - v.x, ptr.y - v.y) < v.r + 3) hv = v;
      });
      for (var i = 0; i < s.k; i++) {
        var v = s.ves[i], age = i === s.k - 1 ? clamp(s.timer / 0.3, 0, 1) : 1;
        c.strokeStyle = P.box; c.lineWidth = 2; c.globalAlpha = age;
        c.beginPath(); c.arc(v.x, v.y, v.r + 3 + (1 - age) * 8, 0, 6.283); c.stroke(); c.globalAlpha = 1;
      }
      if (s.k === s.ves.length) {
        c.strokeStyle = P.amber; c.setLineDash([5, 4]); c.lineWidth = 1.5; c.globalAlpha = 0.5 + 0.5 * Math.sin(s.hold * 4);
        c.beginPath(); c.arc(o.x, o.y, R + 6, 0, 6.283); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      }
      var lab = hv || (s.k ? s.ves[s.k - 1] : null);
      if (lab) tag(c, "vessel Ø " + lab.um + " µm", lab.x + lab.r + 4, lab.y - lab.r, hv ? P.amber : P.box, hv ? "#1a1206" : P.boxInk, 10);
    },
    read: function (s) {
      var n = s.k, m = 0; for (var i = 0; i < n; i++) m += s.ves[i].um;
      return "vessels " + n + "/" + s.ves.length + (n ? " · mean Ø " + Math.round(m / n) + " µm" : "") + (s.k === s.ves.length ? " · root area measured" : "");
    }
  };

  /* --- rows: a robot drives down the alley between nursery beds (STRIDE-Net navigation). */
  SCENES.rows = {
    hint: "click to nudge the robot",
    init: function (s) {
      var w = this.w; s.off = 0; s.x = 0; s.hd = 0; s.alley = clamp(w * 0.28, 70, 150); s.bump = 0; s.err = 0;
      s.pots = []; for (var i = 0; i < 80; i++) s.pots.push({ side: i % 2 ? 1 : -1, col: (i >> 1) % 2, y: (i >> 2) * 34 + rand(-4, 4), r: rand(10, 14), seed: rand(0, 6) });
    },
    step: function (s, dt) {
      var p = this.ptr;
      if (p.clicked) { s.x += (p.x < this.w / 2 ? -1 : 1) * s.alley * 0.28; s.bump = 1; }
      s.off += 42 * dt;
      var target = Math.sin(this.t * 0.4) * s.alley * 0.03;
      var e = s.x - target, steer = clamp(-e * 0.035 - s.hd * 1.8, -0.6, 0.6);
      s.hd += steer * dt * 2.2; s.x += Math.sin(s.hd) * 42 * dt * 1.6; s.err = e; s.bump = Math.max(0, s.bump - dt);
      s.steer = steer;
    },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, cx = w / 2, half = s.alley / 2, span = 20 * 34;
      c.fillStyle = P.field; c.fillRect(0, 0, w, h);
      c.fillStyle = P.dark ? "rgba(255,255,255,.03)" : "rgba(255,255,255,.35)"; c.fillRect(cx - half, 0, s.alley, h);
      // beds
      s.pots.forEach(function (p) {
        var y = ((p.y + s.off) % span) - 40; if (y > h + 20) return;
        var x = cx + p.side * (half + 18 + p.col * 30);
        blob(c, x, y, p.r, P.greens, p.seed);
      });
      // detected bed edges (segmentation band) and centerline
      c.fillStyle = P.dark ? "rgba(124,224,191,.10)" : "rgba(11,101,80,.10)";
      c.fillRect(cx - half - 4, 0, 8, h); c.fillRect(cx + half - 4, 0, 8, h);
      c.strokeStyle = P.box; c.lineWidth = 2;
      c.beginPath(); c.moveTo(cx - half, 0); c.lineTo(cx - half, h); c.moveTo(cx + half, 0); c.lineTo(cx + half, h); c.stroke();
      c.setLineDash([8, 8]); c.lineDashOffset = -s.off; c.globalAlpha = 0.7;
      c.beginPath(); c.moveTo(cx, 0); c.lineTo(cx, h); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      // robot
      var rx = cx + s.x, ry = h * 0.72, bw = s.alley * 0.42, bh = bw * 1.25;
      c.save(); c.translate(rx, ry); c.rotate(s.hd);
      c.strokeStyle = P.amber; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -bh / 2); c.lineTo(Math.sin(s.steer) * 40, -bh / 2 - 46); c.stroke();
      c.fillStyle = P.amber; c.beginPath(); c.arc(Math.sin(s.steer) * 40, -bh / 2 - 46, 3.5, 0, 6.283); c.fill();
      c.fillStyle = P.dark ? "#1d2a26" : "#2b3633";
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { rr(c, q[0] * bw / 2 - (q[0] > 0 ? 0 : 7), q[1] * bh * 0.32 - 8, 7, 16, 2); c.fill(); });
      c.fillStyle = s.bump > 0 ? P.amber : P.box; rr(c, -bw / 2 + 3, -bh / 2, bw - 6, bh, 6); c.fill();
      c.fillStyle = P.boxInk; c.globalAlpha = 0.85; rr(c, -bw / 4, -bh / 2 + 6, bw / 2, 8, 2); c.fill(); c.globalAlpha = 1;
      c.restore();
      // camera FOV
      c.fillStyle = P.dark ? "rgba(124,224,191,.06)" : "rgba(11,101,80,.06)";
      c.beginPath(); c.moveTo(rx, ry - bh / 2); c.lineTo(rx - s.alley * 1.2, 0); c.lineTo(rx + s.alley * 1.2, 0); c.closePath(); c.fill();
    },
    read: function (s) { return "lateral offset " + (Math.abs(s.err) * 0.6).toFixed(1) + " cm" + (s.bump > 0 ? " · recovering" : " · on line"); }
  };

  /* --- music: a scrolling spectrogram with sargam labels (South Asian music + LLMs). */
  var SARGAM = ["Sa", "Re", "Ga", "Ma", "Pa", "Dha", "Ni", "Sa'"], SEMI = [0, 2, 4, 6, 7, 9, 11, 12];
  SCENES.music = {
    hint: "hover for the note",
    init: function (s) {
      s.cols = []; s.note = 0; s.pitch = 0; s.timer = 0; s.labels = []; s.cw = 3;
      s.n = Math.ceil(this.w / s.cw) + 2;
      for (var i = 0; i < s.n; i++) { this.t += 1 / 40; this.def.step.call(this, s, 1 / 40); }
    },
    step: function (s, dt) {
      s.timer += dt;
      if (s.timer > 0.55) { s.timer = 0; var nn = clamp(s.note + pick([-2, -1, -1, 1, 1, 2, 0]), 0, 7); s.note = nn; s.labels.push({ i: s.cols.length, n: nn }); }
      s.acc = (s.acc || 0) + dt;
      while (s.acc > 1 / 40) {
        s.acc -= 1 / 40;
        s.pitch = lerp(s.pitch, SEMI[s.note], 0.12);
        s.cols.push({ p: s.pitch + Math.sin(this.t * 22) * 0.12, a: 0.6 + 0.4 * Math.sin(this.t * 2.3) });
        if (s.cols.length > s.n) { s.cols.shift(); s.labels.forEach(function (l) { l.i--; }); s.labels = s.labels.filter(function (l) { return l.i > -10; }); }
      }
    },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, base = h * 0.82, per = h * 0.045;
      c.fillStyle = P.dark ? "#07090c" : "#f4f4f7"; c.fillRect(0, 0, w, h);
      function fy(semi, k) { return base - (Math.log2(k) * 12 + semi) * per * 0.55; }
      for (var i = 0; i < s.cols.length; i++) {
        var col = s.cols[i], x = i * s.cw;
        for (var k = 1; k <= 5; k++) {
          var y = fy(col.p, k); if (y < 6) break;
          var a = col.a / k;
          c.fillStyle = P.dark ? "rgba(124,224,191," + a + ")" : "rgba(11,101,80," + a * 0.9 + ")";
          c.fillRect(x, y - 2, s.cw, 4);
          c.fillStyle = P.dark ? "rgba(251,191,36," + a * 0.25 + ")" : "rgba(217,119,6," + a * 0.18 + ")";
          c.fillRect(x, y - 6, s.cw, 12);
        }
      }
      c.font = "600 10px " + MONO;
      s.labels.forEach(function (l) {
        if (l.i < 0) return;
        tag(c, SARGAM[l.n], l.i * s.cw, fy(SEMI[l.n], 1) - 8, P.box, P.boxInk, 10);
      });
      var p = this.ptr;
      if (p.inside) {
        var semi = (base - p.y) / (per * 0.55), near = 0, bd = 99;
        SEMI.forEach(function (sv, j) { if (Math.abs(sv - semi) < bd) { bd = Math.abs(sv - semi); near = j; } });
        c.strokeStyle = P.amber; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(0, fy(SEMI[near], 1)); c.lineTo(w, fy(SEMI[near], 1)); c.stroke(); c.setLineDash([]);
        tag(c, SARGAM[near], Math.min(p.x + 8, w - 40), fy(SEMI[near], 1) - 4, P.amber, "#1a1206", 11);
      }
    },
    read: function (s) { return "now: " + SARGAM[s.note] + " · melody → tokens"; }
  };

  /* --- gradcam: occlude the image and watch the classifier's confidence (pest recognition, XAI). */
  SCENES.gradcam = {
    hint: "move to occlude",
    init: function (s) {
      s.bug = { x: this.w * 0.38, y: this.h * 0.5, a: 0.3 }; s.conf = [0.91, 0.06, 0.03]; s.tgt = [0.91, 0.06, 0.03];
    },
    step: function (s, dt) {
      var b = s.bug, w = this.w, h = this.h;
      b.a += Math.sin(this.t * 0.7) * dt * 0.6;
      b.x = clamp(b.x + Math.cos(b.a) * 10 * dt, w * 0.18, w * 0.58); b.y = clamp(b.y + Math.sin(b.a) * 10 * dt, h * 0.25, h * 0.75);
      var p = this.ptr, occ = 0, S = Math.min(w, h) * 0.2;
      if (p.inside && p.x < w * 0.72) { var d = Math.hypot(p.x - b.x, p.y - b.y); occ = clamp(1 - d / (S * 1.1), 0, 1); }
      var top = lerp(0.91, 0.18, occ); s.tgt = [top, (1 - top) * 0.62, (1 - top) * 0.38];
      for (var i = 0; i < 3; i++) s.conf[i] = lerp(s.conf[i], s.tgt[i], 0.12);
      s.occ = occ;
    },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, b = s.bug, S = Math.min(w, h), iw = w * 0.72;
      c.fillStyle = P.dark ? "#0d1a12" : "#d9ead2"; c.fillRect(0, 0, iw, h);
      c.fillStyle = P.dark ? "#1e4a2c" : "#7fbf6a";
      c.beginPath(); c.ellipse(iw * 0.48, h * 0.52, iw * 0.46, h * 0.36, -0.25, 0, 6.283); c.fill();
      c.strokeStyle = P.dark ? "#2d6a40" : "#5f9f4c"; c.lineWidth = 2; c.beginPath(); c.moveTo(iw * 0.06, h * 0.66); c.lineTo(iw * 0.9, h * 0.38); c.stroke();
      // bug
      c.save(); c.translate(b.x, b.y); c.rotate(b.a);
      c.strokeStyle = P.dark ? "#d6c6a8" : "#3a2a1a"; c.lineWidth = 1.5;
      for (var k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(k * 6, 0); c.lineTo(k * 9, -14); c.moveTo(k * 6, 0); c.lineTo(k * 9, 14); c.stroke(); }
      c.beginPath(); c.moveTo(14, -2); c.lineTo(24, -9); c.moveTo(14, 2); c.lineTo(24, 9); c.stroke();
      c.fillStyle = P.dark ? "#8a6a3a" : "#6b4a22"; c.beginPath(); c.ellipse(-4, 0, 13, 7, 0, 0, 6.283); c.fill();
      c.fillStyle = P.dark ? "#a07c46" : "#7d5a2e"; c.beginPath(); c.ellipse(10, 0, 5, 4.5, 0, 0, 6.283); c.fill();
      c.restore();
      // heatmap
      var rg = c.createRadialGradient(b.x, b.y, 2, b.x, b.y, S * 0.2 * (1 + 0.06 * Math.sin(this.t * 3)));
      rg.addColorStop(0, "rgba(239,68,68," + 0.62 * (1 - s.occ * 0.8) + ")"); rg.addColorStop(0.45, "rgba(250,204,21," + 0.36 * (1 - s.occ * 0.8) + ")"); rg.addColorStop(1, "rgba(59,130,246,0)");
      c.fillStyle = rg; c.fillRect(0, 0, iw, h);
      // occluder
      var p = this.ptr;
      if (p.inside && p.x < iw) { var o = S * 0.18; c.fillStyle = P.dark ? "rgba(120,120,120,.85)" : "rgba(110,110,110,.85)"; c.fillRect(p.x - o / 2, p.y - o / 2, o, o); }
      // bars
      var names = ["rice leaf roller", "aphids", "brown plant hopper"], x0 = iw + 12, bw = w - x0 - 12;
      c.fillStyle = P.dark ? "#0b0f0d" : "#fbfbf9"; c.fillRect(iw, 0, w - iw, h);
      c.font = "600 9px " + MONO;
      for (var i = 0; i < 3; i++) {
        var y = h * 0.28 + i * h * 0.2;
        c.fillStyle = P.muted; c.fillText(names[i], x0, y - 6);
        c.fillStyle = P.border; rr(c, x0, y, bw, 9, 4); c.fill();
        c.fillStyle = i === 0 ? P.box : P.amber; rr(c, x0, y, Math.max(6, bw * s.conf[i]), 9, 4); c.fill();
        c.fillStyle = P.text; c.fillText(s.conf[i].toFixed(2), x0, y + 22);
      }
    },
    read: function (s) { return s.occ > 0.4 ? "evidence hidden → confidence drops" : "Grad-CAM: the model looks at the pest"; }
  };

  /* --- berries: detect and count green vs. ripe blueberries (Bluebie). */
  SCENES.berries = {
    hint: "hover a berry",
    init: function (s) {
      var w = this.w, h = this.h; s.b = []; s.k = 0; s.timer = 0; s.hold = 0; s.fade = 1;
      var clusters = 4 + ((Math.random() * 2) | 0);
      s.stem = []; for (var i = 0; i <= 20; i++) s.stem.push({ x: w * 0.05 + i / 20 * w * 0.9, y: h * 0.32 + Math.sin(i / 20 * 3.4 + 0.5) * h * 0.1 });
      for (var cI = 0; cI < clusters; cI++) {
        var at = s.stem[3 + ((cI / clusters) * 15 | 0)], n = 4 + ((Math.random() * 5) | 0);
        for (var j = 0; j < n; j++) {
          var r = rand(9, 14) * Math.min(w, h) / 260, ripe = Math.random() < 0.6;
          s.b.push({ x: at.x + rand(-0.07, 0.07) * w, y: at.y + 20 + rand(0, 0.32) * h, r: r, ripe: ripe, conf: rand(0.8, 0.98), hue: rand(-0.1, 0.1) });
        }
      }
      s.b.sort(function (a, b) { return a.x - b.x; });
    },
    step: function (s, dt) {
      s.timer += dt;
      if (s.k < s.b.length) { if (s.timer > 0.22) { s.k++; s.timer = 0; } }
      else { s.hold += dt; if (s.hold > 3) { var w = this.w, h = this.h; this.def.init.call(this, s); } }
    },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, ptr = this.ptr, hv = null;
      var bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, P.dark ? "#0d1613" : "#e8f0e2"); bg.addColorStop(1, P.dark ? "#08100d" : "#d7e6cf");
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      c.strokeStyle = P.dark ? "#5a4630" : "#7a5a3a"; c.lineWidth = 3; c.beginPath();
      s.stem.forEach(function (p, i) { if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); }); c.stroke();
      for (var i = 0; i < s.stem.length; i += 3) { var p = s.stem[i]; c.fillStyle = P.greens[i % P.greens.length]; c.beginPath(); c.ellipse(p.x, p.y - 10, 16, 7, -0.5 + (i % 2), 0, 6.283); c.fill(); }
      s.b.forEach(function (b) {
        var g = c.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, 1, b.x, b.y, b.r);
        if (b.ripe) { g.addColorStop(0, "#7f8fd6"); g.addColorStop(1, "#2b2f6b"); } else { g.addColorStop(0, "#d9efa0"); g.addColorStop(1, "#7fae4a"); }
        c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 6.283); c.fill();
        c.strokeStyle = "rgba(0,0,0,.25)"; c.lineWidth = 1; c.beginPath(); c.arc(b.x, b.y - b.r * 0.85, b.r * 0.18, 0, 6.283); c.stroke();
        if (ptr.inside && Math.hypot(ptr.x - b.x, ptr.y - b.y) < b.r) hv = b;
      });
      for (var k = 0; k < s.k; k++) {
        var b = s.b[k], e = b.r + 3, col = b.ripe ? (P.dark ? "#a5b4fc" : "#3730a3") : (P.dark ? "#bef264" : "#4d7c0f");
        c.strokeStyle = col; c.lineWidth = 1.5; c.strokeRect(b.x - e, b.y - e, e * 2, e * 2);
        if (k === s.k - 1 || b === hv) tag(c, (b.ripe ? "ripe " : "green ") + b.conf.toFixed(2), b.x - e, b.y - e, col, P.dark ? "#0b0f0d" : "#fff", 9);
      }
    },
    read: function (s) {
      var r = 0, g = 0; for (var i = 0; i < s.k; i++) s.b[i].ripe ? r++ : g++;
      return "ripe " + r + " · green " + g + (s.k === s.b.length ? " · done" : "");
    }
  };

  /* --- stitch: frames are matched by keypoints and slid into one panorama (image stitching). */
  function terrain(x, h) { return h * (0.55 + 0.12 * Math.sin(x * 0.011) + 0.06 * Math.sin(x * 0.031 + 1.3)); }
  SCENES.stitch = {
    hint: "",
    init: function (s) {
      var w = this.w; s.fw = w * 0.34; s.trees = []; s.cyc = 0;
      for (var i = 0; i < 26; i++) s.trees.push({ x: rand(0, w * 1.05), s: rand(0.7, 1.3) });
    },
    step: function (s, dt) { s.cyc = (s.cyc + dt) % 7; },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, fw = s.fw, fh = h * 0.62, top = h * 0.17, t = s.cyc;
      c.fillStyle = P.dark ? "#0b0f0e" : "#f2f4f1"; c.fillRect(0, 0, w, h);
      var step = fw * 0.62, x0 = (w - (step * 2 + fw)) / 2;
      var spread = t < 2.4 ? 1 : t < 3.8 ? 1 - (t - 2.4) / 1.4 : 0; spread = spread * spread * (3 - 2 * spread);
      var gap = 26 * spread;
      function world(ox, oy, fx) {
        var sky = c.createLinearGradient(0, oy, 0, oy + fh); sky.addColorStop(0, P.dark ? "#1b2b3a" : "#cfe6f5"); sky.addColorStop(1, P.dark ? "#2c3d33" : "#eef5e6");
        c.fillStyle = sky; c.fillRect(ox, oy, fw, fh);
        c.fillStyle = P.dark ? "#244a33" : "#8cc084"; c.beginPath(); c.moveTo(ox, oy + fh);
        for (var x = 0; x <= fw; x += 6) c.lineTo(ox + x, oy + terrain(fx + x, fh));
        c.lineTo(ox + fw, oy + fh); c.fill();
        s.trees.forEach(function (tr) { var lx = tr.x - fx; if (lx < -10 || lx > fw + 10) return; var gy = oy + terrain(tr.x, fh); c.fillStyle = P.greens[(tr.x | 0) % P.greens.length]; c.beginPath(); c.arc(ox + lx, gy - 8 * tr.s, 7 * tr.s, 0, 6.283); c.fill(); });
      }
      var frames = [];
      for (var i = 0; i < 3; i++) {
        var fx = i * step, ox = x0 + fx + (i - 1) * gap, oy = top + (i - 1) * 10 * spread;
        frames.push({ fx: fx, ox: ox, oy: oy });
        c.save(); rr(c, ox, oy, fw, fh, 6); c.clip(); world(ox, oy, fx); c.restore();
        c.strokeStyle = t > 3.8 ? "rgba(0,0,0,0)" : P.border; c.lineWidth = 1.5; rr(c, ox, oy, fw, fh, 6); c.stroke();
      }
      // keypoint matches in the overlaps
      var m = 0;
      if (t > 0.6 && t < 3.8) {
        c.globalAlpha = clamp((t - 0.6) * 2, 0, 1) * (t > 3 ? (3.8 - t) / 0.8 : 1);
        s.trees.forEach(function (tr) {
          for (var i = 0; i < 2; i++) {
            var a = frames[i], b = frames[i + 1], la = tr.x - a.fx, lb = tr.x - b.fx;
            if (la > 0 && la < fw && lb > 0 && lb < fw) {
              var ya = a.oy + terrain(tr.x, fh) - 8 * tr.s, yb = b.oy + terrain(tr.x, fh) - 8 * tr.s;
              c.strokeStyle = P.amber; c.lineWidth = 1; c.beginPath(); c.moveTo(a.ox + la, ya); c.lineTo(b.ox + lb, yb); c.stroke();
              c.fillStyle = P.amber; c.beginPath(); c.arc(a.ox + la, ya, 2.4, 0, 6.283); c.arc(b.ox + lb, yb, 2.4, 0, 6.283); c.fill(); m++;
            }
          }
        });
        c.globalAlpha = 1;
      }
      if (t > 3.8) { c.strokeStyle = P.box; c.lineWidth = 2; c.setLineDash([6, 5]); rr(c, x0 - 4, top - 4, step * 2 + fw + 8, fh + 8, 8); c.stroke(); c.setLineDash([]); }
      s.m = m || s.m || 0; s.phase = t < 2.4 ? "matching keypoints" : t < 3.8 ? "aligning frames" : "panorama stitched";
    },
    read: function (s) { return "3 frames · " + s.phase; }
  };

  /* --- resnet: residual blocks with skip connections; training curves (ResNet exploration). */
  SCENES.resnet = {
    hint: "hover the skips",
    init: function (s) { s.ep = 18; },
    step: function (s, dt) { s.ep = (s.ep + dt * 4) % 60; },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, nb = 5, bw = w * 0.1, gy = h * 0.32, x0 = w * 0.07, sp = (w * 0.86 - bw) / (nb - 1), t = this.t, hov = this.ptr.inside && this.ptr.y < h * 0.55;
      c.fillStyle = P.dark ? "#0b0f0e" : "#f6f7f5"; c.fillRect(0, 0, w, h);
      c.strokeStyle = P.border; c.lineWidth = 2; c.beginPath(); c.moveTo(x0 - 10, gy); c.lineTo(x0 + sp * (nb - 1) + bw + 10, gy); c.stroke();
      for (var i = 0; i < nb; i++) {
        var x = x0 + i * sp;
        if (i < nb - 1) {
          c.strokeStyle = hov ? P.amber : P.box; c.globalAlpha = hov ? 1 : 0.6; c.lineWidth = hov ? 2.2 : 1.5;
          c.beginPath(); c.moveTo(x + bw / 2, gy - 18); c.quadraticCurveTo(x + bw / 2 + sp / 2, gy - h * 0.2, x + sp + bw / 2, gy - 18); c.stroke(); c.globalAlpha = 1;
          var u = (t * 0.7 + i * 0.2) % 1, bx = (1 - u) * (1 - u) * (x + bw / 2) + 2 * u * (1 - u) * (x + bw / 2 + sp / 2) + u * u * (x + sp + bw / 2), by = (1 - u) * (1 - u) * (gy - 18) + 2 * u * (1 - u) * (gy - h * 0.2) + u * u * (gy - 18);
          c.fillStyle = P.amber; c.beginPath(); c.arc(bx, by, 3, 0, 6.283); c.fill();
        }
        c.fillStyle = P.surface; c.strokeStyle = P.box; c.lineWidth = 1.5; rr(c, x, gy - 18, bw, 36, 6); c.fill(); c.stroke();
        c.fillStyle = P.text; c.font = "600 10px " + MONO; c.textAlign = "center"; c.fillText(i === 0 ? "conv" : "block " + i, x + bw / 2, gy + 4); c.textAlign = "left";
      }
      var px = x0 + ((t * 0.35) % 1) * (sp * (nb - 1) + bw); c.fillStyle = P.box; c.beginPath(); c.arc(px, gy, 3.5, 0, 6.283); c.fill();
      // loss curves
      var cx0 = w * 0.07, cy0 = h * 0.58, cw = w * 0.86, ch = h * 0.3, ep = s.ep;
      c.strokeStyle = P.border; c.lineWidth = 1; c.strokeRect(cx0, cy0, cw, ch);
      function curve(f, col, label) {
        c.strokeStyle = col; c.lineWidth = 2; c.beginPath();
        for (var e = 0; e <= ep; e += 0.5) { var yy = cy0 + ch - f(e) * ch; if (e) c.lineTo(cx0 + e / 60 * cw, yy); else c.moveTo(cx0, yy); }
        c.stroke(); c.fillStyle = col; c.font = "600 9px " + MONO; c.textAlign = "right"; c.fillText(label, cx0 + cw - 6, label === "plain" ? cy0 + 12 : cy0 + 24); c.textAlign = "left";
      }
      curve(function (e) { return 0.9 * Math.exp(-e / 30) + 0.12; }, P.muted, "plain");
      curve(function (e) { return 0.9 * Math.exp(-e / 12) + 0.04; }, P.box, "residual");
    },
    read: function (s) { return "epoch " + Math.floor(s.ep) + " · residual loss " + (0.9 * Math.exp(-s.ep / 12) + 0.04).toFixed(2); }
  };

  /* --- site: a YAML edit becomes a page on push (this website). */
  SCENES.site = {
    hint: "",
    init: function (s) { s.cyc = 0; },
    step: function (s, dt) { s.cyc = (s.cyc + dt) % 7; },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, t = s.cyc, lw = w * 0.42;
      c.fillStyle = P.dark ? "#0b0f0e" : "#f3f5f2"; c.fillRect(0, 0, w, h);
      // editor
      c.fillStyle = P.dark ? "#111a17" : "#ffffff"; rr(c, w * 0.04, h * 0.14, lw, h * 0.72, 8); c.fill(); c.strokeStyle = P.border; c.stroke();
      var lines = ["# _data/news.yml", "- date: \"Dec 2026\"", "  text: \"New paper!\"", "- date: \"Nov 2026\"", "  text: \"SpotNeSy\""];
      var typed = Math.floor(clamp(t / 2.2, 0, 1) * 42), k = 0;
      c.font = "500 " + Math.max(9, Math.round(w / 48)) + "px " + MONO;
      lines.forEach(function (ln, i) {
        var y = h * 0.26 + i * h * 0.12, txt = ln;
        if (i >= 1 && i <= 2) { txt = ln.slice(0, clamp(typed - k, 0, ln.length)); k += ln.length; }
        c.fillStyle = i === 0 ? P.muted : (i <= 2 ? P.box : P.text); c.globalAlpha = i <= 2 ? 1 : 0.55;
        c.fillText(txt, w * 0.07, y);
      });
      c.globalAlpha = 1;
      // push arrow
      var px = w * 0.04 + lw + 10, pw = w * 0.08, pushing = t > 2.3 && t < 3.6;
      c.strokeStyle = pushing ? P.amber : P.border; c.lineWidth = 2; c.beginPath(); c.moveTo(px, h / 2); c.lineTo(px + pw, h / 2); c.lineTo(px + pw - 6, h / 2 - 5); c.moveTo(px + pw, h / 2); c.lineTo(px + pw - 6, h / 2 + 5); c.stroke();
      c.fillStyle = pushing ? P.amber : P.muted; c.font = "600 9px " + MONO; c.textAlign = "center"; c.fillText("git push", px + pw / 2, h / 2 - 10); c.textAlign = "left";
      // browser
      var bx = px + pw + 10, bw = w - bx - w * 0.04, by = h * 0.14, bh = h * 0.72;
      c.fillStyle = P.dark ? "#111a17" : "#ffffff"; rr(c, bx, by, bw, bh, 8); c.fill(); c.strokeStyle = P.border; c.stroke();
      c.fillStyle = P.border; c.fillRect(bx, by + 18, bw, 1);
      [P.rose, P.amber, P.box].forEach(function (col, i) { c.fillStyle = col; c.beginPath(); c.arc(bx + 10 + i * 9, by + 9, 3, 0, 6.283); c.fill(); });
      var slide = clamp((t - 3.6) / 0.6, 0, 1);
      for (var i = 0; i < 3; i++) {
        var yy = by + 30 + (i + (i === 0 ? 0 : slide)) * bh * 0.22 - (i === 0 ? (1 - slide) * 12 : 0);
        c.globalAlpha = i === 0 ? slide : 0.7;
        c.fillStyle = i === 0 ? P.box : P.muted; c.fillRect(bx + 12, yy, 34, 6);
        c.fillStyle = i === 0 ? P.text : P.border; c.fillRect(bx + 54, yy, bw * 0.55, 6);
      }
      c.globalAlpha = 1;
    },
    read: function (s) { return s.cyc < 2.3 ? "editing _data/news.yml" : s.cyc < 3.6 ? "pushing to GitHub" : "live in about a minute"; }
  };

  /* --- docs: a credit report is read field by field (Dharapat). */
  SCENES.docs = {
    hint: "",
    init: function (s) { s.cyc = 0; },
    step: function (s, dt) { s.cyc = (s.cyc + dt) % 6.5; },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, t = s.cyc, dx = w * 0.08, dw = w * 0.36, dy = h * 0.1, dh = h * 0.8, rows = 7;
      c.fillStyle = P.dark ? "#0b0f0e" : "#f3f4f6"; c.fillRect(0, 0, w, h);
      c.fillStyle = P.dark ? "#161d1b" : "#ffffff"; rr(c, dx, dy, dw, dh, 6); c.fill(); c.strokeStyle = P.border; c.stroke();
      c.fillStyle = P.muted; c.fillRect(dx + 12, dy + 12, dw * 0.5, 7);
      var scan = clamp(t / 3.2, 0, 1), sy = dy + 26 + scan * (dh - 36);
      var keys = ["borrower", "facility", "limit", "outstanding", "overdue", "class", "history"];
      for (var i = 0; i < rows; i++) {
        var y = dy + 34 + i * (dh - 44) / rows;
        c.fillStyle = P.border; c.fillRect(dx + 12, y, dw * 0.3, 5); c.fillRect(dx + 12 + dw * 0.36, y, dw * 0.46, 5);
        var done = y < sy;
        if (done) {
          c.strokeStyle = P.box; c.lineWidth = 1; c.strokeRect(dx + 8, y - 4, dw - 16, 13);
          var tx = dx + dw + 24, ty = h * 0.12 + i * h * 0.105, a = clamp((sy - y) / 30, 0, 1);
          c.globalAlpha = a; tag(c, keys[i], tx + (1 - a) * -20, ty + 12, P.box, P.boxInk, 10); c.globalAlpha = 1;
        }
      }
      c.fillStyle = P.dark ? "rgba(124,224,191,.18)" : "rgba(11,101,80,.12)"; c.fillRect(dx, sy - 8, dw, 16);
      c.strokeStyle = P.box; c.beginPath(); c.moveTo(dx, sy); c.lineTo(dx + dw, sy); c.stroke();
      if (t > 3.4) { // auditable summary
        var gx = w * 0.82, gy = h * 0.62, r = Math.min(w, h) * 0.16, v = clamp((t - 3.4) / 1, 0, 1) * 0.72;
        c.lineWidth = 8; c.strokeStyle = P.border; c.beginPath(); c.arc(gx, gy, r, Math.PI, 2 * Math.PI); c.stroke();
        c.strokeStyle = P.box; c.beginPath(); c.arc(gx, gy, r, Math.PI, Math.PI + Math.PI * v); c.stroke();
        c.fillStyle = P.text; c.font = "700 " + Math.round(r * 0.45) + "px " + MONO; c.textAlign = "center"; c.fillText("audited", gx, gy - 2); c.textAlign = "left"; c.lineWidth = 1;
      }
    },
    read: function (s) { return s.cyc < 3.4 ? "reading CIB report…" : "7 fields extracted · trail saved"; }
  };

  /* --- shelf: POSM on an outlet shelf is checked from a photo (Biponon.ai). */
  SCENES.shelf = {
    hint: "",
    init: function (s) {
      s.items = []; s.cyc = 0;
      for (var r = 0; r < 3; r++) for (var i = 0; i < 9; i++) s.items.push({ r: r, i: i, col: pick(["#ef4444", "#f59e0b", "#3b82f6", "#10b981", "#8b5cf6", "#ec4899"]), hgt: rand(0.55, 0.9) });
      s.posm = [{ x: 0.08, y: 0.06, ok: true }, { x: 0.42, y: 0.06, ok: true }, { x: 0.74, y: 0.06, ok: false }];
    },
    step: function (s, dt) { s.cyc = (s.cyc + dt) % 6; },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, t = s.cyc, sx = w * 0.06, sw = w * 0.66, sy = h * 0.32, sh = h * 0.6;
      c.fillStyle = P.dark ? "#14110d" : "#f5efe6"; c.fillRect(0, 0, w, h);
      s.posm.forEach(function (p) {
        var px = sx + p.x * sw, py = h * 0.06, pw = sw * 0.22, ph = h * 0.2;
        if (p.ok) { c.fillStyle = P.dark ? "#1e3a8a" : "#2563eb"; rr(c, px, py, pw, ph, 4); c.fill(); c.fillStyle = "#fff"; c.fillRect(px + 8, py + 10, pw * 0.5, 5); c.fillRect(px + 8, py + 20, pw * 0.3, 4); }
        else { c.strokeStyle = P.muted; c.setLineDash([4, 4]); rr(c, px, py, pw, ph, 4); c.stroke(); c.setLineDash([]); }
      });
      for (var r = 0; r < 3; r++) { c.fillStyle = P.dark ? "#3a2f22" : "#c9b28f"; c.fillRect(sx, sy + (r + 1) * sh / 3 - 4, sw, 5); }
      s.items.forEach(function (it) {
        var iw = sw / 9, x = sx + it.i * iw + 3, y = sy + (it.r + 1) * sh / 3 - 4, ih = sh / 3 * it.hgt;
        c.fillStyle = it.col; c.globalAlpha = P.dark ? 0.75 : 0.85; rr(c, x, y - ih, iw - 6, ih, 3); c.fill(); c.globalAlpha = 1;
      });
      var k = Math.floor(clamp(t / 0.8, 0, 3));
      for (var i = 0; i < k; i++) {
        var p = s.posm[i], px = sx + p.x * sw - 3, py = h * 0.06 - 3, pw = sw * 0.22 + 6, ph = h * 0.2 + 6, col = p.ok ? P.box : P.rose;
        c.strokeStyle = col; c.lineWidth = 2; c.strokeRect(px, py, pw, ph); tag(c, p.ok ? "POSM ok" : "missing", px, py + ph + 14, col, P.boxInk, 9);
      }
      // geo check-in
      var mx = w * 0.86, my = h * 0.5, mr = Math.min(w, h) * 0.17;
      c.fillStyle = P.dark ? "#14201b" : "#e6efe9"; c.beginPath(); c.arc(mx, my, mr, 0, 6.283); c.fill();
      c.strokeStyle = P.border; c.lineWidth = 1; for (var g = -2; g <= 2; g++) { c.beginPath(); c.moveTo(mx - mr, my + g * mr / 3); c.lineTo(mx + mr, my + g * mr / 3); c.stroke(); }
      var ok = t > 2.6; c.fillStyle = ok ? P.box : P.amber; c.beginPath(); c.arc(mx, my - 6, 7, Math.PI, 0); c.lineTo(mx, my + 8); c.closePath(); c.fill();
      if (ok) { c.strokeStyle = P.box; c.globalAlpha = 0.4; c.beginPath(); c.arc(mx, my, mr * 0.5 + Math.sin(this.t * 3) * 3, 0, 6.283); c.stroke(); c.globalAlpha = 1; }
    },
    read: function (s) { return "outlet visit · POSM " + Math.min(2, Math.floor(s.cyc / 0.8)) + "/3" + (s.cyc > 2.6 ? " · geo-verified" : ""); }
  };

  /* --- claims: incentive claims pass maker-checker with evidence (Bitoron.ai). */
  SCENES.claims = {
    hint: "",
    init: function (s) { s.rows = []; s.n = 0; s.ok = 0; s.flag = 0; s.timer = 0; for (var i = 0; i < 6; i++) this.def.add(s, i); },
    add: function (s, i) { s.n++; s.rows.push({ id: 2400 + s.n, y: i, amt: (Math.random() * 900 + 100) | 0, bad: Math.random() < 0.18, st: 0 }); },
    step: function (s, dt) {
      s.timer += dt;
      if (s.timer > 0.55) {
        s.timer = 0;
        var r = s.rows.filter(function (r) { return r.st < 2; })[0];
        if (r) { r.st++; if (r.st === 2) { r.bad ? s.flag++ : s.ok++; } }
        if (s.rows[0].st === 2 && s.rows.filter(function (r) { return r.st === 2; }).length > 3) { s.rows.shift(); this.def.add(s, 0); s.rows.forEach(function (r, i) { r.y = i; }); }
      }
      s.rows.forEach(function (r, i) { r.yy = r.yy == null ? i : lerp(r.yy, i, 0.15); });
    },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, rh = h * 0.13, x0 = w * 0.05, rw = w * 0.9;
      c.fillStyle = P.dark ? "#0b0f0e" : "#f4f6f5"; c.fillRect(0, 0, w, h);
      c.fillStyle = P.muted; c.font = "600 9px " + MONO;
      c.fillText("claim", x0 + 8, h * 0.1); c.fillText("evidence", x0 + rw * 0.36, h * 0.1); c.fillText("maker", x0 + rw * 0.64, h * 0.1); c.fillText("checker", x0 + rw * 0.8, h * 0.1);
      s.rows.forEach(function (r) {
        var y = h * 0.14 + (r.yy || 0) * rh * 1.08;
        c.fillStyle = P.dark ? "#141b18" : "#ffffff"; rr(c, x0, y, rw, rh, 6); c.fill(); c.strokeStyle = P.border; c.stroke();
        c.fillStyle = P.text; c.font = "600 " + Math.max(9, Math.round(rh * 0.3)) + "px " + MONO; c.textBaseline = "middle";
        c.fillText("#" + r.id + "  ৳" + r.amt, x0 + 8, y + rh / 2);
        // evidence glyphs, drawn: photo, location pin, timestamp (a faded pin marks missing evidence)
        for (var g = 0; g < 3; g++) {
          var ex = x0 + rw * 0.36 + g * rh * 0.95 + rh * 0.3, ey = y + rh / 2, er = rh * 0.22;
          c.globalAlpha = r.bad && g === 1 ? 0.25 : 0.85; c.strokeStyle = P.text; c.lineWidth = 1.4;
          if (g === 0) { rr(c, ex - er, ey - er * 0.75, er * 2, er * 1.5, 2); c.stroke(); c.beginPath(); c.arc(ex, ey, er * 0.45, 0, 6.283); c.stroke(); }
          else if (g === 1) { c.beginPath(); c.arc(ex, ey - er * 0.3, er * 0.6, Math.PI * 0.85, Math.PI * 2.15); c.lineTo(ex, ey + er); c.closePath(); c.stroke(); }
          else { c.beginPath(); c.arc(ex, ey, er * 0.85, 0, 6.283); c.moveTo(ex, ey); c.lineTo(ex, ey - er * 0.55); c.moveTo(ex, ey); c.lineTo(ex + er * 0.45, ey); c.stroke(); }
        }
        c.globalAlpha = 1;
        if (r.st >= 1) tag(c, "ok", x0 + rw * 0.64, y + rh / 2 + 7, P.box, P.boxInk, 10);
        if (r.st >= 2) tag(c, r.bad ? "flag" : "paid", x0 + rw * 0.8, y + rh / 2 + 7, r.bad ? P.rose : P.box, P.boxInk, 10);
        c.textBaseline = "alphabetic";
      });
    },
    read: function (s) { return "approved " + s.ok + " · flagged " + s.flag + " · every taka traceable"; }
  };

  /* --- dash: territory targets vs. achievement, refreshed hourly (Infinity Retail). */
  SCENES.dash = {
    hint: "",
    init: function (s) {
      s.hour = 13; s.timer = 0; s.ter = []; for (var i = 0; i < 6; i++) s.ter.push({ tgt: rand(0.7, 0.95), ach: rand(0.45, 0.85), v: 0 });
      s.line = [rand(0.3, 0.45)]; for (var k = 0; k < 4; k++) s.line.push(clamp(s.line[k] + rand(-0.04, 0.12), 0.1, 0.95));
    },
    step: function (s, dt) {
      s.timer += dt;
      if (s.timer > 1.4) {
        s.timer = 0; s.hour = s.hour >= 20 ? 9 : s.hour + 1;
        if (s.hour === 9) { s.ter.forEach(function (t) { t.ach = rand(0.25, 0.45); }); s.line = [rand(0.3, 0.5)]; }
        else { s.ter.forEach(function (t) { t.ach = clamp(t.ach + rand(0.01, 0.07), 0, 1.05); }); s.line.push(clamp(s.line[s.line.length - 1] + rand(-0.05, 0.12), 0.1, 0.95)); }
      }
      s.ter.forEach(function (t) { t.v = lerp(t.v, t.ach, 0.08); });
    },
    draw: function (c, s, P) {
      var w = this.w, h = this.h, bx = w * 0.06, bw = w * 0.5, by = h * 0.2, bh = h * 0.66;
      c.fillStyle = P.dark ? "#0b0f0e" : "#f5f7f6"; c.fillRect(0, 0, w, h);
      c.fillStyle = P.muted; c.font = "600 9px " + MONO; c.fillText("territory: target vs. achieved", bx, h * 0.13);
      var sl = bw / s.ter.length;
      s.ter.forEach(function (t, i) {
        var x = bx + i * sl + sl * 0.2, cw = sl * 0.6;
        c.fillStyle = P.border; rr(c, x, by + bh * (1 - t.tgt), cw, bh * t.tgt, 3); c.fill();
        c.fillStyle = t.v >= t.tgt ? P.box : P.amber; rr(c, x + cw * 0.18, by + bh * (1 - Math.min(t.v, 1)), cw * 0.64, bh * Math.min(t.v, 1), 3); c.fill();
      });
      var lx = w * 0.62, lw = w * 0.32, ly = by, lh = bh * 0.55;
      c.fillStyle = P.muted; c.fillText("hourly sales", lx, h * 0.13);
      c.strokeStyle = P.border; c.strokeRect(lx, ly, lw, lh);
      c.strokeStyle = P.box; c.lineWidth = 2; c.beginPath();
      s.line.forEach(function (v, i) { var x = lx + i / 11 * lw, y = ly + lh - v * lh; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); c.lineWidth = 1;
      var hit = s.ter.filter(function (t) { return t.v >= t.tgt; }).length;
      c.fillStyle = P.text; c.font = "700 " + Math.round(h * 0.12) + "px " + MONO; c.fillText(pad(s.hour, 2) + ":00", lx, ly + lh + h * 0.17);
      c.fillStyle = P.muted; c.font = "600 9px " + MONO; c.fillText(hit + "/6 territories on target", lx, ly + lh + h * 0.26);
    },
    read: function (s) { return "refreshed " + pad(s.hour, 2) + ":00 · hourly"; }
  };

  /* ===================================================== Research page wiring */
  function research() {
    // Lab benches: tabs + card hover/focus switch the stage
    document.querySelectorAll("[data-lab]").forEach(function (lab) {
      var stage = lab.querySelector("[data-vignette]"), tabs = lab.querySelectorAll("[data-scene]");
      var note = lab.querySelector("[data-lab-note]"), open = lab.querySelector("[data-lab-open]"), title = lab.querySelector("[data-lab-title]");
      var section = lab.closest("section");
      function activate(btn, quiet) {
        if (!btn || btn.getAttribute("aria-selected") === "true") return;
        tabs.forEach(function (t) { t.setAttribute("aria-selected", t === btn ? "true" : "false"); });
        if (stage && stage.vignette) {
          stage.classList.add("is-swapping");
          setTimeout(function () { stage.vignette.set(btn.getAttribute("data-scene")); stage.classList.remove("is-swapping"); }, quiet ? 0 : 160);
        }
        if (title) title.textContent = btn.getAttribute("data-title") || "";
        if (note) note.textContent = btn.getAttribute("data-note") || "";
        if (open) {
          var href = btn.getAttribute("data-href");
          if (href) { open.href = href; open.hidden = false; } else open.hidden = true;
        }
      }
      tabs.forEach(function (t) {
        t.addEventListener("click", function () { activate(t); });
        t.addEventListener("keydown", function (e) {
          if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
          var arr = Array.prototype.slice.call(tabs), i = arr.indexOf(t) + (e.key === "ArrowRight" ? 1 : -1);
          var n = arr[(i + arr.length) % arr.length]; n.focus(); activate(n); e.preventDefault();
        });
      });
      if (section) section.querySelectorAll(".card[data-scene-for]").forEach(function (card) {
        var go = function () { activate(lab.querySelector('[data-scene][data-name="' + card.getAttribute("data-scene-for") + '"]')); };
        card.addEventListener("pointerenter", go); card.addEventListener("focusin", go);
      });
    });

    // Morph into the project page: name the clicked project's title + live sketch
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      var ex = a.closest("[data-exhibit]");
      if (!ex || a.host !== location.host) return;
      var stage = ex.querySelector(".lab-stage"), title = ex.querySelector(".exhibit-title");
      if (stage) stage.style.viewTransitionName = "project-sketch";
      if (title) title.style.viewTransitionName = "project-title";
    });
    window.addEventListener("pageshow", function () {
      document.querySelectorAll("[style*='view-transition-name']").forEach(function (el) { el.style.viewTransitionName = ""; });
    });

    // Sticky theme bar: highlight the section in view
    var bar = document.querySelector("[data-themebar]");
    if (bar && "IntersectionObserver" in window) {
      var links = bar.querySelectorAll("a[href^='#']"), map = {};
      links.forEach(function (l) { map[l.getAttribute("href").slice(1)] = l; });
      var spy = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          links.forEach(function (l) { l.removeAttribute("aria-current"); });
          var l = map[e.target.id]; if (l) { l.setAttribute("aria-current", "true"); if (l.scrollIntoView && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = l.offsetLeft - 16; }
        });
      }, { rootMargin: "-45% 0px -50% 0px" });
      Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) spy.observe(el); });
    }
  }

  function start() { boot(); research(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
