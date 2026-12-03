/* Blog: topic filters on /blog/; reading progress, table of contents, heading links and copy-link on posts. */
(function () {
  "use strict";
  // ---- blog index filters
  var bar = document.querySelector("[data-blog-filters]");
  if (bar) {
    var cards = document.querySelectorAll("[data-blog-grid] .pcard"), empty = document.querySelector("[data-blog-empty]");
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var tag = b.getAttribute("data-tag"), shown = 0;
      bar.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      cards.forEach(function (c) {
        var ok = !tag || ("|" + c.getAttribute("data-tags") + "|").indexOf("|" + tag + "|") > -1;
        c.hidden = !ok; if (ok) shown++;
      });
      if (empty) empty.hidden = shown > 0;
    });
  }

  var body = document.querySelector("[data-post-body]");
  if (!body) return;

  // ---- heading anchors + table of contents
  var hs = body.querySelectorAll("h2[id], h3[id]"), toc = document.querySelector("[data-toc]"), list = toc && toc.querySelector("ol"), links = {};
  hs.forEach(function (h) {
    var a = document.createElement("a"); a.className = "h-anchor"; a.href = "#" + h.id; a.setAttribute("aria-label", "Link to this section"); a.textContent = "#";
    h.appendChild(a);
    if (list && h.tagName === "H2") {
      var li = document.createElement("li"), l = document.createElement("a");
      l.href = "#" + h.id; l.textContent = h.firstChild.textContent.trim(); li.appendChild(l); list.appendChild(li); links[h.id] = l;
    }
  });
  if (toc && list.children.length > 2) toc.hidden = false;
  if ("IntersectionObserver" in window && Object.keys(links).length) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        Object.keys(links).forEach(function (k) { links[k].removeAttribute("aria-current"); });
        if (links[e.target.id]) links[e.target.id].setAttribute("aria-current", "true");
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    hs.forEach(function (h) { if (h.tagName === "H2") io.observe(h); });
  }

  // ---- reading progress
  var bar2 = document.querySelector("[data-read-progress]"), ticking = false;
  function update() {
    ticking = false;
    var r = body.getBoundingClientRect(), total = r.height - window.innerHeight * 0.6;
    var p = Math.min(1, Math.max(0, -r.top / Math.max(1, total)));
    if (bar2) bar2.style.transform = "scaleX(" + p + ")";
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();

  // ---- copy link
  var cp = document.querySelector("[data-copy-link]");
  if (cp) cp.addEventListener("click", function () {
    var label = cp.querySelector("span"), url = location.href.split("#")[0];
    function done() { label.textContent = "Copied!"; setTimeout(function () { label.textContent = "Copy link"; }, 1600); }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () {}); else done();
  });
})();
