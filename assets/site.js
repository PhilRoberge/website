/* philroberge.com — the few interactive bits the Squarespace site had. No dependencies. */
(function () {
  "use strict";

  var ARROW_LEFT = '<svg viewBox="0 0 44 44"><polyline points="27,10 15,22 27,34"/></svg>';
  var ARROW_RIGHT = '<svg viewBox="0 0 44 44"><polyline points="17,10 29,22 17,34"/></svg>';

  // Images that wait to load carry data-src / data-srcset until they are needed.
  function loadImg(img) {
    if (!img) return;
    if (img.getAttribute("data-srcset")) { img.srcset = img.getAttribute("data-srcset"); img.removeAttribute("data-srcset"); }
    if (img.getAttribute("data-src")) { img.src = img.getAttribute("data-src"); img.removeAttribute("data-src"); }
  }

  function readData(id) {
    var el = document.getElementById(id);
    return el ? JSON.parse(el.textContent) : null;
  }

  /* ---------- mobile "Menu" toggle ---------- */
  var menuLink = document.querySelector("#mobileMenuLink a");
  var mobileNav = document.getElementById("mobileNav");
  if (menuLink && mobileNav) {
    menuLink.addEventListener("click", function (e) {
      e.preventDefault();
      mobileNav.classList.toggle("open");
    });
  }

  /* ---------- submenu (Science): click to open ---------- */
  var folders = Array.prototype.slice.call(document.querySelectorAll("#topNav .folder, #mobileNav .folder"));
  var setFolder = function (li, open) {
    li.classList.toggle("open", open);
    li.querySelector("button").setAttribute("aria-expanded", String(open));
  };
  var topFolders = folders.filter(function (li) { return li.closest("#topNav"); });
  var closeTop = function (except) {
    topFolders.forEach(function (li) { if (li !== except) setFolder(li, false); });
  };
  folders.forEach(function (li) {
    li.querySelector("button").addEventListener("click", function () { setFolder(li, !li.classList.contains("open")); });
    // On a phone, a Science page starts with its submenu already open.
    if (li.closest("#mobileNav") && li.classList.contains("active-folder")) setFolder(li, true);
  });
  topFolders.forEach(function (li) {
    li.addEventListener("focusout", function (e) { if (e.relatedTarget && !li.contains(e.relatedTarget)) setFolder(li, false); });
  });
  document.addEventListener("click", function (e) { closeTop(e.target.closest("#topNav .folder")); });
  // A click inside an embedded app never reaches this page, but it does take focus away from it.
  window.addEventListener("blur", function () { closeTop(); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    topFolders.forEach(function (li) {
      if (!li.classList.contains("open")) return;
      setFolder(li, false);
      li.querySelector("button").focus();
    });
  });

  /* ---------- Portfolio: grid gallery block + light lightbox ---------- */
  var grid = document.querySelector(".gallery-grid");
  var gridItems = readData("gallery-data");
  if (grid && gridItems) {
    var lb = document.createElement("div");
    lb.className = "lightbox";
    lb.innerHTML =
      '<button class="lb-close" aria-label="Close">&times;</button>' +
      '<button class="lb-prev" aria-label="Previous">' + ARROW_LEFT + "</button>" +
      '<button class="lb-next" aria-label="Next">' + ARROW_RIGHT + "</button>" +
      '<div class="lightbox-stage"><figure class="lightbox-figure"><img alt=""><figcaption class="lightbox-meta"></figcaption></figure></div>';
    document.body.appendChild(lb);
    var lbImg = lb.querySelector("img"), lbMeta = lb.querySelector(".lightbox-meta"), current = 0;

    var show = function (i) {
      current = (i + gridItems.length) % gridItems.length;
      var it = gridItems[current];
      lbImg.src = it.src;
      lbImg.alt = it.title || "";
      lbMeta.innerHTML = (it.title ? '<div class="title"></div>' : "") + (it.desc ? '<div class="desc">' + it.desc + "</div>" : "");
      if (it.title) lbMeta.querySelector(".title").textContent = it.title;
    };
    var open = function (i) { show(i); lb.classList.add("open"); document.body.classList.add("lightbox-open"); };
    var close = function () { lb.classList.remove("open"); document.body.classList.remove("lightbox-open"); };

    grid.addEventListener("click", function (e) {
      var a = e.target.closest("a[data-index]");
      if (!a) return;
      e.preventDefault();
      open(parseInt(a.getAttribute("data-index"), 10));
    });
    lb.querySelector(".lb-close").addEventListener("click", close);
    lb.querySelector(".lb-prev").addEventListener("click", function () { show(current - 1); });
    lb.querySelector(".lb-next").addEventListener("click", function () { show(current + 1); });
    lb.querySelector(".lightbox-stage").addEventListener("click", function (e) {
      if (e.target === e.currentTarget) close();
      else if (e.target === lbImg) show(current + 1);
    });
    document.addEventListener("keydown", function (e) {
      if (!lb.classList.contains("open")) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") show(current - 1);
      if (e.key === "ArrowRight") show(current + 1);
    });
  }

  /* ---------- Wexley gallery collection: thumbnails + slideshow ---------- */
  var thumbList = document.getElementById("thumbList");
  var galleryItems = readData("collection-data");
  if (thumbList && galleryItems) {
    // Absolute URL of the site root ("./" or "../" relative to this page), so it works on any host or subpath.
    var root = new URL(document.body.getAttribute("data-root") || "./", location.href).href;
    var galleryUrl = root + document.body.getAttribute("data-gallery-path");

    // Pin every relative link to an absolute URL so history.pushState can't break them.
    Array.prototype.forEach.call(document.querySelectorAll("a[href]"), function (a) {
      if (!/^(#|mailto:|https?:)/.test(a.getAttribute("href"))) a.setAttribute("href", a.href);
    });


    var slideshow = document.getElementById("slideshow");
    var slides = Array.prototype.slice.call(slideshow.querySelectorAll(".slide"));
    var active = -1;
    // Lazy image paths are relative to this page; make them absolute before pushState changes the URL.
    var pageBase = location.href;
    slides.forEach(function (s) {
      var img = s.querySelector("img"), src = img.getAttribute("data-src"), set = img.getAttribute("data-srcset");
      if (src) img.setAttribute("data-src", new URL(src, pageBase).href);
      if (set) img.setAttribute("data-srcset", set.split(",").map(function (part) {
        var bits = part.trim().split(/\s+/);
        bits[0] = new URL(bits[0], pageBase).href;
        return bits.join(" ");
      }).join(", "));
    });

    // Slideshow height, measured from the live template: 600px unless the window is tall enough;
    // when opened it leaves 88px below the image, after a window resize it leaves 60px.
    var sizeSlideshow = function (resized) {
      var top = document.getElementById("galleryWrapper").getBoundingClientRect().top + window.pageYOffset;
      var h = Math.round(window.innerHeight - top - (resized ? 60 : 88));
      slideshow.style.height = (resized ? Math.max(600, h) : (h >= 650 ? h : 600)) + "px";
    };
    var showSlide = function (i, push) {
      active = (i + slides.length) % slides.length;
      slides.forEach(function (s, n) {
        s.classList.toggle("active", n === active);
        var d = Math.abs(n - active);
        if (d <= 1 || d === slides.length - 1) loadImg(s.querySelector("img"));
      });
      document.title = galleryItems[active].title + " \u2014 PHILIPPE ROBERGE";
      if (push !== false) history.pushState({ slide: active }, "", root + galleryItems[active].path);
    };
    var enterSlideshow = function (i, push) {
      document.body.classList.add("slideshow-view");
      if (window.matchMedia("(min-width: 801px)").matches) sizeSlideshow();
      showSlide(i, push);
      window.scrollTo(0, 0);
    };
    var exitSlideshow = function (push) {
      document.body.classList.remove("slideshow-view");
      document.title = document.body.getAttribute("data-gallery-title");
      if (push !== false) history.pushState({ slide: -1 }, "", galleryUrl);
    };

    thumbList.addEventListener("click", function (e) {
      var a = e.target.closest("a[data-index]");
      if (!a || window.matchMedia("(max-width: 800px)").matches) return;
      e.preventDefault();
      enterSlideshow(parseInt(a.getAttribute("data-index"), 10));
    });
    document.getElementById("backToThumbs").addEventListener("click", function (e) { e.preventDefault(); exitSlideshow(); });
    document.querySelector("#simpleControls .previous").addEventListener("click", function (e) { e.preventDefault(); showSlide(active - 1); });
    document.querySelector("#simpleControls .next").addEventListener("click", function (e) { e.preventDefault(); showSlide(active + 1); });
    slideshow.addEventListener("click", function () { showSlide(active + 1); });
    document.addEventListener("keydown", function (e) {
      if (!document.body.classList.contains("slideshow-view")) return;
      if (e.key === "ArrowLeft") showSlide(active - 1);
      if (e.key === "ArrowRight") showSlide(active + 1);
      if (e.key === "Escape") exitSlideshow();
    });
    window.addEventListener("popstate", function (e) {
      var s = e.state ? e.state.slide : -1;
      if (s >= 0) enterSlideshow(s, false); else exitSlideshow(false);
    });
    window.addEventListener("resize", function () {
      if (document.body.classList.contains("slideshow-view") && window.matchMedia("(min-width: 801px)").matches) sizeSlideshow(true);
    });

    var start = parseInt(document.body.getAttribute("data-start-slide") || "-1", 10);
    // Mobile shows every image stacked, so load them all there.
    if (window.matchMedia("(max-width: 800px)").matches) {
      slides.forEach(function (s) { loadImg(s.querySelector("img")); });
    } else if (start >= 0) {
      history.replaceState({ slide: start }, "", location.href);
      enterSlideshow(start, false);
    } else {
      history.replaceState({ slide: -1 }, "", location.href);
    }
  }

  /* ---------- cover page slideshow ---------- */
  var cover = document.querySelector(".cover");
  if (cover) {
    var cslides = Array.prototype.slice.call(cover.querySelectorAll(".slide"));
    var scrim = cover.querySelector(".scrim");
    var ci = 0;
    var loadSlide = function (n) { loadImg(cslides[n].querySelector("img")); };
    var showCover = function (n) {
      ci = n % cslides.length;
      loadSlide(ci);
      loadSlide((ci + 1) % cslides.length);
      cslides.forEach(function (s, k) { s.classList.toggle("active", k === ci); });
      scrim.style.backgroundColor = cslides[ci].getAttribute("data-scrim");
    };
    // Same focal-point crop as Squarespace: centre the focal point, clamped to the image edges.
    var placeCover = function () {
      var W = cover.clientWidth, H = cover.clientHeight, fa = W / H;
      cslides.forEach(function (s) {
        var img = s.querySelector("img"), f = (img.getAttribute("data-focal") || "0.5,0.5").split(",");
        var fx = +f[0], fy = +f[1], ar = +img.getAttribute("data-ar") || fa, off, r;
        if (ar > fa) { r = ar / fa; off = Math.min(Math.max(fx * r - 0.5, 0), r - 1); img.style.objectPosition = (off / (r - 1) * 100) + "% 50%"; }
        else if (ar < fa) { r = fa / ar; off = Math.min(Math.max(fy * r - 0.5, 0), r - 1); img.style.objectPosition = "50% " + (off / (r - 1) * 100) + "%"; }
        else img.style.objectPosition = "50% 50%";
      });
    };
    // Like the live cover page: if a word of the title is wider than the screen,
    // the title drops to 10% of the window height (and never wider than the screen).
    var h1 = cover.querySelector("h1");
    var fitTitle = function () {
      if (!h1) return;
      h1.style.fontSize = "";
      var box = h1.parentElement, bs = getComputedStyle(box);
      var avail = box.clientWidth - parseFloat(bs.paddingLeft) - parseFloat(bs.paddingRight);
      var words = h1.textContent.trim().split(/\s+/);
      var probe = document.createElement("span"), widest = 0;
      probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap";
      h1.appendChild(probe);
      words.forEach(function (w) { probe.textContent = w; widest = Math.max(widest, probe.getBoundingClientRect().width); });
      h1.removeChild(probe);
      if (widest > avail) {
        var base = parseFloat(getComputedStyle(h1).fontSize);
        h1.style.fontSize = Math.min(Math.floor(window.innerHeight * 0.1), Math.floor(base * avail / widest)) + "px";
      }
    };
    var placeAll = function () { fitTitle(); placeCover(); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitle);
    placeAll();
    window.addEventListener("resize", placeAll);
    showCover(0);
    if (cslides.length > 1) setInterval(function () { showCover(ci + 1); }, 5000);
  }
})();
