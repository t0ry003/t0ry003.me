"use strict";

(function () {
  const DEFAULT_BDAY = "2003-12-28";
  const DEFAULT_HORIZON = 75;
  const WEEKS_PER_HALF = 26;
  const WEEKS_PER_YEAR = 52;
  const MS_PER_DAY = 1000 * 3600 * 24;

  const MONTHS = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];

  const html = document.documentElement;
  const calendarEl = document.getElementById("calendar");
  const tooltipEl = document.getElementById("week-tooltip");
  const ttAge = document.getElementById("tt-age");
  const ttStatus = document.getElementById("tt-status");
  const ttMeta = document.getElementById("tt-meta");

  const bdayInput = document.getElementById("bday-input");
  const customPanel = document.getElementById("custom-panel");
  const toggleCustomBtn = document.getElementById("toggle-custom-btn");
  const segBtns = Array.from(document.querySelectorAll(".seg-btn"));

  let currentBdayStr = DEFAULT_BDAY;
  let lifeExpectancy = DEFAULT_HORIZON;
  let currentLivedWeeks = 0;
  let currentBdayDate = parseISODate(DEFAULT_BDAY);

  /* Theme Toggle (shared with Portfolio & Linktree) */
  const themeToggle = document.getElementById("theme-toggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
      html.setAttribute("data-theme", next);
      localStorage.setItem("theme", next);
    });
  }

  function parseISODate(str) {
    const parts = str.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function formatDotDate(d) {
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    return dd + "." + mm + "." + d.getFullYear();
  }

  function formatMonthYear(d) {
    return MONTHS[d.getMonth()] + " " + d.getFullYear();
  }

  /**
   * Faithful Memento Mori week calculation matching the original logic:
   * - day_diff = (now - bday) / (1000 * 3600 * 24)
   * - years = Math.floor(day_diff / 365)
   * - remaining_weeks = Math.floor((day_diff % 365) / 7)
   * - lived_weeks = years * 52 + remaining_weeks
   */
  function computeStats(bdayDate, horizonYears) {
    const now = new Date();
    const dayDiff = Math.max(0, (now - bdayDate) / MS_PER_DAY);
    const years = Math.floor(dayDiff / 365);
    const remainingWeeksInYear = Math.min(51, Math.floor((dayDiff % 365) / 7));
    const weeksLived = years * WEEKS_PER_YEAR + remainingWeeksInYear;
    const totalWeeks = horizonYears * WEEKS_PER_YEAR;
    const weeksRemaining = Math.max(0, totalWeeks - weeksLived);
    const pct = Math.min(100, (weeksLived / totalWeeks) * 100);

    return {
      now,
      years,
      remainingWeeksInYear,
      weeksLived,
      totalWeeks,
      weeksRemaining,
      pct,
    };
  }

  function render() {
    currentBdayDate = parseISODate(currentBdayStr);
    const stats = computeStats(currentBdayDate, lifeExpectancy);
    currentLivedWeeks = stats.weeksLived;

    /* Update header pill & title */
    const rangeLabel = document.getElementById("date-range-label");
    if (rangeLabel) {
      rangeLabel.textContent = formatDotDate(currentBdayDate) + " — Now";
    }

    /* Update Stats Strip */
    const setText = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setText("stat-lived", stats.weeksLived.toLocaleString());
    setText(
      "stat-age-detail",
      stats.years + " yrs · " + stats.remainingWeeksInYear + " wks lived"
    );

    setText("stat-remaining", stats.weeksRemaining.toLocaleString());
    setText(
      "stat-total-detail",
      "of " + stats.totalWeeks.toLocaleString() + " wks (" + lifeExpectancy + "y horizon)"
    );

    setText("stat-percent", stats.pct.toFixed(1) + "%");
    const fill = document.getElementById("progress-fill");
    if (fill) fill.style.width = stats.pct.toFixed(2) + "%";

    setText(
      "stat-current",
      "Age " + stats.years + " · W" + String(stats.remainingWeeksInYear + 1).padStart(2, "0")
    );
    setText("stat-today", "Today: " + formatDotDate(stats.now));

    /* Build Decades Grid in a single DocumentFragment for instant paint */
    const frag = document.createDocumentFragment();
    const numBlocks = Math.ceil(lifeExpectancy / 10);

    for (let decade = 0; decade < numBlocks; decade++) {
      const startYear = decade * 10;
      const rowsInDecade = Math.min(10, lifeExpectancy - startYear);

      const row = document.createElement("div");
      row.className = "decade-row";

      const label = document.createElement("div");
      label.className = "decade-label";
      label.textContent = String(startYear).padStart(2, "0");

      const leftHalf = document.createElement("div");
      leftHalf.className = "half-block";

      const spacer = document.createElement("div");
      spacer.setAttribute("aria-hidden", "true");

      const rightHalf = document.createElement("div");
      rightHalf.className = "half-block";

      for (let y = 0; y < rowsInDecade; y++) {
        const ageYear = startYear + y;
        const yearBaseWeek = ageYear * WEEKS_PER_YEAR;

        for (let w = 0; w < WEEKS_PER_HALF; w++) {
          leftHalf.appendChild(createCell(yearBaseWeek + w, ageYear, w + 1, stats.weeksLived));
        }
        for (let w = WEEKS_PER_HALF; w < WEEKS_PER_YEAR; w++) {
          rightHalf.appendChild(createCell(yearBaseWeek + w, ageYear, w + 1, stats.weeksLived));
        }
      }

      row.append(label, leftHalf, spacer, rightHalf);
      frag.appendChild(row);
    }

    calendarEl.innerHTML = "";
    calendarEl.appendChild(frag);
  }

  function createCell(weekIndex, ageYear, weekOfYear, livedWeeks) {
    const cell = document.createElement("div");
    cell.className = "week-cell";
    if (weekIndex < livedWeeks) {
      cell.classList.add("is-lived");
    } else if (weekIndex === livedWeeks) {
      cell.classList.add("is-now");
    }
    cell.dataset.w = String(weekIndex);
    cell.dataset.y = String(ageYear);
    cell.dataset.woy = String(weekOfYear);
    return cell;
  }

  /* Delegated Hover Inspector Tooltip */
  function positionTooltip(e) {
    if (!tooltipEl || tooltipEl.hidden) return;
    const pad = 14;
    const w = tooltipEl.offsetWidth || 190;
    const h = tooltipEl.offsetHeight || 58;
    let x = e.clientX + pad;
    let y = e.clientY - h - pad;
    if (x + w > window.innerWidth - 12) x = e.clientX - w - pad;
    if (y < 12) y = e.clientY + pad;
    tooltipEl.style.left = x + "px";
    tooltipEl.style.top = y + "px";
  }

  calendarEl.addEventListener("pointerover", function (e) {
    const cell = e.target.closest(".week-cell");
    if (!cell) return;

    const weekIdx = Number(cell.dataset.w);
    const ageYear = Number(cell.dataset.y);
    const weekOfYear = Number(cell.dataset.woy);

    const approxDate = new Date(
      currentBdayDate.getFullYear() + ageYear,
      currentBdayDate.getMonth(),
      currentBdayDate.getDate() + (weekOfYear - 1) * 7
    );

    ttAge.textContent =
      "Age " + ageYear + " · Week " + String(weekOfYear).padStart(2, "0");

    ttStatus.classList.remove("status-now");
    if (weekIdx < currentLivedWeeks) {
      ttStatus.textContent = "Lived";
    } else if (weekIdx === currentLivedWeeks) {
      ttStatus.textContent = "Now";
      ttStatus.classList.add("status-now");
    } else {
      ttStatus.textContent = "Ahead";
    }

    ttMeta.textContent =
      formatMonthYear(approxDate) + " · Week #" + (weekIdx + 1).toLocaleString();

    tooltipEl.hidden = false;
    positionTooltip(e);
  });

  calendarEl.addEventListener("pointermove", positionTooltip);

  calendarEl.addEventListener("pointerout", function (e) {
    if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest(".week-cell")) {
      tooltipEl.hidden = true;
    }
  });

  /* Controls */
  segBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      lifeExpectancy = Number(btn.dataset.years);
      segBtns.forEach(function (b) {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-checked", active ? "true" : "false");
      });
      render();
    });
  });

  if (toggleCustomBtn && customPanel) {
    toggleCustomBtn.addEventListener("click", function () {
      const opening = customPanel.hidden;
      customPanel.hidden = !opening;
      toggleCustomBtn.setAttribute("aria-expanded", opening ? "true" : "false");
    });
  }

  document.getElementById("apply-date-btn")?.addEventListener("click", function () {
    if (bdayInput && bdayInput.value) {
      currentBdayStr = bdayInput.value;
      render();
    }
  });

  document.getElementById("reset-date-btn")?.addEventListener("click", function () {
    currentBdayStr = DEFAULT_BDAY;
    lifeExpectancy = DEFAULT_HORIZON;
    if (bdayInput) bdayInput.value = DEFAULT_BDAY;
    segBtns.forEach(function (b) {
      const active = Number(b.dataset.years) === DEFAULT_HORIZON;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-checked", active ? "true" : "false");
    });
    render();
  });

  document.getElementById("print-btn")?.addEventListener("click", function () {
    window.print();
  });

  render();
})();
