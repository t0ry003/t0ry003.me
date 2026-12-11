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
    if (e.pointerType === "touch") return;
    if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest(".week-cell")) {
      tooltipEl.hidden = true;
    }
  });

  document.addEventListener("click", function (e) {
    if (!e.target.closest || !e.target.closest(".week-cell")) {
      tooltipEl.hidden = true;
    }
  });

  /* Mobile Density Toggle (52w Full vs 26w Large — both zero horizontal scroll) */
  document.querySelectorAll(".mvt-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const large = btn.dataset.density === "large";
      calendarEl.classList.toggle("is-mobile-large", large);
      document.querySelectorAll(".mvt-btn").forEach(function (b) {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-checked", active ? "true" : "false");
      });
    });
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

  /* ========================================================================
     A4 Vector PDF Poster Generator (Dark & Light Themes on Demand)
     ======================================================================== */
  const pdfBtn = document.getElementById("export-pdf-btn");
  const pdfDropdown = document.getElementById("pdf-dropdown");
  const pdfMenuWrap = document.getElementById("pdf-menu-wrap");

  function closePdfMenu() {
    if (!pdfDropdown || !pdfBtn) return;
    pdfDropdown.hidden = true;
    pdfBtn.setAttribute("aria-expanded", "false");
  }

  if (pdfBtn && pdfDropdown) {
    pdfBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      const opening = pdfDropdown.hidden;
      pdfDropdown.hidden = !opening;
      pdfBtn.setAttribute("aria-expanded", opening ? "true" : "false");
    });

    document.addEventListener("click", function (e) {
      if (pdfMenuWrap && !pdfMenuWrap.contains(e.target)) closePdfMenu();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closePdfMenu();
    });

    pdfDropdown.querySelectorAll(".pdf-option").forEach(function (opt) {
      opt.addEventListener("click", function () {
        const theme = opt.dataset.pdfTheme || "dark";
        closePdfMenu();
        generatePosterPDF(theme);
      });
    });
  }

  function buildAmbientBackdropDataUrl(mode) {
    const c = document.createElement("canvas");
    c.width = 1240;
    c.height = 1754;
    const ctx = c.getContext("2d");

    if (mode === "ambient-dark") {
      ctx.fillStyle = "#09090b";
      ctx.fillRect(0, 0, c.width, c.height);

      // Subtle top-left sky glow (mirrors live .ambient-bg)
      const g1 = ctx.createRadialGradient(
        c.width * 0.22,
        c.height * 0.0,
        20,
        c.width * 0.22,
        c.height * 0.02,
        c.width * 0.68
      );
      g1.addColorStop(0, "rgba(56, 189, 248, 0.20)");
      g1.addColorStop(0.55, "rgba(56, 189, 248, 0.06)");
      g1.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, c.width, c.height);

      // Subtle top-right indigo glow
      const g2 = ctx.createRadialGradient(
        c.width * 0.84,
        c.height * 0.08,
        20,
        c.width * 0.84,
        c.height * 0.08,
        c.width * 0.62
      );
      g2.addColorStop(0, "rgba(129, 140, 248, 0.18)");
      g2.addColorStop(0.55, "rgba(129, 140, 248, 0.05)");
      g2.addColorStop(1, "rgba(129, 140, 248, 0)");
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, c.width, c.height);

      // Soft bottom-right cyan wash for balanced poster depth
      const g3 = ctx.createRadialGradient(
        c.width * 0.78,
        c.height * 0.94,
        20,
        c.width * 0.78,
        c.height * 0.94,
        c.width * 0.58
      );
      g3.addColorStop(0, "rgba(56, 189, 248, 0.11)");
      g3.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = g3;
      ctx.fillRect(0, 0, c.width, c.height);
    } else {
      ctx.fillStyle = "#fafafa";
      ctx.fillRect(0, 0, c.width, c.height);

      // Soft top-left sky mist (mirrors light .ambient-bg)
      const g1 = ctx.createRadialGradient(
        c.width * 0.22,
        c.height * 0.0,
        20,
        c.width * 0.22,
        c.height * 0.02,
        c.width * 0.68
      );
      g1.addColorStop(0, "rgba(2, 132, 199, 0.14)");
      g1.addColorStop(0.55, "rgba(2, 132, 199, 0.045)");
      g1.addColorStop(1, "rgba(2, 132, 199, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, c.width, c.height);

      // Soft top-right indigo mist
      const g2 = ctx.createRadialGradient(
        c.width * 0.84,
        c.height * 0.08,
        20,
        c.width * 0.84,
        c.height * 0.08,
        c.width * 0.62
      );
      g2.addColorStop(0, "rgba(79, 70, 229, 0.12)");
      g2.addColorStop(0.55, "rgba(79, 70, 229, 0.035)");
      g2.addColorStop(1, "rgba(79, 70, 229, 0)");
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, c.width, c.height);

      // Soft bottom-right cool tint
      const g3 = ctx.createRadialGradient(
        c.width * 0.78,
        c.height * 0.94,
        20,
        c.width * 0.78,
        c.height * 0.94,
        c.width * 0.56
      );
      g3.addColorStop(0, "rgba(14, 165, 233, 0.08)");
      g3.addColorStop(1, "rgba(14, 165, 233, 0)");
      ctx.fillStyle = g3;
      ctx.fillRect(0, 0, c.width, c.height);
    }

    return c.toDataURL("image/png");
  }

  function generatePosterPDF(theme) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      window.print();
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });
    const stats = computeStats(currentBdayDate, lifeExpectancy);

    const mode =
      theme === "dark"
        ? "ambient-dark"
        : theme === "light"
        ? "ambient-light"
        : theme || "ambient-dark";

    const isDark = mode === "ambient-dark" || mode === "pure-black";
    const isPure = mode === "pure-black" || mode === "pure-white";

    const pal =
      mode === "pure-black"
        ? {
            bg: [0, 0, 0],
            card: [10, 10, 12],
            border: [34, 34, 38],
            text: [255, 255, 255],
            secondary: [161, 161, 170],
            muted: [113, 113, 122],
            accent: [56, 189, 248],
            accentSoft: [18, 42, 58],
            lived: [236, 236, 240],
            futureStroke: [46, 46, 52],
            track: [26, 26, 30],
          }
        : mode === "ambient-dark"
        ? {
            bg: [9, 9, 11],
            card: [16, 18, 24],
            border: [40, 46, 58],
            text: [250, 250, 250],
            secondary: [168, 174, 186],
            muted: [116, 122, 136],
            accent: [56, 189, 248],
            accentSoft: [20, 52, 74],
            lived: [232, 234, 240],
            futureStroke: [52, 56, 68],
            track: [30, 34, 44],
          }
        : mode === "pure-white"
        ? {
            bg: [255, 255, 255],
            card: [255, 255, 255],
            border: [224, 224, 228],
            text: [9, 9, 11],
            secondary: [82, 82, 91],
            muted: [113, 113, 122],
            accent: [2, 132, 199],
            accentSoft: [219, 234, 254],
            lived: [20, 20, 24],
            futureStroke: [208, 208, 214],
            track: [236, 236, 240],
          }
        : {
            /* ambient-light */
            bg: [250, 250, 250],
            card: [255, 255, 255],
            border: [220, 226, 236],
            text: [9, 9, 11],
            secondary: [76, 82, 94],
            muted: [110, 116, 128],
            accent: [2, 132, 199],
            accentSoft: [219, 234, 254],
            lived: [24, 24, 27],
            futureStroke: [204, 210, 220],
            track: [232, 238, 246],
          };

    const W = 210;
    const H = 297;
    const M = 15;
    const CW = W - M * 2; // 180mm

    /* Full-bleed background (Authentic Ambient Gradient or Pure Solid) */
    if (isPure) {
      doc.setFillColor(...pal.bg);
      doc.rect(0, 0, W, H, "F");
    } else {
      const backdropUrl = buildAmbientBackdropDataUrl(mode);
      doc.addImage(backdropUrl, "PNG", 0, 0, W, H, undefined, "FAST");
    }

    /* Subtle top accent bar */
    doc.setFillColor(...pal.accent);
    doc.rect(M, 11, 24, 1.1, "F");

    /* Title & Eyebrow */
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(...pal.text);
    doc.text("MEMENTO MORI", M, 22);

    doc.setFont("courier", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...pal.secondary);
    doc.text(
      formatDotDate(currentBdayDate) +
        "  -  " +
        formatDotDate(stats.now) +
        "   |   " +
        lifeExpectancy +
        "-YEAR HORIZON",
      M,
      28
    );

    /* Legend (top right) */
    const legY = 21;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...pal.secondary);

    const legItems = [
      { label: "Lived", x: W - M - 52, type: "lived" },
      { label: "Now", x: W - M - 33, type: "now" },
      { label: "Ahead", x: W - M - 16, type: "future" },
    ];
    legItems.forEach((it) => {
      if (it.type === "lived") {
        doc.setFillColor(...pal.lived);
        doc.roundedRect(it.x, legY - 2.6, 2.8, 2.8, 0.5, 0.5, "F");
      } else if (it.type === "now") {
        doc.setFillColor(...pal.accent);
        doc.roundedRect(it.x, legY - 2.6, 2.8, 2.8, 0.5, 0.5, "F");
      } else {
        doc.setDrawColor(...pal.futureStroke);
        doc.setLineWidth(0.25);
        doc.roundedRect(it.x, legY - 2.6, 2.8, 2.8, 0.5, 0.5, "S");
      }
      doc.text(it.label, it.x + 4, legY);
    });

    /* 4-Card Stats Row */
    const statY = 34;
    const statH = 18;
    const statGap = 3.5;
    const statW = (CW - statGap * 3) / 4;

    const statCards = [
      {
        label: "WEEKS LIVED",
        val: stats.weeksLived.toLocaleString(),
        sub: stats.years + " yrs, " + stats.remainingWeeksInYear + " wks",
      },
      {
        label: "REMAINING",
        val: stats.weeksRemaining.toLocaleString(),
        sub: "of " + stats.totalWeeks.toLocaleString() + " total",
      },
      {
        label: "ELAPSED",
        val: stats.pct.toFixed(1) + "%",
        progress: stats.pct / 100,
      },
      {
        label: "CURRENT WEEK",
        val: "Age " + stats.years + " / W" + String(stats.remainingWeeksInYear + 1).padStart(2, "0"),
        sub: formatMonthYear(stats.now),
      },
    ];

    statCards.forEach((sc, i) => {
      const sx = M + i * (statW + statGap);
      doc.setFillColor(...pal.card);
      doc.setDrawColor(...pal.border);
      doc.setLineWidth(0.25);
      doc.roundedRect(sx, statY, statW, statH, 2.5, 2.5, "FD");

      doc.setFont("courier", "normal");
      doc.setFontSize(6.5);
      doc.setTextColor(...pal.muted);
      doc.text(sc.label, sx + 3.5, statY + 5);

      doc.setFont("courier", "bold");
      doc.setFontSize(11.5);
      if (sc.progress !== undefined) doc.setTextColor(...pal.accent);
      else doc.setTextColor(...pal.text);
      doc.text(sc.val, sx + 3.5, statY + 11.2);

      if (sc.progress !== undefined) {
        const barW = statW - 7;
        doc.setFillColor(...pal.track);
        doc.roundedRect(sx + 3.5, statY + 13.8, barW, 1.4, 0.7, 0.7, "F");
        doc.setFillColor(...pal.accent);
        doc.roundedRect(
          sx + 3.5,
          statY + 13.8,
          Math.max(1.4, barW * sc.progress),
          1.4,
          0.7,
          0.7,
          "F"
        );
      } else {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(...pal.muted);
        doc.text(sc.sub, sx + 3.5, statY + 15.2);
      }
    });

    /* Calendar Poster Container */
    const calTop = 57;
    const calBottom = 274;
    const calH = calBottom - calTop; // 217mm
    doc.setFillColor(...pal.card);
    doc.setDrawColor(...pal.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(M, calTop, CW, calH, 3.2, 3.2, "FD");

    /* Compute exact dynamic cell geometry so 75y–90y fit 100% centered */
    const numBlocks = Math.ceil(lifeExpectancy / 10);
    const innerPadY = 8;
    const innerPadX = 7;
    const labelColW = 7;
    const centerGap = 4.5;
    const availH = calH - innerPadY * 2; // 201mm
    const availW = CW - innerPadX * 2 - labelColW - centerGap; // 154.5mm

    const gapX = 0.65;
    const maxCellByW = (availW - 50 * gapX) / 52; // ~2.34mm

    const decadeGap = lifeExpectancy >= 85 ? 2.0 : 2.6;
    const gapY = lifeExpectancy >= 85 ? 0.36 : 0.45;
    const totalInnerGapsY = lifeExpectancy - numBlocks;
    const maxCellByH =
      (availH - (numBlocks - 1) * decadeGap - totalInnerGapsY * gapY) /
      lifeExpectancy;

    const cell = Math.min(maxCellByW, maxCellByH);
    const halfW = WEEKS_PER_HALF * cell + (WEEKS_PER_HALF - 1) * gapX;
    const gridTotalW = labelColW + halfW + centerGap + halfW;
    const gridStartX = M + (CW - gridTotalW) / 2;

    const gridTotalH =
      lifeExpectancy * cell +
      totalInnerGapsY * gapY +
      (numBlocks - 1) * decadeGap;
    let curY = calTop + (calH - gridTotalH) / 2;

    const leftX = gridStartX + labelColW;
    const rightX = leftX + halfW + centerGap;
    const radius = Math.min(0.45, cell * 0.22);

    doc.setLineWidth(0.2);

    for (let decade = 0; decade < numBlocks; decade++) {
      const startYear = decade * 10;
      const rowsInDecade = Math.min(10, lifeExpectancy - startYear);

      /* Decade label */
      doc.setFont("courier", "normal");
      doc.setFontSize(6.5);
      doc.setTextColor(...pal.muted);
      doc.text(String(startYear).padStart(2, "0"), gridStartX, curY + cell * 0.85);

      for (let y = 0; y < rowsInDecade; y++) {
        const ageYear = startYear + y;
        const baseWeek = ageYear * WEEKS_PER_YEAR;

        for (let w = 0; w < WEEKS_PER_YEAR; w++) {
          const weekIdx = baseWeek + w;
          const cx =
            w < WEEKS_PER_HALF
              ? leftX + w * (cell + gapX)
              : rightX + (w - WEEKS_PER_HALF) * (cell + gapX);

          if (weekIdx < stats.weeksLived) {
            doc.setFillColor(...pal.lived);
            doc.roundedRect(cx, curY, cell, cell, radius, radius, "F");
          } else if (weekIdx === stats.weeksLived) {
            doc.setFillColor(...pal.accentSoft);
            doc.roundedRect(
              cx - 0.55,
              curY - 0.55,
              cell + 1.1,
              cell + 1.1,
              radius + 0.3,
              radius + 0.3,
              "F"
            );
            doc.setFillColor(...pal.accent);
            doc.roundedRect(cx, curY, cell, cell, radius, radius, "F");
          } else {
            doc.setDrawColor(...pal.futureStroke);
            doc.roundedRect(cx, curY, cell, cell, radius, radius, "S");
          }
        }
        curY += cell + (y < rowsInDecade - 1 ? gapY : 0);
      }

      if (decade < numBlocks - 1) curY += decadeGap;
    }

    /* Footer Quote & Attribution */
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(...pal.secondary);
    doc.text(
      '"It is not that we have a short time to live, but that we waste a lot of it." - Seneca',
      M,
      283.5
    );

    doc.setFont("courier", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...pal.muted);
    doc.text("t0ry003.me", W - M, 283.5, { align: "right" });

    doc.save("memento-mori-" + mode + "-" + lifeExpectancy + "y.pdf");
  }

  render();
})();
