/* Mini science visuals for philroberge.com, adapted from the MortaliTREE and Redwood Resprouting pages.
   Put <div data-science="NAME"></div> on a page, then load science.css and this script. NAME is one of:
     castle-map       Castle Fire tree deaths, filling in square by square
     tree-fate        trees on one patch turning from green (alive) to red (killed), on a loop
     castle-compare   drag slider: our tree count against the MTBS burn-severity map
     redwood-compare  drag slider: unburned against burned redwood forest
   No dependencies. Files load from this script's own folder, so it also works from another site. */
(function () {
  "use strict";
  var BASE = document.currentScript.src.replace(/[^\/]*$/, "");
  var STILL = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var NS = "http://www.w3.org/2000/svg";

  function make(tag, cls, parent, attrs) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function photo(name, cls, parent, alt) {
    return make("img", cls, parent, { src: BASE + name, alt: alt, draggable: "false", decoding: "async" });
  }
  var files = {};
  function getJSON(name) {
    return files[name] || (files[name] = fetch(BASE + name).then(function (r) {
      if (!r.ok) throw new Error(name + ": " + r.status);
      return r.json();
    }));
  }
  /* Calls enter() once `el` is a third visible, and leave() once it is fully off screen. */
  function watch(el, enter, leave) {
    var inside = false;
    new IntersectionObserver(function (es) {
      var e = es[es.length - 1];
      if (!inside && e.isIntersecting && e.intersectionRatio >= 0.33) { inside = true; enter(); }
      else if (inside && !e.isIntersecting) { inside = false; if (leave) leave(); }
    }, { threshold: [0, 0.33] }).observe(el);
  }

  /* ---------- Castle Fire grid: 600 m squares coloured by share of trees killed ---------- */
  var EXT = { x0: -3356, cols: 78, yTop: 2873, rows: 69 };   // map extent, in 600 m squares
  var RAMP = ["ffffcc", "ffeda0", "fed976", "feb24c", "fd8d3c", "fc4e2a", "e31a1c", "bd0026", "800026"].map(function (h) {
    return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); });
  });
  function rampColor(t) {
    t = Math.max(0, Math.min(1, t)) * (RAMP.length - 1);
    var i = Math.min(Math.floor(t), RAMP.length - 2), f = t - i;
    return "rgb(" + RAMP[i].map(function (a, k) { return Math.round(a + (RAMP[i + 1][k] - a) * f); }).join(",") + ")";
  }
  function castleGrid(canvas) {
    var cells = [], shown = 0, ctx, u;   // u = width of one square, in device pixels
    function draw(c) {   // edges sit on whole pixels, so the squares stay sharp at any size
      var x = Math.round(c.x * u), y = Math.round(c.y * u), gap = u >= 7 ? 1 : 0;
      ctx.fillStyle = c.color;
      ctx.fillRect(x, y, Math.round((c.x + 1) * u) - x - gap, Math.round((c.y + 1) * u) - y - gap);
    }
    function fit() {
      var w = canvas.clientWidth, dpr = window.devicePixelRatio || 1;
      if (!w) return;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * dpr * EXT.rows / EXT.cols);
      ctx = canvas.getContext("2d"); u = canvas.width / EXT.cols;
      for (var i = 0; i < shown; i++) draw(cells[i]);
    }
    new ResizeObserver(fit).observe(canvas);
    fit();
    return {
      load: function () {
        return getJSON("castle-600m.json").then(function (j) {
          cells = j.cells.map(function (c) {   // c = [east, north, trees before, trees killed]
            return { x: c[0] - EXT.x0, y: EXT.yTop - c[1] - 1, color: rampColor(c[2] ? c[3] / c[2] : 0) };
          });
        });
      },
      count: function () { return cells.length; },
      shuffle: function () {
        for (var i = cells.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = cells[i]; cells[i] = cells[j]; cells[j] = t; }
      },
      show: function (n) {   // show the first n squares
        if (n < shown) { shown = n; fit(); return; }
        for (; shown < n; shown++) if (ctx) draw(cells[shown]);
      }
    };
  }

  function castleMap(box) {
    box.setAttribute("role", "img");
    var grid = castleGrid(make("canvas", "", box, { "aria-hidden": "true" })), raf = 0;
    return grid.load().then(function () {
      if (STILL) { grid.show(grid.count()); return; }
      watch(box, function () {
        var t0 = null, n = grid.count();
        grid.shuffle();
        raf = requestAnimationFrame(function step(ts) {
          if (t0 === null) t0 = ts;
          var p = Math.min(1, (ts - t0) / 1800);
          grid.show(Math.round((0.5 - Math.cos(Math.PI * p) / 2) * n));
          if (p < 1) raf = requestAnimationFrame(step);
        });
      }, function () { cancelAnimationFrame(raf); grid.show(0); });
    });
  }

  /* ---------- One patch of forest: every tree green, then the killed ones flicker to red, and round again ---------- */
  function treeFate(box) {
    photo("tree-patch-2022.webp", "", box, "");
    return getJSON("tree-patch.json").then(function (P) {
      function layer(cls, dots, extra) {
        var svg = document.createElementNS(NS, "svg");
        svg.setAttribute("viewBox", "0 0 " + P.size + " " + P.size);
        svg.setAttribute("class", cls); svg.setAttribute("aria-hidden", "true");
        dots.forEach(function (d) {
          var c = document.createElementNS(NS, "circle");
          c.setAttribute("cx", d[0]); c.setAttribute("cy", d[1]); c.setAttribute("r", Math.max(2.6, d[2]) + extra);
          svg.appendChild(c);
        });
        box.appendChild(svg);
      }
      layer("sci-live", P.dots, 0);
      // One layer that fades as a whole, so the loop costs almost nothing. Slightly larger, to cover the green beneath.
      layer("sci-dead", P.dots.filter(function (d) { return d[3]; }), 0.7);
      if (STILL) return;
      var paused = false, visible = false;
      var btn = make("button", "sci-pause", box, { type: "button" });
      function sync() {
        box.classList.toggle("sci-run", visible && !paused);
        btn.classList.toggle("is-paused", paused);
        btn.setAttribute("aria-label", paused ? "Play the animation" : "Pause the animation");
      }
      btn.addEventListener("click", function () { paused = !paused; sync(); });
      box.classList.add("sci-loop");
      watch(box, function () { visible = true; sync(); }, function () { visible = false; sync(); });
      sync();
    });
  }

  /* ---------- Drag sliders ---------- */
  function slider(box, label) {
    make("div", "sci-line", box, { "aria-hidden": "true" }).appendChild(document.createElement("span"));
    var input = make("input", "", box, { type: "range", min: 0, max: 100, value: 50, "aria-label": label });
    var drag = false, onTouch = null;
    function set(v) { v = Math.max(0, Math.min(100, v)); input.value = v; box.style.setProperty("--pos", v + "%"); }
    function follow(e) { var r = box.getBoundingClientRect(); set(100 * (e.clientX - r.left) / r.width); }
    function touched() { if (onTouch) { onTouch(); onTouch = null; } }
    input.addEventListener("input", function () { touched(); set(+input.value); });
    box.addEventListener("pointerdown", function (e) {
      if (e.button) return;
      touched(); drag = true; box.setPointerCapture(e.pointerId); follow(e);
    });
    box.addEventListener("pointermove", function (e) { if (drag) follow(e); });
    ["pointerup", "pointercancel"].forEach(function (n) { box.addEventListener(n, function () { drag = false; }); });
    set(50);
    return { set: set, onTouch: function (f) { onTouch = f; } };
  }
  function tags(box, left, right) {
    make("span", "sci-tag sci-left", box).textContent = left;
    make("span", "sci-tag sci-right", box).textContent = right;
  }

  function castleCompare(box) {
    photo("castle-mtbs.webp", "sci-b", box, "Federal burn-severity map of the Castle Fire.");
    var grid = castleGrid(make("canvas", "sci-a", box, { role: "img", "aria-label": "MortaliTREE map of the share of trees killed in the Castle Fire." }));
    var s = slider(box, "Divider between the MortaliTREE map and the federal burn-severity map");
    return grid.load().then(function () {
      grid.show(grid.count());
      if (STILL) return;
      // The first time it is seen, the divider sweeps across once to show that it moves.
      var raf = 0, done = false, keys = [[50, 0], [50, 500], [92, 1300], [8, 2500], [50, 3300]];
      s.onTouch(function () { done = true; cancelAnimationFrame(raf); });
      watch(box, function () {
        if (done) return;
        done = true;
        var t0 = null;
        raf = requestAnimationFrame(function step(ts) {
          if (t0 === null) t0 = ts;
          var t = ts - t0, k = 1;
          while (k < keys.length - 1 && t > keys[k][1]) k++;
          var a = keys[k - 1], b = keys[k], f = Math.min(1, (t - a[1]) / (b[1] - a[1]));
          s.set(a[0] + (b[0] - a[0]) * (0.5 - Math.cos(Math.PI * f) / 2));
          if (t < keys[keys.length - 1][1]) raf = requestAnimationFrame(step);
        });
      });
    });
  }

  function redwoodCompare(box) {
    photo("redwoods-unburned.webp", "sci-a", box, "Unburned redwood forest beside a road, open beneath the trees.");
    photo("redwoods-burned.webp", "sci-b", box, "Burned redwood forest beside a road, with dense shrubs beneath resprouting trunks.");
    tags(box, "Unburned", "Burned");
    slider(box, "Divider between the unburned and burned forest");
    return Promise.resolve();
  }

  var KINDS = { "castle-map": castleMap, "tree-fate": treeFate, "castle-compare": castleCompare, "redwood-compare": redwoodCompare };
  function start() {
    document.querySelectorAll("[data-science]:not(.sci)").forEach(function (box) {
      var kind = box.getAttribute("data-science");
      if (!KINDS[kind]) return;
      box.classList.add("sci", "sci-" + kind);
      KINDS[kind](box).catch(function (err) { console.error("science.js:", err); });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
