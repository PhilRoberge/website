/* Mini science visuals for philroberge.com, adapted from the MortaliTREE, Redwood-Resprouting and
   AlphaEarth-Seedling-Survival pages.
   Put <div data-science="NAME"></div> on a page, then load science.css and this script. NAME is one of:
     castle              Castle Fire: tree deaths fill in square by square, then a drag slider against the MTBS
                         burn-severity map. Inside a .sci-panel it also drives the counts and the 100 dots.
     tree-fate           one patch of forest: the 2020 photo fades to 2022 and the killed trees turn red, on a loop
     redwood-compare     drag slider: unburned against burned redwood forest
     alphaearth-compare  drag slider: predicted seedling survival against the AlphaEarth embedding map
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
    var cells = [], byPlace = {}, shown = 0, ctx, u;   // u = width of one square, in device pixels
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
            var x = c[0] - EXT.x0, y = EXT.yTop - c[1] - 1;
            return (byPlace[x + "," + y] = { x: x, y: y, pre: c[2], dead: c[3], color: rampColor(c[2] ? c[3] / c[2] : 0) });
          });
        });
      },
      count: function () { return cells.length; },
      at: function (x, y) { return byPlace[Math.floor(x * EXT.cols) + "," + Math.floor(y * EXT.rows)]; },
      shuffle: function () {
        for (var i = cells.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = cells[i]; cells[i] = cells[j]; cells[j] = t; }
      },
      show: function (n) {   // show the first n squares
        if (n < shown) { shown = n; fit(); return; }
        for (; shown < n; shown++) if (ctx) draw(cells[shown]);
      }
    };
  }

  /* ---------- One patch of forest: the photo from before the fire fades to the one after, the killed trees
     flicker to red, and round again ---------- */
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
      make("span", "sci-tag sci-left sci-year", box).textContent = "2022, after the fire";
      if (STILL) return;
      var before = make("div", "sci-before", box);
      photo("tree-patch-2020.webp", "", before, "");
      make("span", "sci-tag sci-left", before).textContent = "2020, before the fire";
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
    var input = make("input", "", box, { type: "range", min: 0, max: 100, step: "any", value: 50, "aria-label": label });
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
    return { set: set, onTouch: function (f) { onTouch = f; }, pos: function () { return +input.value; }, dragging: function () { return drag; } };
  }
  function tags(box, left, right) {
    make("span", "sci-tag sci-left", make("div", "sci-over sci-a", box)).textContent = left;
    make("span", "sci-tag sci-right", make("div", "sci-over sci-b", box)).textContent = right;
  }

  /* The counts and 100 dots beside the map, if the page has them */
  function castlePanel(box) {
    var root = box.closest(".sci-panel"), TOTAL = { pre: 912116, dead: 649455 };
    if (!root) return { show: function () {}, build: function () {} };
    function el(c) { return root.querySelector("." + c); }
    var waffle = el("sci-waffle"), dots = [], order = [];
    for (var i = 0; i < 100; i++) { dots.push(make("i", "", waffle)); order.push(i); }
    function write(c, share) {
      el("sci-pre").textContent = Math.round(c.pre * share).toLocaleString("en-US");
      el("sci-killed").textContent = Math.round(c.dead * share).toLocaleString("en-US");
    }
    function show(c) {   // one square, or the whole fire
      var pct = c && c.pre ? Math.round(100 * c.dead / c.pre) : c ? 0 : 71;
      write(c || TOTAL, 1);
      el("sci-where").textContent = c ? "This square" : "Whole fire";
      el("sci-pct").textContent = pct + "%";
      dots.forEach(function (d, k) { d.className = k < pct ? "d" : ""; });
      waffle.setAttribute("aria-label", pct + " of every 100 trees killed");
    }
    show();
    return {
      show: show,
      build: function (p) {   // opening: counts climb while the dots arrive in random order
        if (p === 0) order.sort(function () { return Math.random() - 0.5; });
        write(TOTAL, p);
        order.forEach(function (k, n) { dots[k].style.opacity = n < Math.round(p * 100) ? "" : 0; });
      }
    };
  }

  function castle(box) {
    photo("castle-mtbs.webp", "sci-b", box, "Federal burn-severity map of the Castle Fire.");
    var grid = castleGrid(make("canvas", "sci-a", box, { role: "img", "aria-label": "MortaliTREE map of the share of trees killed in the Castle Fire." }));
    var s = slider(box, "Divider between the MortaliTREE map and the federal burn-severity map");
    var panel = castlePanel(box), mark = make("span", "sci-mark", box, { hidden: "" });
    if (!STILL) panel.build(0);
    return grid.load().then(function () {
      var n = grid.count(), raf = 0, playing = false, touched = false, armed = true;
      function rest() {
        cancelAnimationFrame(raf); playing = false;
        box.classList.remove("sci-filling");
        grid.show(n); panel.build(1); panel.show();
      }
      // Point at a square on the tree map to see its trees
      function point(e) {
        var r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        var c = !playing && !s.dragging() && e.pointerType === "mouse" && x * 100 < s.pos() ? grid.at(x, y) : null;
        if (!c && mark.hidden) return;
        mark.hidden = !c;
        if (c) { mark.style.left = 100 * c.x / EXT.cols + "%"; mark.style.top = 100 * c.y / EXT.rows + "%"; }
        panel.show(c);
      }
      box.addEventListener("pointermove", point);
      box.addEventListener("pointerleave", function () { if (!mark.hidden) { mark.hidden = true; panel.show(); } });

      s.onTouch(function () { touched = true; rest(); });
      if (STILL) { rest(); return; }
      // The squares fill in, then the divider sweeps across to show that it moves. Plays again on each return, until used.
      var FILL = 1900, keys = [[100, FILL + 300], [10, FILL + 1700], [50, FILL + 2600]];
      function reset() { grid.show(0); grid.shuffle(); panel.show(); panel.build(0); s.set(100); box.classList.add("sci-filling"); playing = true; }
      reset();
      watch(box, function () {
        if (touched || !armed) return;
        armed = false;
        var t0 = null;
        raf = requestAnimationFrame(function step(ts) {
          if (t0 === null) t0 = ts;
          var t = ts - t0, p = 0.5 - Math.cos(Math.PI * Math.min(1, t / FILL)) / 2;
          if (box.classList.contains("sci-filling")) {
            grid.show(Math.round(p * n)); panel.build(p);
            if (t >= FILL) box.classList.remove("sci-filling");
          }
          if (t > keys[0][1]) {
            var k = t < keys[1][1] ? 1 : 2, a = keys[k - 1], b = keys[k], f = Math.min(1, (t - a[1]) / (b[1] - a[1]));
            s.set(a[0] + (b[0] - a[0]) * (0.5 - Math.cos(Math.PI * f) / 2));
          }
          if (t < keys[2][1]) raf = requestAnimationFrame(step); else rest();
        });
      });
      // Start over only once the counts are out of sight too
      watch(box.closest(".sci-panel") || box, function () {}, function () { if (!touched) { cancelAnimationFrame(raf); reset(); armed = true; } });
    }).catch(function (err) { panel.build(1); throw err; });
  }

  function redwoodCompare(box) {
    photo("redwoods-unburned.webp", "sci-a", box, "Unburned redwood forest beside a road, open beneath the trees.");
    photo("redwoods-burned.webp", "sci-b", box, "Burned redwood forest beside a road, with dense shrubs beneath resprouting trunks.");
    tags(box, "Unburned", "Burned");
    slider(box, "Divider between the unburned and burned forest");
    return Promise.resolve();
  }

  function alphaearthCompare(box) {
    photo("rimfire-survival.webp", "sci-a", box, "Map of the Rim Fire shaded in blues by predicted sugar pine seedling survival.");
    photo("rimfire-alphaearth.webp", "sci-b", box, "The same area in the bright pinks, blues and greens of the AlphaEarth data.");
    slider(box, "Divider between predicted seedling survival and the AlphaEarth map");
    return Promise.resolve();
  }

  var KINDS = { "castle": castle, "castle-map": castle, "castle-compare": castle, "tree-fate": treeFate, "redwood-compare": redwoodCompare, "alphaearth-compare": alphaearthCompare };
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
