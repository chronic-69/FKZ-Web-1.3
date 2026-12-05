/* FKZ website chat (agent #7, our own concierge). Draft mode: it only appears when the page is opened
   with ?chat=1 (remembered for the browser session) until the owner signs off. ?chat=0 turns it off.
   The endpoint comes from the script tag's data-endpoint attribute. No inline styles or scripts (CSP). */
(function () {
  "use strict";
  var me = document.currentScript;
  var params = new URLSearchParams(location.search);
  if (params.get("chat") === "1") sessionStorage.setItem("fkz-chat", "1");
  if (params.get("chat") === "0") sessionStorage.removeItem("fkz-chat");
  var live = me && me.getAttribute("data-live") === "true";
  if (!live && sessionStorage.getItem("fkz-chat") !== "1") return;

  var css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "/chat.css?v=1";
  document.head.appendChild(css);

  var local = location.hostname === "127.0.0.1" || location.hostname === "localhost";
  var endpoint = local ? "http://127.0.0.1:8787/api/chat" : (me && me.getAttribute("data-endpoint")) || "/api/chat";
  var convId = sessionStorage.getItem("fkz-chat-id") || "";
  var busy = false;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  // Turns the site's own pages (/agents/x, /faq, /#contact ...) and hello@ into links. Only known
  // sections, and only after a space or bracket, so "$199/mo" stays plain text.
  function linkify(text, into) {
    var re = /(hello@fkzequities\.com|(?:https:\/\/(?:www\.)?fkzequities\.com)?\/(?:#contact|(?:agents|faq|about|individuals|privacy|terms)(?:\/[a-z0-9\-]+)?|pricing\.md)(?=[\s.,;:!?)]|$))/gi;
    var last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > 0 && !/[\s(]/.test(text.charAt(m.index - 1))) continue;
      if (m.index > last) into.appendChild(document.createTextNode(text.slice(last, m.index)));
      var a = el("a", null, m[0]);
      a.href = m[0].indexOf("@") > 0 ? "mailto:" + m[0] : m[0].replace(/^https:\/\/(www\.)?fkzequities\.com/i, "") || "/";
      into.appendChild(a);
      last = m.index + m[0].length;
    }
    if (last < text.length) into.appendChild(document.createTextNode(text.slice(last)));
  }

  var btn = el("button", "fkzc-launch");
  btn.type = "button";
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", "fkzc-panel");
  btn.setAttribute("aria-label", "Ask a question");
  var qmark = el("span", "fkzc-q", "?");
  qmark.setAttribute("aria-hidden", "true");
  btn.appendChild(qmark);
  btn.appendChild(el("span", "fkzc-label", "Ask a question"));

  var panel = el("section", "fkzc-panel");
  panel.id = "fkzc-panel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Chat with FKZ's AI assistant");

  var head = el("header", "fkzc-head");
  var title = el("div", "fkzc-title");
  title.appendChild(el("strong", null, "FKZ assistant"));
  title.appendChild(el("span", null, "AI · answers from our published info"));
  var close = el("button", "fkzc-close", "×");
  close.type = "button";
  close.setAttribute("aria-label", "Close chat");
  var fresh = el("button", "fkzc-new", "New chat");
  fresh.type = "button";
  fresh.setAttribute("aria-label", "Start a new chat");
  var tools = el("div", "fkzc-tools");
  tools.appendChild(fresh);
  tools.appendChild(close);
  head.appendChild(title);
  head.appendChild(tools);

  var log = el("div", "fkzc-log");
  log.setAttribute("role", "log");
  log.setAttribute("aria-live", "polite");

  var form = el("form", "fkzc-form");
  var input = el("textarea", "fkzc-input");
  input.rows = 1;
  input.maxLength = 800;
  input.placeholder = "Ask a question…";
  input.setAttribute("aria-label", "Your message");
  var send = el("button", "fkzc-send", "Send");
  send.type = "submit";
  form.appendChild(input);
  form.appendChild(send);

  var note = el("p", "fkzc-note", "Don't share passwords, card numbers or other private info. Chats are saved to improve answers. ");
  var privacy = el("a", null, "Privacy");
  privacy.href = "/privacy";
  note.appendChild(privacy);

  panel.appendChild(head);
  panel.appendChild(log);
  panel.appendChild(form);
  panel.appendChild(note);

  function add(role, text, opts) {
    var row = el("div", "fkzc-msg fkzc-" + role);
    var bubble = el("div", "fkzc-bubble");
    if (role === "bot") linkify(text, bubble); else bubble.textContent = text;
    row.appendChild(bubble);
    if (opts && opts.audit) {
      var cta = el("a", "fkzc-cta", "Get my free audit →");
      cta.href = "/#contact";
      cta.addEventListener("click", function () { setOpen(false); });
      row.appendChild(cta);
    }
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
    return row;
  }

  // Follow-up box: shown under a reply when the agent offers it, once per conversation. The lead is saved by the
  // agent Worker (/api/lead, which writes the summary) and emailed to the owner through the same Web3Forms
  // inbox as the audit form.
  var W3F_KEY = "dd344aa2-5a35-4643-804f-fb34612af4bc";
  var leadSent = sessionStorage.getItem("fkz-chat-lead") === "1";
  var leadShown = false;

  function field(labelText, input) {
    var wrap = el("label", "fkzc-field");
    wrap.appendChild(el("span", null, labelText));
    wrap.appendChild(input);
    return wrap;
  }

  function followup(row) {
    if (leadSent || leadShown || !convId) return;
    leadShown = true;
    var f = el("form", "fkzc-lead");
    f.noValidate = true;
    f.appendChild(el("p", "fkzc-lead-title", "Want the team to follow up?"));
    var email = el("input");
    email.type = "email"; email.required = true; email.autocomplete = "email"; email.maxLength = 254;
    var name = el("input");
    name.type = "text"; name.autocomplete = "organization"; name.maxLength = 80;
    f.appendChild(field("Email", email));
    f.appendChild(field("Name or business (optional)", name));
    var hp = el("input", "fkzc-hp");
    hp.type = "checkbox"; hp.tabIndex = -1; hp.setAttribute("aria-hidden", "true"); hp.autocomplete = "off";
    f.appendChild(hp);
    var consent = el("label", "fkzc-check");
    var box = el("input");
    box.type = "checkbox"; box.required = true;
    consent.appendChild(box);
    var ctext = el("span", null, "I'm 18 or older, and I agree to the ");
    var t = el("a", null, "Terms"); t.href = "/terms"; t.target = "_blank"; t.rel = "noopener";
    var pv = el("a", null, "Privacy policy"); pv.href = "/privacy"; pv.target = "_blank"; pv.rel = "noopener";
    ctext.appendChild(t); ctext.appendChild(document.createTextNode(" and ")); ctext.appendChild(pv);
    ctext.appendChild(document.createTextNode(". FKZ will email me about this request."));
    consent.appendChild(ctext);
    f.appendChild(consent);
    var go = el("button", "fkzc-send", "Send to the team");
    go.type = "submit";
    f.appendChild(go);
    var status = el("p", "fkzc-lead-status");
    status.setAttribute("role", "status");
    f.appendChild(status);
    row.appendChild(f);
    log.scrollTop = log.scrollHeight;

    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (hp.checked) return;
      var em = email.value.trim();
      if (!email.checkValidity() || !em) { status.textContent = "Add a valid email address."; email.focus(); return; }
      if (!box.checked) { status.textContent = "Please confirm you're 18 or older."; box.focus(); return; }
      go.disabled = true;
      status.textContent = "Sending…";
      fetch(endpoint.replace(/\/api\/chat$/, "/api/lead"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversation_id: convId, email: em, name: name.value.trim(), age_confirm: true, page: location.pathname + location.hash })
      })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          if (!res.ok || !res.d.ok) throw new Error(res.d.error || "failed");
          var d = res.d;
          if (d.duplicate) return d;
          var fd = new FormData();
          fd.append("access_key", W3F_KEY);
          fd.append("subject", "New chat lead from fkzequities.com (" + (d.urgency || "medium") + " urgency)");
          fd.append("from_name", "fkzequities.com website chat");
          fd.append("email", em);
          fd.append("name", name.value.trim() || "(not given)");
          fd.append("Summary", d.summary || "");
          fd.append("Interested in", (d.interests || []).join(", ") || "-");
          fd.append("Suggested next step", d.suggested_next_step || "-");
          fd.append("Visitor", (d.visitor_type || "") + (d.business_type ? " (" + d.business_type + ")" : ""));
          fd.append("Page", location.pathname + location.hash);
          fd.append("Conversation ID", convId);
          fd.append("Transcript", d.transcript || "");
          fd.append("age_confirm", "Confirmed 18 or older and agreed to Terms and Privacy policy (website chat)");
          // The lead is already saved; if this email fails it still shows up in Supabase and the owner briefing.
          return fetch("https://api.web3forms.com/submit", { method: "POST", headers: { Accept: "application/json" }, body: fd })
            .catch(function () {}).then(function () { return d; });
        })
        .then(function () {
          leadSent = true;
          sessionStorage.setItem("fkz-chat-lead", "1");
          f.remove();
          var done = el("div", "fkzc-bubble fkzc-done");
          linkify("Thanks! The team has your details and will email you at " + em + ". If you'd like, you can also request the free audit now at /#contact.", done);
          row.appendChild(done);
          log.scrollTop = log.scrollHeight;
        })
        .catch(function (err) {
          go.disabled = false;
          status.textContent = String(err.message) === "bad_email" ? "That email doesn't look right. Please check it."
            : "Sorry, that didn't send. Please email hello@fkzequities.com instead.";
        });
    });
  }

  // Opening grows the chat out of the button (a circle that expands from the button's center to fill the
  // window); closing shrinks it back into the button, which then springs back. Reduced motion: no animation.
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  var anim = null;

  function circle(r, x, y) { return "circle(" + r + "px at " + x + "px " + y + "px)"; }
  function morph(opening) {
    var b = btn.getBoundingClientRect();
    var p = panel.getBoundingClientRect();
    var x = b.left + b.width / 2 - p.left, y = b.top + b.height / 2 - p.top;
    var small = b.height / 2, big = Math.hypot(Math.max(x, p.width - x), Math.max(y, p.height - y)) + 8;
    var frames = [{ clipPath: circle(small, x, y) }, { clipPath: circle(big, x, y) }];
    if (!opening) frames.reverse();
    var a = panel.animate(frames, opening
      ? { duration: 520, easing: "cubic-bezier(.22,1,.36,1)" }
      : { duration: 380, easing: "cubic-bezier(.45,0,.2,1)", fill: "forwards" });
    [head, log, form, note].forEach(function (part, i) {
      part.animate(opening
        ? [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }]
        : [{ opacity: 1 }, { opacity: 0 }],
        opening ? { duration: 320, delay: 110 + i * 35, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" }
                : { duration: 240, easing: "ease-in", fill: "forwards" });
    });
    return a;
  }

  function setOpen(open) {
    if (anim) { anim.cancel(); anim = null; }
    btn.setAttribute("aria-expanded", String(open));
    if (open) {
      panel.hidden = false;
      btn.classList.add("is-open");
      if (!log.childNodes.length) add("bot", GREETING);
      if (!calm.matches && panel.animate) anim = morph(true);
      input.focus({ preventScroll: true });
      return;
    }
    function done() {
      anim = null;
      panel.hidden = true;
      panel.getAnimations().forEach(function (a) { a.cancel(); });
      [head, log, form, note].forEach(function (part) { part.getAnimations().forEach(function (a) { a.cancel(); }); });
      btn.classList.remove("is-open");
      btn.focus({ preventScroll: true });
    }
    if (calm.matches || !panel.animate) return done();
    anim = morph(false);
    anim.onfinish = done;
  }

  // The press: sinks in, springs back a little past full size, then the chat grows out of it.
  function press() {
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) {} }
    if (calm.matches || !btn.animate) return setOpen(true);
    btn.animate([
      { transform: "scale(1)" }, { transform: "scale(.86)", offset: .35 }, { transform: "scale(1.07)", offset: .75 }, { transform: "scale(1)" }
    ], { duration: 280, easing: "ease-out" });
    setTimeout(function () { setOpen(true); }, 150);
  }

  var GREETING = "Hi! I'm FKZ's AI assistant. Ask me about our agents, plans or the results guarantee.";

  // Starts a clean conversation (for shared computers): forgets this tab's chat id and clears the window.
  fresh.addEventListener("click", function () {
    if (busy) return;
    convId = "";
    leadSent = false;
    leadShown = false;
    sessionStorage.removeItem("fkz-chat-id");
    sessionStorage.removeItem("fkz-chat-lead");
    log.textContent = "";
    add("bot", GREETING);
    input.value = "";
    input.focus();
  });

  // The launcher stays hidden while the hero animation is on screen (it would cover "Scroll to explore"),
  // and appears once the visitor has scrolled past it. Pages without the hero show it right away.
  var heroPin = document.querySelector(".hero-pin");
  var ticking = false;
  function placeLauncher() {
    ticking = false;
    var shown = !heroPin || heroPin.getBoundingClientRect().bottom < window.innerHeight * 0.85;
    btn.classList.toggle("is-shown", shown);
    if (shown) btn.removeAttribute("tabindex"); else btn.setAttribute("tabindex", "-1");
  }
  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(placeLauncher); }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  // The hero grows when its scroll animation sets up (after load), so re-check whenever its size changes.
  if (heroPin && window.ResizeObserver) new ResizeObserver(onScroll).observe(heroPin);
  window.addEventListener("load", onScroll);

  btn.addEventListener("click", function () { if (panel.hidden) press(); });
  close.addEventListener("click", function () { setOpen(false); });
  panel.addEventListener("keydown", function (e) { if (e.key === "Escape") setOpen(false); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
  });
  input.addEventListener("input", function () {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 120) + "px";
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text || busy) return;
    busy = true;
    send.disabled = true;
    add("user", text);
    input.value = "";
    input.style.height = "auto";
    var typing = add("bot", "…");
    typing.classList.add("fkzc-typing");
    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversation_id: convId || undefined, message: text, page: location.pathname + location.hash })
    })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) {
        typing.remove();
        if (d.conversation_id) { convId = d.conversation_id; sessionStorage.setItem("fkz-chat-id", convId); }
        var row = add("bot", d.reply || "Sorry, something went wrong. You can email hello@fkzequities.com.", { audit: d.suggest_audit && !d.offer_followup && location.hash !== "#contact" });
        if (d.offer_followup) followup(row);
      })
      .catch(function () {
        typing.remove();
        add("bot", "Sorry, I couldn't connect. You can email hello@fkzequities.com or use the form at /#contact.");
      })
      .then(function () { busy = false; send.disabled = false; input.focus(); });
  });

  document.body.appendChild(panel);
  document.body.appendChild(btn);
  placeLauncher();
})();
