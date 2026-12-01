/*
 * "How KBTrack counts plants" — a scripted, scrubbable toy re-enactment.
 * Nine plants pass under a moving camera. Two things go wrong for a plain
 * ByteTrack-style tracker: two canopies merge into one mask for 40 frames,
 * and one plant is missed for 40 frames while the robot slows down.
 * Both gaps outlast the tracker's 30-frame memory, so each plant comes back
 * with a new ID and gets counted twice. KBTrack's ODM and IDSDM re-link them.
 * Not real model output: the events are scripted to illustrate the method.
 */
(function () {
  var root = document.querySelector("[data-xp]");
  if (!root) return;
  var canvas = root.querySelector(".xp-canvas");
  var ctx = canvas.getContext("2d");
  var range = root.querySelector(".xp-range");
  var frameOut = root.querySelector(".xp-frame");
  var playBtn = root.querySelector(".xp-play");
  var tabs = Array.prototype.slice.call(root.querySelectorAll(".xp-tab"));
  var panels = Array.prototype.slice.call(root.querySelectorAll(".xp-panel"));
  var modeBtns = Array.prototype.slice.call(root.querySelectorAll("[data-mode]"));
  var modeBox = root.querySelector(".xp-mode");
  var outTruth = root.querySelector("[data-count-truth]");
  var outNaive = root.querySelector("[data-count-naive]");
  var outKb = root.querySelector("[data-count-kb]");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- the script ---------------- */
  var F = 280;                       // frames
  var LW = 760, SH = 230;            // logical width, scene height
  var ROW_H = 13, TL_TOP = SH + 30;  // timeline layout
  var LH = TL_TOP + 11 * ROW_H + 14; // logical height
  var MAX_LOST = 30;                 // ByteTrack keeps a lost track this many frames
  var MERGE0 = 121, MERGE1 = 161;    // plants #4 and #5 merge into one mask
  var MISS0 = 175, MISS1 = 215;      // plant #7 is missed (glare) while the robot slows
  var TEMP_ODM = 4, TEMP_IDSDM = 8;  // frames a wrong new ID survives before KBTrack fixes it

  // camera position: 4.2 px/frame, slowing to 1.5 during the miss
  var cam = [0];
  for (var f = 1; f < F; f++) cam[f] = cam[f - 1] + (f > MISS0 && f <= MISS1 ? 1.5 : 4.2);
  function speedAt(f) { return f > MISS0 && f <= MISS1 ? 1.5 : 4.2; }

  // seeded random so the scene is identical on every visit
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function rr(a, b) { return a + rnd() * (b - a); }

  var WX = [540, 645, 750, 855, 920, 1030, 1135, 1240, 1345];
  var plants = WX.map(function (wx, i) {
    var r = rr(34, 41), blobs = [], blooms = [];
    var n = 7 + ((rnd() * 3) | 0);
    for (var k = 0; k < n; k++) {
      var a = (k / n) * Math.PI * 2 + rr(-0.3, 0.3), d = rr(0.25, 0.55) * r;
      blobs.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, r: rr(0.45, 0.7) * r, g: (rnd() * 4) | 0 });
    }
    if (rnd() < 0.6) for (var m = 0; m < 8; m++) { var b = rr(0, 6.28), e = rr(0.2, 0.8) * r; blooms.push({ dx: Math.cos(b) * e, dy: Math.sin(b) * e, r: rr(2.6, 4), c: ["#f472b6", "#fb7185", "#f9a8d4"][m % 3] }); }
    return { i: i, wx: wx, y: SH / 2 + rr(-12, 12), r: r, blobs: blobs, blooms: blooms };
  });

  function sx(p, f) { return p.wx - cam[f]; }
  function inView(p, f) { var x = sx(p, f); return x > -p.r * 0.6 && x < LW + p.r * 0.6; }
  function merged(f) { return f >= MERGE0 && f <= MERGE1; }
  function missed(p, f) { return p.i === 6 && f >= MISS0 && f <= MISS1; }
  function conf(p, f) {
    var x = sx(p, f);
    var edge = x < p.r || x > LW - p.r;
    var c = edge ? 0.3 + 0.12 * Math.sin(f * 0.21 + p.i) : 0.86 + 0.08 * Math.sin(f * 0.13 + p.i * 1.7);
    return Math.max(0.12, Math.min(0.98, c));
  }

  plants.forEach(function (p) {
    p.first = -1; p.last = -1;
    for (var f = 0; f < F; f++) if (inView(p, f)) { if (p.first < 0) p.first = f; p.last = f; }
  });

  // detections for frame f
  function detections(f) {
    var out = [];
    plants.forEach(function (p) {
      if (!inView(p, f) || missed(p, f)) return;
      if ((p.i === 3 || p.i === 4) && merged(f)) return;
      var x = sx(p, f);
      out.push({ p: p, x: x - p.r - 4, y: p.y - p.r - 4, w: p.r * 2 + 8, h: p.r * 2 + 8, c: conf(p, f) });
    });
    if (merged(f)) {
      var a = plants[3], b = plants[4];
      var x0 = sx(a, f) - a.r - 4, x1 = sx(b, f) + b.r + 4;
      var y0 = Math.min(a.y - a.r, b.y - b.r) - 4, y1 = Math.max(a.y + a.r, b.y + b.r) + 4;
      out.push({ p: a, mergedWith: b, x: x0, y: y0, w: x1 - x0, h: y1 - y0, c: 0.74 });
    }
    return out;
  }

  // track segments: [plant, start, end]
  function segsFor(p) {
    if (p.i === 4) return [[p.first, MERGE0 - 1], [MERGE1 + 1, p.last]];
    if (p.i === 6) return [[p.first, MISS0 - 1], [MISS1 + 1, p.last]];
    return [[p.first, p.last]];
  }
  // plain tracker: every segment is a new ID, numbered in order of appearance
  var naive = [];
  plants.forEach(function (p) { segsFor(p).forEach(function (s, k) { naive.push({ p: p, s: s[0], e: s[1], k: k }); }); });
  naive.sort(function (a, b) { return a.s - b.s || a.p.i - b.p.i; });
  naive.forEach(function (t, n) { t.id = n + 1; });

  // KBTrack: one ID per plant; second segments briefly carry a temporary ID until corrected
  var kb = plants.slice().sort(function (a, b) { return a.first - b.first; }).map(function (p, n) { return { p: p, id: n + 1 }; });
  var kbIdOf = {}; kb.forEach(function (t) { kbIdOf[t.p.i] = t.id; });
  var temps = [
    { p: plants[4], s: MERGE1 + 1, e: MERGE1 + TEMP_ODM, by: "ODM" },
    { p: plants[6], s: MISS1 + 1, e: MISS1 + TEMP_IDSDM, by: "IDSDM" }
  ];
  temps.forEach(function (t) {
    var used = kb.filter(function (k) { return k.p.first <= t.s; }).length;
    t.id = used + 1;
  });

  function naiveTrack(p, f) {
    for (var n = 0; n < naive.length; n++) { var t = naive[n]; if (t.p === p && f >= t.s && f <= t.e) return t; }
    return null;
  }
  function kbLabel(p, f) {
    for (var n = 0; n < temps.length; n++) { var t = temps[n]; if (t.p === p && f >= t.s && f <= t.e) return { id: t.id, temp: true }; }
    var segs = segsFor(p);
    for (var k = 0; k < segs.length; k++) if (f >= segs[k][0] && f <= segs[k][1]) return { id: kbIdOf[p.i], temp: false };
    return null;
  }
  function countTruth(f) { return plants.filter(function (p) { return p.first >= 0 && p.first <= f; }).length; }
  function countNaive(f) { return naive.filter(function (t) { return t.s <= f; }).length; }
  function countKb(f) {
    var c = countTruth(f);
    temps.forEach(function (t) { if (f >= t.s && f <= t.e) c++; });
    return c;
  }

  /* ---------------- steps ---------------- */
  var STEPS = [
    { a: 20, b: 80, mode: null },     // 1 detect
    { a: 40, b: 104, mode: null },    // 2 associate
    { a: 110, b: 176, mode: "naive" },// 3 merge / ODM
    { a: 166, b: 236, mode: "naive" },// 4 miss / IDSDM
    { a: 0, b: F - 1, mode: "kb", fast: true } // 5 count
  ];
  var step = 0, frame = 30, mode = "naive", playing = false, playEnd = F - 1, last = 0, acc = 0;

  /* ---------------- drawing ---------------- */
  var scale = 1, compact = false;
  function css(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }
  function dark() {
    var t = document.documentElement.getAttribute("data-theme");
    if (t) return t === "dark";
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function idColor(id, alpha) {
    var h = (id * 67 + 150) % 360;
    return "hsla(" + h + ", 70%, " + (dark() ? 64 : 40) + "%, " + (alpha == null ? 1 : alpha) + ")";
  }

  function size() {
    var w = canvas.clientWidth || LW;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    scale = w / LW;
    compact = scale < 0.62;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(w * (LH / LW) * dpr);
    canvas.style.height = (w * LH / LW) + "px";
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  }
  function fs(px) { return px / Math.max(scale, 0.55); }
  function font(px, weight) { ctx.font = (weight || 500) + " " + fs(px) + "px 'JetBrains Mono', ui-monospace, monospace"; }

  function label(text, x, y, bg, fg) {
    font(10.5, 600);
    var w = ctx.measureText(text).width + 8, h = fs(14);
    ctx.fillStyle = bg; ctx.fillRect(x, y - h, w, h);
    ctx.fillStyle = fg; ctx.fillText(text, x + 4, y - h * 0.28);
  }
  function brackets(x, y, w, h, color, dashed, lw) {
    ctx.strokeStyle = color; ctx.lineWidth = lw || 2;
    ctx.setLineDash(dashed ? [5, 4] : []);
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);
  }

  function drawPlant(p, x, alpha) {
    var greens = dark() ? ["#1f6b45", "#25804f", "#2e8f57", "#357f4a"] : ["#3f9b4f", "#4caf5a", "#2f8a46", "#5bbf62"];
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = dark() ? "rgba(0,0,0,.35)" : "rgba(70,50,25,.2)";
    ctx.beginPath(); ctx.arc(x, p.y, p.r * 0.95, 0, 6.283); ctx.fill();
    p.blobs.forEach(function (b) { ctx.fillStyle = greens[b.g]; ctx.beginPath(); ctx.arc(x + b.dx, p.y + b.dy, b.r, 0, 6.283); ctx.fill(); });
    p.blooms.forEach(function (b) { ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(x + b.dx, p.y + b.dy, b.r, 0, 6.283); ctx.fill(); });
    ctx.globalAlpha = 1;
  }

  function banner(text, color) {
    font(11, 600);
    var w = ctx.measureText(text).width + 16;
    var h = fs(20);
    ctx.fillStyle = color; ctx.fillRect(10, 10, w, h);
    ctx.fillStyle = "#fff"; ctx.fillText(text, 18, 10 + h * 0.7);
  }

  function render() {
    var f = frame;
    var isDark = dark();
    var text = css("--text") || "#141a18", muted = css("--muted") || "#5b6662", border = css("--border") || "#e3e8e5";
    var surface = css("--surface") || "#f6f8f7";
    ctx.clearRect(0, 0, LW, LH);

    // scene
    ctx.fillStyle = isDark ? "#0f1a16" : "#e9e3cf"; ctx.fillRect(0, 0, LW, SH);
    ctx.fillStyle = isDark ? "rgba(120,90,60,.12)" : "rgba(150,105,60,.12)"; ctx.fillRect(0, SH / 2 - 52, LW, 104);
    ctx.fillStyle = isDark ? "rgba(124,224,191,.08)" : "rgba(15,123,95,.12)";
    var off = cam[f] % 26;
    for (var gx = -off; gx < LW; gx += 26) for (var gy = 13; gy < SH; gy += 26) ctx.fillRect(gx, gy, 1.6, 1.6);

    plants.forEach(function (p) { if (inView(p, f) || (sx(p, f) > -p.r * 1.2 && sx(p, f) < LW + p.r * 1.2)) drawPlant(p, sx(p, f)); });

    // glare over the missed plant
    if (missed(plants[6], f)) {
      var gp = plants[6], gxp = sx(gp, f);
      var g = ctx.createRadialGradient(gxp, gp.y, 4, gxp, gp.y, gp.r * 1.6);
      g.addColorStop(0, "rgba(255,255,240,.95)"); g.addColorStop(0.55, "rgba(255,255,230,.6)"); g.addColorStop(1, "rgba(255,255,230,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gxp, gp.y, gp.r * 1.6, 0, 6.283); ctx.fill();
    }

    var dets = detections(f);
    if (step === 0) {
      // raw detections, no identities
      dets.forEach(function (d) {
        var hi = d.c >= 0.6;
        var col = hi ? (isDark ? "#7ce0bf" : "#0b6550") : muted;
        brackets(d.x, d.y, d.w, d.h, col, !hi);
        label((compact ? "" : "plant ") + d.c.toFixed(2), d.x, d.y, hi ? col : (isDark ? "#3a4642" : "#cfd6d3"), hi ? (isDark ? "#06231a" : "#fff") : text);
      });
    } else {
      var useKb = mode === "kb";
      // trails
      plants.forEach(function (p) {
        for (var k = 1; k <= 14; k += 2) {
          var ff = f - k; if (ff < 0) break;
          var lab = useKb ? kbLabel(p, ff) : naiveTrack(p, ff);
          if (!lab || !inView(p, ff)) continue;
          ctx.fillStyle = idColor(lab.id, 0.5 * (1 - k / 15));
          ctx.beginPath(); ctx.arc(sx(p, ff), p.y, 2.2, 0, 6.283); ctx.fill();
        }
      });
      // lost tracks: Kalman keeps predicting at the last known speed
      var losts = [
        { p: plants[4], from: MERGE0, until: MERGE1 },
        { p: plants[6], from: MISS0, until: MISS1 }
      ];
      losts.forEach(function (L) {
        if (f < L.from || f > L.until) return;
        var age = f - L.from + 1;
        var t = useKb ? { id: kbIdOf[L.p.i] } : naiveTrack(L.p, L.from - 1);
        if (!t) return;
        var x0 = sx(L.p, L.from - 1), v = speedAt(L.from - 1);
        var gxp = x0 - v * age;
        var gone = age > MAX_LOST;
        if (!gone) {
          brackets(gxp - L.p.r - 4, L.p.y - L.p.r - 4, L.p.r * 2 + 8, L.p.r * 2 + 8, idColor(t.id, 0.8), true, 1.5);
          label("#" + t.id + (compact ? " lost" : " lost · " + (MAX_LOST - age + 1) + "f left"), gxp - L.p.r - 4, L.p.y + L.p.r + 4 + fs(14), idColor(t.id, 0.85), "#fff");
        } else if (useKb) {
          font(10, 600); ctx.fillStyle = idColor(t.id);
          ctx.fillText(compact ? "#" + t.id + " in memory" : "#" + t.id + " deleted by tracker · kept in IDSDM memory", 12, SH - 12);
        } else {
          font(10, 600); ctx.fillStyle = muted;
          ctx.fillText("#" + t.id + " deleted after " + MAX_LOST + " lost frames", 12, SH - 12);
        }
      });
      // tracked detections
      dets.forEach(function (d) {
        var lab = useKb ? kbLabel(d.p, f) : naiveTrack(d.p, f);
        if (!lab) return;
        var temp = lab.temp;
        var col = temp ? "#f59e0b" : idColor(lab.id);
        brackets(d.x, d.y, d.w, d.h, col, d.c < 0.6, d.mergedWith ? 3 : 2);
        var txt = "#" + lab.id + (temp ? " new?" : "") + (d.c < 0.6 && !compact ? " · low" : "");
        label(txt, d.x, d.y, col, "#fff");
        if (d.mergedWith && useKb && step >= 2) label(compact ? "⚠ 2 plants" : "⚠ area ×2: merged", d.x, d.y + d.h + fs(16), "#e11d48", "#fff");
        if (step === 1 && !d.mergedWith) {
          // Kalman prediction: where this plant should be 8 frames from now
          var px = d.x - speedAt(f) * 14;
          ctx.strokeStyle = idColor(lab.id, 0.6); ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(d.x + d.w / 2, d.y + d.h / 2); ctx.lineTo(px + d.w / 2, d.y + d.h / 2); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = idColor(lab.id, 0.6); ctx.beginPath(); ctx.arc(px + d.w / 2, d.y + d.h / 2, 3, 0, 6.283); ctx.fill();
        }
      });
      // correction flashes
      if (useKb) temps.forEach(function (t) {
        if (f > t.e && f <= t.e + 22) banner(t.by + ": #" + t.id + " → #" + kbIdOf[t.p.i] + "  (same plant, re-linked)", "#0f7b5f");
      });
    }
    if (merged(f) && !(mode === "kb" && step >= 2 && f > MERGE1)) {
      if (step === 0) banner("two canopies touch → one big mask", "#e11d48");
      else if (step >= 2 && mode !== "kb") banner("merged mask: #" + naiveTrack(plants[3], f).id + " now covers two plants", "#e11d48");
      else if (step >= 2) banner("ODM: mask area jumped above μ + 2σ → flag merge", "#e11d48");
    }
    if (missed(plants[6], f) && step !== 0) banner(mode === "kb" && step >= 2 ? "IDSDM watches the last 60 frames for IDs that vanish and reappear" : "glare: the detector misses a plant while the robot slows down", "#b45309");
    else if (missed(plants[6], f)) banner("glare: no detection for this plant", "#b45309");

    // timeline
    drawTimeline(f, text, muted, border, surface);
    // readouts
    range.value = f;
    frameOut.textContent = "frame " + String(f).padStart(3, "0");
    outTruth.textContent = countTruth(f);
    outNaive.textContent = countNaive(f);
    outKb.textContent = countKb(f);
    root.classList.toggle("xp-naive-wrong", countNaive(f) > countTruth(f));
  }

  function fx(f) { return 64 + (f / (F - 1)) * (LW - 76); }

  function drawTimeline(f, text, muted, border) {
    var y0 = TL_TOP;
    font(10, 600); ctx.fillStyle = muted;
    var title = step === 0 ? "PLANTS IN VIEW" : (mode === "kb" ? "TRACK IDS · KBTRACK" : "TRACK IDS · BYTETRACK ONLY");
    ctx.fillText(title, 12, y0 - 12);
    // event bands
    [[MERGE0, MERGE1, "merge", "rgba(225,29,72,.10)"], [MISS0, MISS1, "missed", "rgba(180,83,9,.12)"]].forEach(function (ev) {
      ctx.fillStyle = ev[3]; ctx.fillRect(fx(ev[0]), y0 - 6, fx(ev[1]) - fx(ev[0]), 11 * ROW_H + 8);
      font(9, 600); ctx.fillStyle = muted; ctx.fillText(ev[2], fx(ev[0]) + 3, y0 - 12);
    });
    var rows;
    if (step === 0) {
      rows = plants.map(function (p) { return { name: "P" + (p.i + 1), color: muted, bars: [[p.first, p.last]] }; });
    } else if (mode === "kb") {
      rows = kb.map(function (t) {
        var segs = segsFor(t.p);
        return { name: "#" + t.id, color: idColor(t.id), bars: segs, link: segs.length > 1 ? [segs[0][1], segs[1][0]] : null, tempFor: t.p };
      });
    } else {
      rows = naive.map(function (t) { return { name: "#" + t.id, color: idColor(t.id), bars: [[t.s, t.e]], mergeOn: t.p.i === 3 }; });
    }
    rows.forEach(function (row, r) {
      var y = y0 + r * ROW_H;
      if (step !== 0 && row.bars[0][0] > f) { ctx.fillStyle = border; ctx.fillRect(fx(0), y + 4, fx(F - 1) - fx(0), 1); return; }
      font(9.5, 600); ctx.fillStyle = row.color; ctx.fillText(row.name, 12, y + 8);
      ctx.fillStyle = border; ctx.fillRect(fx(0), y + 4, fx(F - 1) - fx(0), 1);
      row.bars.forEach(function (b) {
        var e = Math.min(b[1], f);
        if (b[0] > f) return;
        ctx.fillStyle = row.color; ctx.fillRect(fx(b[0]), y + 1, Math.max(2, fx(e) - fx(b[0])), 7);
      });
      if (row.mergeOn && f >= MERGE0) {
        ctx.fillStyle = "rgba(255,255,255,.55)";
        for (var hx = fx(MERGE0); hx < fx(Math.min(MERGE1, f)); hx += 5) ctx.fillRect(hx, y + 1, 2, 7);
      }
      if (row.link && f >= row.link[1]) {
        ctx.strokeStyle = row.color; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(fx(row.link[0]), y + 4.5); ctx.lineTo(fx(row.link[1]), y + 4.5); ctx.stroke(); ctx.setLineDash([]);
      }
      if (row.tempFor) temps.forEach(function (t) {
        if (t.p === row.tempFor && f >= t.s) { ctx.fillStyle = "#f59e0b"; ctx.fillRect(fx(t.s), y + 1, Math.max(2, fx(Math.min(t.e, f)) - fx(t.s)), 7); }
      });
    });
    // playhead
    ctx.fillStyle = text; ctx.fillRect(fx(f) - 0.75, y0 - 8, 1.5, 11 * ROW_H + 12);
  }

  /* ---------------- interaction ---------------- */
  function setMode(m) {
    mode = m;
    modeBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-mode") === m)); });
    render();
  }
  function setStep(n, autoplay) {
    step = n;
    tabs.forEach(function (t, i) { t.setAttribute("aria-selected", String(i === n)); t.tabIndex = i === n ? 0 : -1; });
    try { history.replaceState(null, "", "#step-" + (n + 1)); } catch (e) {}
    panels.forEach(function (p, i) { p.hidden = i !== n; });
    modeBox.hidden = n < 2;
    var s = STEPS[n];
    if (s.mode) setMode(s.mode);
    else mode = "naive";
    if (autoplay && !reduce) { frame = s.a; play(s.b); }
    else { stop(); frame = n === 4 ? F - 1 : Math.round((s.a + s.b) / 2); render(); }
  }
  function frameLoop(ts) {
    if (!playing) return;
    if (!last) last = ts;
    acc += (ts - last) / 1000; last = ts;
    var fps = STEPS[step].fast ? 60 : 24;
    while (acc > 1 / fps) { acc -= 1 / fps; frame++; }
    if (frame >= playEnd) { frame = playEnd; render(); stop(); return; }
    render();
    requestAnimationFrame(frameLoop);
  }
  function play(end) {
    playEnd = end == null ? F - 1 : end;
    if (frame >= playEnd) frame = end == null ? 0 : STEPS[step].a;
    playing = true; last = 0; acc = 0;
    playBtn.classList.add("is-playing"); playBtn.setAttribute("aria-label", "Pause");
    requestAnimationFrame(frameLoop);
  }
  function stop() {
    playing = false;
    playBtn.classList.remove("is-playing"); playBtn.setAttribute("aria-label", "Play");
  }

  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { setStep(i, true); });
    t.addEventListener("keydown", function (e) {
      var k = e.key, n = null;
      if (k === "ArrowRight") n = (i + 1) % tabs.length;
      if (k === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
      if (n != null) { e.preventDefault(); tabs[n].focus(); setStep(n, true); }
    });
  });
  root.querySelectorAll("[data-next]").forEach(function (b) {
    b.addEventListener("click", function () { var n = Math.min(step + 1, tabs.length - 1); setStep(n, true); tabs[n].scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" }); });
  });
  modeBtns.forEach(function (b) { b.addEventListener("click", function () { setMode(b.getAttribute("data-mode")); }); });
  range.max = F - 1;
  range.addEventListener("input", function () { stop(); frame = +range.value; render(); });
  playBtn.addEventListener("click", function () { playing ? stop() : play(); });

  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { size(); render(); }, 120); });

  size();
  var m = /step-(\d)/.exec(location.hash);
  var start = m ? Math.min(Math.max(+m[1] - 1, 0), tabs.length - 1) : 0;
  setStep(start, false);
  if (!m) { frame = 48; render(); }
})();
