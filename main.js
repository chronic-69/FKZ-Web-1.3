// Age gate: a form's send button stays blocked until its "I'm 18 or older" box is checked.
// We don't collect information from minors (see /privacy.html#age).
(function () {
  document.querySelectorAll("form").forEach(function (form) {
    const box = form.querySelector("[data-age-gate]");
    const button = form.querySelector('button[type="submit"]');
    if (!box || !button) return;
    const status = form.querySelector(".form-status");
    const sync = function () {
      button.setAttribute("aria-disabled", box.checked ? "false" : "true");
      if (box.checked) {
        box.removeAttribute("aria-invalid");
        if (status && status.textContent === box.dataset.msg) { status.textContent = ""; status.dataset.state = ""; }
      }
    };
    box.addEventListener("change", sync);
    form.addEventListener("reset", function () { setTimeout(sync, 0); });
    // Capture phase, so a blocked click never reaches the form's submit handlers.
    button.addEventListener("click", function (e) {
      if (box.checked) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      box.setAttribute("aria-invalid", "true");
      if (status) { status.textContent = box.dataset.msg; status.dataset.state = "error"; }
      box.focus();
    }, true);
    sync();
  });
})();

// Audit form: four short steps, easy taps first and contact details last.
// Progress is saved on the visitor's own device (cleared after sending). Without JS it stays one plain form.
(function () {
  const form = document.querySelector("form[data-steps]");
  if (!form) return;
  const KEY = "fkz-audit-form-v1", MAX_AGE = 7 * 24 * 3600 * 1000, TOTAL = 4;
  const fieldsets = Array.from(form.querySelectorAll(".qf-step"));
  const progress = form.querySelector(".qf-progress");
  const label = form.querySelector("[data-step-label]");
  const timeLeft = form.querySelector("[data-time-left]");
  const bar = form.querySelector("[data-bar]");
  const back = form.querySelector("[data-back]");
  const next = form.querySelector("[data-next]");
  const submit = form.querySelector(".qf-submit");
  const status = form.querySelector(".form-status");
  const email = form.querySelector("#f-email");
  const phone = form.querySelector("#f-phone");
  const suggest = form.querySelector("[data-suggest]");
  const TIMES = ["", "About 45 seconds", "About 30 seconds", "About 15 seconds", "Last step"];
  let step = 1;

  form.classList.add("is-stepped");
  progress.hidden = false;
  back.hidden = false;

  const path = () => { const r = form.querySelector('input[name="for"]:checked'); return r ? r.dataset.path : "biz"; };
  const onPath = (fs) => !fs.dataset.show || fs.dataset.show === path();
  const current = () => fieldsets.filter((fs) => Number(fs.dataset.step) === step && onPath(fs));

  function say(text, state) { status.textContent = text; status.dataset.state = state || ""; }

  function collect() {
    form.querySelectorAll("[data-collect]").forEach((h) => {
      h.value = Array.from(form.querySelectorAll(`[data-group="${h.dataset.collect}"]:checked`), (c) => c.value).join(", ");
    });
  }

  // Step 3 asks one question: the one for their top goal (blocks are in priority order).
  // Hidden questions are disabled, so they are not sent.
  function syncBlocks() {
    const picked = new Set(Array.from(form.querySelectorAll('[data-group="goals"]:checked'), (c) => c.value));
    let shown = false;
    form.querySelectorAll(".qf-block").forEach((blk) => {
      const on = !shown && blk.dataset.goals.split("|").some((g) => picked.has(g));
      if (on) shown = true;
      blk.hidden = !on;
      blk.querySelectorAll("input").forEach((i) => { i.disabled = !on; });
    });
  }

  // Choosing Text shows the texting disclosure (TCPA / carrier rules).
  const sms = form.querySelector("[data-sms]");
  function syncSms() {
    const pick = form.querySelector('input[name="contact_by"]:checked');
    if (sms) sms.hidden = !(pick && pick.value === "Text");
  }

  function show(n, focus) {
    step = Math.max(1, Math.min(TOTAL, n));
    syncBlocks();
    syncSms();
    // Fields off the chosen path are disabled, so they are neither checked nor sent.
    fieldsets.forEach((fs) => {
      fs.disabled = !onPath(fs);
      fs.hidden = Number(fs.dataset.step) !== step || !onPath(fs);
    });
    label.textContent = `Step ${step} of ${TOTAL}`;
    timeLeft.textContent = TIMES[step];
    bar.style.setProperty("width", (step / TOTAL) * 100 + "%");
    back.hidden = step === 1;
    next.hidden = step === TOTAL || step === 1;
    submit.hidden = step !== TOTAL;
    say("");
    if (focus) {
      const first = current()[0];
      const target = first && (first.querySelector("legend") || first.querySelector("input,textarea"));
      if (target) { target.setAttribute("tabindex", "-1"); target.focus({ preventScroll: true }); }
      const top = form.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.6) form.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    save();
  }

  /* ---- Field checks ---- */
  const digits = (v) => v.replace(/\D/g, "");
  function phoneOk() {
    const d = digits(phone.value);
    return phone.value.trim().startsWith("+") ? d.length >= 8 && d.length <= 15 : d.length === 10 || (d.length === 11 && d[0] === "1");
  }
  function check(field, quiet) {
    if (field === phone) phone.setCustomValidity(phone.value.trim() && !phoneOk() ? "phone" : "");
    const ok = field.value.trim() !== "" && field.checkValidity();
    const err = form.querySelector(`[data-err-for="${field.id}"]`);
    if (!quiet) {
      field.setAttribute("aria-invalid", ok ? "false" : "true");
      if (err) { err.textContent = ok ? "" : field.dataset.msg; err.hidden = ok; }
      if (err) field.setAttribute("aria-describedby", err.id || (err.id = "err-" + field.id));
    }
    return ok;
  }
  function stepValid() {
    if (step === 1 && !form.querySelector('input[name="for"]:checked')) { say("Pick one to continue.", "error"); return false; }
    if (step === 2) {
      const group = path() === "ind" ? "personal_goals" : "goals";
      if (!form.querySelector(`[data-group="${group}"]:checked`)) { say("Pick at least one to continue.", "error"); return false; }
    }
    let first = null;
    current().forEach((fs) => fs.querySelectorAll("input[required],textarea[required]").forEach((f) => {
      if (f.type !== "radio" && !check(f) && !first) first = f;
    }));
    if (first) { say("Check the highlighted field above.", "error"); first.focus(); return false; }
    return true;
  }

  /* ---- Navigation ---- */
  next.addEventListener("click", () => { if (stepValid()) show(step + 1, true); });
  back.addEventListener("click", () => show(step - 1, true));
  form.addEventListener("change", (e) => {
    const t = e.target;
    if (t.name === "for") setTimeout(() => { if (step === 1) show(2, true); }, 220);
    if (t.dataset.group) { collect(); syncBlocks(); }
    if (t.name === "contact_by") syncSms();
    save();
  });
  form.addEventListener("input", save);
  // Runs before the shared submit handler: earlier steps advance instead of sending.
  form.addEventListener("submit", (e) => {
    collect();
    if (step < TOTAL) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (stepValid()) show(step + 1, true);
      return;
    }
    let first = null;
    [form.querySelector("#f-name"), email, phone].forEach((f) => { if (!check(f) && !first) first = f; });
    if (first) { e.preventDefault(); e.stopImmediatePropagation(); say("Name, email and phone are needed to send your plan.", "error"); first.focus(); return; }
    const age = form.querySelector("[data-age-gate]");
    if (age && !age.checked) { e.preventDefault(); e.stopImmediatePropagation(); age.setAttribute("aria-invalid", "true"); say(age.dataset.msg, "error"); age.focus(); }
  });
  form.addEventListener("form:sent", () => {
    form.querySelector("#f-want").value = "Not sure yet";
    form.querySelectorAll("[aria-invalid]").forEach((f) => f.removeAttribute("aria-invalid"));
    suggest.hidden = true;
    const msg = status.textContent;
    show(1, false);
    try { localStorage.removeItem(KEY); } catch (_) {}
    say(msg, "ok");
  });

  [form.querySelector("#f-name"), email, phone].forEach((f) => {
    f.addEventListener("blur", () => { if (f.value.trim()) check(f); });
    f.addEventListener("input", () => { if (f.getAttribute("aria-invalid") === "true") check(f); });
  });

  /* ---- Phone: format US numbers as typed ---- */
  phone.addEventListener("input", (e) => {
    if (e.inputType && e.inputType.startsWith("delete")) return;
    const v = phone.value;
    if (v.trim().startsWith("+")) return;
    let d = digits(v);
    if (d.length === 11 && d[0] === "1") d = d.slice(1);
    if (d.length > 10) return;
    phone.value = d.length > 6 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : d.length > 3 ? `(${d.slice(0, 3)}) ${d.slice(3)}` : d;
  });

  /* ---- Email: catch common domain typos ---- */
  const DOMAINS = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com", "aol.com", "live.com", "msn.com", "me.com", "comcast.net", "verizon.net", "att.net"];
  function dist(a, b) {
    const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) m[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  }
  email.addEventListener("blur", () => {
    suggest.hidden = true;
    const [user, domain] = email.value.trim().toLowerCase().split("@");
    if (!user || !domain || DOMAINS.includes(domain)) return;
    const best = DOMAINS.map((d) => [d, dist(domain, d)]).sort((a, b) => a[1] - b[1])[0];
    if (best[1] > 0 && best[1] <= 2) {
      const fixed = `${user}@${best[0]}`;
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "qf-fix"; btn.textContent = fixed;
      btn.addEventListener("click", () => { email.value = fixed; suggest.hidden = true; check(email); save(); email.focus(); });
      suggest.replaceChildren("Did you mean ", btn, "?");
      suggest.hidden = false;
    }
  });

  /* ---- Save and restore progress ---- */
  const SKIP = new Set(["access_key", "subject", "from_name", "botcheck", "age_confirm"]);
  function save() {
    try {
      const values = {};
      form.querySelectorAll("input,textarea").forEach((f) => {
        const k = f.name || (f.dataset.group && f.dataset.group + ":" + f.value);
        if (!k || SKIP.has(f.name) || f.type === "hidden") return;
        if (f.type === "radio") { if (f.checked) values[f.name] = f.value; }
        else if (f.type === "checkbox") { if (f.checked) values[k] = true; }
        else if (f.value) values[k] = f.value;
      });
      values["interested_in"] = form.querySelector("#f-want").value;
      localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), step, values }));
    } catch (_) {}
  }
  function restore() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (_) {}
    if (!saved || Date.now() - saved.t > MAX_AGE) return 1;
    const v = saved.values || {};
    form.querySelectorAll("input,textarea").forEach((f) => {
      if (f.type === "hidden" || SKIP.has(f.name)) return;
      if (f.type === "radio") f.checked = v[f.name] === f.value;
      else if (f.type === "checkbox" && f.dataset.group) f.checked = !!v[f.dataset.group + ":" + f.value];
      else if (f.name && v[f.name] != null) f.value = v[f.name];
    });
    if (v.interested_in) form.querySelector("#f-want").value = v.interested_in;
    collect();
    return form.querySelector('input[name="for"]:checked') ? saved.step || 1 : 1;
  }
  show(restore(), false);

  // Pricing buttons preselect a plan: that means a business, so skip ahead to step 2.
  form.addEventListener("qf:preset", (e) => {
    form.querySelector("#f-want").value = e.detail;
    const biz = form.querySelector('input[name="for"][data-path="biz"]');
    if (!biz.checked) { biz.checked = true; }
    if (step === 1) show(2, false); else save();
  });
})();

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
          form.dispatchEvent(new CustomEvent("form:sent"));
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
  var form = document.getElementById("quote-form");
  var want = document.getElementById("f-want");
  if (!form || !want) return;
  document.querySelectorAll(".r-cta[data-plan]").forEach(function (link) {
    link.addEventListener("click", function () {
      var plan = link.getAttribute("data-plan");
      if (form.hasAttribute("data-steps")) form.dispatchEvent(new CustomEvent("qf:preset", { detail: plan }));
      else if (want.tagName === "SELECT") Array.prototype.forEach.call(want.options, function (o) { if (o.text === plan) want.value = o.value; });
      else want.value = plan;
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
    var msg = document.getElementById("f-task") || document.getElementById("f-message");
    var a = data[pick.value];
    if (msg && a && !msg.value.trim()) msg.value = "Agent I picked: " + a.name + " (" + a.band + ", $" + a.price + "/mo)";
  });
})();

