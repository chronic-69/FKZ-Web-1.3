// Quote form: validates, then submits to Web3Forms without leaving the page.
(function () {
  const form = document.getElementById("quote-form");
  if (!form) return;
  const status = document.getElementById("form-status");
  const button = form.querySelector('button[type="submit"]');

  function setStatus(text, state) {
    status.textContent = text;
    status.dataset.state = state || "";
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();

    // Simple required-field check with clear messages
    let firstInvalid = null;
    form.querySelectorAll("[required]").forEach(function (field) {
      const ok = field.value.trim() !== "" && field.checkValidity();
      field.setAttribute("aria-invalid", ok ? "false" : "true");
      if (!ok && !firstInvalid) firstInvalid = field;
    });
    if (firstInvalid) {
      setStatus("Add your name and a valid email so I can reply.", "error");
      firstInvalid.focus();
      return;
    }

    const key = form.querySelector('[name="access_key"]').value;
    if (!key || key.indexOf("YOUR_") === 0) {
      setStatus("The form isn't connected yet. Email hello@fkzequities.com instead.", "error");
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
        setStatus("Request sent. I'll reply within one business day.", "ok");
      } else {
        setStatus("Your request didn't send. Try again, or email hello@fkzequities.com.", "error");
      }
    } catch (error) {
      setStatus("Your request didn't send. Check your connection and try again, or email hello@fkzequities.com.", "error");
    } finally {
      button.disabled = false;
    }
  });
})();
