/*
 * Hero "tracking demo": a top-down nursery bed scrolls past a scan line.
 * Each plant that crosses it gets a detection box, a persistent track ID and a
 * confidence score, and the counter ticks up — a playful nod to KBTrack.
 *
 * Extras:
 *   - follows the site theme: sunlit field by day, fireflies by night
 *   - click a plant to tag it yourself (amber box)
 *   - pause / speed controls in the HUD
 *   - light snow in December (or with ?snow in the URL)
 *   - the Konami code makes every plant bloom (listens for the "konami" event from main.js)
 * Pauses when off-screen or when the tab is hidden. Reduced motion: static frame, opt-in play.
 */
(function () {
  var canvas = document.querySelector(".hero .field");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var root = document.documentElement;
  var hud = document.querySelector(".hud");
  var hudCount = document.querySelector("[data-hud-count]");
  var toggleBtn = document.querySelector("[data-field-toggle]");
  var speedBtn = document.querySelector("[data-field-speed]");
  var hint = document.querySelector(".field-hint");
  var mqReduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  var mqDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
  var reduce = !!(mqReduce && mqReduce.matches);

  var W = 0, H = 0, DPR = 1;
  var rows = [];
  var nextId = 1, counted = 0;
  var BASE_SPEED = 26, speedMul = 1;   // px per second
  var ROW_GAP = 74, PLANT_GAP = 62;
  var scanX = 0;
  var running = false, visible = true, userPaused = reduce, last = 0, t = 0;
  var bloomMode = false;
  var flies = [], flakes = [], petals = [], clouds = [];
  var now = new Date();
  var snowing = now.getMonth() === 11 || /[?&]snow\b/.test(location.search);

  var BLOOMS = ["#f472b6", "#fb7185", "#f9a8d4", "#fda4af", "#ec4899"]; // azaleas
  var THEMES = {
    night: {
      bg: "#0a1411", soil: "rgba(120, 90, 60, 0.10)", grid: "rgba(124, 224, 191, 0.07)",
      pot: "rgba(0,0,0,0.35)", greens: ["#1f6b45", "#25804f", "#2e8f57", "#1b5e3d", "#357f4a"],
      box: "#7ce0bf", label: "rgba(124, 224, 191, 0.92)", labelInk: "#06231a",
      scan: "124,224,191", scanAlpha: 0.55, flakes: "rgba(235, 245, 255, 0.9)"
    },
    day: {
      bg: "#e7e1c9", soil: "rgba(150, 105, 60, 0.13)", grid: "rgba(15, 123, 95, 0.10)",
      pot: "rgba(70, 50, 25, 0.22)", greens: ["#3f9b4f", "#4caf5a", "#2f8a46", "#5bbf62", "#3a8f3f"],
      box: "#0b6550", label: "rgba(11, 101, 80, 0.92)", labelInk: "#ffffff",
      scan: "11,101,80", scanAlpha: 0.5, flakes: "rgba(255, 255, 255, 0.95)"
    }
  };
  var theme = THEMES.night;

  function isDark() {
    var set = root.getAttribute("data-theme");
    if (set) return set === "dark";
    return !!(mqDark && mqDark.matches);
  }

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
  function pad(n) { return String(n).padStart(4, "0"); }

  function makeBlooms(r, chance) {
    var blooms = [];
    if (Math.random() < chance) {
      var m = 4 + ((Math.random() * 6) | 0);
      for (var j = 0; j < m; j++) {
        var b = rand(0, Math.PI * 2), e = rand(0.2, 0.8) * r;
        blooms.push({ dx: Math.cos(b) * e, dy: Math.sin(b) * e, r: rand(1.6, 2.8), c: pick(BLOOMS) });
      }
    }
    return blooms;
  }

  function makePlant(x, y) {
    var r = rand(15, 23);
    var blobs = [];
    var n = 6 + ((Math.random() * 3) | 0);
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 + rand(-0.3, 0.3);
      var d = rand(0.25, 0.55) * r;
      blobs.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, r: rand(0.45, 0.7) * r, g: (Math.random() * 5) | 0 });
    }
    return { x: x, y: y + rand(-6, 6), r: r, blobs: blobs, blooms: makeBlooms(r, bloomMode ? 1 : 0.45),
             id: 0, conf: 0, seen: -1, manual: false };
  }

  function layout() {
    var rect = canvas.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    scanX = W < 760 ? W * 0.72 : W * 0.6;
    rows = [];
    for (var y = 40; y < H + ROW_GAP; y += ROW_GAP) {
      var row = { y: y, plants: [] };
      for (var x = -PLANT_GAP; x < W + PLANT_GAP * 2; x += PLANT_GAP) row.plants.push(makePlant(x + rand(-8, 8), y));
      rows.push(row);
    }
    flies = [];
    for (var f = 0; f < Math.round(W / 55); f++) {
      flies.push({ x: rand(0, W), y: rand(0, H), p: rand(0, 6.28), s: rand(0.4, 1.1), a: rand(0, 6.28) });
    }
    flakes = [];
    if (snowing) for (var k = 0; k < Math.round(W / 16); k++) flakes.push({ x: rand(0, W), y: rand(0, H), r: rand(0.8, 2.4), v: rand(14, 34), p: rand(0, 6.28) });
    clouds = [];
    for (var c = 0; c < 3; c++) clouds.push({ x: rand(0, W), y: rand(0, H), r: rand(160, 280), v: rand(6, 12) });
  }

  /* ---------- drawing ---------- */
  function drawBed() {
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < rows.length; i++) {
      ctx.fillStyle = theme.soil;
      ctx.fillRect(0, rows[i].y - 30, W, 60);
    }
    ctx.fillStyle = theme.grid;
    var off = (t * BASE_SPEED * speedMul) % 24;
    for (var gx = -off; gx < W; gx += 24) {
      for (var gy = 12; gy < H; gy += 24) ctx.fillRect(gx, gy, 1.2, 1.2);
    }
  }

  function drawPlant(p) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 0.95, 0, Math.PI * 2);
    ctx.fillStyle = theme.pot;
    ctx.fill();
    for (var i = 0; i < p.blobs.length; i++) {
      var b = p.blobs[i];
      ctx.beginPath();
      ctx.arc(p.x + b.dx, p.y + b.dy, b.r, 0, Math.PI * 2);
      ctx.fillStyle = theme.greens[b.g];
      ctx.fill();
    }
    for (var j = 0; j < p.blooms.length; j++) {
      var f = p.blooms[j];
      ctx.beginPath();
      ctx.arc(p.x + f.dx, p.y + f.dy, f.r, 0, Math.PI * 2);
      ctx.fillStyle = f.c;
      ctx.fill();
    }
  }

  function drawClouds() {
    // soft cloud shadows drifting over the field (daytime only)
    for (var i = 0; i < clouds.length; i++) {
      var c = clouds[i];
      var g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
      g.addColorStop(0, "rgba(40, 60, 40, 0.10)");
      g.addColorStop(1, "rgba(40, 60, 40, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
    }
  }

  function drawFlies() {
    for (var i = 0; i < flies.length; i++) {
      var f = flies[i];
      var glow = 0.35 + 0.65 * Math.max(0, Math.sin(t * f.s * 2 + f.p));
      ctx.globalAlpha = glow * 0.22;
      ctx.fillStyle = "#e9ff8a";
      ctx.beginPath(); ctx.arc(f.x, f.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = glow;
      ctx.beginPath(); ctx.arc(f.x, f.y, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFlakes() {
    ctx.fillStyle = theme.flakes;
    ctx.strokeStyle = "rgba(60, 80, 70, 0.28)"; ctx.lineWidth = 0.8;
    var outline = theme === THEMES.day;
    for (var i = 0; i < flakes.length; i++) {
      var s = flakes[i];
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r + (outline ? 0.4 : 0), 0, Math.PI * 2); ctx.fill();
      if (outline) ctx.stroke();
    }
  }

  function drawPetals() {
    for (var i = 0; i < petals.length; i++) {
      var q = petals[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, q.life));
      ctx.fillStyle = q.c;
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
      ctx.beginPath(); ctx.ellipse(0, 0, 3.4, 1.9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawBox(p, age) {
    var life = p.manual ? 12 : 7;
    var fade = Math.max(0, 1 - age / life);
    if (fade <= 0) return;
    var pop = Math.min(1, age * 4);
    var s = p.r + 7 + (1 - pop) * 8;
    var x = p.x - s, y = p.y - s, w = s * 2, k = Math.min(9, s * 0.45);
    var col = p.manual ? "#f59e0b" : theme.box;
    ctx.globalAlpha = fade;
    ctx.strokeStyle = col;
    ctx.lineWidth = p.manual ? 2 : 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y + k); ctx.lineTo(x, y); ctx.lineTo(x + k, y);
    ctx.moveTo(x + w - k, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + k);
    ctx.moveTo(x + w, y + w - k); ctx.lineTo(x + w, y + w); ctx.lineTo(x + w - k, y + w);
    ctx.moveTo(x + k, y + w); ctx.lineTo(x, y + w); ctx.lineTo(x, y + w - k);
    ctx.stroke();
    var label = "#" + pad(p.id) + " " + (p.manual ? "you" : p.conf.toFixed(2));
    ctx.font = "500 10px 'JetBrains Mono', ui-monospace, monospace";
    var tw = ctx.measureText(label).width + 8;
    ctx.fillStyle = p.manual ? "rgba(245, 158, 11, 0.95)" : theme.label;
    ctx.fillRect(x, y - 15, tw, 14);
    ctx.fillStyle = p.manual ? "#2a1700" : theme.labelInk;
    ctx.fillText(label, x + 4, y - 4.5);
    ctx.globalAlpha = 1;
  }

  function drawScan() {
    var g = ctx.createLinearGradient(scanX - 60, 0, scanX + 2, 0);
    g.addColorStop(0, "rgba(" + theme.scan + ",0)");
    g.addColorStop(1, "rgba(" + theme.scan + ",0.10)");
    ctx.fillStyle = g;
    ctx.fillRect(scanX - 60, 0, 62, H);
    ctx.fillStyle = "rgba(" + theme.scan + "," + theme.scanAlpha + ")";
    ctx.fillRect(scanX, 0, 1.5, H);
  }

  /* ---------- simulation ---------- */
  function tag(p, manual) {
    p.id = nextId++; p.conf = rand(0.86, 0.99); p.seen = t; p.manual = manual;
    counted++;
    if (hudCount) hudCount.textContent = pad(counted);
  }

  function step(dt) {
    var dx = BASE_SPEED * speedMul * dt;
    for (var i = 0; i < rows.length; i++) {
      var ps = rows[i].plants;
      for (var j = 0; j < ps.length; j++) {
        var p = ps[j];
        var before = p.x;
        p.x -= dx;
        if (!p.id && before >= scanX && p.x < scanX) tag(p, false);
      }
      if (ps.length && ps[0].x < -PLANT_GAP) {
        var lastP = ps[ps.length - 1];
        ps.shift();
        ps.push(makePlant(lastP.x + PLANT_GAP + rand(-8, 8), rows[i].y));
      }
    }
    var dark = theme === THEMES.night;
    if (dark) {
      for (var f = 0; f < flies.length; f++) {
        var fl = flies[f];
        fl.a += rand(-1.5, 1.5) * dt;
        fl.x += (Math.cos(fl.a) * 12 - BASE_SPEED * speedMul * 0.3) * dt;
        fl.y += Math.sin(fl.a) * 10 * dt;
        if (fl.x < -10) fl.x = W + 10; if (fl.x > W + 10) fl.x = -10;
        if (fl.y < -10) fl.y = H + 10; if (fl.y > H + 10) fl.y = -10;
      }
    } else {
      for (var c = 0; c < clouds.length; c++) {
        var cl = clouds[c];
        cl.x -= cl.v * dt;
        if (cl.x < -cl.r) { cl.x = W + cl.r; cl.y = rand(0, H); }
      }
    }
    for (var s = 0; s < flakes.length; s++) {
      var fk = flakes[s];
      fk.y += fk.v * dt;
      fk.x += Math.sin(t * 0.8 + fk.p) * 8 * dt;
      if (fk.y > H + 4) { fk.y = -4; fk.x = rand(0, W); }
    }
    for (var q = petals.length - 1; q >= 0; q--) {
      var pt = petals[q];
      pt.vy += 30 * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.rot += pt.vr * dt; pt.life -= dt * 0.45;
      if (pt.life <= 0) petals.splice(q, 1);
    }
  }

  function render() {
    drawBed();
    if (theme === THEMES.day) drawClouds();
    for (var i = 0; i < rows.length; i++) {
      var ps = rows[i].plants;
      for (var j = 0; j < ps.length; j++) drawPlant(ps[j]);
    }
    drawScan();
    if (theme === THEMES.night) drawFlies();
    for (var a = 0; a < rows.length; a++) {
      var qs = rows[a].plants;
      for (var b = 0; b < qs.length; b++) if (qs[b].id) drawBox(qs[b], t - qs[b].seen);
    }
    drawPetals();
    drawFlakes();
  }

  function frame(ts) {
    if (!running) return;
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
    last = ts; t += dt;
    step(dt);
    render();
    requestAnimationFrame(frame);
  }

  function start() {
    if (running || userPaused || !visible || document.hidden) return;
    running = true; last = 0;
    requestAnimationFrame(frame);
  }
  function stop() { running = false; }
  function redrawIfIdle() { if (!running) render(); }

  /* ---------- theme ---------- */
  function applyTheme() {
    theme = isDark() ? THEMES.night : THEMES.day;
    redrawIfIdle();
  }
  new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  if (mqDark && mqDark.addEventListener) mqDark.addEventListener("change", applyTheme);

  /* ---------- controls ---------- */
  function syncControls() {
    if (hud) hud.classList.toggle("is-paused", userPaused);
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-pressed", String(userPaused));
      toggleBtn.setAttribute("aria-label", userPaused ? "Play the tracking demo" : "Pause the tracking demo");
      toggleBtn.classList.toggle("is-paused", userPaused);
    }
    if (speedBtn) {
      speedBtn.textContent = speedMul + "×";
      speedBtn.setAttribute("aria-label", "Demo speed " + speedMul + "×. Click to change.");
    }
  }
  if (toggleBtn) toggleBtn.addEventListener("click", function () {
    userPaused = !userPaused;
    userPaused ? stop() : start();
    syncControls();
  });
  if (speedBtn) speedBtn.addEventListener("click", function () {
    speedMul = speedMul === 1 ? 2 : speedMul === 2 ? 4 : 1;
    syncControls();
  });

  // Click a plant to tag it yourself.
  canvas.addEventListener("click", function (e) {
    var rect = canvas.getBoundingClientRect();
    var mx = e.clientX - rect.left, my = e.clientY - rect.top;
    var best = null, bestD = Infinity;
    for (var i = 0; i < rows.length; i++) {
      var ps = rows[i].plants;
      for (var j = 0; j < ps.length; j++) {
        var p = ps[j], d = Math.hypot(p.x - mx, p.y - my);
        if (d < p.r + 8 && d < bestD) { best = p; bestD = d; }
      }
    }
    if (!best) return;
    if (best.id) { best.seen = t; best.manual = true; }   // re-confirm an existing track
    else tag(best, true);
    if (hint) hint.classList.add("is-done");
    redrawIfIdle();
  });

  // Konami code (dispatched by main.js): everything blooms.
  document.addEventListener("konami", function () {
    bloomMode = !bloomMode;
    for (var i = 0; i < rows.length; i++) {
      var ps = rows[i].plants;
      for (var j = 0; j < ps.length; j++) {
        var p = ps[j];
        if (bloomMode) {
          p.blooms = p.blooms.concat(makeBlooms(p.r, 1), makeBlooms(p.r, 1));
          for (var k = 0; k < 4; k++) {
            petals.push({ x: p.x, y: p.y, vx: rand(-60, 60), vy: rand(-90, -20), rot: rand(0, 6.28), vr: rand(-6, 6), life: rand(1.2, 2.2), c: pick(BLOOMS) });
          }
        } else {
          p.blooms = makeBlooms(p.r, 0.45);
        }
      }
    }
    if (hud) hud.classList.toggle("is-blooming", bloomMode);
    if (!running) { for (var s = 0; s < 6; s++) { t += 0.05; step(0.05); } render(); }
  });

  /* ---------- boot ---------- */
  theme = isDark() ? THEMES.night : THEMES.day;
  layout();
  for (var w = 0; w < (reduce ? 140 : 120); w++) { t += 0.05; step(0.05); }
  petals = [];
  if (reduce) t += 0.5;
  render();
  syncControls();
  start();

  var resizeTimer, lastW = W, lastH = H;
  function relayout() {
    var r = canvas.getBoundingClientRect();
    if (Math.abs(r.width - lastW) < 1 && Math.abs(r.height - lastH) < 1) return;
    lastW = r.width; lastH = r.height;
    layout(); for (var q = 0; q < 60; q++) { t += 0.05; step(0.05); } petals = []; render();
  }
  function queueRelayout() { clearTimeout(resizeTimer); resizeTimer = setTimeout(relayout, 150); }
  if ("ResizeObserver" in window) new ResizeObserver(queueRelayout).observe(canvas);
  else window.addEventListener("resize", queueRelayout);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      visible ? start() : stop();
    }).observe(canvas);
  }
  document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
})();
