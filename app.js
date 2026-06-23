/* =========================================================================
   Email Editor deck - present-first navigation, lightbox, speaker notes.
   No dependencies. Plain ES.
   ========================================================================= */
(function () {
  "use strict";

  var deck = document.querySelector(".deck");
  var slides = Array.prototype.slice.call(document.querySelectorAll(".slide"));
  var dotsWrap = document.querySelector(".dots");
  var progress = document.querySelector(".progress");
  var count = document.querySelector(".count .now");
  var totalEl = document.querySelector(".count .total");
  var notes = document.querySelector(".notes");
  var hint = document.querySelector(".hint");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var current = 0;
  var notesOpen = false;

  totalEl.textContent = String(slides.length).padStart(2, "0");

  /* ---- section indicator ------------------------------------------------- */
  var topleft = document.querySelector(".topbar .left");
  var brandHTML = topleft.innerHTML;
  // sticky: a slide with data-section sets the running section (including "");
  // slides without it inherit the previous one. Intro slides stay "".
  var run = "";
  var sectionOf = slides.map(function (s) {
    if (s.dataset.section !== undefined) run = s.dataset.section;
    return run;
  });
  var curSection = sectionOf[0];

  function updateSection(sec) {
    if (sec) {
      topleft.textContent = sec;
      topleft.classList.add("in-section");
    } else {
      topleft.innerHTML = brandHTML;
      topleft.classList.remove("in-section");
    }
    // animate the title in (restart the keyframe)
    topleft.classList.remove("swap");
    void topleft.offsetWidth;
    topleft.classList.add("swap");
  }

  /* ---- side dots --------------------------------------------------------- */
  slides.forEach(function (s, i) {
    var b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", "Go to slide " + (i + 1));
    b.addEventListener("click", function () { go(i); });
    dotsWrap.appendChild(b);
  });
  var dots = Array.prototype.slice.call(dotsWrap.children);

  /* ---- which slide is active -------------------------------------------- */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting && e.intersectionRatio >= 0.5) {
        var i = slides.indexOf(e.target);
        if (i !== -1) setActive(i);
        e.target.classList.add("in-view");
      }
    });
  }, { root: deck, threshold: [0.5, 0.75] });
  slides.forEach(function (s) { io.observe(s); });

  function setActive(i) {
    if (i === current) return;
    current = i;
    dots.forEach(function (d, di) { d.setAttribute("aria-current", di === i ? "true" : "false"); });
    progress.style.transform = "scaleX(" + (i / (slides.length - 1)) + ")";
    count.textContent = String(i + 1).padStart(2, "0");

    var ink = slides[i].dataset.theme === "ink";
    document.body.setAttribute("data-theme", ink ? "ink" : "paper");
    dotsWrap.classList.toggle("on-ink", ink);

    if (sectionOf[i] !== curSection) {
      curSection = sectionOf[i];
      updateSection(curSection);
    }

    // restart any embedded panel prototype from its welcome state on arrival
    var panel = slides[i].querySelector("iframe[data-panel]");
    if (panel && panel.contentWindow) {
      try { panel.contentWindow.postMessage("panel:restart", "*"); } catch (err) {}
    }

    if (notesOpen) renderNotes();
  }

  /* ---- navigation -------------------------------------------------------- */
  function go(i) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    slides[i].scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }
  function next() { go(current + 1); }
  function prev() { go(current - 1); }

  /* ---- keyboard ---------------------------------------------------------- */
  document.addEventListener("keydown", function (e) {
    if (lb.open) { lbKeys(e); return; }
    switch (e.key) {
      case "ArrowRight": case "ArrowDown": case "PageDown": case " ":
        e.preventDefault(); next(); break;
      case "ArrowLeft": case "ArrowUp": case "PageUp":
        e.preventDefault(); prev(); break;
      case "Home": e.preventDefault(); go(0); break;
      case "End": e.preventDefault(); go(slides.length - 1); break;
      case "n": case "N": toggleNotes(); break;
      case "Escape": if (notesOpen) toggleNotes(); break;
    }
    fadeHint(true);
  });

  /* ---- speaker notes ----------------------------------------------------- */
  function renderNotes() {
    var n = slides[current].dataset.notes || "";
    notes.innerHTML = n ? '<div class="lbl">Speaker notes - slide ' + (current + 1) + '</div>' + n : "";
  }
  function toggleNotes() {
    notesOpen = !notesOpen;
    notes.classList.toggle("open", notesOpen);
    if (notesOpen) renderNotes();
  }

  /* ---- hint auto-fade ---------------------------------------------------- */
  var hintTimer;
  function fadeHint(reset) {
    if (!hint) return;
    if (reset) { hint.classList.remove("fade"); clearTimeout(hintTimer); }
    hintTimer = setTimeout(function () { hint.classList.add("fade"); }, 5000);
  }
  fadeHint(true);

  /* ---- lightbox ---------------------------------------------------------- */
  var lb = {
    el: document.querySelector(".lightbox"),
    img: document.querySelector(".lightbox img"),
    cap: document.querySelector(".lightbox figcaption"),
    open: false,
    list: [],
    idx: 0
  };

  // current set of zoomable (loaded, non-placeholder) images, computed fresh
  function currentZoomables() {
    return Array.prototype.slice
      .call(document.querySelectorAll("figure.shot img"))
      .filter(function (img) { return !img.closest("figure").classList.contains("is-missing"); });
  }
  // single delegated handler - no stale indices, no double-binding
  document.addEventListener("click", function (e) {
    var img = e.target.closest ? e.target.closest("figure.shot img") : null;
    if (!img) return;
    var list = currentZoomables();
    var i = list.indexOf(img);
    if (i !== -1) openLB(list, i);
  });
  function openLB(list, i) {
    if (!list.length) return;
    lb.list = list; lb.idx = i; lb.open = true;
    paintLB();
    lb.el.classList.add("open");
    lb.el.setAttribute("aria-hidden", "false");
  }
  function paintLB() {
    var src = lb.list[lb.idx];
    lb.img.src = src.src;
    lb.img.alt = src.alt || "";
    var fc = src.closest("figure").querySelector("figcaption");
    lb.cap.textContent = fc ? fc.textContent : (src.alt || "");
  }
  function closeLB() { lb.open = false; lb.el.classList.remove("open"); lb.el.setAttribute("aria-hidden", "true"); }
  function lbStep(d) { lb.idx = (lb.idx + d + lb.list.length) % lb.list.length; paintLB(); }
  function lbKeys(e) {
    if (e.key === "Escape") { e.preventDefault(); closeLB(); }
    else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); lbStep(1); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); lbStep(-1); }
  }
  lb.el.addEventListener("click", function (e) { if (e.target === lb.el) closeLB(); });
  document.querySelector(".lb-close").addEventListener("click", closeLB);
  document.querySelector(".lb-prev").addEventListener("click", function () { lbStep(-1); });
  document.querySelector(".lb-next").addEventListener("click", function () { lbStep(1); });

  /* ---- mark missing images so placeholders show ------------------------- */
  function wireImages() {
    Array.prototype.slice.call(document.querySelectorAll("figure.shot img")).forEach(function (img) {
      function fail() { img.closest("figure").classList.add("is-missing"); }
      if (!img.getAttribute("src")) { fail(); return; }
      if (img.complete && img.naturalWidth === 0) fail();
      img.addEventListener("error", fail);
      img.addEventListener("load", function () {
        if (img.naturalWidth === 0) fail();
      });
    });
  }

  /* ---- init -------------------------------------------------------------- */
  wireImages();
  setActive(0);
  slides[0].classList.add("in-view");
})();
