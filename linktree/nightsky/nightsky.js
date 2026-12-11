"use strict";

(function () {
  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;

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
      bg: "#040406",
      bgRgb: [4, 4, 6],
      circleInner: "#0b0d12",
      circleOuter: "#040406",
      circleRgb: [6, 7, 10],
      border: "#fafafa",
      borderRgb: [250, 250, 250],
      borderMuted: "rgba(255, 255, 255, 0.22)",
      borderMutedRgb: [68, 68, 76],
      star: "#ffffff",
      starRgb: [255, 255, 255],
      useStarColor: false,
      mwFill: ["rgba(255, 255, 255, 0.045)", "rgba(255, 255, 255, 0.06)"],
      mwRgb: [[16, 17, 22], [22, 24, 30]],
      line: "rgba(255, 255, 255, 0.62)",
      lineRgb: [195, 195, 202],
      grid: "rgba(255, 255, 255, 0.11)",
      gridRgb: [42, 42, 48],
      label: "rgba(255, 255, 255, 0.45)",
      labelRgb: [128, 128, 136],
      title: "#ffffff",
      titleRgb: [255, 255, 255],
      sub: "#a1a1aa",
      subRgb: [161, 161, 170],
      cardinal: "rgba(255, 255, 255, 0.68)",
      cardinalRgb: [185, 185, 195],
      planet: "#38bdf8",
      planetRgb: [56, 189, 248],
      moon: "#fef3c7",
      moonRgb: [254, 243, 199],
    },
    midnight: {
      bg: "#060e1f",
      bgRgb: [6, 14, 31],
      circleInner: "#0f2040",
      circleOuter: "#071022",
      circleRgb: [10, 22, 46],
      border: "#e2e8f0",
      borderRgb: [226, 232, 240],
      borderMuted: "rgba(186, 230, 253, 0.24)",
      borderMutedRgb: [56, 82, 118],
      star: "#f8fafc",
      starRgb: [248, 250, 252],
      useStarColor: false,
      mwFill: ["rgba(147, 197, 253, 0.065)", "rgba(186, 230, 253, 0.075)"],
      mwRgb: [[18, 36, 68], [26, 48, 86]],
      line: "rgba(125, 211, 252, 0.48)",
      lineRgb: [120, 192, 232],
      grid: "rgba(148, 163, 184, 0.14)",
      gridRgb: [42, 60, 92],
      label: "rgba(186, 230, 253, 0.54)",
      labelRgb: [148, 184, 215],
      title: "#f8fafc",
      titleRgb: [248, 250, 252],
      sub: "#94a3b8",
      subRgb: [148, 163, 184],
      cardinal: "rgba(186, 230, 253, 0.75)",
      cardinalRgb: [162, 200, 228],
      planet: "#fde68a",
      planetRgb: [253, 230, 138],
      moon: "#fef9c3",
      moonRgb: [254, 249, 195],
    },
    cosmos: {
      bg: "#090b12",
      bgRgb: [9, 11, 18],
      circleInner: "#131726",
      circleOuter: "#080a10",
      circleRgb: [13, 16, 26],
      border: "#e7d7b8",
      borderRgb: [231, 215, 184],
      borderMuted: "rgba(231, 215, 184, 0.25)",
      borderMutedRgb: [78, 72, 62],
      star: "#fffbeb",
      starRgb: [255, 251, 235],
      useStarColor: true,
      mwFill: ["rgba(199, 210, 254, 0.05)", "rgba(253, 230, 138, 0.05)"],
      mwRgb: [[22, 26, 40], [30, 32, 46]],
      line: "rgba(231, 215, 184, 0.44)",
      lineRgb: [186, 172, 146],
      grid: "rgba(231, 215, 184, 0.11)",
      gridRgb: [48, 46, 44],
      label: "rgba(231, 215, 184, 0.52)",
      labelRgb: [162, 152, 134],
      title: "#f5ebd6",
      titleRgb: [245, 235, 214],
      sub: "#a8a29e",
      subRgb: [168, 162, 158],
      cardinal: "rgba(231, 215, 184, 0.72)",
      cardinalRgb: [198, 184, 156],
      planet: "#fbbf24",
      planetRgb: [251, 191, 36],
      moon: "#fde68a",
      moonRgb: [253, 230, 138],
    },
    light: {
      bg: "#f8f7f4",
      bgRgb: [248, 247, 244],
      circleInner: "#ffffff",
      circleOuter: "#f4f3ef",
      circleRgb: [255, 255, 255],
      border: "#18181b",
      borderRgb: [24, 24, 27],
      borderMuted: "rgba(24, 24, 27, 0.2)",
      borderMutedRgb: [200, 200, 204],
      star: "#09090b",
      starRgb: [9, 9, 11],
      useStarColor: false,
      mwFill: ["rgba(24, 24, 27, 0.04)", "rgba(24, 24, 27, 0.045)"],
      mwRgb: [[242, 241, 238], [235, 234, 230]],
      line: "rgba(24, 24, 27, 0.45)",
      lineRgb: [96, 96, 106],
      grid: "rgba(9, 9, 11, 0.09)",
      gridRgb: [222, 222, 226],
      label: "rgba(9, 9, 11, 0.48)",
      labelRgb: [113, 113, 122],
      title: "#09090b",
      titleRgb: [9, 9, 11],
      sub: "#52525b",
      subRgb: [82, 82, 91],
      cardinal: "rgba(9, 9, 11, 0.65)",
      cardinalRgb: [82, 82, 91],
      planet: "#0284c7",
      planetRgb: [2, 132, 199],
      moon: "#18181b",
      moonRgb: [24, 24, 27],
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
  const tzSelect = document.getElementById("tz-select");
  const timeSlider = document.getElementById("time-slider");
  const sliderReadout = document.getElementById("slider-time-readout");
  const titleInput = document.getElementById("poster-title-input");
  const locInput = document.getElementById("poster-loc-input");
  const formatBadge = document.getElementById("format-badge");
  const exportPdfLabel = document.getElementById("export-pdf-label");
  const exportPngLabel = document.getElementById("export-png-label");
  const toastEl = document.getElementById("toast");

  const optLines = document.getElementById("opt-lines");
  const optMw = document.getElementById("opt-mw");
  const optPlanets = document.getElementById("opt-planets");
  const optLabels = document.getElementById("opt-labels");
  const optGrid = document.getElementById("opt-grid");
  const optBezel = document.getElementById("opt-bezel");
  const optBorder = document.getElementById("opt-border");
  const optCoords = document.getElementById("opt-coords");

  /* Populate Timezone Select (UTC-12 to UTC+14) */
  for (let offset = -12; offset <= 14; offset++) {
    const opt = document.createElement("option");
    opt.value = String(offset);
    opt.textContent = "UTC" + (offset >= 0 ? "+" + offset : offset);
    tzSelect.appendChild(opt);
  }

  function getNowMoment() {
    const d = new Date();
    return {
      date:
        d.getFullYear() +
        "-" +
        String(d.getMonth() + 1).padStart(2, "0") +
        "-" +
        String(d.getDate()).padStart(2, "0"),
      time:
        String(d.getHours()).padStart(2, "0") +
        ":" +
        String(d.getMinutes()).padStart(2, "0"),
      tz: Math.round(-d.getTimezoneOffset() / 60),
    };
  }

  function normalizeRomanianUpper(str) {
    return String(str || "")
      .replace(/ş/g, "ș")
      .replace(/ţ/g, "ț")
      .replace(/Ş/g, "Ș")
      .replace(/Ţ/g, "Ț")
      .toLocaleUpperCase("ro-RO");
  }

  const DEFAULT_LAYERS = {
    showLines: true,
    showMw: true,
    showPlanets: true,
    showLabels: false,
    showGrid: false,
    showBezel: true,
    showBorder: true,
    showCoords: true,
  };

  let oursPreset = {
    lat: 44.8565,
    lng: 24.8692,
    tz: 3,
    date: "2022-10-15",
    time: "22:00",
    size: "a3",
    theme: "cosmos",
    font: "serif",
    title: "THE DAY WE GOT\nTOGETHER",
    locationLabel: "PITEȘTI, ROMANIA",
    ...DEFAULT_LAYERS,
  };

  const nowInit = getNowMoment();
  let catalog = null;
  let userPickedLocation = false;
  let state = {
    lat: oursPreset.lat,
    lng: oursPreset.lng,
    tz: nowInit.tz,
    date: nowInit.date,
    time: nowInit.time,
    size: "a3",
    theme: "cosmos",
    font: "sans",
    title: "THE NIGHT SKY",
    locationLabel: oursPreset.locationLabel,
    ...DEFAULT_LAYERS,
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
     1. Exact Astronomy Engine (IAU 1976 Precession + Meeus GMST + Planets/Moon)
     ======================================================================== */
  function mod360(x) {
    return ((x % 360) + 360) % 360;
  }

  function estimateTimezoneFromLng(lng) {
    return Math.max(-12, Math.min(14, Math.round(lng / 15)));
  }

  function parseDateParts(dateStr, timeStr) {
    const [y, m, d] = (dateStr || "2022-10-15").split("-").map(Number);
    const [hh, mm] = (timeStr || "22:00").split(":").map(Number);
    return { y: y || 2022, m: m || 1, d: d || 1, hh: hh || 0, mm: mm || 0 };
  }

  /* Exact Julian Date from date, local time, and chosen UTC offset (valid 1000–3000 AD) */
  function computeJD(dateStr, timeStr, tzHours) {
    const { y, m, d, hh, mm } = parseDateParts(dateStr, timeStr);
    const utcMs = Date.UTC(y, m - 1, d, hh, mm, 0) - tzHours * 3600000;
    return utcMs / 86400000 + 2440587.5;
  }

  /* Meeus GMST with secular T^2 and T^3 terms (accurate over centuries) */
  function computeLST(jd, lngDeg) {
    const T = (jd - 2451545.0) / 36525.0;
    const gmst =
      280.46061837 +
      360.98564736629 * (jd - 2451545.0) +
      0.000387933 * T * T -
      (T * T * T) / 38710000.0;
    return mod360(gmst + lngDeg);
  }

  /**
   * IAU 1976 / Lieske Equatorial Precession Matrix (J2000.0 -> Epoch of Date)
   * Rotates J2000 catalog star vectors to true-of-date equinox so even dates
   * centuries in the past or future have exact pole & horizon alignment.
   */
  function buildPrecessionMatrix(jd) {
    const T = (jd - 2451545.0) / 36525.0;
    const T2 = T * T;
    const T3 = T2 * T;
    const zeta = ((2306.2181 * T + 0.30188 * T2 + 0.017998 * T3) / 3600) * DEG;
    const z = ((2306.2181 * T + 1.09468 * T2 + 0.018203 * T3) / 3600) * DEG;
    const theta = ((2004.3109 * T - 0.42665 * T2 - 0.041833 * T3) / 3600) * DEG;

    const cz = Math.cos(z), sz = Math.sin(z);
    const ct = Math.cos(theta), st = Math.sin(theta);
    const cZ = Math.cos(zeta), sZ = Math.sin(zeta);

    return [
      cz * ct * cZ - sz * sZ, -cz * ct * sZ - sz * cZ, -cz * st,
      sz * ct * cZ + cz * sZ, -sz * ct * sZ + cz * cZ, -sz * st,
      st * cZ, -st * sZ, ct,
    ];
  }

  function precessJ2000(raDeg, decDeg, P) {
    const ra = raDeg * DEG;
    const dec = decDeg * DEG;
    const cosD = Math.cos(dec);
    const x0 = cosD * Math.cos(ra);
    const y0 = cosD * Math.sin(ra);
    const z0 = Math.sin(dec);

    const x = P[0] * x0 + P[1] * y0 + P[2] * z0;
    const y = P[3] * x0 + P[4] * y0 + P[5] * z0;
    const z = Math.max(-1, Math.min(1, P[6] * x0 + P[7] * y0 + P[8] * z0));

    return {
      ra: mod360(Math.atan2(y, x) * RAD),
      dec: Math.asin(z) * RAD,
    };
  }

  /* Obliquity of the ecliptic at JD */
  function obliquityRad(jd) {
    const T = (jd - 2451545.0) / 36525.0;
    return (23.439291 - 0.0130042 * T) * DEG;
  }

  function eclipticToEquatorial(lonDeg, latDeg, oblRad) {
    const l = lonDeg * DEG;
    const b = latDeg * DEG;
    const sinL = Math.sin(l), cosL = Math.cos(l);
    const sinB = Math.sin(b), cosB = Math.cos(b);
    const sinE = Math.sin(oblRad), cosE = Math.cos(oblRad);

    const ra = mod360(Math.atan2(sinL * cosE - Math.tan(b) * sinE, cosL) * RAD);
    const dec = Math.asin(Math.max(-1, Math.min(1, sinB * cosE + cosB * sinE * sinL))) * RAD;
    return { ra, dec };
  }

  /* Solve Kepler's Equation E - e*sin(E) = M */
  function solveKepler(Mrad, e) {
    let E = Mrad + e * Math.sin(Mrad) * (1 + e * Math.cos(Mrad));
    for (let i = 0; i < 4; i++) {
      const dE = (E - e * Math.sin(E) - Mrad) / (1 - e * Math.cos(E));
      E -= dE;
    }
    return E;
  }

  /* Live Solar System Ephemeris: Sun, Moon (+ Phase), Venus, Mars, Jupiter, Saturn */
  function computeSolarSystem(jd) {
    const d = jd - 2451543.5;
    const obl = obliquityRad(jd);

    /* Sun (Earth heliocentric = -Sun geocentric) */
    const wSun = mod360(282.9404 + 4.70935e-5 * d);
    const eSun = 0.016709 - 1.151e-9 * d;
    const mSun = mod360(356.0470 + 0.9856002585 * d);
    const ESun = solveKepler(mSun * DEG, eSun);
    const xvSun = Math.cos(ESun) - eSun;
    const yvSun = Math.sin(ESun) * Math.sqrt(1 - eSun * eSun);
    const vSun = Math.atan2(yvSun, xvSun) * RAD;
    const rSun = Math.hypot(xvSun, yvSun);
    const lonSun = mod360(vSun + wSun);
    const sunEq = eclipticToEquatorial(lonSun, 0, obl);
    const xs = rSun * Math.cos(lonSun * DEG);
    const ys = rSun * Math.sin(lonSun * DEG);

    /* Moon (Paul Schlyter orbital elements + main perturbations) */
    const N = mod360(125.1228 - 0.0529538083 * d);
    const iM = 5.1454;
    const wM = mod360(318.0634 + 0.1643573223 * d);
    const aM = 60.2666;
    const eM = 0.054900;
    const mM = mod360(115.3654 + 13.0649929509 * d);
    const EM = solveKepler(mM * DEG, eM);
    const xvM = aM * (Math.cos(EM) - eM);
    const yvM = aM * Math.sqrt(1 - eM * eM) * Math.sin(EM);
    const vM = Math.atan2(yvM, xvM) * RAD;
    const rM = Math.hypot(xvM, yvM);

    const Nrad = N * DEG, vwRad = (vM + wM) * DEG, iRad = iM * DEG;
    const xhM = rM * (Math.cos(Nrad) * Math.cos(vwRad) - Math.sin(Nrad) * Math.sin(vwRad) * Math.cos(iRad));
    const yhM = rM * (Math.sin(Nrad) * Math.cos(vwRad) + Math.cos(Nrad) * Math.sin(vwRad) * Math.cos(iRad));
    const zhM = rM * (Math.sin(vwRad) * Math.sin(iRad));

    let lonMoon = mod360(Math.atan2(yhM, xhM) * RAD);
    let latMoon = Math.atan2(zhM, Math.hypot(xhM, yhM)) * RAD;

    // Main lunar perturbations (Evection, Variation, Annual Equation)
    const D = mod360(lonMoon - lonSun) * DEG;
    const Mm = mM * DEG;
    const Ms = mSun * DEG;
    lonMoon +=
      -1.274 * Math.sin(Mm - 2 * D) +
      0.658 * Math.sin(2 * D) -
      0.186 * Math.sin(Ms);
    latMoon += -0.173 * Math.sin((lonMoon - N) * DEG - 2 * D);

    const moonEq = eclipticToEquatorial(mod360(lonMoon), latMoon, obl);
    const elong = mod360(lonMoon - lonSun);
    const moonIllum = (1 - Math.cos(elong * DEG)) / 2;
    let phaseName = "New Moon";
    if (elong >= 15 && elong < 75) phaseName = "Waxing Crescent";
    else if (elong >= 75 && elong < 105) phaseName = "First Quarter";
    else if (elong >= 105 && elong < 165) phaseName = "Waxing Gibbous";
    else if (elong >= 165 && elong < 195) phaseName = "Full Moon";
    else if (elong >= 195 && elong < 255) phaseName = "Waning Gibbous";
    else if (elong >= 255 && elong < 285) phaseName = "Last Quarter";
    else if (elong >= 285 && elong < 345) phaseName = "Waning Crescent";

    /* Bright Naked-Eye Planets */
    const planetDefs = [
      { name: "Venus", N: [76.6799, 2.46590e-5], i: [3.3946, 2.75e-8], w: [54.8910, 1.38374e-5], a: 0.723330, e: [0.006773, -1.302e-9], M: [48.0052, 1.6021302244], size: 1.3 },
      { name: "Mars", N: [49.5574, 2.11081e-5], i: [1.8497, -1.78e-8], w: [286.5016, 2.92961e-5], a: 1.523688, e: [0.093405, 2.516e-9], M: [18.6021, 0.5240207766], size: 1.0 },
      { name: "Jupiter", N: [100.4542, 2.76854e-5], i: [1.3030, -1.557e-7], w: [273.8777, 1.64505e-5], a: 5.20256, e: [0.048498, 4.469e-9], M: [19.8950, 0.0830853001], size: 1.35 },
      { name: "Saturn", N: [113.6634, 2.38980e-5], i: [2.4886, -1.081e-7], w: [339.3939, 2.97661e-5], a: 9.55475, e: [0.055546, -9.499e-9], M: [316.9670, 0.0334442282], size: 1.15 },
    ];

    const planets = planetDefs.map((p) => {
      const Np = mod360(p.N[0] + p.N[1] * d) * DEG;
      const ip = (p.i[0] + p.i[1] * d) * DEG;
      const wp = mod360(p.w[0] + p.w[1] * d) * DEG;
      const ep = p.e[0] + p.e[1] * d;
      const Mp = mod360(p.M[0] + p.M[1] * d) * DEG;
      const Ep = solveKepler(Mp, ep);
      const xv = p.a * (Math.cos(Ep) - ep);
      const yv = p.a * Math.sqrt(1 - ep * ep) * Math.sin(Ep);
      const vp = Math.atan2(yv, xv);
      const rp = Math.hypot(xv, yv);

      const xh = rp * (Math.cos(Np) * Math.cos(vp + wp) - Math.sin(Np) * Math.sin(vp + wp) * Math.cos(ip));
      const yh = rp * (Math.sin(Np) * Math.cos(vp + wp) + Math.cos(Np) * Math.sin(vp + wp) * Math.cos(ip));
      const zh = rp * (Math.sin(vp + wp) * Math.sin(ip));

      // Geocentric ecliptic rectangular coordinates
      const xg = xh + xs;
      const yg = yh + ys;
      const zg = zh;

      const lonG = mod360(Math.atan2(yg, xg) * RAD);
      const latG = Math.atan2(zg, Math.hypot(xg, yg)) * RAD;
      const eq = eclipticToEquatorial(lonG, latG, obl);
      return { name: p.name, ra: eq.ra, dec: eq.dec, size: p.size };
    });

    return {
      sun: sunEq,
      moon: {
        ra: moonEq.ra,
        dec: moonEq.dec,
        illum: moonIllum,
        elong,
        phaseName,
      },
      planets,
    };
  }

  /* B-V Color Index -> Subtle Realistic Star Color */
  function bvToColor(bv) {
    if (bv < -0.1) return { hex: "#bae6fd", rgb: [186, 230, 253] };
    if (bv < 0.25) return { hex: "#e0f2fe", rgb: [224, 242, 254] };
    if (bv < 0.6) return { hex: "#f8fafc", rgb: [248, 250, 252] };
    if (bv < 1.0) return { hex: "#fef3c7", rgb: [254, 243, 199] };
    if (bv < 1.45) return { hex: "#fde68a", rgb: [253, 230, 138] };
    return { hex: "#fdba74", rgb: [253, 186, 116] };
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
    return 0.00145 + Math.pow((6.5 - clamped) / 8.0, 2.05) * 0.0086;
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

  function formatPosterDate(dateStr, timeStr, tzHours) {
    const { y, m, d, hh, mm } = parseDateParts(dateStr, timeStr);
    const month = MONTHS_FULL[(m - 1) % 12] || "JANUARY";
    const tzSign = tzHours >= 0 ? "+" + tzHours : String(tzHours);
    return (
      month +
      " " +
      d +
      ", " +
      y +
      "  ·  " +
      String(hh).padStart(2, "0") +
      ":" +
      String(mm).padStart(2, "0") +
      " UTC" +
      tzSign
    );
  }

  /* ========================================================================
     2. Adaptive Layout Geometry (Portrait, Square, Wallpaper)
     ======================================================================== */
  function getLayoutGeometry(W, H, sizeKey) {
    if (sizeKey === "square") {
      return {
        framePad: W * 0.044,
        cx: W / 2,
        cy: H * 0.372,
        R: W * 0.28,
        titleY: H * 0.725,
        titleScale: 0.033,
        divGap: H * 0.01,
        metaGap: H * 0.026,
        lineStep: H * 0.023,
        locScale: 0.015,
        subScale: 0.012,
      };
    }
    if (sizeKey === "wallpaper") {
      return {
        framePad: W * 0.055,
        cx: W / 2,
        cy: H * 0.455,
        R: W * 0.382,
        titleY: H * 0.74,
        titleScale: 0.05,
        divGap: H * 0.012,
        metaGap: H * 0.025,
        lineStep: H * 0.019,
        locScale: 0.021,
        subScale: 0.017,
      };
    }
    return {
      framePad: W * 0.048,
      cx: W / 2,
      cy: H * 0.382,
      R: W * 0.376,
      titleY: H * 0.755,
      titleScale: 0.043,
      divGap: H * 0.013,
      metaGap: H * 0.032,
      lineStep: H * 0.023,
      locScale: 0.0165,
      subScale: 0.0135,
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
    if (formatBadge) formatBadge.textContent = fmt.label + " · " + fmt.dimText;
    if (exportPdfLabel) exportPdfLabel.textContent = "Download " + fmt.label + " Vector PDF";
    if (exportPngLabel) exportPngLabel.textContent = "Download " + fmt.label + " PNG";
    document.querySelectorAll(".size-btn").forEach((b) => {
      const active = b.dataset.size === state.size;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-checked", active ? "true" : "false");
    });
  }

  /* ========================================================================
     3. Gallery Canvas Renderer (Live Preview + 300 DPI PNG)
     ======================================================================== */
  function renderPosterToCanvas(targetCanvas, targetCtx) {
    if (!catalog) return;

    const W = targetCanvas.width;
    const H = targetCanvas.height;
    const g = getLayoutGeometry(W, H, state.size);
    const pal = POSTER_THEMES[state.theme] || POSTER_THEMES.obsidian;

    const jd = computeJD(state.date, state.time, state.tz);
    const lstDeg = computeLST(jd, state.lng);
    const P = buildPrecessionMatrix(jd);
    const solar = computeSolarSystem(jd);

    const latRad = state.lat * DEG;
    const sinLat = Math.sin(latRad);
    const cosLat = Math.cos(latRad);

    /* Background */
    targetCtx.fillStyle = pal.bg;
    targetCtx.fillRect(0, 0, W, H);

    /* Architectural Double Gallery Frame */
    if (state.showBorder) {
      targetCtx.strokeStyle = pal.border;
      targetCtx.lineWidth = Math.max(2, W * 0.0028);
      targetCtx.strokeRect(g.framePad, g.framePad, W - g.framePad * 2, H - g.framePad * 2);

      const innerPad = g.framePad + W * 0.01;
      targetCtx.strokeStyle = pal.borderMuted;
      targetCtx.lineWidth = Math.max(1, W * 0.001);
      targetCtx.strokeRect(innerPad, innerPad, W - innerPad * 2, H - innerPad * 2);
    }

    const { cx, cy, R } = g;

    /* Radial Sky Disk Fill */
    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, R, 0, Math.PI * 2);
    const diskGrad = targetCtx.createRadialGradient(cx, cy, R * 0.08, cx, cy, R);
    diskGrad.addColorStop(0, pal.circleInner);
    diskGrad.addColorStop(1, pal.circleOuter);
    targetCtx.fillStyle = diskGrad;
    targetCtx.fill();
    targetCtx.clip();

    /* Milky Way Galactic Band (Precessed Live!) */
    if (state.showMw && Array.isArray(catalog.mw)) {
      catalog.mw.forEach((layer, layerIdx) => {
        targetCtx.fillStyle = pal.mwFill[layerIdx] || pal.mwFill[0];
        layer.forEach((ring) => {
          targetCtx.beginPath();
          let started = false;
          for (let i = 0; i < ring.length; i++) {
            const pr = precessJ2000(ring[i][0], ring[i][1], P);
            const pt = projectSkyPoint(pr.ra, pr.dec, lstDeg, sinLat, cosLat);
            if (pt.r <= 2.4) {
              const px = cx + pt.nx * R;
              const py = cy + pt.ny * R;
              if (!started) {
                targetCtx.moveTo(px, py);
                started = true;
              } else targetCtx.lineTo(px, py);
            }
          }
          if (started) {
            targetCtx.closePath();
            targetCtx.fill();
          }
        });
      });
    }

    /* Optional Celestial Grid (True-of-Date RA/Dec Graticule) */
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

    /* Constellation Lines (Precessed J2000 -> Epoch of Date!) */
    if (state.showLines) {
      targetCtx.strokeStyle = pal.line;
      targetCtx.lineWidth = Math.max(1.1, R * 0.0034);
      targetCtx.lineCap = "round";
      targetCtx.lineJoin = "round";

      for (let i = 0; i < catalog.lines.length; i++) {
        const seg = catalog.lines[i];
        let prev = null;
        for (let j = 0; j < seg.length; j++) {
          const pr = precessJ2000(seg[j][0], seg[j][1], P);
          const p = projectSkyPoint(pr.ra, pr.dec, lstDeg, sinLat, cosLat);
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

    /* Stars (Precessed Live!) */
    let visibleStars = 0;
    for (let i = 0; i < catalog.stars.length; i++) {
      const s = catalog.stars[i];
      const pr = precessJ2000(s[0], s[1], P);
      const pt = projectSkyPoint(pr.ra, pr.dec, lstDeg, sinLat, cosLat);
      if (pt.alt < 0 || pt.r > 1) continue;
      visibleStars++;

      const px = cx + pt.nx * R;
      const py = cy + pt.ny * R;
      const rad = starRadiusNorm(s[2]) * R;
      targetCtx.fillStyle = pal.useStarColor ? bvToColor(s[3] || 0).hex : pal.star;

      if (s[2] < 1.6) {
        targetCtx.save();
        targetCtx.globalAlpha = 0.22;
        targetCtx.beginPath();
        targetCtx.arc(px, py, rad * 2.2, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.restore();
      }

      targetCtx.globalAlpha = s[2] > 5.0 ? 0.66 : 0.96;
      targetCtx.beginPath();
      targetCtx.arc(px, py, rad, 0, Math.PI * 2);
      targetCtx.fill();
    }
    targetCtx.globalAlpha = 1;

    /* Live Solar System: Visible Planets & Illuminated Moon */
    if (state.showPlanets) {
      // Planets
      solar.planets.forEach((pl) => {
        const pt = projectSkyPoint(pl.ra, pl.dec, lstDeg, sinLat, cosLat);
        if (pt.alt < 0 || pt.r > 0.98) return;
        const px = cx + pt.nx * R;
        const py = cy + pt.ny * R;
        const pr = R * 0.008 * pl.size;

        targetCtx.save();
        targetCtx.strokeStyle = pal.planet;
        targetCtx.fillStyle = pal.planet;
        targetCtx.lineWidth = Math.max(1.2, W * 0.0012);
        targetCtx.globalAlpha = 0.32;
        targetCtx.beginPath();
        targetCtx.arc(px, py, pr * 2.1, 0, Math.PI * 2);
        targetCtx.stroke();
        targetCtx.globalAlpha = 0.95;
        targetCtx.beginPath();
        targetCtx.arc(px, py, pr, 0, Math.PI * 2);
        targetCtx.fill();

        targetCtx.font = "500 " + Math.round(R * 0.025) + 'px "JetBrains Mono", monospace';
        targetCtx.textAlign = "left";
        targetCtx.textBaseline = "middle";
        targetCtx.fillText(pl.name.toUpperCase(), px + pr * 2.6, py);
        targetCtx.restore();
      });

      // Moon with phase marker
      const mPt = projectSkyPoint(solar.moon.ra, solar.moon.dec, lstDeg, sinLat, cosLat);
      if (mPt.alt >= 0 && mPt.r <= 0.97) {
        const mx = cx + mPt.nx * R;
        const my = cy + mPt.ny * R;
        const mr = R * 0.019;

        targetCtx.save();
        targetCtx.fillStyle = pal.moon;
        targetCtx.globalAlpha = 0.16;
        targetCtx.beginPath();
        targetCtx.arc(mx, my, mr * 2.0, 0, Math.PI * 2);
        targetCtx.fill();

        targetCtx.globalAlpha = 0.96;
        targetCtx.beginPath();
        targetCtx.arc(mx, my, mr, 0, Math.PI * 2);
        targetCtx.fill();

        // Dark shadow crescent based on elongation
        if (solar.moon.illum < 0.96) {
          targetCtx.globalCompositeOperation = "source-atop";
          const waxing = solar.moon.elong < 180;
          const shift = (solar.moon.illum - 0.5) * 2 * mr;
          targetCtx.fillStyle = pal.circleOuter;
          targetCtx.beginPath();
          targetCtx.arc(mx + (waxing ? -mr * 0.45 - shift : mr * 0.45 + shift), my, mr * 0.98, 0, Math.PI * 2);
          targetCtx.fill();
        }
        targetCtx.restore();

        targetCtx.save();
        targetCtx.fillStyle = pal.moon;
        targetCtx.font = "500 " + Math.round(R * 0.025) + 'px "JetBrains Mono", monospace';
        targetCtx.textAlign = "left";
        targetCtx.textBaseline = "middle";
        targetCtx.fillText("MOON", mx + mr * 1.55, my);
        targetCtx.restore();
      }
    }

    /* Optional Constellation Labels */
    if (state.showLabels) {
      targetCtx.fillStyle = pal.label;
      targetCtx.font = "500 " + Math.round(R * 0.028) + 'px "Inter", sans-serif';
      targetCtx.textAlign = "center";
      targetCtx.textBaseline = "middle";
      for (let i = 0; i < catalog.labels.length; i++) {
        const lb = catalog.labels[i];
        const pr = precessJ2000(lb[1], lb[2], P);
        const pt = projectSkyPoint(pr.ra, pr.dec, lstDeg, sinLat, cosLat);
        if (pt.alt > 6 * DEG && pt.r < 0.91) {
          targetCtx.fillText(lb[0].toUpperCase(), cx + pt.nx * R, cy + pt.ny * R);
        }
      }
    }

    targetCtx.restore();

    /* Precision Astronomical Horizon Ring & Compass Bezel */
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, R, 0, Math.PI * 2);
    targetCtx.strokeStyle = pal.border;
    targetCtx.lineWidth = Math.max(2, W * 0.0028);
    targetCtx.stroke();

    if (state.showBezel) {
      const outerR = R + W * 0.011;
      targetCtx.beginPath();
      targetCtx.arc(cx, cy, outerR, 0, Math.PI * 2);
      targetCtx.strokeStyle = pal.borderMuted;
      targetCtx.lineWidth = Math.max(1, W * 0.001);
      targetCtx.stroke();

      /* Subtle 15-degree astronomical degree ticks */
      targetCtx.strokeStyle = pal.borderMuted;
      for (let deg = 0; deg < 360; deg += 15) {
        const rad = deg * DEG;
        const isCardinal = deg % 90 === 0;
        const tLen = isCardinal ? W * 0.013 : W * 0.007;
        targetCtx.lineWidth = isCardinal ? Math.max(1.5, W * 0.0018) : Math.max(1, W * 0.001);
        targetCtx.beginPath();
        targetCtx.moveTo(cx + Math.sin(rad) * R, cy - Math.cos(rad) * R);
        targetCtx.lineTo(cx + Math.sin(rad) * (R + tLen), cy - Math.cos(rad) * (R + tLen));
        targetCtx.stroke();
      }

      /* Cardinal Letters (N top, E left, S bottom, W right) */
      targetCtx.fillStyle = pal.cardinal;
      targetCtx.font = "500 " + Math.round(W * 0.0145) + 'px "JetBrains Mono", monospace';
      targetCtx.textAlign = "center";
      targetCtx.textBaseline = "middle";
      const off = R + W * 0.031;
      targetCtx.fillText("N", cx, cy - off);
      targetCtx.fillText("S", cx, cy + off);
      targetCtx.fillText("E", cx - off, cy);
      targetCtx.fillText("W", cx + off, cy);
    }

    /* Gallery Typography Block */
    const rawLines = (state.title || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const isSerif = state.font === "serif";
    const titleSize = Math.round(W * g.titleScale * (isSerif ? 1.16 : 1));
    const titleLineH = titleSize * (isSerif ? 1.18 : 1.28);

    targetCtx.fillStyle = pal.title;
    targetCtx.font = isSerif
      ? "500 " + titleSize + 'px "Cormorant Garamond", Georgia, serif'
      : "300 " + titleSize + 'px "Inter", sans-serif';
    targetCtx.textAlign = "center";
    targetCtx.textBaseline = "middle";

    rawLines.forEach((line, idx) => {
      targetCtx.fillText(normalizeRomanianUpper(line), cx, g.titleY + idx * titleLineH);
    });

    const afterTitleY =
      g.titleY + Math.max(1, rawLines.length) * titleLineH + g.divGap;

    /* Subtle Star-Diamond Ornament Divider */
    targetCtx.strokeStyle = pal.borderMuted;
    targetCtx.lineWidth = Math.max(1, W * 0.0011);
    targetCtx.beginPath();
    targetCtx.moveTo(cx - W * 0.075, afterTitleY);
    targetCtx.lineTo(cx - W * 0.012, afterTitleY);
    targetCtx.moveTo(cx + W * 0.012, afterTitleY);
    targetCtx.lineTo(cx + W * 0.075, afterTitleY);
    targetCtx.stroke();

    const dSize = W * 0.0055;
    targetCtx.fillStyle = pal.border;
    targetCtx.globalAlpha = 0.72;
    targetCtx.beginPath();
    targetCtx.moveTo(cx, afterTitleY - dSize);
    targetCtx.lineTo(cx + dSize, afterTitleY);
    targetCtx.lineTo(cx, afterTitleY + dSize);
    targetCtx.lineTo(cx - dSize, afterTitleY);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.globalAlpha = 1;

    /* Location + Date + Coordinates Metadata */
    let metaY = afterTitleY + g.metaGap;
    if (state.locationLabel && state.locationLabel.trim()) {
      targetCtx.fillStyle = pal.title;
      targetCtx.font = "500 " + Math.round(W * g.locScale) + 'px "JetBrains Mono", monospace';
      targetCtx.fillText(normalizeRomanianUpper(state.locationLabel.trim()), cx, metaY);
      metaY += g.lineStep;
    }

    if (state.showCoords) {
      targetCtx.fillStyle = pal.sub;
      targetCtx.font = "400 " + Math.round(W * g.subScale) + 'px "JetBrains Mono", monospace';
      targetCtx.fillText(formatPosterDate(state.date, state.time, state.tz), cx, metaY);
      metaY += g.lineStep * 0.88;
      targetCtx.fillText(formatCoords(state.lat, state.lng), cx, metaY);
    }

    /* Update Live Astronomical Telemetry */
    if (targetCanvas === canvas) {
      const sunPt = projectSkyPoint(solar.sun.ra, solar.sun.dec, lstDeg, sinLat, cosLat);
      const sunAltDeg = sunPt.alt * RAD;
      let skyPhase = "Astronomical Night";
      if (sunAltDeg > 0) skyPhase = "Daytime (Sun +" + sunAltDeg.toFixed(0) + "°)";
      else if (sunAltDeg > -6) skyPhase = "Civil Twilight";
      else if (sunAltDeg > -12) skyPhase = "Nautical Twilight";
      else if (sunAltDeg > -18) skyPhase = "Astronomical Twilight";

      const setTxt = (id, t) => {
        const el = document.getElementById(id);
        if (el) el.textContent = t;
      };
      setTxt("telemetry-stars", visibleStars.toLocaleString() + " stars");
      setTxt("telemetry-lst", "LST " + formatLST(lstDeg));
      setTxt(
        "telemetry-moon",
        solar.moon.phaseName + " (" + Math.round(solar.moon.illum * 100) + "%)"
      );
      setTxt("telemetry-sky", skyPhase);
    }
  }

  function renderPreview() {
    renderPosterToCanvas(canvas, ctx);
  }

  /* ========================================================================
     4. Export: 300 DPI PNG at Exact Chosen Format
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
     5. Export: Pure Vector PDF at Exact Physical Size (Full Unicode / Romanian TTF)
     ======================================================================== */
  const pdfFontCache = Object.create(null);
  let isExportingPdf = false;

  function arrayBufferToBase64(buf) {
    const bytes = new Uint8Array(buf);
    const chunks = [];
    for (let i = 0; i < bytes.length; i += 0x8000) {
      chunks.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)));
    }
    return btoa(chunks.join(""));
  }

  async function loadPdfFontBase64(fileName) {
    if (pdfFontCache[fileName]) return pdfFontCache[fileName];
    const res = await fetch("./fonts/" + fileName, { cache: "force-cache" });
    if (!res.ok) throw new Error("Failed to load font " + fileName);
    const b64 = arrayBufferToBase64(await res.arrayBuffer());
    pdfFontCache[fileName] = b64;
    return b64;
  }

  async function registerPdfFonts(doc, fontSpecs) {
    const loaded = await Promise.all(
      fontSpecs.map(async (spec) => ({
        ...spec,
        b64: await loadPdfFontBase64(spec.file),
      }))
    );
    loaded.forEach((f) => {
      doc.addFileToVFS(f.file, f.b64);
      doc.addFont(f.file, f.alias, "normal");
    });
  }

  async function exportVectorPDF() {
    if (!catalog || !window.jspdf || !window.jspdf.jsPDF) {
      showToast("PDF library not loaded yet");
      return;
    }
    if (isExportingPdf) return;
    isExportingPdf = true;

    const fmt = POSTER_SIZES[state.size] || POSTER_SIZES.a3;
    const isSerif = state.font === "serif";
    const neededFonts = [
      {
        file: isSerif ? "CormorantGaramond-Medium.ttf" : "Inter-Light.ttf",
        alias: isSerif ? "CormorantMed" : "InterLight",
      },
      { file: "JetBrainsMono-Medium.ttf", alias: "JBMonoMed" },
      { file: "JetBrainsMono-Regular.ttf", alias: "JBMono" },
    ];
    if (state.showLabels) {
      neededFonts.push({ file: "Inter-Medium.ttf", alias: "InterMed" });
    }

    const uncached = neededFonts.some((f) => !pdfFontCache[f.file]);
    if (uncached) showToast("Preparing Unicode fonts for PDF…");

    try {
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

      let hasUnicodeFonts = false;
      try {
        await registerPdfFonts(doc, neededFonts);
        hasUnicodeFonts = true;
      } catch (fontErr) {
        console.warn("[nightsky] Falling back to standard PDF fonts:", fontErr);
      }

      const fontTitle = hasUnicodeFonts
        ? isSerif
          ? "CormorantMed"
          : "InterLight"
        : isSerif
        ? "times"
        : "helvetica";
      const fontMonoMed = hasUnicodeFonts ? "JBMonoMed" : "courier";
      const fontMonoReg = hasUnicodeFonts ? "JBMono" : "courier";
      const fontLabels = hasUnicodeFonts && state.showLabels ? "InterMed" : "helvetica";

      const pal = POSTER_THEMES[state.theme] || POSTER_THEMES.cosmos;
      const jd = computeJD(state.date, state.time, state.tz);
      const lstDeg = computeLST(jd, state.lng);
      const P = buildPrecessionMatrix(jd);
      const solar = computeSolarSystem(jd);
      const latRad = state.lat * DEG;
      const sinLat = Math.sin(latRad);
      const cosLat = Math.cos(latRad);

      doc.setFillColor(...pal.bgRgb);
      doc.rect(0, 0, W, H, "F");

      if (state.showBorder) {
        doc.setDrawColor(...pal.borderRgb);
        doc.setLineWidth(W * 0.0028);
        doc.rect(g.framePad, g.framePad, W - g.framePad * 2, H - g.framePad * 2, "S");

        const innerPad = g.framePad + W * 0.01;
        doc.setDrawColor(...pal.borderMutedRgb);
        doc.setLineWidth(W * 0.001);
        doc.rect(innerPad, innerPad, W - innerPad * 2, H - innerPad * 2, "S");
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
        doc.setLineWidth(R * 0.003);
        for (let i = 0; i < catalog.lines.length; i++) {
          const seg = catalog.lines[i];
          let prev = null;
          for (let j = 0; j < seg.length; j++) {
            const pr = precessJ2000(seg[j][0], seg[j][1], P);
            const p = projectSkyPoint(pr.ra, pr.dec, lstDeg, sinLat, cosLat);
            if (prev) {
              const c = clipSegmentToDisk(prev.nx, prev.ny, p.nx, p.ny);
              if (c) doc.line(cx + c[0] * R, cy + c[1] * R, cx + c[2] * R, cy + c[3] * R);
            }
            prev = p;
          }
        }
      }

      for (let i = 0; i < catalog.stars.length; i++) {
        const s = catalog.stars[i];
        const pr = precessJ2000(s[0], s[1], P);
        const pt = projectSkyPoint(pr.ra, pr.dec, lstDeg, sinLat, cosLat);
        if (pt.alt < 0 || pt.r > 1) continue;
        const rad = starRadiusNorm(s[2]) * R;
        const rgb = pal.useStarColor ? bvToColor(s[3] || 0).rgb : pal.starRgb;
        doc.setFillColor(...rgb);
        doc.circle(cx + pt.nx * R, cy + pt.ny * R, rad, "F");
      }

      if (state.showPlanets) {
        solar.planets.forEach((pl) => {
          const pt = projectSkyPoint(pl.ra, pl.dec, lstDeg, sinLat, cosLat);
          if (pt.alt < 0 || pt.r > 0.98) return;
          const px = cx + pt.nx * R;
          const py = cy + pt.ny * R;
          const pr = R * 0.0075 * pl.size;
          doc.setFillColor(...pal.planetRgb);
          doc.setDrawColor(...pal.planetRgb);
          doc.setLineWidth(W * 0.001);
          doc.circle(px, py, pr, "F");
          doc.circle(px, py, pr * 2, "S");
          doc.setFont(fontMonoMed, "normal");
          doc.setFontSize(R * 0.06);
          doc.setTextColor(...pal.planetRgb);
          doc.text(pl.name.toUpperCase(), px + pr * 2.6, py + 0.8);
        });

        const mPt = projectSkyPoint(solar.moon.ra, solar.moon.dec, lstDeg, sinLat, cosLat);
        if (mPt.alt >= 0 && mPt.r <= 0.97) {
          const mx = cx + mPt.nx * R;
          const my = cy + mPt.ny * R;
          const mr = R * 0.017;
          doc.setFillColor(...pal.moonRgb);
          doc.circle(mx, my, mr, "F");
          doc.setFont(fontMonoMed, "normal");
          doc.setFontSize(R * 0.06);
          doc.setTextColor(...pal.moonRgb);
          doc.text("MOON", mx + mr * 1.6, my + 0.8);
        }
      }

      if (state.showLabels) {
        doc.setFont(fontLabels, "normal");
        doc.setFontSize(R * 0.068);
        doc.setTextColor(...pal.labelRgb);
        for (let i = 0; i < catalog.labels.length; i++) {
          const lb = catalog.labels[i];
          const pr = precessJ2000(lb[1], lb[2], P);
          const pt = projectSkyPoint(pr.ra, pr.dec, lstDeg, sinLat, cosLat);
          if (pt.alt > 6 * DEG && pt.r < 0.91) {
            doc.text(lb[0].toUpperCase(), cx + pt.nx * R, cy + pt.ny * R, { align: "center" });
          }
        }
      }

      /* Horizon Ring & Bezel */
      doc.setDrawColor(...pal.borderRgb);
      doc.setLineWidth(W * 0.0027);
      doc.circle(cx, cy, R, "S");

      if (state.showBezel) {
        doc.setDrawColor(...pal.borderMutedRgb);
        doc.setLineWidth(W * 0.001);
        doc.circle(cx, cy, R + W * 0.011, "S");

        for (let deg = 0; deg < 360; deg += 15) {
          const rad = deg * DEG;
          const isCardinal = deg % 90 === 0;
          const tLen = isCardinal ? W * 0.013 : W * 0.007;
          doc.setLineWidth(isCardinal ? W * 0.0016 : W * 0.0009);
          doc.line(
            cx + Math.sin(rad) * R,
            cy - Math.cos(rad) * R,
            cx + Math.sin(rad) * (R + tLen),
            cy - Math.cos(rad) * (R + tLen)
          );
        }

        doc.setFont(fontMonoMed, "normal");
        doc.setFontSize(W * 0.036);
        doc.setTextColor(...pal.cardinalRgb);
        const off = R + W * 0.031;
        doc.text("N", cx, cy - off + 1, { align: "center" });
        doc.text("S", cx, cy + off + 1, { align: "center" });
        doc.text("E", cx - off, cy + 1, { align: "center" });
        doc.text("W", cx + off, cy + 1, { align: "center" });
      }

      const rawLines = (state.title || "")
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);

      const titlePt = W * g.titleScale * (isSerif ? 3.1 : 2.65);
      const titleStepMm = W * g.titleScale * (isSerif ? 1.2 : 1.24);
      doc.setFont(fontTitle, "normal");
      doc.setFontSize(titlePt);
      doc.setTextColor(...pal.titleRgb);

      rawLines.forEach((line, idx) => {
        doc.text(normalizeRomanianUpper(line), cx, g.titleY + idx * titleStepMm, {
          align: "center",
        });
      });

      const dividerY = g.titleY + Math.max(1, rawLines.length) * titleStepMm + g.divGap;
      doc.setDrawColor(...pal.borderMutedRgb);
      doc.setLineWidth(W * 0.0012);
      doc.line(cx - W * 0.075, dividerY, cx - W * 0.012, dividerY);
      doc.line(cx + W * 0.012, dividerY, cx + W * 0.075, dividerY);

      /* Star-diamond ornament matching live canvas */
      const dSize = W * 0.0052;
      doc.setFillColor(...pal.borderRgb);
      doc.lines(
        [
          [dSize, dSize],
          [-dSize, dSize],
          [-dSize, -dSize],
          [dSize, -dSize],
        ],
        cx,
        dividerY - dSize,
        [1, 1],
        "F",
        true
      );

      let metaY = dividerY + g.metaGap;
      if (state.locationLabel && state.locationLabel.trim()) {
        doc.setFont(fontMonoMed, "normal");
        doc.setFontSize(W * g.locScale * 2.55);
        doc.setTextColor(...pal.titleRgb);
        doc.text(normalizeRomanianUpper(state.locationLabel.trim()), cx, metaY, {
          align: "center",
        });
        metaY += g.lineStep;
      }

      if (state.showCoords) {
        doc.setFont(fontMonoReg, "normal");
        doc.setFontSize(W * g.subScale * 2.5);
        doc.setTextColor(...pal.subRgb);
        const dateLine = formatPosterDate(state.date, state.time, state.tz);
        const coordLine = formatCoords(state.lat, state.lng);
        doc.text(hasUnicodeFonts ? dateLine : dateLine.replace(/·/g, "|"), cx, metaY, {
          align: "center",
        });
        metaY += g.lineStep * 0.85;
        doc.text(hasUnicodeFonts ? coordLine : coordLine.replace(/·/g, "|"), cx, metaY, {
          align: "center",
        });
      }

      doc.save("night-sky-" + state.size + "-" + state.theme + "-" + state.date + ".pdf");
      showToast("Downloaded " + fmt.label + " Vector PDF");
    } finally {
      isExportingPdf = false;
    }
  }

  /* ========================================================================
     6. Interactive Leaflet Map (Free OpenStreetMap Tiles)
     ======================================================================== */
  function setCoordinates(lat, lng, label, flyToMap, explicitTz) {
    state.lat = Math.max(-90, Math.min(90, Number(lat)));
    state.lng = Math.max(-180, Math.min(180, Number(lng)));
    latInput.value = state.lat.toFixed(4);
    lngInput.value = state.lng.toFixed(4);

    state.tz =
      typeof explicitTz === "number"
        ? explicitTz
        : estimateTimezoneFromLng(state.lng);
    tzSelect.value = String(state.tz);

    if (typeof label === "string") {
      state.locationLabel = normalizeRomanianUpper(label);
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
    map = L.map("map", { center: [state.lat, state.lng], zoom: 11, zoomControl: true });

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
      userPickedLocation = true;
      document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("is-active"));
      setCoordinates(e.latlng.lat, e.latlng.lng, null, false);
      reverseGeocode(e.latlng.lat, e.latlng.lng);
    });

    marker.on("dragend", function () {
      userPickedLocation = true;
      const pos = marker.getLatLng();
      setCoordinates(pos.lat, pos.lng, null, false);
      reverseGeocode(pos.lat, pos.lng);
    });
  }

  async function reverseGeocode(lat, lng, autoOnly) {
    try {
      const res = await fetch(
        "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" +
          encodeURIComponent(lat) +
          "&lon=" +
          encodeURIComponent(lng)
      );
      if (!res.ok) return;
      if (autoOnly && userPickedLocation) return;
      const data = await res.json();
      const addr = data.address || {};
      const city = addr.city || addr.town || addr.village || addr.county || addr.state || "";
      const country = addr.country || "";
      const label = [city, country].filter(Boolean).join(", ");
      if (label && (!autoOnly || !userPickedLocation)) {
        state.locationLabel = normalizeRomanianUpper(label);
        locInput.value = state.locationLabel;
        renderPreview();
      }
    } catch {}
  }

  function applyStateToInputs() {
    latInput.value = Number(state.lat).toFixed(4);
    lngInput.value = Number(state.lng).toFixed(4);
    tzSelect.value = String(state.tz);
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

    document.querySelectorAll(".font-btn").forEach((b) => {
      const active = b.dataset.font === state.font;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-checked", active ? "true" : "false");
    });

    if (optLines) optLines.checked = Boolean(state.showLines);
    if (optMw) optMw.checked = Boolean(state.showMw);
    if (optPlanets) optPlanets.checked = Boolean(state.showPlanets);
    if (optLabels) optLabels.checked = Boolean(state.showLabels);
    if (optGrid) optGrid.checked = Boolean(state.showGrid);
    if (optBezel) optBezel.checked = Boolean(state.showBezel);
    if (optBorder) optBorder.checked = Boolean(state.showBorder);
    if (optCoords) optCoords.checked = Boolean(state.showCoords);

    applyPosterSizeUI();
    if (marker) marker.setLatLng([state.lat, state.lng]);
    if (map) map.setView([state.lat, state.lng], 11);
  }

  /* Event Bindings */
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
        userPickedLocation = true;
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
    if (chip.id === "ours-preset-btn") return;
    chip.addEventListener("click", () => {
      userPickedLocation = true;
      document.querySelectorAll(".preset-chip").forEach((c) =>
        c.classList.toggle("is-active", c === chip)
      );
      setCoordinates(
        Number(chip.dataset.lat),
        Number(chip.dataset.lng),
        chip.dataset.name,
        true,
        Number(chip.dataset.tz)
      );
    });
  });

  document.getElementById("geo-btn")?.addEventListener("click", () => {
    if (!navigator.geolocation) {
      showToast("Geolocation unavailable");
      return;
    }
    userPickedLocation = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const localTz = Math.round(-new Date().getTimezoneOffset() / 60);
        setCoordinates(pos.coords.latitude, pos.coords.longitude, null, true, localTz);
        reverseGeocode(pos.coords.latitude, pos.coords.longitude, false);
        showToast("Location updated");
      },
      () => showToast("Location permission denied")
    );
  });

  latInput.addEventListener("change", () => {
    userPickedLocation = true;
    setCoordinates(latInput.value, lngInput.value, null, true);
  });
  lngInput.addEventListener("change", () => {
    userPickedLocation = true;
    setCoordinates(latInput.value, lngInput.value, null, true);
  });

  tzSelect.addEventListener("change", () => {
    state.tz = Number(tzSelect.value);
    renderPreview();
  });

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
    state.time =
      String(d.getHours()).padStart(2, "0") +
      ":" +
      String(d.getMinutes()).padStart(2, "0");
    state.tz = Math.round(-d.getTimezoneOffset() / 60);
    dateInput.value = state.date;
    timeInput.value = state.time;
    tzSelect.value = String(state.tz);
    syncSliderFromTime(state.time);
    renderPreview();
    showToast("Synced to live current sky");
  });

  function restoreOurs() {
    userPickedLocation = true;
    state = { ...state, ...oursPreset };
    applyStateToInputs();
    document.querySelectorAll(".preset-chip").forEach((c) => {
      c.classList.toggle("is-active", c.id === "ours-preset-btn");
    });
    if (map) {
      map.flyTo([state.lat, state.lng], 12, { duration: 0.75 });
    }
    renderPreview();
    showToast("OURS <3 · Pitești · Oct 15, 2022");
  }

  document.getElementById("reset-default-btn")?.addEventListener("click", restoreOurs);
  document.getElementById("ours-header-btn")?.addEventListener("click", restoreOurs);
  document.getElementById("ours-preset-btn")?.addEventListener("click", (e) => {
    e.stopImmediatePropagation();
    restoreOurs();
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

  document.querySelectorAll(".font-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.font = btn.dataset.font;
      document.querySelectorAll(".font-btn").forEach((b) => {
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
    userPickedLocation = true;
    state.locationLabel = locInput.value;
    renderPreview();
  });

  const bindToggle = (el, key) => {
    if (!el) return;
    el.addEventListener("change", () => {
      state[key] = el.checked;
      renderPreview();
    });
  };
  bindToggle(optLines, "showLines");
  bindToggle(optMw, "showMw");
  bindToggle(optPlanets, "showPlanets");
  bindToggle(optLabels, "showLabels");
  bindToggle(optGrid, "showGrid");
  bindToggle(optBezel, "showBezel");
  bindToggle(optBorder, "showBorder");
  bindToggle(optCoords, "showCoords");

  document.getElementById("export-pdf-btn")?.addEventListener("click", exportVectorPDF);
  document.getElementById("export-pdf-header")?.addEventListener("click", exportVectorPDF);
  document.getElementById("export-png-btn")?.addEventListener("click", exportPNG);
  document.getElementById("export-png-header")?.addEventListener("click", exportPNG);

  /* Request device location automatically on first load (graceful fallback if denied) */
  function autoDetectDeviceLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (userPickedLocation) return;
        const localTz = Math.round(-new Date().getTimezoneOffset() / 60);
        setCoordinates(pos.coords.latitude, pos.coords.longitude, null, true, localTz);
        reverseGeocode(pos.coords.latitude, pos.coords.longitude, true);
      },
      () => {
        // Silently keep fallback location (Pitești, Romania) + today's sky
      },
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 300000 }
    );
  }

  /* Bootstrap */
  async function init() {
    initMap();
    const [profileRes, catRes] = await Promise.allSettled([
      fetch("../../data/profile.json", { cache: "no-cache" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("./data/sky-catalog.json", { cache: "no-cache" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ]);

    if (profileRes.status === "fulfilled" && profileRes.value && profileRes.value.nightsky) {
      const ns = profileRes.value.nightsky;
      const lat = typeof ns.lat === "number" ? ns.lat : oursPreset.lat;
      const lng = typeof ns.lng === "number" ? ns.lng : oursPreset.lng;
      oursPreset = {
        ...DEFAULT_LAYERS,
        lat,
        lng,
        tz: typeof ns.tz === "number" ? ns.tz : oursPreset.tz,
        date: ns.date || oursPreset.date,
        time: ns.time || oursPreset.time,
        size: POSTER_SIZES[ns.size] ? ns.size : "a3",
        theme: POSTER_THEMES[ns.theme] ? ns.theme : "cosmos",
        font: ns.font === "sans" ? "sans" : "serif",
        title: ns.title || oursPreset.title,
        locationLabel: ns.locationLabel || oursPreset.locationLabel,
      };
    }

    applyStateToInputs();
    autoDetectDeviceLocation();

    if (catRes.status === "fulfilled" && catRes.value) {
      catalog = catRes.value;
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(renderPreview);
      }
      renderPreview();
    } else {
      const el = document.getElementById("telemetry-stars");
      if (el) el.textContent = "Failed to load star catalog";
    }
  }

  init();
})();
