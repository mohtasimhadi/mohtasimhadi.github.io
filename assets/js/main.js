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
      function apply() {
        root.setAttribute("data-theme", next);
        try { localStorage.setItem("theme", next); } catch (e) {}
      }
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!document.startViewTransition || reduce) { apply(); return; }
      // The new theme spreads out from the toggle in a growing circle.
      var r = themeBtn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      var end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.classList.add("theme-vt");
      var vt = document.startViewTransition(apply);
      vt.ready.then(function () {
        root.animate({ clipPath: ["circle(0px at " + x + "px " + y + "px)", "circle(" + end + "px at " + x + "px " + y + "px)"] },
          { duration: 700, easing: "cubic-bezier(.2,.8,.2,1)", pseudoElement: "::view-transition-new(root)" });
      }).catch(function () {});
      vt.finished.then(function () { root.classList.remove("theme-vt"); }, function () { root.classList.remove("theme-vt"); });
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

/* Generic topic filters: [data-filter-group=x] buttons filter [data-topic] items inside [data-filter-scope=x]. */
(function () {
  document.querySelectorAll("[data-filter-group]").forEach(function (group) {
    var scope = document.querySelector('[data-filter-scope="' + group.getAttribute("data-filter-group") + '"]');
    if (!scope) return;
    group.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-filter]"); if (!b) return;
      var v = b.getAttribute("data-filter");
      group.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      scope.querySelectorAll("[data-topic]").forEach(function (it) { it.hidden = !!v && it.getAttribute("data-topic") !== v; });
      scope.querySelectorAll("[data-filter-section]").forEach(function (sec) {
        sec.hidden = !sec.querySelector("[data-topic]:not([hidden])");
      });
    });
  });
})();

/* Writing page: books tilt toward the pointer. Magnetic buttons. Hero scroll cue. Counting section numbers. */
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (!reduce && fine) {
    document.querySelectorAll("body.writing a.book-link").forEach(function (a) {
      var cover = a.querySelector(".book-cover"); if (!cover) return;
      a.addEventListener("pointermove", function (e) {
        var r = a.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        cover.style.setProperty("--ry-h", (px * 22 - 4).toFixed(1) + "deg");
        cover.style.setProperty("--rx-h", (-py * 14).toFixed(1) + "deg");
      });
      a.addEventListener("pointerleave", function () { cover.style.removeProperty("--ry-h"); cover.style.removeProperty("--rx-h"); });
    });

    // Magnetic buttons: drift a few pixels toward the pointer.
    document.querySelectorAll(".btn, .hero-actions .btn-glass").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        b.style.translate = (dx * 0.18).toFixed(1) + "px " + (dy * 0.25).toFixed(1) + "px";
      });
      b.addEventListener("pointerleave", function () { b.style.translate = ""; });
    });
  }

  // Hero scroll cue fades out once the visitor scrolls.
  var cue = document.querySelector("[data-scroll-cue]");
  if (cue) {
    var hide = function () { if (window.scrollY > 60) { cue.classList.add("is-gone"); window.removeEventListener("scroll", hide); } };
    window.addEventListener("scroll", hide, { passive: true });
    cue.addEventListener("click", function () {
      var next = document.querySelector(".hero + .container .section");
      if (next) next.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });
  }

  // Section numbers ("01 /") count up when the heading scrolls into view.
  if (!reduce && "IntersectionObserver" in window && window.CSS && CSS.registerProperty && !document.body.classList.contains("writing")) {
    var titles = document.querySelectorAll("main .section-title");
    if (titles.length) {
      document.documentElement.classList.add("js-sn");
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("sn-in"); io.unobserve(e.target); } });
      }, { rootMargin: "0px 0px -10% 0px" });
      titles.forEach(function (t, i) { t.style.setProperty("--idx", i + 1); io.observe(t); });
    }
  }
})();
