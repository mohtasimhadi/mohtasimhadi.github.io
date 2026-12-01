(function () {
  var root = document.documentElement;

  function currentTheme() {
    var set = root.getAttribute("data-theme");
    if (set) return set;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  var themeBtn = document.querySelector(".theme-toggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = currentTheme() === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }

  var navBtn = document.querySelector(".nav-toggle");
  var nav = document.getElementById("nav-links");
  if (navBtn && nav) {
    navBtn.addEventListener("click", function () {
      var open = navBtn.getAttribute("aria-expanded") === "true";
      navBtn.setAttribute("aria-expanded", String(!open));
      navBtn.setAttribute("aria-label", open ? "Open menu" : "Close menu");
      document.body.classList.toggle("nav-open", !open);
    });
  }

  // BibTeX: toggle + copy
  document.addEventListener("click", function (e) {
    var toggle = e.target.closest(".bib-toggle");
    if (toggle) {
      var box = toggle.closest(".pub").querySelector(".bib-box");
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      if (box) box.hidden = open;
      return;
    }
    var copy = e.target.closest(".bib-copy");
    if (copy) {
      var text = copy.parentNode.querySelector("code").textContent;
      var done = function () {
        copy.classList.add("copied");
        setTimeout(function () { copy.classList.remove("copied"); }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallback(text); done(); });
      } else { fallback(text); done(); }
    }
  });

  function fallback(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }

  // Scroll reveal (staggered) + count-up numbers
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var revealEls = document.querySelectorAll("[data-reveal]");
  var countEls = document.querySelectorAll("[data-count]");

  function countUp(el) {
    var target = parseFloat(el.getAttribute("data-count"));
    var dec = parseInt(el.getAttribute("data-decimals") || "0", 10);
    if (isNaN(target)) return;
    var dur = 1400, t0 = null;
    function tick(now) {
      if (!t0) t0 = now;
      var k = Math.min(1, (now - t0) / dur);
      var eased = 1 - Math.pow(1 - k, 4);
      el.textContent = (target * eased).toFixed(dec);
      if (k < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  if (!reduceMotion && "IntersectionObserver" in window) {
    root.classList.add("js-reveal");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        // stagger siblings that enter together
        var sibs = el.parentNode ? Array.prototype.indexOf.call(el.parentNode.children, el) : 0;
        el.style.transitionDelay = Math.min(sibs, 6) * 70 + "ms";
        el.classList.add("is-in");
        el.querySelectorAll("[data-count]").forEach(countUp);
        io.unobserve(el);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.1 });
    revealEls.forEach(function (el) { io.observe(el); });
    // counters that are not inside a reveal element
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { countUp(entry.target); cio.unobserve(entry.target); }
      });
    });
    countEls.forEach(function (el) { if (!el.closest("[data-reveal]")) cio.observe(el); });
  }
})();

/* ---------- Little extras: console hello, Konami code, before/after sliders ---------- */
(function () {
  // A hello for anyone who opens the console.
  try {
    console.log(
      "%c🌱 Hi there, curious person!%c\n\n" +
      "This site is plain Jekyll + a little canvas, no frameworks and no trackers.\n" +
      "Source:  https://github.com/mohtasimhadi/mohtasimhadi.github.io\n" +
      "KBTrack: https://github.com/sse-auburn/KBTrack (the real plant tracker behind the hero)\n\n" +
      "Psst: ↑ ↑ ↓ ↓ ← → ← → B A",
      "font: 700 16px system-ui; color: #0f7b5f;",
      "font: 12px ui-monospace, monospace; color: inherit;"
    );
  } catch (e) {}

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Konami code → "konami" event (the hero listens) + a petal shower on any page.
  var seq = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
  var pos = 0;
  document.addEventListener("keydown", function (e) {
    var k = (e.key || "").toLowerCase();
    pos = k === seq[pos] ? pos + 1 : (k === seq[0] ? 1 : 0);
    if (pos === seq.length) {
      pos = 0;
      document.dispatchEvent(new CustomEvent("konami"));
      if (!reduce) petalShower();
    }
  });

  function petalShower() {
    var c = document.createElement("canvas");
    c.className = "petal-layer"; c.setAttribute("aria-hidden", "true");
    document.body.appendChild(c);
    var x = c.getContext("2d"), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = c.width = innerWidth * dpr, H = c.height = innerHeight * dpr;
    var cols = ["#f472b6", "#fb7185", "#f9a8d4", "#fda4af", "#ec4899"];
    var ps = [];
    for (var i = 0; i < 90; i++) ps.push({ x: Math.random() * W, y: -Math.random() * H * 0.6, vy: (40 + Math.random() * 60) * dpr, sw: Math.random() * 6.28, r: (3 + Math.random() * 3) * dpr, rot: Math.random() * 6.28, c: cols[i % cols.length] });
    var t0 = null;
    function tick(ts) {
      if (!t0) t0 = ts;
      var el = (ts - t0) / 1000, dt = 1 / 60;
      x.clearRect(0, 0, W, H);
      x.globalAlpha = Math.max(0, Math.min(1, 6 - el));
      ps.forEach(function (p) {
        p.y += p.vy * dt; p.x += Math.sin(el * 2 + p.sw) * 0.8 * dpr; p.rot += 0.04;
        x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.fillStyle = p.c;
        x.beginPath(); x.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2); x.fill(); x.restore();
      });
      if (el < 6) requestAnimationFrame(tick); else c.remove();
    }
    requestAnimationFrame(tick);
  }

  // Before/after sliders: <div class="compare" style="--pos:50%"> ... <input type="range" class="compare-range">
  document.querySelectorAll(".compare").forEach(function (box) {
    var range = box.querySelector(".compare-range");
    if (!range) return;
    function set() { box.style.setProperty("--pos", range.value + "%"); }
    range.addEventListener("input", set);
    set();
  });
})();
