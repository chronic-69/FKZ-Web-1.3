/* Scroll-driven 3D agent workflow hero.
   Plain-JS port of the 21st.dev "dimensional workflow hero" (React + GSAP ScrollTrigger).
   Without JS, or with reduced motion, the hero stays in its readable static layout (.simple). */
(function () {
  "use strict";
  const root = document.querySelector(".af-experience");
  if (!root) return;

  const viewport = root.querySelector(".viewport");
  const scene = root.querySelector(".scene");
  const sections = Array.from(root.querySelectorAll(".service-chapter"));
  const nav = Array.from(root.querySelectorAll(".chapter-nav button"));
  const count = sections.length;
  if (!count) return;

  /* ---- Wires between nodes (both layouts) ---- */
  function drawWires(canvas) {
    const nodes = Array.from(canvas.querySelectorAll(".node"));
    const edges = JSON.parse(canvas.dataset.edges || "[]");
    const point = (n, side) => ({
      x: n.offsetLeft + (side === "right" ? n.offsetWidth : side === "left" ? 0 : n.offsetWidth / 2),
      y: n.offsetTop + (side === "bottom" ? n.offsetHeight : side === "top" ? 0 : n.offsetHeight / 2),
    });
    const d = edges
      .filter((ed) => nodes[ed.from] && nodes[ed.to])
      .map((ed) => {
        const a = point(nodes[ed.from], ed.out || "right");
        const b = point(nodes[ed.to], ed.in || "left");
        return ed.out === "bottom"
          ? `M${a.x} ${a.y} C${a.x} ${(a.y + b.y) / 2},${b.x} ${(a.y + b.y) / 2},${b.x} ${b.y}`
          : `M${a.x} ${a.y} C${(a.x + b.x) / 2} ${a.y},${(a.x + b.x) / 2} ${b.y},${b.x} ${b.y}`;
      })
      .join(" ");
    canvas.querySelectorAll(".main-wire,.signal").forEach((p) => p.setAttribute("d", d));
  }
  const canvases = Array.from(root.querySelectorAll(".canvas[data-edges]"));
  const wireObserver = new ResizeObserver((entries) => entries.forEach((en) => drawWires(en.target)));
  canvases.forEach((c) => { drawWires(c); wireObserver.observe(c); });

  /* ---- Static layout: scale 800px panels down to the column width ---- */
  const scaleObserver = new ResizeObserver(() => {
    sections.forEach((section) => {
      const stage = section.querySelector(".stage");
      const width = stage ? stage.clientWidth : section.clientWidth;
      section.style.setProperty("--panel-scale", String(Math.min(1, width / 800)));
    });
  });
  sections.forEach((s) => scaleObserver.observe(s.querySelector(".stage")));

  /* ---- Static-layout navigation (used before GSAP loads, or with reduced motion) ---- */
  let timeline = null;
  const INTRO = 1, CHAPTER = 5, FINALE_OFFSET = 4.2, FINALE_HOLD = 0.8;
  const VIEWPORTS_PER_CHAPTER = 1.05, MAX_CHAPTER_SCROLL = 1050, SCRUB = 0.65;
  const finaleAt = INTRO + (count - 1) * CHAPTER + FINALE_OFFSET;

  function scrollToPosition(at, behavior) {
    const tl = timeline, st = tl && tl.scrollTrigger;
    if (tl && st) {
      const time = at < 0 ? 0 : at >= count ? finaleAt + 0.85 : tl.labels["flow-" + at];
      window.scrollTo({ top: st.start + (time / tl.duration()) * (st.end - st.start), behavior });
      return;
    }
    const target = at < 0 ? root : at >= count ? root.querySelector(".flow-finale") : sections[at];
    if (target) target.scrollIntoView({ behavior: "auto", block: "start" });
  }
  root.querySelectorAll("[data-goto]").forEach((b) =>
    b.addEventListener("click", () => scrollToPosition(Number(b.dataset.goto), "smooth")));
  nav.forEach((b, i) => b.addEventListener("click", () => scrollToPosition(i, "smooth")));

  const gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
  if (!gsap || !ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  const kinds = sections.map((s) => s.dataset.kind);
  let panelFit = 0.85, stageY = 0.45, introFit = 0.6, introY = 0.45, introHidden = false, layout = "desktop";
  let fittedWidth = 0, fittedWindowHeight = 0;

  const copyBottom = () =>
    Math.max(...Array.from(root.querySelectorAll(".intro,.flow-copy"), (c) => c.offsetTop + c.offsetHeight));

  function fitScene() {
    const width = root.clientWidth;
    const height = window.innerHeight;
    layout = height < 500 ? "short" : width <= 900 ? "phone" : "desktop";
    root.dataset.layout = layout;
    const sceneHeight = viewport.clientHeight;
    fittedWidth = width;
    fittedWindowHeight = height;
    if (layout === "phone") {
      // Phone panels are 640px wide (see hero-flow.css). Fit each chapter panel into the gap
      // between the tallest chapter copy and the chapter buttons, as large as the width allows.
      const navEl = root.querySelector(".chapter-nav");
      const navTop = navEl ? navEl.offsetTop : sceneHeight - 90;
      const bottomOf = (sel) => Math.max(0, ...Array.from(root.querySelectorAll(sel), (c) => c.offsetTop + c.offsetHeight));
      const top = bottomOf(".flow-copy") + 14;
      const avail = Math.max(120, navTop - 12 - top);
      panelFit = Math.max(0.2, Math.min((width * 0.9) / 640, avail / 500, 0.9));
      stageY = (top + avail / 2) / sceneHeight;
      // The opening fan sits between the intro text and the buttons.
      const introTop = bottomOf(".intro") + 8;
      const introAvail = Math.max(100, navTop - 8 - introTop);
      // Too little room under the intro text on short phones: show the panels from the first chapter instead.
      introHidden = navTop - 8 - introTop < 150;
      introFit = Math.max(0.2, Math.min(panelFit * 0.92, introAvail / 520));
      introY = (introTop + introAvail / 2) / sceneHeight;
    } else if (layout === "short") {
      introHidden = false;
      panelFit = Math.min((width * 0.48) / 800, (sceneHeight - 100) / 470);
      stageY = 0.43;
    } else {
      introHidden = false;
      // Fill the right side of the screen: as large as the width and height allow.
      panelFit = width < 1100 ? 0.68 : Math.max(0.7, Math.min(1.12, (width * 0.56) / 800, (sceneHeight - 250) / 470));
      stageY = 0.47;
    }
    root.style.setProperty("--panel-fit", String(panelFit));
    root.style.setProperty("--stage-y", stageY * 100 + "%");
  }

  let mm = null;
  function build(resumeProgress) {
    mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      root.classList.remove("simple");
      fitScene();

      const panels = Array.from(root.querySelectorAll(".flow-panel"));
      const copies = Array.from(root.querySelectorAll(".flow-copy"));
      const stages = Array.from(root.querySelectorAll(".stage"));
      const intro = root.querySelector(".intro");
      const finale = root.querySelector(".flow-finale");
      const chrome = root.querySelectorAll(".chapter-nav,.scroll-hint");
      const mid = (count - 1) / 2;
      const midIndex = Math.round(mid);
      // Same overall fan width however many chapters there are (tuned for 4).
      const fanStep = count > 1 ? 3 / (count - 1) : 1;

      const stageAt = (left, top) => ({
        x: (_, el) => scene.clientWidth * left - el.offsetLeft,
        y: (_, el) => scene.clientHeight * top - el.offsetTop,
      });

      gsap.set(stages, { xPercent: -50, yPercent: -50, x: 0, y: 0 });
      if (layout === "phone") gsap.set(stages, stageAt(0.5, introY));
      gsap.set(panels, { xPercent: -50, yPercent: -50, transformPerspective: 1500, transformOrigin: "50% 50%" });
      panels.forEach((p, i) =>
        gsap.set(p, {
          x: layout === "desktop" ? (scene.clientWidth < 1100 ? 60 : 150) + (i - mid) * fanStep * (scene.clientWidth < 1100 ? 120 : 230) : (i - mid) * fanStep * Math.min(40, scene.clientWidth * 0.08),
          y: layout === "desktop" ? 30 + i * 12 * fanStep : 4 + i * 4 * fanStep,
          z: -i * 100 * fanStep,
          rotationY: layout === "phone" ? -18 : -32,
          rotationX: layout === "phone" ? 8 : 12,
          rotationZ: layout === "phone" ? -2 : -3,
          scale: layout === "desktop" ? (scene.clientWidth < 1100 ? 0.55 : Math.min(0.72, panelFit * 0.72)) : layout === "phone" ? introFit : panelFit * 0.8,
          autoAlpha: introHidden ? 0 : i === 0 ? 1 : 0.9,
          zIndex: count - i,
        }));
      // Keep the fanned deck inside the viewport.
      for (let pass = 0; pass < 3 && count > 1; pass++) {
        const overflow = panels[count - 1].getBoundingClientRect().right - viewport.getBoundingClientRect().right + (layout === "desktop" ? 40 : 12);
        if (overflow <= 1) break;
        panels.forEach((p, i) => gsap.set(p, { x: "-=" + (overflow * i) / (count - 1) }));
      }
      gsap.set(copies, { autoAlpha: 0, y: 20 });
      gsap.set(finale, { autoAlpha: 0, y: 30 });
      kinds.forEach((kind, i) => {
        if (kind !== "build") return;
        const scenes = panels[i].querySelectorAll(".build-scene");
        gsap.set(scenes, { autoAlpha: 0, x: 35 });
        gsap.set(scenes[0], { autoAlpha: 1, x: 0 });
      });

      const tl = gsap.timeline({
        defaults: { ease: "power2.inOut" },
        onUpdate() {
          const time = this.time();
          const active = time < INTRO - 0.3 || time >= finaleAt ? -1 : Math.min(count - 1, Math.max(0, Math.floor((time - INTRO) / CHAPTER)));
          nav.forEach((button, i) => {
            button.classList.toggle("active", i === active);
            if (i === active) button.setAttribute("aria-current", "step");
            else button.removeAttribute("aria-current");
          });
          copies.forEach((copy, i) => copy.setAttribute("aria-hidden", String(i !== active)));
        },
        scrollTrigger: {
          trigger: root.querySelector(".experience-section"),
          start: "top top",
          end: () => "+=" + Math.min(viewport.clientHeight * VIEWPORTS_PER_CHAPTER, MAX_CHAPTER_SCROLL) * count,
          pin: viewport,
          // A wrapper that already exists in the HTML, so pinning doesn't move the hero in the DOM (a move counts as a new paint and delays LCP).
          pinSpacer: root.querySelector(".hero-pin"),
          scrub: SCRUB,
          invalidateOnRefresh: true,
        },
      });
      timeline = tl;

      tl.to(intro, { autoAlpha: 0, y: -40, duration: 0.65 }, 0).to(
        stages, Object.assign(stageAt(layout === "phone" ? 0.5 : layout === "short" ? 0.75 : 0.655, stageY), { duration: 1 }), 0);

      kinds.forEach((kind, i) => {
        const t = INTRO + i * CHAPTER;
        tl.addLabel("flow-" + i, t + 0.6);
        panels.forEach((panel, j) =>
          tl.to(panel, {
            x: j === i ? 0 : j < i ? -580 : 530,
            y: j === i ? 0 : 40,
            z: j === i ? 50 : -500,
            rotationY: j === i ? (layout === "phone" ? -3 : -8) : j < i ? 35 : -35,
            rotationX: j === i ? (layout === "phone" ? 2 : 5) : 12,
            rotationZ: 0,
            scale: () => (j === i ? panelFit : panelFit * 0.74),
            autoAlpha: j === i ? 1 : 0,
            zIndex: j === i ? 10 : 1,
            duration: 1,
          }, t - 0.7));
        tl.to(copies[i], { autoAlpha: 1, y: 0, duration: 0.55 }, t);
        const items = copies[i].querySelectorAll("li");

        if (kind === "build") {
          const scenes = Array.from(panels[i].querySelectorAll(".build-scene"));
          scenes.forEach((sc, j) => {
            const at = t + 0.35 + j * 1.08;
            if (j > 0)
              tl.to(scenes[j - 1], { autoAlpha: 0, x: -35, duration: 0.35 }, at)
                .to(sc, { autoAlpha: 1, x: 0, duration: 0.45 }, at + 0.1);
            if (items[j]) tl.to(items[j], { opacity: 1, duration: 0.3 }, at);
          });
        } else {
          tl.fromTo(panels[i].querySelector(".signal"), { strokeDashoffset: 0 },
            { strokeDashoffset: -290, duration: 3.4, ease: "none", immediateRender: false }, t + 0.3);
          copies[i].querySelectorAll("li").forEach((_, j) => {
            const at = t + 0.4 + j * 0.9;
            const faces = panels[i].querySelectorAll(`.node[data-step="${j}"] .node-face`);
            const glows = panels[i].querySelectorAll(`.node[data-step="${j}"] .node-glow`);
            if (!faces.length) return;
            tl.to(faces, { z: 45, y: -8, scale: 1.04, duration: 0.28 }, at)
              .to(glows, { opacity: 1, duration: 0.28 }, at)
              .to(faces, { z: 0, y: 0, scale: 1, duration: 0.25 }, at + 0.45)
              .to(glows, { opacity: 0, duration: 0.25 }, at + 0.45);
            if (items[j]) tl.to(items[j], { opacity: 1, duration: 0.25 }, at);
          });
        }
        tl.to(copies[i], { autoAlpha: 0, y: -20, duration: 0.4 }, t + 3.8);
      });

      tl.to(stages, Object.assign(stageAt(0.5, 0.48), { duration: 1.1 }), finaleAt)
        .to(chrome, { autoAlpha: 0, duration: 0.5 }, finaleAt);
      panels.forEach((p, i) =>
        tl.to(p, {
          x: () => (i - mid) * Math.min(320, scene.clientWidth * 0.25),
          y: i === midIndex ? 145 : -95,
          z: -200,
          scale: () => (layout === "desktop" ? Math.min(0.62, panelFit * 0.6) : panelFit * 0.8),
          rotationY: (i - mid) * -12,
          rotationX: 5,
          rotationZ: (i - mid) * 2,
          autoAlpha: 0.16,
          duration: 1.1,
        }, finaleAt));
      tl.to(finale, { autoAlpha: 1, y: 0, duration: 0.85 }, finaleAt + 0.55).to({}, { duration: FINALE_HOLD });

      if (resumeProgress != null) {
        requestAnimationFrame(() => {
          ScrollTrigger.refresh();
          const st = tl.scrollTrigger;
          window.scrollTo({ top: st.start + resumeProgress * (st.end - st.start), behavior: "instant" });
        });
      }

      return () => {
        root.classList.add("simple");
        timeline = null;
        copies.forEach((c) => c.removeAttribute("aria-hidden"));
        nav.forEach((n) => { n.classList.remove("active"); n.removeAttribute("aria-current"); });
      };
    });
  }

  build(null);

  /* Rebuild the poses when the width changes or the phone rotates.
     Small height changes (mobile address bar) are ignored to avoid jumps while scrolling. */
  let rebuildTimer = 0;
  function maybeRebuild() {
    const widthChanged = Math.abs(root.clientWidth - fittedWidth) > 1;
    const heightChanged = Math.abs(window.innerHeight - fittedWindowHeight) > 120;
    if (!timeline || (!widthChanged && !heightChanged)) return;
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(() => {
      const st = timeline && timeline.scrollTrigger;
      const progress = st && st.isActive ? st.progress : null;
      mm.revert();
      build(progress);
    }, 150);
  }
  window.addEventListener("resize", maybeRebuild);
  window.addEventListener("orientationchange", maybeRebuild);

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
