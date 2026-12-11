"use strict";

/* ==========================================================================
   Sleek Custom Calendar Date Picker (replaces native OS <input type="date">)
   Zero dependencies · Intercepts programmatic input.value updates seamlessly
   ========================================================================== */
(function () {
  const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const MONTHS_SHORT = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

  const valueDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  let activeInstance = null;

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function formatISO(y, m, d) {
    return String(y).padStart(4, "0") + "-" + pad2(m) + "-" + pad2(d);
  }

  function parseISO(str) {
    if (!str || typeof str !== "string") return null;
    const m = str.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return { y, m: mo, d };
  }

  function formatDisplay(str) {
    const p = parseISO(str);
    if (!p) return "Select date";
    return pad2(p.d) + " " + MONTHS_SHORT[p.m - 1] + " " + p.y;
  }

  function daysInMonth(year, month1) {
    return new Date(year, month1, 0).getDate();
  }

  function clampYear(y, minP, maxP) {
    const lo = minP ? minP.y : 1000;
    const hi = maxP ? maxP.y : 3000;
    return Math.max(lo, Math.min(hi, y));
  }

  function isOutOfRange(iso, minStr, maxStr) {
    if (minStr && iso < minStr) return true;
    if (maxStr && iso > maxStr) return true;
    return false;
  }

  function attach(input) {
    if (!input || input.dataset.sdpAttached === "1") return;
    input.dataset.sdpAttached = "1";

    const minStr = input.getAttribute("min") || "";
    const maxStr = input.getAttribute("max") || "";
    const minP = parseISO(minStr);
    const maxP = parseISO(maxStr);

    /* Hide native input cleanly while preserving DOM id, value, and events */
    input.classList.add("sdp-native-hidden");
    input.setAttribute("tabindex", "-1");
    input.setAttribute("aria-hidden", "true");

    /* Build sleek trigger button right after input */
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "sdp-trigger";
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-expanded", "false");

    const labelSpan = document.createElement("span");
    labelSpan.className = "sdp-trigger-label";
    labelSpan.textContent = formatDisplay(valueDesc.get.call(input));

    const iconSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    iconSvg.setAttribute("class", "sdp-trigger-icon");
    iconSvg.setAttribute("viewBox", "0 0 24 24");
    iconSvg.setAttribute("fill", "none");
    iconSvg.setAttribute("stroke", "currentColor");
    iconSvg.setAttribute("stroke-width", "1.8");
    iconSvg.setAttribute("stroke-linecap", "round");
    iconSvg.setAttribute("stroke-linejoin", "round");
    iconSvg.setAttribute("aria-hidden", "true");
    iconSvg.innerHTML =
      '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>';

    trigger.appendChild(labelSpan);
    trigger.appendChild(iconSvg);
    input.insertAdjacentElement("afterend", trigger);

    /* Redirect <label for="..."> clicks straight to our sleek trigger */
    if (input.id) {
      const lbl = document.querySelector('label[for="' + CSS.escape(input.id) + '"]');
      if (lbl) {
        lbl.addEventListener("click", function (e) {
          e.preventDefault();
          trigger.focus();
          if (popover) close();
          else open();
        });
      }
    }

    let popover = null;
    let viewYear = 2026;
    let viewMonth = 1; // 1..12

    function syncTriggerText() {
      labelSpan.textContent = formatDisplay(valueDesc.get.call(input));
    }

    /* Intercept programmatic input.value = "..." so trigger always stays synced */
    Object.defineProperty(input, "value", {
      configurable: true,
      get() {
        return valueDesc.get.call(this);
      },
      set(v) {
        valueDesc.set.call(this, v);
        syncTriggerText();
        if (popover) {
          const parsed = parseISO(v);
          if (parsed) {
            viewYear = parsed.y;
            viewMonth = parsed.m;
          }
          renderPopover();
        }
      },
    });

    function positionPopover() {
      if (!popover) return;
      const rect = trigger.getBoundingClientRect();
      const pw = popover.offsetWidth || 292;
      const ph = popover.offsetHeight || 320;
      const gap = 8;

      let top = rect.bottom + gap;
      if (top + ph > window.innerHeight - 12 && rect.top - ph - gap > 12) {
        top = rect.top - ph - gap;
      } else if (top + ph > window.innerHeight - 12) {
        top = Math.max(12, window.innerHeight - ph - 12);
      }

      let left = rect.left;
      if (left + pw > window.innerWidth - 12) {
        left = Math.max(12, window.innerWidth - pw - 12);
      }

      popover.style.top = Math.round(top) + "px";
      popover.style.left = Math.round(left) + "px";
    }

    function selectDate(iso) {
      if (isOutOfRange(iso, minStr, maxStr)) return;
      valueDesc.set.call(input, iso);
      syncTriggerText();
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      close();
      trigger.focus();
    }

    function renderPopover() {
      if (!popover) return;
      const selectedISO = valueDesc.get.call(input);
      const now = new Date();
      const todayISO = formatISO(now.getFullYear(), now.getMonth() + 1, now.getDate());

      const monthSelect = popover.querySelector(".sdp-month-select");
      const yearInput = popover.querySelector(".sdp-year-input");
      const daysGrid = popover.querySelector(".sdp-days");

      monthSelect.value = String(viewMonth);
      if (document.activeElement !== yearInput) {
        yearInput.value = String(viewYear);
      }

      daysGrid.innerHTML = "";

      /* Monday-first calendar grid (6 rows x 7 = 42 cells) */
      const firstDate = new Date(viewYear, viewMonth - 1, 1);
      firstDate.setFullYear(viewYear); // handles years < 100 cleanly too
      const firstDow = (firstDate.getDay() + 6) % 7; // 0=Mon..6=Sun

      const prevMonth = viewMonth === 1 ? 12 : viewMonth - 1;
      const prevYear = viewMonth === 1 ? viewYear - 1 : viewYear;
      const prevDays = daysInMonth(prevYear, prevMonth);
      const curDays = daysInMonth(viewYear, viewMonth);

      const nextMonth = viewMonth === 12 ? 1 : viewMonth + 1;
      const nextYear = viewMonth === 12 ? viewYear + 1 : viewYear;

      const totalCells = firstDow + curDays > 35 ? 42 : 35;

      for (let i = 0; i < totalCells; i++) {
        let cy, cm, cd, outside = false;
        if (i < firstDow) {
          cy = prevYear;
          cm = prevMonth;
          cd = prevDays - firstDow + i + 1;
          outside = true;
        } else if (i < firstDow + curDays) {
          cy = viewYear;
          cm = viewMonth;
          cd = i - firstDow + 1;
        } else {
          cy = nextYear;
          cm = nextMonth;
          cd = i - (firstDow + curDays) + 1;
          outside = true;
        }

        const iso = formatISO(cy, cm, cd);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sdp-day";
        if (outside) btn.classList.add("is-outside");
        if (iso === todayISO) btn.classList.add("is-today");
        if (iso === selectedISO) btn.classList.add("is-selected");
        btn.textContent = String(cd);
        btn.dataset.iso = iso;
        btn.disabled = isOutOfRange(iso, minStr, maxStr);
        btn.addEventListener("click", function () {
          selectDate(iso);
        });
        daysGrid.appendChild(btn);
      }

      positionPopover();
    }

    function open() {
      if (activeInstance && activeInstance !== instance) {
        activeInstance.close();
      }

      const cur = parseISO(valueDesc.get.call(input));
      if (cur) {
        viewYear = cur.y;
        viewMonth = cur.m;
      } else {
        const d = new Date();
        viewYear = d.getFullYear();
        viewMonth = d.getMonth() + 1;
      }

      popover = document.createElement("div");
      popover.className = "sdp-popover";
      popover.setAttribute("role", "dialog");
      popover.setAttribute("aria-label", "Choose date");

      const monthOpts = MONTHS.map(
        (m, idx) => '<option value="' + (idx + 1) + '">' + m + "</option>"
      ).join("");

      popover.innerHTML =
        '<div class="sdp-header">' +
        '  <button type="button" class="sdp-nav-btn" data-nav="-1" aria-label="Previous month">' +
        '    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>' +
        "  </button>" +
        '  <div class="sdp-selectors">' +
        '    <select class="sdp-month-select" aria-label="Month">' +
        monthOpts +
        "    </select>" +
        '    <input type="number" class="sdp-year-input" aria-label="Year" min="' +
        (minP ? minP.y : 1000) +
        '" max="' +
        (maxP ? maxP.y : 3000) +
        '" step="1" />' +
        "  </div>" +
        '  <button type="button" class="sdp-nav-btn" data-nav="1" aria-label="Next month">' +
        '    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>' +
        "  </button>" +
        "</div>" +
        '<div class="sdp-weekdays">' +
        WEEKDAYS.map((w) => "<span>" + w + "</span>").join("") +
        "</div>" +
        '<div class="sdp-days"></div>' +
        '<div class="sdp-footer">' +
        '  <button type="button" class="sdp-foot-btn sdp-foot-btn--accent" data-action="today">Today</button>' +
        '  <button type="button" class="sdp-foot-btn" data-action="close">Close</button>' +
        "</div>";

      popover.querySelector('[data-nav="-1"]').addEventListener("click", function () {
        viewMonth -= 1;
        if (viewMonth < 1) {
          viewMonth = 12;
          viewYear = clampYear(viewYear - 1, minP, maxP);
        }
        renderPopover();
      });

      popover.querySelector('[data-nav="1"]').addEventListener("click", function () {
        viewMonth += 1;
        if (viewMonth > 12) {
          viewMonth = 1;
          viewYear = clampYear(viewYear + 1, minP, maxP);
        }
        renderPopover();
      });

      popover.querySelector(".sdp-month-select").addEventListener("change", function (e) {
        viewMonth = Number(e.target.value);
        renderPopover();
      });

      const yrIn = popover.querySelector(".sdp-year-input");
      yrIn.addEventListener("input", function () {
        const y = Number(yrIn.value);
        if (Number.isFinite(y) && String(yrIn.value).length === 4) {
          viewYear = clampYear(y, minP, maxP);
          renderPopover();
        }
      });
      yrIn.addEventListener("change", function () {
        const y = Number(yrIn.value);
        if (Number.isFinite(y)) {
          viewYear = clampYear(y, minP, maxP);
          yrIn.value = String(viewYear);
          renderPopover();
        }
      });

      popover.querySelector('[data-action="today"]').addEventListener("click", function () {
        const d = new Date();
        const iso = formatISO(d.getFullYear(), d.getMonth() + 1, d.getDate());
        selectDate(iso);
      });

      popover.querySelector('[data-action="close"]').addEventListener("click", close);

      document.body.appendChild(popover);
      trigger.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");
      activeInstance = instance;

      renderPopover();
      window.addEventListener("resize", positionPopover);
      window.addEventListener("scroll", positionPopover, true);
    }

    function close() {
      if (!popover) return;
      popover.remove();
      popover = null;
      trigger.classList.remove("is-open");
      trigger.setAttribute("aria-expanded", "false");
      window.removeEventListener("resize", positionPopover);
      window.removeEventListener("scroll", positionPopover, true);
      if (activeInstance === instance) activeInstance = null;
    }

    trigger.addEventListener("click", function (e) {
      e.stopPropagation();
      if (popover) close();
      else open();
    });

    const instance = { close, open, contains: (el) => trigger.contains(el) || (popover && popover.contains(el)) };
    return instance;
  }

  document.addEventListener("click", function (e) {
    if (activeInstance && !activeInstance.contains(e.target)) {
      activeInstance.close();
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && activeInstance) {
      activeInstance.close();
    }
  });

  function initAll() {
    document.querySelectorAll('input[type="date"][data-sleek-date]').forEach(attach);
  }

  window.SleekDatePicker = { attach, initAll };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }
})();
