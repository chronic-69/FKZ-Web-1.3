// Forms (audit request and Playbook signup): validate, then submit to Web3Forms without leaving the page.
(function () {
  const defaults = {
    "quote-form": {
      invalid: "Add your name and a valid email so we can reply.",
      ok: "Request sent. We'll reply within one business day.",
      fail: "Your request didn't send. Try again, or email hello@fkzequities.com.",
    },
  };
  ["quote-form", "signup-form"].forEach(function (id) {
    const form = document.getElementById(id);
    if (!form) return;
    const msg = Object.assign({
      invalid: "Fill in the required fields.",
      ok: "Sent.",
      fail: "That didn't go through. Try again, or email hello@fkzequities.com.",
    }, defaults[id] || {}, form.dataset);
    const status = form.querySelector(".form-status");
    const button = form.querySelector('button[type="submit"]');

    function setStatus(text, state) {
      status.textContent = text;
      status.dataset.state = state || "";
    }

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      let firstInvalid = null;
      form.querySelectorAll("[required]").forEach(function (field) {
        const ok = field.type === "checkbox" ? field.checked : field.value.trim() !== "" && field.checkValidity();
        field.setAttribute("aria-invalid", ok ? "false" : "true");
        if (!ok && !firstInvalid) firstInvalid = field;
      });
      if (firstInvalid) {
        setStatus(firstInvalid.dataset.msg || msg.invalid, "error");
        firstInvalid.focus();
        return;
      }

      const key = form.querySelector('[name="access_key"]').value;
      if (!key || key.indexOf("YOUR_") === 0) {
        setStatus("This form isn't connected yet. Email hello@fkzequities.com instead.", "error");
        return;
      }

      button.disabled = true;
      setStatus("Sending…", "");
      try {
        const response = await fetch(form.action, {
          method: "POST",
          headers: { Accept: "application/json" },
          body: new FormData(form),
        });
        const result = await response.json().catch(function () { return {}; });
        if (response.ok && result.success !== false) {
          form.reset();
          setStatus(msg.ok, "ok");
          const reveal = form.querySelector(".guide-dl");
          if (reveal) { reveal.hidden = false; reveal.focus(); }
        } else {
          setStatus(msg.fail, "error");
        }
      } catch (error) {
        setStatus(msg.fail, "error");
      } finally {
        button.disabled = false;
      }
    });
  });
})();

// Header: floats after a short scroll; mobile menu toggle.
(function () {
  const header = document.querySelector(".site-header");
  if (!header) return;
  const onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 10); };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  const toggle = header.querySelector(".hdr-toggle");
  const menu = document.getElementById("mobile-menu");
  if (!toggle || !menu) return;
  function setOpen(open) {
    header.classList.toggle("is-open", open);
    menu.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.style.overflow = open ? "hidden" : "";
  }
  toggle.addEventListener("click", function () { setOpen(menu.hidden); });
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !menu.hidden) { setOpen(false); toggle.focus(); }
  });
  window.matchMedia("(min-width: 901px)").addEventListener("change", function (e) { if (e.matches) setOpen(false); });
})();

// Tabs: hero agent scenes (auto-rotate) and the agent showcase.
(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function setupTabs(list, onUserSelect) {
    const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
    function select(tab, focus) {
      tabs.forEach(function (t) {
        const on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).classList.toggle("is-active", on);
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { select(tab); if (onUserSelect) onUserSelect(); });
      tab.addEventListener("keydown", function (e) {
        let next = null;
        if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
        if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (next) { e.preventDefault(); select(next, true); if (onUserSelect) onUserSelect(); }
      });
    });
    return { tabs: tabs, select: select };
  }

  const showcase = document.querySelector(".uc-tabs");
  if (showcase) setupTabs(showcase);

  const heroList = document.querySelector(".al-tabs");
  if (!heroList) return;
  const card = heroList.closest(".agentlog");
  const progress = card.querySelector(".al-progress");
  const bar = progress && progress.querySelector("span");
  let auto = !reduce && !!bar;

  function startProgress() {
    if (!auto) return;
    progress.classList.remove("is-running");
    void progress.offsetWidth; // restart the CSS animation
    progress.classList.add("is-running");
  }
  function stopAuto() {
    auto = false;
    if (progress) { progress.classList.remove("is-running"); progress.classList.add("is-stopped"); }
  }

  const hero = setupTabs(heroList, stopAuto);
  if (!auto) { stopAuto(); return; }

  // The progress bar is the timer: when it fills, show the next scene.
  bar.addEventListener("animationend", function () {
    if (!auto) return;
    const current = hero.tabs.findIndex(function (t) { return t.getAttribute("aria-selected") === "true"; });
    hero.select(hero.tabs[(current + 1) % hero.tabs.length]);
    startProgress();
  });
  card.addEventListener("mouseenter", function () { progress.style.setProperty("--ps", "paused"); });
  card.addEventListener("mouseleave", function () { progress.style.setProperty("--ps", "running"); });
  startProgress();
})();

/* Pricing receipts: preselect the plan in the audit form */
(function () {
  var select = document.getElementById("f-want");
  if (!select) return;
  document.querySelectorAll(".r-cta[data-plan]").forEach(function (link) {
    link.addEventListener("click", function () {
      var want = link.getAttribute("data-plan");
      Array.prototype.forEach.call(select.options, function (o) { if (o.text === want) select.value = o.value; });
    });
  });
})();

/* Agent plan receipt: pick an agent, update its lines and price */
(function () {
  var pick = document.getElementById("agent-pick");
  var dataEl = document.getElementById("agent-data");
  if (!pick || !dataEl) return;
  var data = JSON.parse(dataEl.textContent);
  var list = document.getElementById("agent-lines");
  var band = document.getElementById("agent-band");
  var price = document.getElementById("agent-price");
  var total = document.getElementById("agent-total");
  var cta = document.getElementById("agent-cta");
  var shared = ["500 conversations a month", "Monthly results report", "Works with your current site"];

  function item(text) {
    var li = document.createElement("li");
    var a = document.createElement("span"); a.textContent = text;
    var dots = document.createElement("i"); dots.setAttribute("aria-hidden", "true");
    var b = document.createElement("span"); b.textContent = "Incl";
    li.append(a, dots, b);
    return li;
  }
  function render() {
    var a = data[pick.value];
    if (!a) return;
    list.replaceChildren.apply(list, a.lines.concat(shared).map(item));
    band.textContent = a.band + " agent";
    price.textContent = total.textContent = "$" + a.price + ".00";
    cta.setAttribute("data-agent", a.name);
  }
  pick.addEventListener("change", render);
  render();

  cta.addEventListener("click", function () {
    var msg = document.getElementById("f-message");
    var a = data[pick.value];
    if (msg && a && !msg.value.trim()) msg.value = "Agent I picked: " + a.name + " (" + a.band + ", $" + a.price + "/mo)";
  });
})();
