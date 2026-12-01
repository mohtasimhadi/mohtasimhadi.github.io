/*
 * Hero "tracking demo": a top-down nursery bed scrolls past a scan line.
 * Each plant that crosses it gets a detection box, a persistent track ID and a
 * confidence score, and the counter ticks up — a playful nod to KBTrack.
 * Pauses when off-screen or when the tab is hidden; static frame for reduced motion.
 */
(function () {
  var canvas = document.querySelector(".hero .field");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var hudCount = document.querySelector("[data-hud-count]");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var W = 0, H = 0, DPR = 1;
  var rows = [];
  var nextId = 1, counted = 0;
  var SPEED = 26;            // px per second
  var ROW_GAP = 74, PLANT_GAP = 62;
  var scanX = 0;
  var running = false, visible = true, last = 0, t = 0;

  var GREENS = ["#1f6b45", "#25804f", "#2e8f57", "#1b5e3d", "#357f4a"];
  var BLOOMS = ["#f472b6", "#fb7185", "#f9a8d4", "#fda4af"]; // azaleas

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  function makePlant(x, y) {
    var r = rand(15, 23);
    var blobs = [];
    var n = 6 + ((Math.random() * 3) | 0);
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 + rand(-0.3, 0.3);
      var d = rand(0.25, 0.55) * r;
      blobs.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, r: rand(0.45, 0.7) * r, c: pick(GREENS) });
    }
    var blooms = [];
    if (Math.random() < 0.45) {
      var m = 4 + ((Math.random() * 6) | 0);
      for (var j = 0; j < m; j++) {
        var b = rand(0, Math.PI * 2), e = rand(0.2, 0.8) * r;
        blooms.push({ dx: Math.cos(b) * e, dy: Math.sin(b) * e, r: rand(1.6, 2.8), c: pick(BLOOMS) });
      }
    }
    return { x: x, y: y + rand(-6, 6), r: r, blobs: blobs, blooms: blooms, id: 0, conf: 0, seen: -1 };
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
      for (var x = -PLANT_GAP; x < W + PLANT_GAP * 2; x += PLANT_GAP) {
        row.plants.push(makePlant(x + rand(-8, 8), y));
      }
      rows.push(row);
    }
  }

  function drawBed() {
    // soil beds between rows + faint dot grid
    ctx.fillStyle = "#0a1411";
    ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < rows.length; i++) {
      ctx.fillStyle = "rgba(120, 90, 60, 0.10)";
      ctx.fillRect(0, rows[i].y - 30, W, 60);
    }
    ctx.fillStyle = "rgba(124, 224, 191, 0.07)";
    var off = (t * SPEED) % 24;
    for (var gx = -off; gx < W; gx += 24) {
      for (var gy = 12; gy < H; gy += 24) ctx.fillRect(gx, gy, 1.2, 1.2);
    }
  }

  function drawPlant(p) {
    // pot rim
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 0.95, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fill();
    for (var i = 0; i < p.blobs.length; i++) {
      var b = p.blobs[i];
      ctx.beginPath();
      ctx.arc(p.x + b.dx, p.y + b.dy, b.r, 0, Math.PI * 2);
      ctx.fillStyle = b.c;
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

  function drawBox(p, age) {
    var fade = Math.max(0, 1 - age / 7);       // fades ~7s after detection
    if (fade <= 0) return;
    var pop = Math.min(1, age * 4);              // quick scale-in
    var s = p.r + 7 + (1 - pop) * 8;
    var x = p.x - s, y = p.y - s, w = s * 2, k = Math.min(9, s * 0.45);
    ctx.globalAlpha = fade;
    ctx.strokeStyle = "#7ce0bf";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    // corner brackets
    ctx.moveTo(x, y + k); ctx.lineTo(x, y); ctx.lineTo(x + k, y);
    ctx.moveTo(x + w - k, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + k);
    ctx.moveTo(x + w, y + w - k); ctx.lineTo(x + w, y + w); ctx.lineTo(x + w - k, y + w);
    ctx.moveTo(x + k, y + w); ctx.lineTo(x, y + w); ctx.lineTo(x, y + w - k);
    ctx.stroke();
    // label
    var label = "#" + String(p.id).padStart(4, "0") + " " + p.conf.toFixed(2);
    ctx.font = "500 10px 'JetBrains Mono', ui-monospace, monospace";
    var tw = ctx.measureText(label).width + 8;
    ctx.fillStyle = "rgba(124, 224, 191, 0.92)";
    ctx.fillRect(x, y - 15, tw, 14);
    ctx.fillStyle = "#06231a";
    ctx.fillText(label, x + 4, y - 4.5);
    ctx.globalAlpha = 1;
  }

  function drawScan() {
    var g = ctx.createLinearGradient(scanX - 60, 0, scanX + 2, 0);
    g.addColorStop(0, "rgba(124,224,191,0)");
    g.addColorStop(1, "rgba(124,224,191,0.10)");
    ctx.fillStyle = g;
    ctx.fillRect(scanX - 60, 0, 62, H);
    ctx.fillStyle = "rgba(124,224,191,0.55)";
    ctx.fillRect(scanX, 0, 1.5, H);
  }

  function step(dt) {
    var dx = SPEED * dt;
    for (var i = 0; i < rows.length; i++) {
      var ps = rows[i].plants;
      for (var j = 0; j < ps.length; j++) {
        var p = ps[j];
        var before = p.x;
        p.x -= dx;
        if (!p.id && before >= scanX && p.x < scanX) {
          p.id = nextId++; p.conf = rand(0.86, 0.99); p.seen = t;
          counted++;
          if (hudCount) hudCount.textContent = String(counted).padStart(4, "0");
        }
      }
      // recycle plants that left the left edge
      if (ps.length && ps[0].x < -PLANT_GAP) {
        var lastP = ps[ps.length - 1];
        ps.shift();
        ps.push(makePlant(lastP.x + PLANT_GAP + rand(-8, 8), rows[i].y));
      }
    }
  }

  function render() {
    drawBed();
    for (var i = 0; i < rows.length; i++) {
      var ps = rows[i].plants;
      for (var j = 0; j < ps.length; j++) drawPlant(ps[j]);
    }
    drawScan();
    for (var a = 0; a < rows.length; a++) {
      var qs = rows[a].plants;
      for (var b = 0; b < qs.length; b++) if (qs[b].id) drawBox(qs[b], t - qs[b].seen);
    }
  }

  function frame(now) {
    if (!running) return;
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now; t += dt;
    step(dt);
    render();
    requestAnimationFrame(frame);
  }

  function start() {
    if (running || reduce || !visible || document.hidden) return;
    running = true; last = 0;
    requestAnimationFrame(frame);
  }
  function stop() { running = false; }

  layout();
  if (reduce) {
    // static frame: pre-run so a few plants already carry boxes
    for (var k = 0; k < 140; k++) { t += 0.05; step(0.05); }
    t += 0.5; render();
  } else {
    // warm up so the first frame already has tracks
    for (var w = 0; w < 120; w++) { t += 0.05; step(0.05); }
    render();
    start();
  }

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { layout(); for (var q = 0; q < 60; q++) { t += 0.05; step(0.05); } render(); }, 150);
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      visible ? start() : stop();
    }).observe(canvas);
  }
  document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
})();
