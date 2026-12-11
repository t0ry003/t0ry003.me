"use strict";

(function () {
  const DEG = Math.PI / 180;

  const MONTHS_FULL = [
    "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
    "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER",
  ];

  const POSTER_SIZES = {
    a3: {
      label: "A3",
      mmW: 297,
      mmH: 420,
      pxW: 3508,
      pxH: 4961,
      previewW: 1120,
      previewH: 1584,
      dimText: "297 × 420 mm · 3508 × 4961 px",
    },
    a4: {
      label: "A4",
      mmW: 210,
      mmH: 297,
      pxW: 2480,
      pxH: 3508,
      previewW: 1120,
      previewH: 1584,
      dimText: "210 × 297 mm · 2480 × 3508 px",
    },
    a2: {
      label: "A2",
      mmW: 420,
      mmH: 594,
      pxW: 4961,
      pxH: 7016,
      previewW: 1120,
      previewH: 1584,
      dimText: "420 × 594 mm · 4961 × 7016 px",
    },
    "50x70": {
      label: "50×70 cm",
      mmW: 500,
      mmH: 700,
      pxW: 3543,
      pxH: 4961,
      previewW: 1120,
      previewH: 1568,
      dimText: "500 × 700 mm · 3543 × 4961 px",
    },
    square: {
      label: "Square",
      mmW: 300,
      mmH: 300,
      pxW: 3543,
      pxH: 3543,
      previewW: 1200,
      previewH: 1200,
      dimText: "300 × 300 mm · 3543 × 3543 px",
    },
    wallpaper: {
      label: "Wallpaper",
      mmW: 108,
      mmH: 234,
      pxW: 1290,
      pxH: 2796,
      previewW: 780,
      previewH: 1690,
      dimText: "9 : 19.5 · 1290 × 2796 px",
    },
  };

  const POSTER_THEMES = {
    obsidian: {
      bg: "#050507",
      bgRgb: [5, 5, 7],
      circleFill: "#050507",
      circleRgb: [5, 5, 7],
      border: "#fafafa",
      borderRgb: [250, 250, 250],
      star: "#ffffff",
      starRgb: [255, 255, 255],
      line: "rgba(255, 255, 255, 0.68)",
      lineRgb: [200, 200, 206],
      grid: "rgba(255, 255, 255, 0.12)",
      gridRgb: [46, 46, 52],
      label: "rgba(255, 255, 255, 0.48)",
      labelRgb: [130, 130, 138],
      title: "#ffffff",
      titleRgb: [255, 255, 255],
      sub: "#a1a1aa",
      subRgb: [161, 161, 170],
      cardinal: "rgba(255, 255, 255, 0.65)",
      cardinalRgb: [180, 180, 188],
    },
    midnight: {
      bg: "#071021",
      bgRgb: [7, 16, 33],
      circleFill: "#0a162d",
      circleRgb: [10, 22, 45],
      border: "#e2e8f0",
      borderRgb: [226, 232, 240],
      star: "#f8fafc",
      starRgb: [248, 250, 252],
      line: "rgba(125, 211, 252, 0.52)",
      lineRgb: [125, 211, 252],
      grid: "rgba(148, 163, 184, 0.14)",
      gridRgb: [45, 62, 92],
      label: "rgba(186, 230, 253, 0.56)",
      labelRgb: [148, 184, 215],
      title: "#f8fafc",
      titleRgb: [248, 250, 252],
      sub: "#94a3b8",
      subRgb: [148, 163, 184],
      cardinal: "rgba(186, 230, 253, 0.72)",
      cardinalRgb: [160, 198, 224],
    },
    light: {
      bg: "#fafafa",
      bgRgb: [250, 250, 250],
      circleFill: "#ffffff",
      circleRgb: [255, 255, 255],
      border: "#18181b",
      borderRgb: [24, 24, 27],
      star: "#09090b",
      starRgb: [9, 9, 11],
      line: "rgba(24, 24, 27, 0.48)",
      lineRgb: [92, 92, 102],
      grid: "rgba(9, 9, 11, 0.1)",
      gridRgb: [220, 220, 225],
      label: "rgba(9, 9, 11, 0.48)",
      labelRgb: [113, 113, 122],
      title: "#09090b",
      titleRgb: [9, 9, 11],
      sub: "#52525b",
      subRgb: [82, 82, 91],
      cardinal: "rgba(9, 9, 11, 0.65)",
      cardinalRgb: [82, 82, 91],
    },
  };

  /* DOM */
  const html = document.documentElement;
  const posterFrame = document.getElementById("poster-frame");
  const canvas = document.getElementById("sky-canvas");
  const ctx = canvas.getContext("2d");
  const latInput = document.getElementById("lat-input");
  const lngInput = document.getElementById("lng-input");
  const dateInput = document.getElementById("date-input");
  const timeInput = document.getElementById("time-input");
  const timeSlider = document.getElementById("time-slider");
  const sliderReadout = document.getElementById("slider-time-readout");
  const titleInput = document.getElementById("poster-title-input");
  const locInput = document.getElementById("poster-loc-input");
  const formatBadge = document.getElementById("format-badge");
  const exportPdfLabel = document.getElementById("export-pdf-label");
  const exportPngLabel = document.getElementById("export-png-label");
  const toastEl = document.getElementById("toast");

  const optLines = document.getElementById("opt-lines");
  const optLabels = document.getElementById("opt-labels");
  const optGrid = document.getElementById("opt-grid");
  const optCardinals = document.getElementById("opt-cardinals");
  const optBorder = document.getElementById("opt-border");
  const optCoords = document.getElementById("opt-coords");

  let defaults = {
    lat: 44.4268,
    lng: 26.1025,
    date: "2023-10-15",
    time: "22:00",
    size: "a3",
    theme: "obsidian",
    title: "THE DAY WE GOT\nTOGETHER",
    locationLabel: "BUCHAREST, ROMANIA",
  };

  let catalog = null;
  let state = {
    ...defaults,
    showLines: true,
    showLabels: false,
    showGrid: false,
    showCardinals: true,
    showBorder: true,
    showCoords: true,
  };

  let map = null;
  let marker = null;

  /* Toast */
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    requestAnimationFrame(() => toastEl.classList.add("is-visible"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("is-visible");
      setTimeout(() => {
        toastEl.hidden = true;
      }, 220);
    }, 2200);
  }

  /* Theme Toggle */
  document.getElementById("theme-toggle")?.addEventListener("click", function () {
    const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
  });

  /* ========================================================================
     Adaptive Poster Layout Geometry (Portrait, Square, Wallpaper)
     ======================================================================== */
  function getLayoutGeometry(W, H, sizeKey) {
    if (sizeKey === "square") {
      return {
        framePad: W * 0.044,
        cx: W / 2,
        cy: H * 0.372,
        R: W * 0.282,
        titleY: H * 0.725,
        titleScale: 0.033,
        divGap: H * 0.01,
        metaGap: H * 0.026,
        lineStep: H * 0.023,
        locScale: 0.015,
        subScale: 0.0125,
      };
    }
    if (sizeKey === "wallpaper") {
      return {
        framePad: W * 0.055,
        cx: W / 2,
        cy: H * 0.46,
        R: W * 0.39,
        titleY: H * 0.74,
        titleScale: 0.052,
        divGap: H * 0.012,
        metaGap: H * 0.025,
        lineStep: H * 0.019,
        locScale: 0.022,
        subScale: 0.018,
      };
    }
    // Standard portrait posters (A3, A4, A2, 50x70)
    return {
      framePad: W * 0.048,
      cx: W / 2,
      cy: H * 0.382,
      R: W * 0.382,
      titleY: H * 0.755,
      titleScale: 0.044,
      divGap: H * 0.012,
      metaGap: H * 0.032,
      lineStep: H * 0.024,
      locScale: 0.017,
      subScale: 0.014,
    };
  }

  function applyPosterSizeUI() {
    const fmt = POSTER_SIZES[state.size] || POSTER_SIZES.a3;
    canvas.width = fmt.previewW;
    canvas.height = fmt.previewH;
    if (posterFrame) {
      posterFrame.style.aspectRatio = fmt.mmW + " / " + fmt.mmH;
      posterFrame.classList.toggle("is-wallpaper", state.size === "wallpaper");
      posterFrame.classList.toggle("is-square", state.size === "square");
    }
    if (formatBadge) {
      formatBadge.textContent = fmt.label + " · " + fmt.dimText;
    }
    if (exportPdfLabel) {
      exportPdfLabel.textContent = "Download " + fmt.label + " Vector PDF";
    }
    if (exportPngLabel) {
      exportPngLabel.textContent = "Download " + fmt.label + " PNG";
    }
    document.querySelectorAll(".size-btn").forEach((b) => {
      const active = b.dataset.size === state.size;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-checked", active ? "true" : "false");
    });
  }

  /* ========================================================================
     Astronomy Math — Sidereal Time & Stereographic Horizon Projection
     ======================================================================== */
  function getDateTimeObject() {
    const [y, m, d] = state.date.split("-").map(Number);
    const [hh, mm] = state.time.split(":").map(Number);
    return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
  }

  function computeLST(dateObj, lngDeg) {
    const jd = dateObj.getTime() / 86400000 + 2440587.5;
    const d = jd - 2451545.0;
    const gmst = (280.46061837 + 360.98564736629 * d) % 360;
    return (((gmst + lngDeg) % 360) + 360) % 360;
  }

  function formatLST(lstDeg) {
    const totalHours = lstDeg / 15;
    const h = Math.floor(totalHours);
    const m = Math.floor((totalHours - h) * 60);
    return String(h).padStart(2, "0") + "h " + String(m).padStart(2, "0") + "m";
  }

  function formatCoords(lat, lng) {
    const latStr = Math.abs(lat).toFixed(4) + "° " + (lat >= 0 ? "N" : "S");
    const lngStr = Math.abs(lng).toFixed(4) + "° " + (lng >= 0 ? "E" : "W");
    return latStr + "  ·  " + lngStr;
  }

  function formatPosterDate(dateObj) {
    const month = MONTHS_FULL[dateObj.getMonth()];
    const day = dateObj.getDate();
    const year = dateObj.getFullYear();
    const hh = String(dateObj.getHours()).padStart(2, "0");
    const mm = String(dateObj.getMinutes()).padStart(2, "0");
    return month + " " + day + ", " + year + "  ·  " + hh + ":" + mm;
  }

  function projectSkyPoint(raDeg, decDeg, lstDeg, sinLat, cosLat) {
    const ha = (lstDeg - raDeg) * DEG;
    const dec = decDeg * DEG;
    const sinDec = Math.sin(dec);
    const cosDec = Math.cos(dec);
    const cosHa = Math.cos(ha);

    const sinAlt = Math.max(-1, Math.min(1, sinDec * sinLat + cosDec * cosLat * cosHa));
    const alt = Math.asin(sinAlt);

    const yAz = -Math.sin(ha) * cosDec;
    const xAz = sinDec * cosLat - cosDec * sinLat * cosHa;
    const az = Math.atan2(yAz, xAz);

    const r = Math.tan((Math.PI / 2 - alt) / 2);
    return { nx: -r * Math.sin(az), ny: -r * Math.cos(az), alt, r };
  }

  function clipSegmentToDisk(x1, y1, x2, y2) {
    const inside1 = x1 * x1 + y1 * y1 <= 1;
    const inside2 = x2 * x2 + y2 * y2 <= 1;
    if (inside1 && inside2) return [x1, y1, x2, y2];

    const dx = x2 - x1;
    const dy = y2 - y1;
    const a = dx * dx + dy * dy;
    if (a < 1e-10) return null;
    const b = 2 * (x1 * dx + y1 * dy);
    const c = x1 * x1 + y1 * y1 - 1;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;

    const sqrtD = Math.sqrt(disc);
    const tStart = Math.max(0, (-b - sqrtD) / (2 * a));
    const tEnd = Math.min(1, (-b + sqrtD) / (2 * a));
    if (tStart >= tEnd) return null;

    return [x1 + tStart * dx, y1 + tStart * dy, x1 + tEnd * dx, y1 + tEnd * dy];
  }

  function starRadiusNorm(mag) {
    const clamped = Math.max(-1.5, Math.min(6.5, mag));
    return 0.00155 + Math.pow((6.5 - clamped) / 8.0, 2.0) * 0.0086;
  }

  /* ========================================================================
     Canvas Poster Renderer (Live Preview & 300 DPI PNG)
     ======================================================================== */
  function renderPosterToCanvas(targetCanvas, targetCtx) {
    if (!catalog) return;

    const W = targetCanvas.width;
    const H = targetCanvas.height;
    const g = getLayoutGeometry(W, H, state.size);
    const pal = POSTER_THEMES[state.theme] || POSTER_THEMES.obsidian;
    const dateObj = getDateTimeObject();
    const lstDeg = computeLST(dateObj, state.lng);
    const latRad = state.lat * DEG;
    const sinLat = Math.sin(latRad);
    const cosLat = Math.cos(latRad);

    targetCtx.fillStyle = pal.bg;
    targetCtx.fillRect(0, 0, W, H);

    if (state.showBorder) {
      targetCtx.strokeStyle = pal.border;
      targetCtx.lineWidth = Math.max(2, W * 0.0032);
      targetCtx.strokeRect(g.framePad, g.framePad, W - g.framePad * 2, H - g.framePad * 2);
    }

    const { cx, cy, R } = g;

    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, R, 0, Math.PI * 2);
    targetCtx.fillStyle = pal.circleFill;
    targetCtx.fill();
    targetCtx.clip();

    if (state.showGrid) {
      targetCtx.strokeStyle = pal.grid;
      targetCtx.lineWidth = Math.max(1, W * 0.001);
      for (let dec = -60; dec <= 60; dec += 30) {
        targetCtx.beginPath();
        let started = false;
        for (let ra = 0; ra <= 360; ra += 4) {
          const pt = projectSkyPoint(ra, dec, lstDeg, sinLat, cosLat);
          if (pt.r <= 1.25) {
            const px = cx + pt.nx * R;
            const py = cy + pt.ny * R;
            if (!started) {
              targetCtx.moveTo(px, py);
              started = true;
            } else targetCtx.lineTo(px, py);
          } else started = false;
        }
        targetCtx.stroke();
      }
      for (let ra = 0; ra < 360; ra += 30) {
        targetCtx.beginPath();
        let started = false;
        for (let dec = -80; dec <= 80; dec += 4) {
          const pt = projectSkyPoint(ra, dec, lstDeg, sinLat, cosLat);
          if (pt.r <= 1.25) {
            const px = cx + pt.nx * R;
            const py = cy + pt.ny * R;
            if (!started) {
              targetCtx.moveTo(px, py);
              started = true;
            } else targetCtx.lineTo(px, py);
          } else started = false;
        }
        targetCtx.stroke();
      }
    }

    if (state.showLines) {
      targetCtx.strokeStyle = pal.line;
      targetCtx.lineWidth = Math.max(1.1, R * 0.0035);
      targetCtx.lineCap = "round";
      targetCtx.lineJoin = "round";

      for (let i = 0; i < catalog.lines.length; i++) {
        const seg = catalog.lines[i];
        let prev = null;
        for (let j = 0; j < seg.length; j++) {
          const p = projectSkyPoint(seg[j][0], seg[j][1], lstDeg, sinLat, cosLat);
          if (prev) {
            const clipped = clipSegmentToDisk(prev.nx, prev.ny, p.nx, p.ny);
            if (clipped) {
              targetCtx.beginPath();
              targetCtx.moveTo(cx + clipped[0] * R, cy + clipped[1] * R);
              targetCtx.lineTo(cx + clipped[2] * R, cy + clipped[3] * R);
              targetCtx.stroke();
            }
          }
          prev = p;
        }
      }
    }

    let visibleStars = 0;
    targetCtx.fillStyle = pal.star;
    for (let i = 0; i < catalog.stars.length; i++) {
      const s = catalog.stars[i];
      const pt = projectSkyPoint(s[0], s[1], lstDeg, sinLat, cosLat);
      if (pt.alt < 0 || pt.r > 1) continue;
      visibleStars++;

      const px = cx + pt.nx * R;
      const py = cy + pt.ny * R;
      const rad = starRadiusNorm(s[2]) * R;

      if (s[2] < 1.5) {
        targetCtx.save();
        targetCtx.globalAlpha = 0.22;
        targetCtx.beginPath();
        targetCtx.arc(px, py, rad * 2.1, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.restore();
      }

      targetCtx.globalAlpha = s[2] > 5.0 ? 0.68 : 0.96;
      targetCtx.beginPath();
      targetCtx.arc(px, py, rad, 0, Math.PI * 2);
      targetCtx.fill();
    }
    targetCtx.globalAlpha = 1;

    if (state.showLabels) {
      targetCtx.fillStyle = pal.label;
      targetCtx.font = "500 " + Math.round(R * 0.03) + 'px "Inter", sans-serif';
      targetCtx.textAlign = "center";
      targetCtx.textBaseline = "middle";
      for (let i = 0; i < catalog.labels.length; i++) {
        const lb = catalog.labels[i];
        const pt = projectSkyPoint(lb[1], lb[2], lstDeg, sinLat, cosLat);
        if (pt.alt > 6 * DEG && pt.r < 0.92) {
          targetCtx.fillText(lb[0].toUpperCase(), cx + pt.nx * R, cy + pt.ny * R);
        }
      }
    }

    targetCtx.restore();

    /* Horizon Circle */
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, R, 0, Math.PI * 2);
    targetCtx.strokeStyle = pal.border;
    targetCtx.lineWidth = Math.max(2, W * 0.003);
    targetCtx.stroke();

    if (state.showCardinals) {
      targetCtx.fillStyle = pal.cardinal;
      targetCtx.font = "500 " + Math.round(W * 0.0145) + 'px "JetBrains Mono", monospace';
      targetCtx.textAlign = "center";
      targetCtx.textBaseline = "middle";
      const off = R + W * 0.026;
      targetCtx.fillText("N", cx, cy - off);
      targetCtx.fillText("S", cx, cy + off);
      targetCtx.fillText("E", cx - off, cy);
      targetCtx.fillText("W", cx + off, cy);
    }

    /* Typography Block */
    const rawLines = (state.title || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const titleSize = Math.round(W * g.titleScale);
    const titleLineH = titleSize * 1.28;

    targetCtx.fillStyle = pal.title;
    targetCtx.font = "400 " + titleSize + 'px "Inter", sans-serif';
    targetCtx.textAlign = "center";
    targetCtx.textBaseline = "middle";

    rawLines.forEach((line, idx) => {
      targetCtx.fillText(line.toUpperCase(), cx, g.titleY + idx * titleLineH);
    });

    const afterTitleY =
      g.titleY + Math.max(1, rawLines.length) * titleLineH + g.divGap;

    targetCtx.strokeStyle = pal.border;
    targetCtx.globalAlpha = 0.28;
    targetCtx.lineWidth = Math.max(1, W * 0.0012);
    targetCtx.beginPath();
    targetCtx.moveTo(cx - W * 0.07, afterTitleY);
    targetCtx.lineTo(cx + W * 0.07, afterTitleY);
    targetCtx.stroke();
    targetCtx.globalAlpha = 1;

    let metaY = afterTitleY + g.metaGap;
    if (state.locationLabel && state.locationLabel.trim()) {
      targetCtx.fillStyle = pal.title;
      targetCtx.font = "500 " + Math.round(W * g.locScale) + 'px "JetBrains Mono", monospace';
      targetCtx.fillText(state.locationLabel.trim().toUpperCase(), cx, metaY);
      metaY += g.lineStep;
    }

    if (state.showCoords) {
      targetCtx.fillStyle = pal.sub;
      targetCtx.font = "400 " + Math.round(W * g.subScale) + 'px "JetBrains Mono", monospace';
      targetCtx.fillText(formatPosterDate(dateObj), cx, metaY);
      metaY += g.lineStep * 0.88;
      targetCtx.fillText(formatCoords(state.lat, state.lng), cx, metaY);
    }

    if (targetCanvas === canvas) {
      const starsEl = document.getElementById("telemetry-stars");
      const lstEl = document.getElementById("telemetry-lst");
      const coordsEl = document.getElementById("telemetry-coords");
      if (starsEl) starsEl.textContent = visibleStars.toLocaleString() + " visible stars";
      if (lstEl) lstEl.textContent = "LST " + formatLST(lstDeg);
      if (coordsEl) coordsEl.textContent = formatCoords(state.lat, state.lng);
    }
  }

  function renderPreview() {
    renderPosterToCanvas(canvas, ctx);
  }

  /* ========================================================================
     Export: 300 DPI PNG at Exact Chosen Size
     ======================================================================== */
  function exportPNG() {
    if (!catalog) return;
    const fmt = POSTER_SIZES[state.size] || POSTER_SIZES.a3;
    const hiCanvas = document.createElement("canvas");
    hiCanvas.width = fmt.pxW;
    hiCanvas.height = fmt.pxH;
    const hiCtx = hiCanvas.getContext("2d");
    renderPosterToCanvas(hiCanvas, hiCtx);

    const a = document.createElement("a");
    a.download = "night-sky-" + state.size + "-" + state.theme + "-" + state.date + ".png";
    a.href = hiCanvas.toDataURL("image/png");
    a.click();
    showToast("Downloaded " + fmt.label + " 300 DPI PNG");
  }

  /* ========================================================================
     Export: Pure Vector PDF at Exact Physical Size (A3 Default!)
     ======================================================================== */
  function exportVectorPDF() {
    if (!catalog || !window.jspdf || !window.jspdf.jsPDF) {
      showToast("PDF library not loaded yet");
      return;
    }

    const fmt = POSTER_SIZES[state.size] || POSTER_SIZES.a3;
    const W = fmt.mmW;
    const H = fmt.mmH;
    const g = getLayoutGeometry(W, H, state.size);

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
      orientation: H >= W ? "portrait" : "landscape",
      unit: "mm",
      format: [W, H],
      compress: true,
    });

    const pal = POSTER_THEMES[state.theme] || POSTER_THEMES.obsidian;
    const dateObj = getDateTimeObject();
    const lstDeg = computeLST(dateObj, state.lng);
    const latRad = state.lat * DEG;
    const sinLat = Math.sin(latRad);
    const cosLat = Math.cos(latRad);

    doc.setFillColor(...pal.bgRgb);
    doc.rect(0, 0, W, H, "F");

    if (state.showBorder) {
      doc.setDrawColor(...pal.borderRgb);
      doc.setLineWidth(W * 0.0031);
      doc.rect(g.framePad, g.framePad, W - g.framePad * 2, H - g.framePad * 2, "S");
    }

    const { cx, cy, R } = g;

    doc.setFillColor(...pal.circleRgb);
    doc.circle(cx, cy, R, "F");

    if (state.showGrid) {
      doc.setDrawColor(...pal.gridRgb);
      doc.setLineWidth(W * 0.0009);
      for (let dec = -60; dec <= 60; dec += 30) {
        let prev = null;
        for (let ra = 0; ra <= 360; ra += 6) {
          const pt = projectSkyPoint(ra, dec, lstDeg, sinLat, cosLat);
          if (prev) {
            const c = clipSegmentToDisk(prev.nx, prev.ny, pt.nx, pt.ny);
            if (c) doc.line(cx + c[0] * R, cy + c[1] * R, cx + c[2] * R, cy + c[3] * R);
          }
          prev = pt;
        }
      }
      for (let ra = 0; ra < 360; ra += 30) {
        let prev = null;
        for (let dec = -80; dec <= 80; dec += 6) {
          const pt = projectSkyPoint(ra, dec, lstDeg, sinLat, cosLat);
          if (prev) {
            const c = clipSegmentToDisk(prev.nx, prev.ny, pt.nx, pt.ny);
            if (c) doc.line(cx + c[0] * R, cy + c[1] * R, cx + c[2] * R, cy + c[3] * R);
          }
          prev = pt;
        }
      }
    }

    if (state.showLines) {
      doc.setDrawColor(...pal.lineRgb);
      doc.setLineWidth(R * 0.0032);
      for (let i = 0; i < catalog.lines.length; i++) {
        const seg = catalog.lines[i];
        let prev = null;
        for (let j = 0; j < seg.length; j++) {
          const p = projectSkyPoint(seg[j][0], seg[j][1], lstDeg, sinLat, cosLat);
          if (prev) {
            const c = clipSegmentToDisk(prev.nx, prev.ny, p.nx, p.ny);
            if (c) doc.line(cx + c[0] * R, cy + c[1] * R, cx + c[2] * R, cy + c[3] * R);
          }
          prev = p;
        }
      }
    }

    doc.setFillColor(...pal.starRgb);
    for (let i = 0; i < catalog.stars.length; i++) {
      const s = catalog.stars[i];
      const pt = projectSkyPoint(s[0], s[1], lstDeg, sinLat, cosLat);
      if (pt.alt < 0 || pt.r > 1) continue;
      const rad = starRadiusNorm(s[2]) * R;
      doc.circle(cx + pt.nx * R, cy + pt.ny * R, rad, "F");
    }

    if (state.showLabels) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(R * 0.072);
      doc.setTextColor(...pal.labelRgb);
      for (let i = 0; i < catalog.labels.length; i++) {
        const lb = catalog.labels[i];
        const pt = projectSkyPoint(lb[1], lb[2], lstDeg, sinLat, cosLat);
        if (pt.alt > 6 * DEG && pt.r < 0.92) {
          doc.text(lb[0].toUpperCase(), cx + pt.nx * R, cy + pt.ny * R, { align: "center" });
        }
      }
    }

    doc.setDrawColor(...pal.borderRgb);
    doc.setLineWidth(W * 0.0029);
    doc.circle(cx, cy, R, "S");

    if (state.showCardinals) {
      doc.setFont("courier", "bold");
      doc.setFontSize(W * 0.036);
      doc.setTextColor(...pal.cardinalRgb);
      const off = R + W * 0.026;
      doc.text("N", cx, cy - off + 1, { align: "center" });
      doc.text("S", cx, cy + off + 1, { align: "center" });
      doc.text("E", cx - off, cy + 1, { align: "center" });
      doc.text("W", cx + off, cy + 1, { align: "center" });
    }

    const rawLines = (state.title || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const titlePt = W * g.titleScale * 2.45;
    const titleStepMm = W * g.titleScale * 1.15;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(titlePt);
    doc.setTextColor(...pal.titleRgb);

    rawLines.forEach((line, idx) => {
      doc.text(line.toUpperCase(), cx, g.titleY + idx * titleStepMm, { align: "center" });
    });

    const dividerY = g.titleY + Math.max(1, rawLines.length) * titleStepMm + g.divGap;
    doc.setDrawColor(...pal.subRgb);
    doc.setLineWidth(W * 0.0012);
    doc.line(cx - W * 0.065, dividerY, cx + W * 0.065, dividerY);

    let metaY = dividerY + g.metaGap;
    if (state.locationLabel && state.locationLabel.trim()) {
      doc.setFont("courier", "bold");
      doc.setFontSize(W * g.locScale * 2.6);
      doc.setTextColor(...pal.titleRgb);
      doc.text(state.locationLabel.trim().toUpperCase(), cx, metaY, { align: "center" });
      metaY += g.lineStep;
    }

    if (state.showCoords) {
      doc.setFont("courier", "normal");
      doc.setFontSize(W * g.subScale * 2.55);
      doc.setTextColor(...pal.subRgb);
      doc.text(formatPosterDate(dateObj).replace(/·/g, "|"), cx, metaY, { align: "center" });
      metaY += g.lineStep * 0.85;
      doc.text(formatCoords(state.lat, state.lng).replace(/·/g, "|"), cx, metaY, {
        align: "center",
      });
    }

    doc.save("night-sky-" + state.size + "-" + state.theme + "-" + state.date + ".pdf");
    showToast("Downloaded " + fmt.label + " Vector PDF");
  }

  /* ========================================================================
     Interactive Leaflet Map (OpenStreetMap Free Tiles)
     ======================================================================== */
  function setCoordinates(lat, lng, label, flyToMap) {
    state.lat = Math.max(-90, Math.min(90, Number(lat)));
    state.lng = Math.max(-180, Math.min(180, Number(lng)));
    latInput.value = state.lat.toFixed(4);
    lngInput.value = state.lng.toFixed(4);

    if (typeof label === "string") {
      state.locationLabel = label.toUpperCase();
      locInput.value = state.locationLabel;
    }

    if (marker) marker.setLatLng([state.lat, state.lng]);
    if (map && flyToMap) {
      map.flyTo([state.lat, state.lng], Math.max(map.getZoom(), 6), { duration: 0.7 });
    }
    renderPreview();
  }

  function initMap() {
    if (!window.L) return;
    map = L.map("map", { center: [state.lat, state.lng], zoom: 6, zoomControl: true });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: "sky-pin",
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    marker = L.marker([state.lat, state.lng], { icon: pinIcon, draggable: true }).addTo(map);

    map.on("click", function (e) {
      document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("is-active"));
      setCoordinates(e.latlng.lat, e.latlng.lng, null, false);
      reverseGeocode(e.latlng.lat, e.latlng.lng);
    });

    marker.on("dragend", function () {
      const pos = marker.getLatLng();
      setCoordinates(pos.lat, pos.lng, null, false);
      reverseGeocode(pos.lat, pos.lng);
    });
  }

  async function reverseGeocode(lat, lng) {
    try {
      const res = await fetch(
        "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" +
          encodeURIComponent(lat) +
          "&lon=" +
          encodeURIComponent(lng)
      );
      if (!res.ok) return;
      const data = await res.json();
      const addr = data.address || {};
      const city = addr.city || addr.town || addr.village || addr.county || addr.state || "";
      const country = addr.country || "";
      const label = [city, country].filter(Boolean).join(", ");
      if (label) {
        state.locationLabel = label.toUpperCase();
        locInput.value = state.locationLabel;
        renderPreview();
      }
    } catch {}
  }

  function applyStateToInputs() {
    latInput.value = Number(state.lat).toFixed(4);
    lngInput.value = Number(state.lng).toFixed(4);
    dateInput.value = state.date;
    timeInput.value = state.time;
    syncSliderFromTime(state.time);
    titleInput.value = state.title;
    locInput.value = state.locationLabel;

    document.querySelectorAll(".poster-theme-btn").forEach((b) => {
      const active = b.dataset.posterTheme === state.theme;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-checked", active ? "true" : "false");
    });

    applyPosterSizeUI();
    if (marker) marker.setLatLng([state.lat, state.lng]);
    if (map) map.setView([state.lat, state.lng], 6);
  }

  /* Controls */
  document.getElementById("city-search-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("city-search-input");
    const q = input.value.trim();
    if (!q) return;

    const btn = document.getElementById("city-search-btn");
    btn.disabled = true;
    btn.textContent = "…";

    try {
      const res = await fetch(
        "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" +
          encodeURIComponent(q)
      );
      const list = await res.json();
      if (!list.length) {
        showToast("Location not found");
      } else {
        const hit = list[0];
        const parts = (hit.display_name || q).split(",").map((s) => s.trim());
        const shortLabel =
          parts.length >= 2 ? parts[0] + ", " + parts[parts.length - 1] : parts[0];
        document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("is-active"));
        setCoordinates(hit.lat, hit.lon, shortLabel, true);
        showToast("Centered on " + shortLabel);
      }
    } catch {
      showToast("Search unavailable — click directly on the map");
    } finally {
      btn.disabled = false;
      btn.textContent = "Search";
    }
  });

  document.querySelectorAll(".preset-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll(".preset-chip").forEach((c) =>
        c.classList.toggle("is-active", c === chip)
      );
      setCoordinates(Number(chip.dataset.lat), Number(chip.dataset.lng), chip.dataset.name, true);
    });
  });

  document.getElementById("geo-btn")?.addEventListener("click", () => {
    if (!navigator.geolocation) {
      showToast("Geolocation unavailable");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoordinates(pos.coords.latitude, pos.coords.longitude, null, true);
        reverseGeocode(pos.coords.latitude, pos.coords.longitude);
        showToast("Location updated");
      },
      () => showToast("Location permission denied")
    );
  });

  latInput.addEventListener("change", () => setCoordinates(latInput.value, lngInput.value, null, true));
  lngInput.addEventListener("change", () => setCoordinates(latInput.value, lngInput.value, null, true));

  function syncSliderFromTime(timeStr) {
    const [h, m] = timeStr.split(":").map(Number);
    timeSlider.value = String((h || 0) * 60 + (m || 0));
    sliderReadout.textContent = timeStr;
  }

  dateInput.addEventListener("input", () => {
    if (dateInput.value) {
      state.date = dateInput.value;
      renderPreview();
    }
  });

  timeInput.addEventListener("input", () => {
    if (timeInput.value) {
      state.time = timeInput.value;
      syncSliderFromTime(state.time);
      renderPreview();
    }
  });

  timeSlider.addEventListener("input", () => {
    const mins = Number(timeSlider.value);
    const h = String(Math.floor(mins / 60)).padStart(2, "0");
    const m = String(mins % 60).padStart(2, "0");
    state.time = h + ":" + m;
    timeInput.value = state.time;
    sliderReadout.textContent = state.time;
    renderPreview();
  });

  document.getElementById("now-btn")?.addEventListener("click", () => {
    const d = new Date();
    state.date =
      d.getFullYear() +
      "-" +
      String(d.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(d.getDate()).padStart(2, "0");
    state.time = "22:00";
    dateInput.value = state.date;
    timeInput.value = state.time;
    syncSliderFromTime(state.time);
    renderPreview();
  });

  document.getElementById("reset-default-btn")?.addEventListener("click", () => {
    state = { ...state, ...defaults };
    applyStateToInputs();
    renderPreview();
    showToast("Restored default poster");
  });

  document.querySelectorAll(".size-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.size = btn.dataset.size;
      applyPosterSizeUI();
      renderPreview();
    });
  });

  document.querySelectorAll(".poster-theme-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.theme = btn.dataset.posterTheme;
      document.querySelectorAll(".poster-theme-btn").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-checked", active ? "true" : "false");
      });
      renderPreview();
    });
  });

  titleInput.addEventListener("input", () => {
    state.title = titleInput.value;
    renderPreview();
  });

  locInput.addEventListener("input", () => {
    state.locationLabel = locInput.value;
    renderPreview();
  });

  optLines.addEventListener("change", () => {
    state.showLines = optLines.checked;
    renderPreview();
  });
  optLabels.addEventListener("change", () => {
    state.showLabels = optLabels.checked;
    renderPreview();
  });
  optGrid.addEventListener("change", () => {
    state.showGrid = optGrid.checked;
    renderPreview();
  });
  optCardinals.addEventListener("change", () => {
    state.showCardinals = optCardinals.checked;
    renderPreview();
  });
  optBorder.addEventListener("change", () => {
    state.showBorder = optBorder.checked;
    renderPreview();
  });
  optCoords.addEventListener("change", () => {
    state.showCoords = optCoords.checked;
    renderPreview();
  });

  document.getElementById("export-pdf-btn")?.addEventListener("click", exportVectorPDF);
  document.getElementById("export-pdf-header")?.addEventListener("click", exportVectorPDF);
  document.getElementById("export-png-btn")?.addEventListener("click", exportPNG);
  document.getElementById("export-png-header")?.addEventListener("click", exportPNG);

  /* Bootstrap: Load CMS defaults + Star Catalog in parallel */
  async function init() {
    initMap();
    const [profileRes, catRes] = await Promise.allSettled([
      fetch("../../data/profile.json", { cache: "no-cache" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("./data/sky-catalog.json").then((r) => (r.ok ? r.json() : null)),
    ]);

    if (profileRes.status === "fulfilled" && profileRes.value && profileRes.value.nightsky) {
      const ns = profileRes.value.nightsky;
      defaults = {
        lat: typeof ns.lat === "number" ? ns.lat : defaults.lat,
        lng: typeof ns.lng === "number" ? ns.lng : defaults.lng,
        date: ns.date || defaults.date,
        time: ns.time || defaults.time,
        size: POSTER_SIZES[ns.size] ? ns.size : "a3",
        theme: POSTER_THEMES[ns.theme] ? ns.theme : "obsidian",
        title: ns.title || defaults.title,
        locationLabel: ns.locationLabel || defaults.locationLabel,
      };
      state = { ...state, ...defaults };
    }

    applyStateToInputs();

    if (catRes.status === "fulfilled" && catRes.value) {
      catalog = catRes.value;
      renderPreview();
    } else {
      const el = document.getElementById("telemetry-stars");
      if (el) el.textContent = "Failed to load star catalog";
    }
  }

  init();
})();
