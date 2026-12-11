"use strict";

(function () {
  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;

  const MONTHS_FULL = [
    "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
    "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER",
  ];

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
  const toastEl = document.getElementById("toast");

  const optLines = document.getElementById("opt-lines");
  const optLabels = document.getElementById("opt-labels");
  const optGrid = document.getElementById("opt-grid");
  const optCardinals = document.getElementById("opt-cardinals");
  const optBorder = document.getElementById("opt-border");
  const optCoords = document.getElementById("opt-coords");

  /* State */
  let catalog = null;
  let state = {
    lat: 44.4268,
    lng: 26.1025,
    date: getTodayISO(),
    time: "22:00",
    theme: "obsidian",
    title: "THE NIGHT SKY",
    locationLabel: "BUCHAREST, ROMANIA",
    showLines: true,
    showLabels: false,
    showGrid: false,
    showCardinals: true,
    showBorder: true,
    showCoords: true,
  };

  let map = null;
  let marker = null;
  let tileLayer = null;

  function getTodayISO() {
    const d = new Date();
    return (
      d.getFullYear() +
      "-" +
      String(d.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(d.getDate()).padStart(2, "0")
    );
  }

  dateInput.value = state.date;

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

  /* Theme Toggle + Map Tile Sync */
  function getTileUrl() {
    return "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  }

  document.getElementById("theme-toggle")?.addEventListener("click", function () {
    const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
  });

  /* ========================================================================
     Astronomy Math — Exact Sidereal Time & Stereographic Horizon Projection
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

  /**
   * Project Equatorial (raDeg, decDeg) -> normalized sky disk coords (nx, ny)
   * where sqrt(nx^2 + ny^2) <= 1 means above horizon (alt >= 0).
   */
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

    // Stereographic zenith projection (exact horizon circle at r = 1)
    const r = Math.tan((Math.PI / 2 - alt) / 2);
    return {
      nx: -r * Math.sin(az),
      ny: -r * Math.cos(az),
      alt,
      r,
    };
  }

  /* Exact line segment clipping to unit disk (r <= 1) for crisp PDF vectors */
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
    const t1 = (-b - sqrtD) / (2 * a);
    const t2 = (-b + sqrtD) / (2 * a);
    const tStart = Math.max(0, t1);
    const tEnd = Math.min(1, t2);
    if (tStart >= tEnd) return null;

    return [
      x1 + tStart * dx,
      y1 + tStart * dy,
      x1 + tEnd * dx,
      y1 + tEnd * dy,
    ];
  }

  /* Magnitude -> Star Radius scale */
  function starRadiusNorm(mag) {
    // Brightest Sirius (-1.44) -> ~0.0102*R, Mag 2 -> ~0.005*R, Mag 6 -> ~0.0017*R
    const clamped = Math.max(-1.5, Math.min(6.5, mag));
    return 0.00155 + Math.pow((6.5 - clamped) / 8.0, 2.0) * 0.0086;
  }

  /* ========================================================================
     Canvas Poster Renderer (Used for live preview & 300 DPI PNG export)
     ======================================================================== */
  function renderPosterToCanvas(targetCanvas, targetCtx) {
    if (!catalog) return;

    const W = targetCanvas.width;
    const H = targetCanvas.height;
    const pal = POSTER_THEMES[state.theme] || POSTER_THEMES.obsidian;
    const dateObj = getDateTimeObject();
    const lstDeg = computeLST(dateObj, state.lng);
    const latRad = state.lat * DEG;
    const sinLat = Math.sin(latRad);
    const cosLat = Math.cos(latRad);

    /* Background */
    targetCtx.fillStyle = pal.bg;
    targetCtx.fillRect(0, 0, W, H);

    /* Outer Gallery Frame (matches nightsky.jpg aesthetic) */
    const framePad = W * 0.048;
    if (state.showBorder) {
      targetCtx.strokeStyle = pal.border;
      targetCtx.lineWidth = Math.max(2, W * 0.0032);
      targetCtx.strokeRect(framePad, framePad, W - framePad * 2, H - framePad * 2);
    }

    /* Sky Disk Geometry */
    const cx = W / 2;
    const cy = H * 0.382;
    const R = W * 0.382;

    /* Disk background */
    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, R, 0, Math.PI * 2);
    targetCtx.fillStyle = pal.circleFill;
    targetCtx.fill();
    targetCtx.clip();

    /* Optional Celestial Grid (RA/Dec graticule) */
    if (state.showGrid) {
      targetCtx.strokeStyle = pal.grid;
      targetCtx.lineWidth = Math.max(1, W * 0.001);
      // Declination circles (-60 to +60 step 30)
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
            } else {
              targetCtx.lineTo(px, py);
            }
          } else {
            started = false;
          }
        }
        targetCtx.stroke();
      }
      // RA meridians every 30 deg (2h)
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
            } else {
              targetCtx.lineTo(px, py);
            }
          } else {
            started = false;
          }
        }
        targetCtx.stroke();
      }
    }

    /* Constellation Lines */
    if (state.showLines) {
      targetCtx.strokeStyle = pal.line;
      targetCtx.lineWidth = Math.max(1.1, W * 0.00135);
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

    /* Stars */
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

      // Subtle glow halo for brightest magnitude < 1.5 stars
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

    /* Optional Constellation Labels */
    if (state.showLabels) {
      targetCtx.fillStyle = pal.label;
      targetCtx.font = "500 " + Math.round(W * 0.0115) + 'px "Inter", sans-serif';
      targetCtx.textAlign = "center";
      targetCtx.textBaseline = "middle";
      for (let i = 0; i < catalog.labels.length; i++) {
        const lb = catalog.labels[i];
        const pt = projectSkyPoint(lb[1], lb[2], lstDeg, sinLat, cosLat);
        if (pt.alt > 6 * DEG && pt.r < 0.92) {
          targetCtx.fillText(
            lb[0].toUpperCase(),
            cx + pt.nx * R,
            cy + pt.ny * R
          );
        }
      }
    }

    targetCtx.restore();

    /* Crisp Circular Horizon Border */
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, R, 0, Math.PI * 2);
    targetCtx.strokeStyle = pal.border;
    targetCtx.lineWidth = Math.max(2, W * 0.003);
    targetCtx.stroke();

    /* Optional Cardinal Points (N top, E left, S bottom, W right) */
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

    /* Typography Block (Clean Gallery Styling matching nightsky.jpg) */
    const rawLines = (state.title || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const titleYStart = H * 0.755;
    const titleSize = Math.round(W * 0.044);
    const titleLineH = titleSize * 1.32;

    targetCtx.fillStyle = pal.title;
    targetCtx.font = "400 " + titleSize + 'px "Inter", sans-serif';
    targetCtx.textAlign = "center";
    targetCtx.textBaseline = "middle";

    rawLines.forEach((line, idx) => {
      targetCtx.fillText(line.toUpperCase(), cx, titleYStart + idx * titleLineH);
    });

    const afterTitleY =
      titleYStart + Math.max(1, rawLines.length) * titleLineH + H * 0.012;

    /* Thin Hairline Divider */
    targetCtx.strokeStyle = pal.border;
    targetCtx.globalAlpha = 0.28;
    targetCtx.lineWidth = Math.max(1, W * 0.0012);
    targetCtx.beginPath();
    targetCtx.moveTo(cx - W * 0.07, afterTitleY);
    targetCtx.lineTo(cx + W * 0.07, afterTitleY);
    targetCtx.stroke();
    targetCtx.globalAlpha = 1;

    /* Location + Date + Coordinates Metadata */
    let metaY = afterTitleY + H * 0.032;
    if (state.locationLabel && state.locationLabel.trim()) {
      targetCtx.fillStyle = pal.title;
      targetCtx.font = "500 " + Math.round(W * 0.017) + 'px "JetBrains Mono", monospace';
      targetCtx.fillText(state.locationLabel.trim().toUpperCase(), cx, metaY);
      metaY += H * 0.025;
    }

    if (state.showCoords) {
      targetCtx.fillStyle = pal.sub;
      targetCtx.font = "400 " + Math.round(W * 0.014) + 'px "JetBrains Mono", monospace';
      targetCtx.fillText(formatPosterDate(dateObj), cx, metaY);
      metaY += H * 0.022;
      targetCtx.fillText(formatCoords(state.lat, state.lng), cx, metaY);
    }

    /* Update Live Telemetry Bar when rendering to preview canvas */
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
     Export: 300 DPI A4 PNG
     ======================================================================== */
  function exportPNG() {
    if (!catalog) return;
    const hiCanvas = document.createElement("canvas");
    hiCanvas.width = 2480;
    hiCanvas.height = 3508;
    const hiCtx = hiCanvas.getContext("2d");
    renderPosterToCanvas(hiCanvas, hiCtx);

    const a = document.createElement("a");
    a.download = "night-sky-" + state.theme + "-" + state.date + ".png";
    a.href = hiCanvas.toDataURL("image/png");
    a.click();
    showToast("Downloaded 300 DPI A4 PNG");
  }

  /* ========================================================================
     Export: Pure Vector A4 PDF (jsPDF, compressed)
     ======================================================================== */
  function exportVectorPDF() {
    if (!catalog || !window.jspdf || !window.jspdf.jsPDF) {
      showToast("PDF library not loaded yet");
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });

    const W = 210;
    const H = 297;
    const pal = POSTER_THEMES[state.theme] || POSTER_THEMES.obsidian;
    const dateObj = getDateTimeObject();
    const lstDeg = computeLST(dateObj, state.lng);
    const latRad = state.lat * DEG;
    const sinLat = Math.sin(latRad);
    const cosLat = Math.cos(latRad);

    /* Full-bleed poster background */
    doc.setFillColor(...pal.bgRgb);
    doc.rect(0, 0, W, H, "F");

    /* Outer Gallery Frame */
    const framePad = W * 0.048;
    if (state.showBorder) {
      doc.setDrawColor(...pal.borderRgb);
      doc.setLineWidth(0.65);
      doc.rect(framePad, framePad, W - framePad * 2, H - framePad * 2, "S");
    }

    /* Sky Disk */
    const cx = W / 2;
    const cy = H * 0.382;
    const R = W * 0.382;

    doc.setFillColor(...pal.circleRgb);
    doc.circle(cx, cy, R, "F");

    /* Optional Celestial Grid */
    if (state.showGrid) {
      doc.setDrawColor(...pal.gridRgb);
      doc.setLineWidth(0.18);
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

    /* Vector Constellation Lines (clipped exactly to disk) */
    if (state.showLines) {
      doc.setDrawColor(...pal.lineRgb);
      doc.setLineWidth(0.24);
      for (let i = 0; i < catalog.lines.length; i++) {
        const seg = catalog.lines[i];
        let prev = null;
        for (let j = 0; j < seg.length; j++) {
          const p = projectSkyPoint(seg[j][0], seg[j][1], lstDeg, sinLat, cosLat);
          if (prev) {
            const c = clipSegmentToDisk(prev.nx, prev.ny, p.nx, p.ny);
            if (c) {
              doc.line(cx + c[0] * R, cy + c[1] * R, cx + c[2] * R, cy + c[3] * R);
            }
          }
          prev = p;
        }
      }
    }

    /* Vector Stars */
    doc.setFillColor(...pal.starRgb);
    for (let i = 0; i < catalog.stars.length; i++) {
      const s = catalog.stars[i];
      const pt = projectSkyPoint(s[0], s[1], lstDeg, sinLat, cosLat);
      if (pt.alt < 0 || pt.r > 1) continue;
      const rad = starRadiusNorm(s[2]) * R;
      doc.circle(cx + pt.nx * R, cy + pt.ny * R, rad, "F");
    }

    /* Optional Constellation Labels */
    if (state.showLabels) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(5.5);
      doc.setTextColor(...pal.labelRgb);
      for (let i = 0; i < catalog.labels.length; i++) {
        const lb = catalog.labels[i];
        const pt = projectSkyPoint(lb[1], lb[2], lstDeg, sinLat, cosLat);
        if (pt.alt > 6 * DEG && pt.r < 0.92) {
          doc.text(lb[0].toUpperCase(), cx + pt.nx * R, cy + pt.ny * R, {
            align: "center",
          });
        }
      }
    }

    /* Crisp Horizon Ring */
    doc.setDrawColor(...pal.borderRgb);
    doc.setLineWidth(0.6);
    doc.circle(cx, cy, R, "S");

    /* Cardinal Markers */
    if (state.showCardinals) {
      doc.setFont("courier", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(...pal.cardinalRgb);
      const off = R + 5.5;
      doc.text("N", cx, cy - off + 1, { align: "center" });
      doc.text("S", cx, cy + off + 1, { align: "center" });
      doc.text("E", cx - off, cy + 1, { align: "center" });
      doc.text("W", cx + off, cy + 1, { align: "center" });
    }

    /* Title */
    const rawLines = (state.title || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const titleYStart = H * 0.76;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(22);
    doc.setTextColor(...pal.titleRgb);

    rawLines.forEach((line, idx) => {
      doc.text(line.toUpperCase(), cx, titleYStart + idx * 10, { align: "center" });
    });

    const dividerY = titleYStart + Math.max(1, rawLines.length) * 10 + 2;
    doc.setDrawColor(...pal.subRgb);
    doc.setLineWidth(0.25);
    doc.line(cx - 14, dividerY, cx + 14, dividerY);

    /* Location & Astronomical Metadata */
    let metaY = dividerY + 8.5;
    if (state.locationLabel && state.locationLabel.trim()) {
      doc.setFont("courier", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...pal.titleRgb);
      doc.text(state.locationLabel.trim().toUpperCase(), cx, metaY, {
        align: "center",
      });
      metaY += 6.5;
    }

    if (state.showCoords) {
      doc.setFont("courier", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...pal.subRgb);
      doc.text(formatPosterDate(dateObj).replace(/·/g, "|"), cx, metaY, {
        align: "center",
      });
      metaY += 5.5;
      doc.text(
        formatCoords(state.lat, state.lng).replace(/·/g, "|"),
        cx,
        metaY,
        { align: "center" }
      );
    }

    doc.save("night-sky-" + state.theme + "-" + state.date + ".pdf");
    showToast("Downloaded Vector A4 PDF");
  }

  /* ========================================================================
     Interactive Leaflet Map Initialization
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
      map.flyTo([state.lat, state.lng], Math.max(map.getZoom(), 6), {
        duration: 0.7,
      });
    }
    renderPreview();
  }

  function initMap() {
    if (!window.L) return;
    map = L.map("map", {
      center: [state.lat, state.lng],
      zoom: 6,
      zoomControl: true,
    });

    tileLayer = L.tileLayer(getTileUrl(), {
      maxZoom: 18,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: "sky-pin",
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    marker = L.marker([state.lat, state.lng], {
      icon: pinIcon,
      draggable: true,
    }).addTo(map);

    map.on("click", function (e) {
      document
        .querySelectorAll(".preset-chip")
        .forEach((c) => c.classList.remove("is-active"));
      setCoordinates(e.latlng.lat, e.latlng.lng, null, false);
      reverseGeocode(e.latlng.lat, e.latlng.lng);
    });

    marker.on("dragend", function () {
      const pos = marker.getLatLng();
      setCoordinates(pos.lat, pos.lng, null, false);
      reverseGeocode(pos.lat, pos.lng);
    });
  }

  /* OpenStreetMap Nominatim Search & Reverse Geocode */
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
      const city =
        addr.city || addr.town || addr.village || addr.county || addr.state || "";
      const country = addr.country || "";
      const label = [city, country].filter(Boolean).join(", ");
      if (label) {
        state.locationLabel = label.toUpperCase();
        locInput.value = state.locationLabel;
        renderPreview();
      }
    } catch {}
  }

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
          parts.length >= 2
            ? parts[0] + ", " + parts[parts.length - 1]
            : parts[0];
        document
          .querySelectorAll(".preset-chip")
          .forEach((c) => c.classList.remove("is-active"));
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

  /* Preset Cities */
  document.querySelectorAll(".preset-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document
        .querySelectorAll(".preset-chip")
        .forEach((c) => c.classList.toggle("is-active", c === chip));
      setCoordinates(
        Number(chip.dataset.lat),
        Number(chip.dataset.lng),
        chip.dataset.name,
        true
      );
    });
  });

  /* Locate Me */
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

  /* Coordinates manual inputs */
  latInput.addEventListener("change", () =>
    setCoordinates(latInput.value, lngInput.value, null, true)
  );
  lngInput.addEventListener("change", () =>
    setCoordinates(latInput.value, lngInput.value, null, true)
  );

  /* Date & Time Controls */
  function syncSliderFromTime(timeStr) {
    const [h, m] = timeStr.split(":").map(Number);
    const mins = (h || 0) * 60 + (m || 0);
    timeSlider.value = String(mins);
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
    state.date = getTodayISO();
    state.time = "22:00";
    dateInput.value = state.date;
    timeInput.value = state.time;
    syncSliderFromTime(state.time);
    renderPreview();
  });

  /* Poster Theme & Options */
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

  /* Exports */
  document.getElementById("export-pdf-btn")?.addEventListener("click", exportVectorPDF);
  document.getElementById("export-pdf-header")?.addEventListener("click", exportVectorPDF);
  document.getElementById("export-png-btn")?.addEventListener("click", exportPNG);
  document.getElementById("export-png-header")?.addEventListener("click", exportPNG);

  /* Bootstrap */
  async function init() {
    initMap();
    try {
      const res = await fetch("./data/sky-catalog.json");
      if (!res.ok) throw new Error("Catalog fetch failed");
      catalog = await res.json();
      renderPreview();
    } catch {
      const el = document.getElementById("telemetry-stars");
      if (el) el.textContent = "Failed to load star catalog";
    }
  }

  init();
})();
