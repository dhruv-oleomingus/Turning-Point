/* =====================================================================
   TURNING POINT — events: the artists' bios and the sign-up form
   (the boxes themselves are drawn by js/main.js, boxHTML: "event")

   Bios    — wide screens: a card beside the name, on hover, keyboard focus or
             a tap. Phones: a tap opens the bio under the name.
   Sign-up — posts to the Google Apps Script web app in SITE.signupUrl
             (js/content.js; the script is tools/signup-sheet/Code.gs), which adds
             a row to a Google Sheet. While signupUrl is empty there is no form.
   ===================================================================== */
(function () {
  "use strict";
  const phone = matchMedia("(max-width: 820px)");

  /* ---------- bios ---------- */
  const card = document.createElement("div");
  card.className = "biocard"; card.id = "biocard"; card.setAttribute("role", "tooltip"); card.hidden = true;
  document.body.append(card);
  let openBtn = null, timer = 0;

  function show(btn) {
    clearTimeout(timer);
    if (openBtn === btn) return;
    hide();
    openBtn = btn;
    card.innerHTML = `<h4>${btn.innerHTML}</h4>` + btn.parentNode.querySelector(".bio").innerHTML;
    card.hidden = false; card.scrollTop = 0;
    btn.setAttribute("aria-expanded", "true"); btn.setAttribute("aria-describedby", "biocard");
    // beside the names (clear of the longest, so all stay in reach): to their right if there is room, else left;
    // always inside the window
    const r = btn.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight, gap = 14, edge = 12;
    let x = Math.max(...[...btn.closest("ul").querySelectorAll(".artist__name")].map(b => b.getBoundingClientRect().right)) + gap;
    if (x + w > innerWidth - edge) x = r.left - gap - w;
    if (x < edge) x = Math.max(edge, innerWidth - edge - w);
    card.style.left = x + "px";
    card.style.top = Math.max(edge, Math.min(innerHeight - edge - h, r.top + r.height / 2 - h / 2)) + "px";
  }
  function hide() {
    clearTimeout(timer);
    if (!openBtn) return;
    openBtn.setAttribute("aria-expanded", "false"); openBtn.removeAttribute("aria-describedby");
    openBtn = null; card.hidden = true;
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(hide, 180); };   // time to move onto the card
  const nameOf = e => e.target.closest && e.target.closest(".artist__name");

  document.addEventListener("pointerover", e => {
    if (e.pointerType !== "mouse" || phone.matches) return;
    const b = nameOf(e);
    if (b) show(b); else if (openBtn && !card.contains(e.target)) later(); else clearTimeout(timer);
  });
  document.documentElement.addEventListener("pointerleave", later);
  document.addEventListener("focusin", e => {
    const b = nameOf(e);
    if (b && !phone.matches && b.matches(":focus-visible")) show(b); else if (openBtn && !b) hide();
  });
  document.addEventListener("click", e => {
    const b = nameOf(e);
    if (!b) { if (openBtn && !card.contains(e.target)) hide(); return; }
    if (phone.matches) b.setAttribute("aria-expanded", String(b.parentNode.classList.toggle("is-open")));
    else show(b);
  });
  document.addEventListener("scroll", e => { if (openBtn && !card.contains(e.target)) hide(); }, { capture: true, passive: true });
  window.addEventListener("resize", hide);
  window.addEventListener("hashchange", hide);
  document.addEventListener("keydown", e => {   // Escape closes the card first, not the section
    if (e.key === "Escape" && openBtn) { hide(); e.stopImmediatePropagation(); }
  }, true);

  /* ---------- sign-up ---------- */
  document.addEventListener("submit", async e => {
    const f = e.target.closest(".signup"); if (!f) return;
    e.preventDefault();
    const say = f.querySelector(".signup__msg"), btn = f.querySelector("button");
    const val = n => f.elements[n].value.trim();
    const fail = (msg, field) => {
      say.textContent = msg; say.className = "signup__msg is-error";
      if (field) { f.elements[field].setAttribute("aria-invalid", "true"); f.elements[field].focus(); }
    };
    ["name", "email", "phone"].forEach(n => f.elements[n].removeAttribute("aria-invalid"));
    const name = val("name"), email = val("email"), tel = val("phone");
    if (!name) return fail("Please enter your name.", "name");
    if (!email && !tel) return fail("Please enter an email or a phone number.", "email");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("That email doesn’t look right.", "email");
    if (tel && (!/^[+\d\s().-]+$/.test(tel) || tel.replace(/\D/g, "").length < 7 || tel.replace(/\D/g, "").length > 15))
      return fail("That phone number doesn’t look right.", "phone");

    btn.disabled = true; say.className = "signup__msg"; say.textContent = "Sending…";
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
    try {
      const r = await fetch(window.SITE.signupUrl, {
        method: "POST", signal: stop.signal,
        body: new URLSearchParams({ event: f.dataset.event, date: f.dataset.date, name, email, phone: tel, website: val("website") })
      });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "not saved");
      const done = document.createElement("p");
      done.className = "signup__done"; done.tabIndex = -1; done.setAttribute("role", "status");
      done.textContent = "Thank you. You’re on the list.";
      f.replaceWith(done); done.focus();
    } catch (err) {
      console.error("sign-up:", err);
      btn.disabled = false;
      fail("We couldn’t save that. Please check your connection and try again.");
    } finally { clearTimeout(t); }
  });
})();