// Agent pages link to /?agent=<slug>#contact: start the audit form with that agent filled in.
(function () {
  // Generated from fkz-hq/tools/agent_pages.py: slug -> [name, band, monthly price].
  var names = {
    "instant-lead-reply": ["Instant lead reply", "Revenue", 299],
    "missed-call-text-back": ["Missed-call text-back", "Essential", 199],
    "after-hours-booking": ["After-hours booking", "Revenue", 299],
    "photo-to-estimate": ["Photo-to-estimate", "Revenue", 299],
    "lead-qualification": ["Lead qualify and route", "Revenue", 299],
    "quote-follow-up": ["Revive old quotes", "Revenue", 299],
    "website-chat": ["Website concierge", "Revenue", 299],
    "no-show-reminders": ["No-show reminders", "Essential", 199],
    "review-agent": ["Review agent", "Essential", 199],
    "repeat-visit-reminders": ["Repeat-visit reminders", "Essential", 199],
    "support-triage": ["Support triage", "Essential", 199],
    "referral-agent": ["Referral agent", "Essential", 199],
    "job-posts": ["Job posts", "Essential", 199],
    "google-business-profile": ["Google profile", "Essential", 199],
    "competitor-watch": ["Competitor watch", "Essential", 199],
    "team-answer-desk": ["Team answer desk", "Essential", 199],
    "proposal-writer": ["Proposals and bids", "Revenue", 299],
    "invoice-collections": ["Collections", "Revenue", 299],
    "weekly-cash-snapshot": ["Weekly cash snapshot", "Essential", 199],
    "applicant-screening": ["Applicant screening", "Essential", 199]
  };
  var agent = names[new URLSearchParams(location.search).get("agent") || ""];
  var form = document.getElementById("quote-form");
  if (!agent || !form) return;
  var name = agent[0];
  var task = document.getElementById("f-task");
  if (task && !task.value.trim()) task.value = "Agent I'm interested in: " + name + " (" + agent[1] + ", $" + agent[2] + "/mo)";
  if (form.hasAttribute("data-steps")) form.dispatchEvent(new CustomEvent("qf:preset", { detail: "Agent plan: " + name }));
})();
