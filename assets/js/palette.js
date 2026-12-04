/*
 * Command palette: press ⌘K / Ctrl+K (or the search button) to jump to any page,
 * project, paper, post or repo. The index is /search.json, built by Jekyll and
 * fetched the first time the palette opens.
 */
(function () {
  "use strict";
  var script = document.currentScript, indexUrl = (script && script.getAttribute("data-index")) || "/search.json";
  var items = null, loading = null, el, input, list, active = 0, results = [], lastFocus;
  var KIND_ORDER = { Page: 0, Project: 1, Paper: 2, Post: 3, Code: 4, Product: 5, Talk: 6, Book: 7, News: 8, Travel: 9, File: 10 };
  function recent() { try { return JSON.parse(localStorage.getItem("pal-recent") || "[]"); } catch (e) { return []; } }
  function remember(it) {
    try {
      var r = recent().filter(function (x) { return x.u !== it.u || x.t !== it.t; });
      r.unshift({ t: it.t, s: it.s, k: it.k, u: it.u, recent: true });
      localStorage.setItem("pal-recent", JSON.stringify(r.slice(0, 5)));
    } catch (e) {}
  }

  function load() {
    if (items) return Promise.resolve(items);
    if (!loading) loading = fetch(indexUrl).then(function (r) { return r.json(); }).then(function (d) { items = d; return d; }).catch(function () { items = []; return items; });
    return loading;
  }

  function build() {
    el = document.createElement("div");
    el.className = "palette"; el.hidden = true;
    el.innerHTML =
      '<div class="palette-backdrop" data-close></div>' +
      '<div class="palette-box" role="dialog" aria-modal="true" aria-label="Search the site">' +
      '<div class="palette-input"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
      '<input type="search" placeholder="Search papers, projects, posts, code…" aria-label="Search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="palette-list">' +
      '<kbd>esc</kbd></div>' +
      '<ul class="palette-list" id="palette-list" role="listbox"></ul>' +
      '<p class="palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> to move</span><span><kbd>↵</kbd> to open</span><span><kbd>esc</kbd> to close</span></p>' +
      "</div>";
    document.body.appendChild(el);
    input = el.querySelector("input"); list = el.querySelector(".palette-list");
    el.addEventListener("click", function (e) { if (e.target.hasAttribute("data-close")) close(); });
    input.addEventListener("input", render);
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { move(1); e.preventDefault(); }
      else if (e.key === "ArrowUp") { move(-1); e.preventDefault(); }
      else if (e.key === "Enter") { go(results[active]); e.preventDefault(); }
      else if (e.key === "Escape") { close(); e.preventDefault(); }
      else if (e.key === "Tab") { e.preventDefault(); }
    });
    list.addEventListener("mousemove", function (e) {
      var li = e.target.closest("li[data-i]"); if (li) setActive(+li.getAttribute("data-i"));
    });
    list.addEventListener("click", function (e) {
      var li = e.target.closest("li[data-i]"); if (li) go(results[+li.getAttribute("data-i")]);
    });
  }

  function score(it, terms) {
    var t = it.t.toLowerCase(), s = (it.s || "").toLowerCase(), k = it.k.toLowerCase(), total = 0;
    for (var i = 0; i < terms.length; i++) {
      var q = terms[i], ti = t.indexOf(q);
      if (ti === 0) total += 12; else if (ti > 0) total += (t.charAt(ti - 1) === " " ? 8 : 5);
      else if (k.indexOf(q) === 0) total += 4;
      else if (s.indexOf(q) > -1) total += 2;
      else return -1;
    }
    return total - t.length / 200;
  }

  function esc(str) { return String(str || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function mark(str, terms) {
    var out = esc(str);
    terms.forEach(function (q) { if (q.length > 1) out = out.replace(new RegExp("(" + q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>"); });
    return out;
  }

  function render() {
    var q = input.value.trim().toLowerCase(), terms = q ? q.split(/\s+/) : [];
    if (!items) { list.innerHTML = '<li class="palette-empty">Loading…</li>'; return; }
    if (!terms.length) {
      var rec = recent();
      results = rec.concat(items.filter(function (it) {
        return (it.k === "Page" || it.k === "File") && !rec.some(function (r) { return r.u === it.u && r.t === it.t; });
      })).slice(0, 12);
    } else {
      results = items.map(function (it) { return { it: it, sc: score(it, terms) }; })
        .filter(function (x) { return x.sc >= 0; })
        .sort(function (a, b) { return b.sc - a.sc || (KIND_ORDER[a.it.k] - KIND_ORDER[b.it.k]); })
        .slice(0, 9).map(function (x) { return x.it; });
    }
    if (!results.length) { list.innerHTML = '<li class="palette-empty">Nothing found for “' + esc(input.value) + '”.</li>'; return; }
    list.innerHTML = results.map(function (it, i) {
      return '<li role="option" id="pal-' + i + '" data-i="' + i + '">' +
        '<span class="palette-kind k-' + it.k.toLowerCase() + '">' + (it.recent ? "Recent" : esc(it.k)) + "</span>" +
        '<span class="palette-text"><span class="palette-title">' + mark(it.t, terms) + "</span>" +
        (it.s ? '<span class="palette-sub">' + mark(it.s.length > 110 ? it.s.slice(0, 108) + "…" : it.s, terms) + "</span>" : "") +
        "</span>" + (/^https?:/.test(it.u) ? '<span class="palette-ext" aria-label="opens another site"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg></span>' : "") + "</li>";
    }).join("");
    setActive(0);
  }

  function setActive(i) {
    active = i;
    list.querySelectorAll("li[data-i]").forEach(function (li) { li.setAttribute("aria-selected", +li.getAttribute("data-i") === i ? "true" : "false"); });
    input.setAttribute("aria-activedescendant", "pal-" + i);
    var cur = list.querySelector('li[data-i="' + i + '"]'); if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: "nearest" });
  }
  function move(d) { if (results.length) setActive((active + d + results.length) % results.length); }
  function go(it) { if (!it) return; remember(it); close(); window.location.href = it.u; }

  function open() {
    if (!el) build();
    lastFocus = document.activeElement;
    el.hidden = false; document.documentElement.classList.add("palette-open");
    input.value = ""; render(); input.focus();
    load().then(function () { if (!el.hidden) render(); });
  }
  function close() {
    if (!el || el.hidden) return;
    el.hidden = true; document.documentElement.classList.remove("palette-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); el && !el.hidden ? close() : open(); }
  });
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("[data-search-open]")) { e.preventDefault(); open(); }
  });
  // A link to any page with #search opens the palette.
  if (location.hash === "#search") setTimeout(function () { open(); var q = new URLSearchParams(location.search).get("q"); if (q) { input.value = q; load().then(render); } }, 0);
  // Warm the index when the user hovers the button.
  var btn = document.querySelector("[data-search-open]");
  if (btn) btn.addEventListener("pointerenter", load, { once: true });
  if (!/Mac|iPhone|iPad/.test(navigator.platform || "")) document.querySelectorAll(".search-btn kbd").forEach(function (k) { k.textContent = "Ctrl K"; });
})();
