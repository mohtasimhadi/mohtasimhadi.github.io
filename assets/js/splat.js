// Loads gsplat.js (self-hosted) on demand and shows a .splat / .ply file with orbit controls.
document.querySelectorAll(".splat").forEach(function (box) {
  var btn = box.querySelector(".splat-start");
  var status = box.querySelector(".splat-status");
  var canvas = box.querySelector(".splat-canvas");
  async function boot() {
    btn.hidden = true;
    status.textContent = "Loading 3D reconstruction…";
    try {
      var SPLAT = await import(box.dataset.gsplat);
      var renderer = new SPLAT.WebGLRenderer(canvas);
      var scene = new SPLAT.Scene();
      var camera = new SPLAT.Camera();
      var controls = new SPLAT.OrbitControls(camera, canvas);
      var src = box.dataset.splatSrc;
      var onProgress = function (p) { status.textContent = "Loading 3D reconstruction… " + Math.round(p * 100) + "%"; };
      if (/\.ply$/i.test(src)) await SPLAT.PLYLoader.LoadAsync(src, scene, onProgress);
      else await SPLAT.Loader.LoadAsync(src, scene, onProgress);
      status.textContent = "";
      box.classList.add("is-live");
      var resize = function () { renderer.setSize(canvas.clientWidth, canvas.clientHeight); };
      resize(); window.addEventListener("resize", resize);
      var frame = function () { controls.update(); renderer.render(scene, camera); requestAnimationFrame(frame); };
      requestAnimationFrame(frame);
    } catch (e) {
      status.textContent = "Sorry, the 3D view could not load in this browser.";
      btn.hidden = false;
    }
  }
  btn.addEventListener("click", boot);
  if (box.hasAttribute("data-autoload") || /[?&]splat-autoload\b/.test(location.search)) boot();
});
