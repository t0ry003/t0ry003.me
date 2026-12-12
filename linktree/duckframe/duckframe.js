"use strict";

/* ==========================================================================
   Duck Frame Studio — Image Quantizer, 3D Shadowbox Preview & Bambu Exporter
   ========================================================================== */
(function () {
  const htmlEl = document.documentElement;
  const toastEl = document.getElementById("toast");

  /* ------------------------------------------------------------------------
     1. Curated Bambu Lab PLA Matte / Basic Starter Spools (Practical Palette)
     ------------------------------------------------------------------------ */
  const DEFAULT_SPOOLS = [
    { id: "sky", name: "Matte Ice Blue", hex: "#74b6de", enabled: true },
    { id: "marine", name: "Matte Marine Blue", hex: "#144296", enabled: true },
    { id: "red", name: "Matte Scarlet Red", hex: "#b82020", enabled: true },
    { id: "purple", name: "Matte Plum", hex: "#9d34b8", enabled: true },
    { id: "brown", name: "Matte Dark Brown", hex: "#634224", enabled: true },
    { id: "peach", name: "Matte Desert Tan", hex: "#e8cfc0", enabled: true },
    { id: "yellow", name: "Matte Lemon Gold", hex: "#e5b824", enabled: true },
    { id: "white", name: "Matte Ivory White", hex: "#f4f2ec", enabled: true },
    { id: "black", name: "Matte Charcoal", hex: "#1d1e22", enabled: true },
    { id: "green", name: "Matte Grass Green", hex: "#2f855a", enabled: true },
    { id: "orange", name: "Matte Tangerine", hex: "#ea631c", enabled: true },
    { id: "pink", name: "Matte Sakura Pink", hex: "#e953a3", enabled: true },
  ];

  let spools = DEFAULT_SPOOLS.map((s) => ({ ...s }));

  const SAMPLE_ASSETS = {
    mario: "./samples/mario.svg",
    duck: "./samples/duck.svg",
    gtavi: "./samples/gtavi.jpg",
    heart: "./samples/heart.svg",
  };

  const state = {
    sourceMode: "sample", // "sample" | "image"
    sampleKey: "mario",
    designName: "mario",
    uploadedImage: null,
    printer: "a1mini",
    samplingMode: "logo", // "logo" | "photo"
    despeckle: true,
    symmetry: false,
    gridSize: 16,
    maxColors: 6,
    contrast: 1.15,
    dither: 0,
    pitchMm: 10.0,
    clearanceMm: 0.35,
    sheetThickMm: 1.8,
    socketMode: "through",
    includeSpares: true,
    showShadowbox: true,
    viewMode: "3d", // "3d" | "guide"
    paintSpoolId: "red",
    // Computed grid: flat array of spool IDs (length = gridSize * gridSize, row-major top->bottom)
    grid: [],
    usedSpools: [], // ordered list of { spool, code, rawCount, printCount, plates, grams }
  };

  /* ------------------------------------------------------------------------
     2. Color Math (sRGB -> CIE L*a*b* for perceptual filament matching)
     ------------------------------------------------------------------------ */
  function hexToRgb(hex) {
    const h = hex.replace("#", "");
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  }

  function rgbToLab(r, g, b) {
    let sr = r / 255, sg = g / 255, sb = b / 255;
    sr = sr > 0.04045 ? Math.pow((sr + 0.055) / 1.055, 2.4) : sr / 12.92;
    sg = sg > 0.04045 ? Math.pow((sg + 0.055) / 1.055, 2.4) : sg / 12.92;
    sb = sb > 0.04045 ? Math.pow((sb + 0.055) / 1.055, 2.4) : sb / 12.92;

    const x = (sr * 0.4124 + sg * 0.3576 + sb * 0.1805) / 0.95047;
    const y = (sr * 0.2126 + sg * 0.7152 + sb * 0.0722) / 1.0;
    const z = (sr * 0.0193 + sg * 0.1192 + sb * 0.9505) / 1.08883;

    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const fx = f(x), fy = f(y), fz = f(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }

  function labDistSq(a, b) {
    const dl = a[0] - b[0];
    const da = a[1] - b[1];
    const db = a[2] - b[2];
    return dl * dl + da * da + db * db;
  }

  function contrastColor(hex) {
    const [r, g, b] = hexToRgb(hex);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    return luma > 145 ? "#09090b" : "#fafafa";
  }

  /* ------------------------------------------------------------------------
     3. Built-in Clean Sample Pixel Art Generators (Zero external assets)
     ------------------------------------------------------------------------ */
  const SAMPLE_MAPS = {
    plumber: [
      "SSSSSSSSSSSSSSSS",
      "SSSSSRRRRRPPSSSS",
      "SSSSRRRRRRPPSSSS",
      "SSSBBRPPPPBRSSSS",
      "SSBBPPBPPPPBSSSS",
      "SSBBPPBBPPPBBBSS",
      "SSBBBPPPPBBBBSSS",
      "SSSSSPPPPPPPSSSS",
      "SSSRRRBMRRRSSSSS",
      "SSRRRRBMRRRRSSSS",
      "SRRRRRMYYMRRRSSS",
      "SPPRRMMMMMMBBSSS",
      "SPPPBMMMMMMBBBSS",
      "SSPPBMMMMMMBBSSS",
      "SSSBBMMMMMMBBSSS",
      "SSBBBBSSSSBBBSSS",
    ],
    heart: [
      "WWWWWWWWWWWWWWWW",
      "WWWWWWWWWWWWWWWW",
      "WWWRRRRWWWRRRRWW",
      "WWRRRRRRWRRRRRRW",
      "WRRRPPPRRRRRRRRW",
      "WRRRPPRRRRRRRRRW",
      "WRRRRRRRRRRRRRRW",
      "WRRRRRRRRRRRRRRW",
      "WWRRRRRRRRRRRRWW",
      "WWWRRRRRRRRRRWWW",
      "WWWWRRRRRRRRWWWW",
      "WWWWWRRRRRRWWWWW",
      "WWWWWWRRRRWWWWWW",
      "WWWWWWWRRWWWWWWW",
      "WWWWWWWWWWWWWWWW",
      "WWWWWWWWWWWWWWWW",
    ],
    sunset: [
      "MMMMMMMMMMMMMMMM",
      "MMMMMMMMMMMMMMMM",
      "SSSSSSYYYYSSSSSS",
      "SSSSYYYYYYYYSSSS",
      "SSSOOYYYYYYOOOSS",
      "SSOOOYYYYYYOOOSS",
      "SOOOOOOYYOOOOOOS",
      "ROOOOOOOOOOOOOOR",
      "RRRRROOOOOORRRRR",
      "MMMMMMMMMMMMMMMM",
      "MMSSSMMMMMMSSSMM",
      "MMMMMMYYYYMMMMMM",
      "MSSSMMYYYYMMSSSM",
      "MMMMMMMMMMMMMMMM",
      "MMMMMSSMMSSMMMMM",
      "MMMMMMMMMMMMMMMM",
    ],
    duck: [
      "SSSSSSSSSSSSSSSS",
      "SSSSSSSSSSSSSSSS",
      "SSSSSSYYYYSSSSSS",
      "SSSSSYYYYYYSSSSS",
      "SSSSYYKYYYYOSSSS",
      "SSSSYYYYYYYOOOSS",
      "SSSSSYYYYYYOSSSS",
      "SSYSSSYYYYSSSSSS",
      "SSYYSSYYYYYYSSSS",
      "SSYYYYYYYYYYYSSS",
      "SSYYYYWYYYYYYSSS",
      "SSSYYYWWYYYYYSSS",
      "SSSSYYYYYYYYSSSS",
      "SSSSSYYYYYYSSSSS",
      "MMSSSSSSSSSSSSMM",
      "MMMMMMMMMMMMMMMM",
    ],
  };

  const CHAR_RGB = {
    S: [116, 182, 222],
    M: [20, 66, 150],
    R: [184, 32, 32],
    B: [99, 66, 36],
    P: [232, 207, 192],
    Y: [229, 184, 36],
    W: [244, 242, 236],
    K: [29, 30, 34],
    O: [234, 99, 28],
    G: [47, 133, 90],
  };

  function sampleSourceToRgbGrid(size) {
    const out = new Array(size * size);
    if (state.sourceMode === "image" && state.uploadedImage) {
      const img = state.uploadedImage;
      const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
      const sx = ((img.naturalWidth || img.width) - side) * 0.5;
      const sy = ((img.naturalHeight || img.height) - side) * 0.5;
      const k = state.contrast;

      if (state.samplingMode === "logo" && state.maxColors > 4) {
        // Crisp 4x4 supersampled modal-color sampling:
        // Never averages black background + neon foreground into muddy brown!
        const sub = 4;
        const hi = size * sub;
        const c = document.createElement("canvas");
        c.width = hi;
        c.height = hi;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "medium";
        ctx.drawImage(img, sx, sy, side, side, 0, 0, hi, hi);
        const data = ctx.getImageData(0, 0, hi, hi).data;

        for (let gy = 0; gy < size; gy++) {
          for (let gx = 0; gx < size; gx++) {
            // Coarse 5-bit color histogram over the 4x4 sub-pixels in this cell
            const bins = new Map();
            let bestKey = -1;
            let bestCount = -1;
            let bestSumR = 0, bestSumG = 0, bestSumB = 0;

            for (let dy = 0; dy < sub; dy++) {
              for (let dx = 0; dx < sub; dx++) {
                const px = gx * sub + dx;
                const py = gy * sub + dy;
                const p = (py * hi + px) * 4;
                const r = data[p], g = data[p + 1], b = data[p + 2];
                // Weight center subpixels 2x so edges align symmetrically
                const w = (dx === 1 || dx === 2) && (dy === 1 || dy === 2) ? 2 : 1;
                const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
                let rec = bins.get(key);
                if (!rec) {
                  rec = { count: 0, sr: 0, sg: 0, sb: 0 };
                  bins.set(key, rec);
                }
                rec.count += w;
                rec.sr += r * w;
                rec.sg += g * w;
                rec.sb += b * w;
                if (rec.count > bestCount) {
                  bestCount = rec.count;
                  bestKey = key;
                  bestSumR = rec.sr;
                  bestSumG = rec.sg;
                  bestSumB = rec.sb;
                }
              }
            }
            const mr = bestSumR / bestCount;
            const mg = bestSumG / bestCount;
            const mb = bestSumB / bestCount;
            out[gy * size + gx] = [
              Math.max(0, Math.min(255, (mr - 128) * k + 128)),
              Math.max(0, Math.min(255, (mg - 128) * k + 128)),
              Math.max(0, Math.min(255, (mb - 128) * k + 128)),
            ];
          }
        }
        return out;
      }

      // Photo Smooth (or Crisp Point-Sampled Logo for low-color mode)
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      const crispLogo = state.samplingMode === "logo";
      ctx.imageSmoothingEnabled = !crispLogo;
      if (!crispLogo) ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;
      for (let i = 0; i < size * size; i++) {
        const r = Math.max(0, Math.min(255, (data[i * 4] - 128) * k + 128));
        const g = Math.max(0, Math.min(255, (data[i * 4 + 1] - 128) * k + 128));
        const b = Math.max(0, Math.min(255, (data[i * 4 + 2] - 128) * k + 128));
        out[i] = [r, g, b];
      }
      return out;
    }

    // Resample 16x16 built-in demo cleanly to requested gridSize
    const map = SAMPLE_MAPS[state.sampleKey] || SAMPLE_MAPS.plumber;
    for (let y = 0; y < size; y++) {
      const sy = Math.min(15, Math.floor((y * 16) / size));
      const row = map[sy];
      for (let x = 0; x < size; x++) {
        const sx = Math.min(15, Math.floor((x * 16) / size));
        const rgb = CHAR_RGB[row[sx]] || CHAR_RGB.S;
        out[y * size + x] = [rgb[0], rgb[1], rgb[2]];
      }
    }
    return out;
  }

  /* ------------------------------------------------------------------------
     4. Smart Minimalist + Low-Filament Quantizer
     - For 2-4 colors (or exact spool selection): clusters the image FIRST via
       deterministic Lab K-Means, then maps clusters 1-to-1 to distinct spools
       so foreground shapes (like the bright bottom of "V" or "I") NEVER
       disappear into the background color!
     - For 5+ colors / dithering: perceptual Lab subset pruning + dithering.
     ------------------------------------------------------------------------ */
  function clusterDistSq(a, b) {
    // Luminance-weighted Lab distance so bright gradients (e.g. yellow/gold bottom
    // of a pink/purple logo) never collapse into a dark background cluster.
    const dl = a[0] - b[0];
    const da = a[1] - b[1];
    const db = a[2] - b[2];
    return 4.0 * dl * dl + da * da + db * db;
  }

  function clusterImageLab(labPixels, k) {
    const n = labPixels.length;
    if (k <= 1 || n === 0) return { assign: new Int32Array(n), centroids: [labPixels[0] || [50, 0, 0]], counts: [n] };

    // Deterministic farthest-point seeding starting from darkest pixel
    let firstIdx = 0;
    let minL = Infinity;
    for (let i = 0; i < n; i++) {
      if (labPixels[i][0] < minL) {
        minL = labPixels[i][0];
        firstIdx = i;
      }
    }
    const centroids = [[...labPixels[firstIdx]]];
    const minDist = new Float64Array(n);
    for (let i = 0; i < n; i++) minDist[i] = clusterDistSq(labPixels[i], centroids[0]);

    for (let c = 1; c < k; c++) {
      let farIdx = 0;
      let farD = -1;
      for (let i = 0; i < n; i++) {
        if (minDist[i] > farD) {
          farD = minDist[i];
          farIdx = i;
        }
      }
      centroids.push([...labPixels[farIdx]]);
      for (let i = 0; i < n; i++) {
        const d = clusterDistSq(labPixels[i], centroids[c]);
        if (d < minDist[i]) minDist[i] = d;
      }
    }

    const assign = new Int32Array(n);
    const sums = Array.from({ length: k }, () => [0, 0, 0]);
    const counts = new Int32Array(k);

    for (let iter = 0; iter < 14; iter++) {
      for (let c = 0; c < k; c++) {
        sums[c][0] = sums[c][1] = sums[c][2] = 0;
        counts[c] = 0;
      }
      let changed = false;
      for (let i = 0; i < n; i++) {
        const p = labPixels[i];
        let best = 0;
        let bestD = Infinity;
        for (let c = 0; c < k; c++) {
          const d = clusterDistSq(p, centroids[c]);
          if (d < bestD) {
            bestD = d;
            best = c;
          }
        }
        if (assign[i] !== best) {
          assign[i] = best;
          changed = true;
        }
        sums[best][0] += p[0];
        sums[best][1] += p[1];
        sums[best][2] += p[2];
        counts[best]++;
      }
      for (let c = 0; c < k; c++) {
        if (counts[c] > 0) {
          centroids[c][0] = sums[c][0] / counts[c];
          centroids[c][1] = sums[c][1] / counts[c];
          centroids[c][2] = sums[c][2] / counts[c];
        }
      }
      if (!changed && iter > 2) break;
    }

    return { assign, centroids, counts };
  }

  function weightedClusterSpoolDist(cLab, sLab) {
    // Weight luminance slightly higher so dark backgrounds and bright foregrounds
    // stay separated regardless of hue!
    const dl = cLab[0] - sLab[0];
    const da = cLab[1] - sLab[1];
    const db = cLab[2] - sLab[2];
    return dl * dl * 2.2 + da * da + db * db;
  }

  function quantizeGrid() {
    const N = state.gridSize;
    const rgbPixels = sampleSourceToRgbGrid(N);
    const labPixels = rgbPixels.map((p) => rgbToLab(p[0], p[1], p[2]));

    let active = spools
      .filter((s) => s.enabled)
      .map((s) => {
        const rgb = hexToRgb(s.hex);
        return { spool: s, rgb, lab: rgbToLab(rgb[0], rgb[1], rgb[2]) };
      });

    if (active.length === 0) {
      spools[0].enabled = true;
      const rgb = hexToRgb(spools[0].hex);
      active = [{ spool: spools[0], rgb, lab: rgbToLab(rgb[0], rgb[1], rgb[2]) }];
    }

    const targetK = Math.max(1, Math.min(state.maxColors, active.length));
    const finalIds = new Array(N * N);

    // Use Image-First K-Means + 1-to-1 Spool Mapping whenever:
    // - user wants 2-4 minimalist colors, OR
    // - user explicitly narrowed enabled spools down to targetK, OR
    // - Logo / Sharp Edges mode with 0 dithering
    if (state.dither === 0 && (targetK <= 4 || active.length === targetK)) {
      const { assign, centroids, counts } = clusterImageLab(labPixels, targetK);
      const nonEmpty = [];
      for (let c = 0; c < targetK; c++) {
        if (counts[c] > 0) nonEmpty.push({ c, lab: centroids[c], count: counts[c] });
      }
      const K = nonEmpty.length;
      const clusterToSpool = new Array(targetK).fill(active[0]);

      if (active.length === K && K <= 5) {
        // Exact optimal 1-to-1 permutation matching between K image clusters and K chosen spools
        let bestPerm = null;
        let bestCost = Infinity;
        const used = new Uint8Array(K);
        const curPerm = new Array(K);

        function search(depth, accCost) {
          if (accCost >= bestCost) return;
          if (depth === K) {
            bestCost = accCost;
            bestPerm = curPerm.slice();
            return;
          }
          const cl = nonEmpty[depth];
          for (let j = 0; j < K; j++) {
            if (used[j]) continue;
            used[j] = 1;
            curPerm[depth] = active[j];
            search(depth + 1, accCost + (cl.count + 20) * weightedClusterSpoolDist(cl.lab, active[j].lab));
            used[j] = 0;
          }
        }
        search(0, 0);
        if (bestPerm) {
          for (let i = 0; i < K; i++) clusterToSpool[nonEmpty[i].c] = bestPerm[i];
        }
      } else {
        // Assign largest clusters first to closest unused enabled spool
        nonEmpty.sort((a, b) => b.count - a.count);
        const taken = new Set();
        nonEmpty.forEach((cl) => {
          let bestS = active[0];
          let bestD = Infinity;
          active.forEach((sp) => {
            if (taken.has(sp.spool.id)) return;
            const d = weightedClusterSpoolDist(cl.lab, sp.lab);
            if (d < bestD) {
              bestD = d;
              bestS = sp;
            }
          });
          taken.add(bestS.spool.id);
          clusterToSpool[cl.c] = bestS;
        });
      }

      for (let i = 0; i < N * N; i++) {
        finalIds[i] = clusterToSpool[assign[i]].spool.id;
      }
    } else {
      // Multi-color / Photo + Dithering mode: subset elimination in Lab space
      function assignSubset(cand) {
        const assign = new Int32Array(labPixels.length);
        let err = 0;
        for (let i = 0; i < labPixels.length; i++) {
          const lp = labPixels[i];
          let best = 0;
          let bestD = Infinity;
          for (let j = 0; j < cand.length; j++) {
            const d = labDistSq(lp, cand[j].lab);
            if (d < bestD) {
              bestD = d;
              best = j;
            }
          }
          assign[i] = best;
          err += bestD;
        }
        return { assign, err };
      }

      let current = active.slice();
      const initial = assignSubset(current);
      const usedMask = new Uint8Array(current.length);
      for (let i = 0; i < initial.assign.length; i++) usedMask[initial.assign[i]] = 1;
      current = current.filter((_, idx) => usedMask[idx] === 1);
      if (current.length === 0) current = active.slice(0, 1);

      while (current.length > targetK) {
        let bestDrop = 0;
        let bestErr = Infinity;
        for (let drop = 0; drop < current.length; drop++) {
          const trial = current.filter((_, idx) => idx !== drop);
          const res = assignSubset(trial);
          if (res.err < bestErr) {
            bestErr = res.err;
            bestDrop = drop;
          }
        }
        current.splice(bestDrop, 1);
      }

      const ditherAmt = state.dither / 100;
      const work = rgbPixels.map((p) => [p[0], p[1], p[2]]);

      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const idx = y * N + x;
          const p = work[idx];
          const lp = rgbToLab(
            Math.max(0, Math.min(255, p[0])),
            Math.max(0, Math.min(255, p[1])),
            Math.max(0, Math.min(255, p[2]))
          );
          let best = 0;
          let bestD = Infinity;
          for (let j = 0; j < current.length; j++) {
            const d = labDistSq(lp, current[j].lab);
            if (d < bestD) {
              bestD = d;
              best = j;
            }
          }
          const chosen = current[best];
          finalIds[idx] = chosen.spool.id;

          if (ditherAmt > 0) {
            const er = (p[0] - chosen.rgb[0]) * ditherAmt;
            const eg = (p[1] - chosen.rgb[1]) * ditherAmt;
            const eb = (p[2] - chosen.rgb[2]) * ditherAmt;
            const spread = (nx, ny, w) => {
              if (nx >= 0 && nx < N && ny >= 0 && ny < N) {
                const ni = ny * N + nx;
                work[ni][0] += er * w;
                work[ni][1] += eg * w;
                work[ni][2] += eb * w;
              }
            };
            spread(x + 1, y, 7 / 16);
            spread(x - 1, y + 1, 3 / 16);
            spread(x, y + 1, 5 / 16);
            spread(x + 1, y + 1, 1 / 16);
          }
        }
      }
    }

    // Optional horizontal symmetry (balances V, U, hearts & emblems cleanly)
    if (state.symmetry) {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < Math.floor(N / 2); x++) {
          finalIds[y * N + (N - 1 - x)] = finalIds[y * N + x];
        }
      }
    }

    // Clean truly isolated 1-duck speckles while preserving 8-connected diagonal outlines
    if (state.despeckle) {
      const copy = finalIds.slice();
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const cur = copy[y * N + x];
          let same8 = 0;
          const ortho = [];
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              const nx = x + dx, ny = y + dy;
              if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
              const nid = copy[ny * N + nx];
              if (nid === cur) same8++;
              if (dx === 0 || dy === 0) ortho.push(nid);
            }
          }
          if (same8 === 0 && ortho.length >= 3) {
            const freq = new Map();
            let topId = cur, topC = 0;
            ortho.forEach((n) => {
              const c = (freq.get(n) || 0) + 1;
              freq.set(n, c);
              if (c > topC) { topC = c; topId = n; }
            });
            if (topC >= 2) finalIds[y * N + x] = topId;
          }
        }
      }
    }

    state.grid = finalIds;
    recomputePrintPlan();
  }

  function recomputePrintPlan() {
    const counts = new Map();
    for (let i = 0; i < state.grid.length; i++) {
      const id = state.grid[i];
      counts.set(id, (counts.get(id) || 0) + 1);
    }

    const pack = DuckGeom.computePlatePacking(state.pitchMm, state.printer);
    // Approximate PLA mass per 10mm pitch duck (~0.56g at 10% gyroid infill, scales with pitch^3)
    const gramsPerDuck = 0.56 * Math.pow(state.pitchMm / 10.0, 3);

    const used = [];
    spools.forEach((sp) => {
      const rawCount = counts.get(sp.id) || 0;
      if (rawCount > 0) {
        const spares = state.includeSpares ? Math.max(1, Math.ceil(rawCount * 0.05)) : 0;
        const printCount = rawCount + spares;
        const plates = Math.ceil(printCount / pack.maxPerPlate);
        used.push({
          spool: sp,
          rawCount,
          spares,
          printCount,
          plates,
          maxPerPlate: pack.maxPerPlate,
          grams: Math.max(1, Math.round(printCount * gramsPerDuck)),
        });
      }
    });

    // Sort by count descending so code "1" is the main background color
    used.sort((a, b) => b.rawCount - a.rawCount);
    used.forEach((u, idx) => { u.code = idx + 1; });
    state.usedSpools = used;

    renderSpoolGrid();
    renderPrintPlanTable();
    renderTelemetry();
    renderGuideCanvas();
    updateThreeScene();
  }

  /* ------------------------------------------------------------------------
     5. UI Rendering (Spools, Bambu A1 mini Print Plan, Telemetry)
     ------------------------------------------------------------------------ */
  const spoolGridEl = document.getElementById("spool-grid");
  const bedTableBody = document.getElementById("bed-table-body");

  function renderSpoolGrid() {
    const countMap = new Map();
    state.usedSpools.forEach((u) => countMap.set(u.spool.id, u));

    spoolGridEl.innerHTML = "";
    spools.forEach((sp) => {
      const u = countMap.get(sp.id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "spool-chip";
      if (!sp.enabled) btn.classList.add("is-disabled");
      if (u) btn.classList.add("is-used");
      if (state.viewMode === "guide" && state.paintSpoolId === sp.id) {
        btn.classList.add("is-paint-selected");
      }

      btn.innerHTML =
        '<span class="spool-dot" style="background:' + sp.hex + '"></span>' +
        '<span class="spool-info">' +
        '  <span class="spool-name">' + escapeHtml(sp.name) + "</span>" +
        '  <span class="spool-count">' + (u ? u.rawCount + " ducks · #" + u.code : sp.enabled ? "Available" : "Disabled") + "</span>" +
        "</span>" +
        '<span class="spool-toggle-pill">' + (sp.enabled ? "ON" : "OFF") + "</span>";

      btn.addEventListener("click", () => {
        if (state.viewMode === "guide") {
          sp.enabled = true;
          state.paintSpoolId = sp.id;
          updatePaintBar();
          renderSpoolGrid();
          return;
        }
        const enabledCount = spools.filter((x) => x.enabled).length;
        if (sp.enabled && enabledCount <= 2) {
          showToast("Keep at least 2 spools enabled");
          return;
        }
        sp.enabled = !sp.enabled;
        quantizeGrid();
      });
      spoolGridEl.appendChild(btn);
    });
    updatePaintBar();
  }

  function updatePaintBar() {
    const sp = spools.find((s) => s.id === state.paintSpoolId) || spools[0];
    const sw = document.getElementById("paint-active-swatch");
    const nm = document.getElementById("paint-active-name");
    if (sw && sp) sw.style.background = sp.hex;
    if (nm && sp) nm.textContent = sp.name;
  }

  function renderPrintPlanTable() {
    bedTableBody.innerHTML = "";
    state.usedSpools.forEach((u) => {
      const tr = document.createElement("tr");
      const fg = contrastColor(u.spool.hex);
      const plateLabel =
        u.plates === 1
          ? "1 plate (" + u.printCount + " / " + u.maxPerPlate + " max)"
          : u.plates + " plates (" + u.maxPerPlate + " max/bed)";

      tr.innerHTML =
        '<td><div class="color-cell">' +
        '  <span class="code-badge" style="background:' + u.spool.hex + ";color:" + fg + '">' + u.code + "</span>" +
        '  <span><strong>' + escapeHtml(u.spool.name) + '</strong><br/><span class="muted-sub mono-cell">' + u.spool.hex.toUpperCase() + "</span></span>" +
        "</div></td>" +
        '<td class="mono-cell"><strong>' + u.rawCount + "</strong>" + (u.spares ? '<br/><span class="muted-sub">+' + u.spares + " spares = " + u.printCount + "</span>" : "") + "</td>" +
        '<td class="mono-cell">' + plateLabel + "</td>" +
        '<td class="mono-cell">~' + u.grams + "g</td>" +
        '<td class="ta-right"></td>';

      const dlCell = tr.querySelector("td.ta-right");
      for (let p = 0; p < u.plates; p++) {
        const remaining = u.printCount - p * u.maxPerPlate;
        const batchCount = Math.min(u.maxPerPlate, remaining);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "plate-dl-btn";
        btn.textContent = u.plates > 1 ? "Plate " + (p + 1) + " (" + batchCount + ")" : "STL (" + batchCount + ")";
        if (p > 0) btn.style.marginLeft = "5px";
        btn.addEventListener("click", () => downloadColorPlateSTL(u, p + 1, batchCount));
        dlCell.appendChild(btn);
      }

      bedTableBody.appendChild(tr);
    });
  }

  function renderTelemetry() {
    const N = state.gridSize;
    const totalDucks = N * N;
    const totalPrintDucks = state.usedSpools.reduce((a, u) => a + u.printCount, 0);
    const duckPlates = state.usedSpools.reduce((a, u) => a + u.plates, 0);
    const printer = DuckGeom.getPrinterProfile(state.printer);
    const tiling = DuckGeom.computeBaseplateTiling(N, N, state.pitchMm, state.printer);
    const basePlates = tiling.tiles.length;
    const dims = DuckGeom.getDuckDimensionsMm(state.pitchMm);

    const baseGrams = Math.round((tiling.totalW * tiling.totalH * state.sheetThickMm * 0.00085));
    const duckGrams = state.usedSpools.reduce((a, u) => a + u.grams, 0);

    setText("stat-total-ducks", totalDucks + " ducks (" + totalPrintDucks + " w/ spares)");
    setText("stat-colors-used", state.usedSpools.length + " spools");
    setText("stat-total-beds", duckPlates + basePlates + " " + printer.name.replace("Bambu Lab ", "") + " plates (" + duckPlates + " color + " + basePlates + " sheet)");
    setText("stat-filament-est", "~" + (duckGrams + baseGrams) + "g PLA");

    setText("eyebrow-printer-label", printer.name + " (" + printer.bedW + " × " + printer.bedH + " mm) · 100% Client-Side Manifold STL");
    setText("plan-printer-heading", "Bambu Studio Print Plan (" + printer.name.replace("Bambu Lab ", "") + " · " + printer.bedW + " × " + printer.bedH + " mm)");

    const fitText =
      Math.round(tiling.totalW) + " × " + Math.round(tiling.totalH) + " mm · " +
      (basePlates === 1 ? "1 single sheet" : basePlates + " interlocking dovetail tiles");
    setText("plate-fit-badge", fitText);
    setText("baseplate-tile-meta", Math.round(tiling.totalW) + "×" + Math.round(tiling.totalH) + "×" + state.sheetThickMm.toFixed(1) + " mm");
    setText("single-duck-meta", dims.w.toFixed(1) + "×" + dims.l.toFixed(1) + "×" + dims.h.toFixed(1) + " mm");
    setText("src-dims-badge", (state.sourceMode === "image" ? "Custom Photo" : "Sample") + " · " + N + "×" + N);
  }

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function escapeHtml(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  /* ------------------------------------------------------------------------
     6. Interactive Three.js 3D Shadowbox Preview (InstancedMesh @ 60 FPS)
     ------------------------------------------------------------------------ */
  const threeMount = document.getElementById("three-mount");
  let renderer = null, scene = null, camera = null;
  let mosaicGroup = null, duckInstMesh = null, shadowboxGroup = null;
  let camSpherical = { theta: 0.42, phi: 1.38, radius: 290 };
  let targetSpherical = { theta: 0.42, phi: 1.38, radius: 290 };
  let isDragging = false, lastPtr = { x: 0, y: 0 };

  function initThree() {
    if (!window.THREE || !threeMount) return;
    scene = new THREE.Scene();

    const w = threeMount.clientWidth || 720;
    const h = threeMount.clientHeight || 480;
    camera = new THREE.PerspectiveCamera(34, w / h, 1, 2000);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    threeMount.appendChild(renderer.domElement);

    // 3-Point Matte PLA Studio Lighting
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e2028, 0.85);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffaf0, 1.35);
    key.position.set(160, 210, 260);
    scene.add(key);

    const fill = new THREE.DirectionalLight(0x93c5fd, 0.52);
    fill.position.set(-190, -80, 160);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xfde68a, 0.35);
    rim.position.set(0, 180, -140);
    scene.add(rim);

    mosaicGroup = new THREE.Group();
    scene.add(mosaicGroup);

    // Pointer drag-to-orbit
    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", (e) => {
      isDragging = true;
      lastPtr = { x: e.clientX, y: e.clientY };
      dom.setPointerCapture(e.pointerId);
    });
    dom.addEventListener("pointermove", (e) => {
      if (!isDragging) return;
      const dx = e.clientX - lastPtr.x;
      const dy = e.clientY - lastPtr.y;
      lastPtr = { x: e.clientX, y: e.clientY };
      targetSpherical.theta -= dx * 0.0065;
      targetSpherical.phi = Math.max(0.35, Math.min(2.75, targetSpherical.phi - dy * 0.0065));
    });
    const endDrag = () => { isDragging = false; };
    dom.addEventListener("pointerup", endDrag);
    dom.addEventListener("pointercancel", endDrag);
    dom.addEventListener("wheel", (e) => {
      e.preventDefault();
      targetSpherical.radius = Math.max(115, Math.min(620, targetSpherical.radius + e.deltaY * 0.28));
    }, { passive: false });

    const ro = new ResizeObserver(() => {
      const nw = threeMount.clientWidth || 720;
      const nh = threeMount.clientHeight || 480;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(threeMount);

    function animate() {
      requestAnimationFrame(animate);
      camSpherical.theta += (targetSpherical.theta - camSpherical.theta) * 0.12;
      camSpherical.phi += (targetSpherical.phi - camSpherical.phi) * 0.12;
      camSpherical.radius += (targetSpherical.radius - camSpherical.radius) * 0.12;

      const r = camSpherical.radius;
      const sinP = Math.sin(camSpherical.phi);
      camera.position.set(
        r * sinP * Math.sin(camSpherical.theta),
        r * Math.cos(camSpherical.phi),
        r * sinP * Math.cos(camSpherical.theta)
      );
      camera.lookAt(0, 0, 4);
      renderer.render(scene, camera);
    }
    animate();
  }

  let cachedThreeDuckGeom = null;
  let cachedThreePitch = null;

  function updateThreeScene() {
    if (!scene || !mosaicGroup) return;

    // Clear previous group children
    while (mosaicGroup.children.length) {
      const ch = mosaicGroup.children.pop();
      if (ch.dispose) ch.dispose();
    }

    const N = state.gridSize;
    const pitch = state.pitchMm;
    const totalSpan = N * pitch;
    const sheetW = totalSpan + 6;

    // Build / reuse duck BufferGeometry scaled to pitchMm
    if (!cachedThreeDuckGeom || cachedThreePitch !== pitch) {
      if (cachedThreeDuckGeom) cachedThreeDuckGeom.dispose();
      const geom = new THREE.BufferGeometry();
      const indexed = DuckGeom.buildScaledDuckIndexed ? DuckGeom.buildScaledDuckIndexed(pitch) : null;
      if (indexed) {
        geom.setAttribute("position", new THREE.BufferAttribute(indexed.positions, 3));
        geom.setIndex(new THREE.BufferAttribute(indexed.indices, 1));
      } else {
        const verts = DuckGeom.buildScaledDuckVerts(pitch, "preview");
        geom.setAttribute("position", new THREE.BufferAttribute(verts, 3));
      }
      geom.computeVertexNormals();
      cachedThreeDuckGeom = geom;
      cachedThreePitch = pitch;
    }

    // Thin black socket baseplate sheet behind the ducks (top surface meets duck belly at z = pegH)
    const duckDims = DuckGeom.getDuckDimensionsMm(pitch);
    const sheetMat = new THREE.MeshStandardMaterial({
      color: 0x111216,
      roughness: 0.78,
      metalness: 0.05,
    });
    const sheetMesh = new THREE.Mesh(
      new THREE.BoxGeometry(sheetW, sheetW, state.sheetThickMm),
      sheetMat
    );
    sheetMesh.position.z = -state.sheetThickMm * 0.5 + (duckDims.pegH || 1.1);
    mosaicGroup.add(sheetMesh);

    // Optional IKEA-style Shadowbox Frame + White Mat Board (matches reference photo!)
    if (state.showShadowbox) {
      shadowboxGroup = new THREE.Group();
      const matW = sheetW * 1.48;
      const frameT = Math.max(10, sheetW * 0.075);
      const frameDepth = Math.max(26, pitch * 2.2);

      // White mat backing board
      const matBoard = new THREE.Mesh(
        new THREE.BoxGeometry(matW, matW, 2.5),
        new THREE.MeshStandardMaterial({ color: 0xf1f1ee, roughness: 0.9, metalness: 0.0 })
      );
      matBoard.position.z = -state.sheetThickMm - 1.4;
      shadowboxGroup.add(matBoard);

      // Matte black shadowbox outer rails
      const railMat = new THREE.MeshStandardMaterial({ color: 0x121215, roughness: 0.55, metalness: 0.08 });
      const outer = matW + frameT * 2;
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(outer, frameT, frameDepth), railMat);
      topRail.position.set(0, (matW + frameT) * 0.5, frameDepth * 0.5 - state.sheetThickMm - 2.5);
      const botRail = topRail.clone();
      botRail.position.y = -topRail.position.y;

      const leftRail = new THREE.Mesh(new THREE.BoxGeometry(frameT, matW, frameDepth), railMat);
      leftRail.position.set(-(matW + frameT) * 0.5, 0, topRail.position.z);
      const rightRail = leftRail.clone();
      rightRail.position.x = -leftRail.position.x;

      shadowboxGroup.add(topRail, botRail, leftRail, rightRail);
      mosaicGroup.add(shadowboxGroup);
    }

    // InstancedMesh of all N*N 3D sculpted ducks
    const duckMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.56,
      metalness: 0.03,
    });
    const inst = new THREE.InstancedMesh(cachedThreeDuckGeom, duckMat, N * N);
    const dummy = new THREE.Object3D();
    const colorObj = new THREE.Color();
    const spoolHexMap = new Map(spools.map((s) => [s.id, s.hex]));

    const start = -totalSpan * 0.5 + pitch * 0.5;
    let idx = 0;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        dummy.position.set(start + x * pitch, -start - y * pitch, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);

        const hex = spoolHexMap.get(state.grid[idx]) || "#74b6de";
        colorObj.set(hex);
        inst.setColorAt(idx, colorObj);
        idx++;
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    duckInstMesh = inst;
    mosaicGroup.add(inst);
  }

  function setCameraPreset(preset) {
    const scale = (state.gridSize * state.pitchMm) / 160;
    if (preset === "front") {
      targetSpherical = { theta: 0.0, phi: Math.PI * 0.5, radius: 340 * scale };
    } else if (preset === "closeup") {
      targetSpherical = { theta: 0.72, phi: 1.24, radius: 175 * scale };
    } else {
      targetSpherical = { theta: 0.44, phi: 1.38, radius: 310 * scale };
    }
    document.querySelectorAll(".cam-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.cam === preset);
    });
  }

  /* ------------------------------------------------------------------------
     7. 2D Color-Coded Placement Guide Canvas + Interactive Click-to-Paint
     ------------------------------------------------------------------------ */
  const guideCanvas = document.getElementById("guide-canvas");
  const guideCtx = guideCanvas.getContext("2d");

  function colLabel(c) {
    return String.fromCharCode(65 + (c % 26));
  }

  function drawGuideToCanvas(targetCanvas, includeLegend) {
    const N = state.gridSize;
    const W = targetCanvas.width;
    const H = targetCanvas.height;
    const ctx = targetCanvas.getContext("2d");

    ctx.fillStyle = "#0e1016";
    ctx.fillRect(0, 0, W, H);

    const padTop = includeLegend ? 72 : 44;
    const padSide = 46;
    const legendH = includeLegend ? Math.max(110, Math.ceil(state.usedSpools.length / 3) * 34 + 46) : 22;
    const gridPx = Math.min(W - padSide * 2, H - padTop - legendH);
    const gx0 = (W - gridPx) * 0.5;
    const gy0 = padTop;
    const cell = gridPx / N;

    if (includeLegend) {
      ctx.fillStyle = "#fafafa";
      ctx.font = '700 24px "Inter", sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("DUCK FRAME — ASSEMBLY PLACEMENT GUIDE", gx0, 34);

      ctx.fillStyle = "#a1a1aa";
      ctx.font = '500 13px "JetBrains Mono", monospace';
      ctx.textAlign = "right";
      ctx.fillText(N + "×" + N + " (" + (N * N) + " DUCKS) · " + state.usedSpools.length + " COLORS", gx0 + gridPx, 34);
    }

    // Backing sheet outline
    ctx.fillStyle = "#161821";
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(gx0 - 6, gy0 - 6, gridPx + 12, gridPx + 12, 10);
    ctx.fill();
    ctx.stroke();

    // Column & Row headers
    ctx.fillStyle = "#8b91a0";
    ctx.font = '500 ' + Math.max(9, Math.min(13, Math.round(cell * 0.34))) + 'px "JetBrains Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let c = 0; c < N; c++) {
      ctx.fillText(colLabel(c), gx0 + (c + 0.5) * cell, gy0 - 18);
    }
    for (let r = 0; r < N; r++) {
      ctx.fillText(String(r + 1), gx0 - 20, gy0 + (r + 0.5) * cell);
    }

    const codeBySpool = new Map();
    const hexBySpool = new Map();
    state.usedSpools.forEach((u) => {
      codeBySpool.set(u.spool.id, u.code);
      hexBySpool.set(u.spool.id, u.spool.hex);
    });

    const rad = cell * 0.41;
    const fontSize = Math.max(8, Math.round(cell * 0.38));
    ctx.font = '700 ' + fontSize + 'px "JetBrains Mono", monospace';

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const id = state.grid[r * N + c];
        const hex = hexBySpool.get(id) || "#74b6de";
        const code = codeBySpool.get(id) || 1;
        const cx = gx0 + (c + 0.5) * cell;
        const cy = gy0 + (r + 0.5) * cell;

        ctx.fillStyle = hex;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(0,0,0,0.35)";
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = contrastColor(hex);
        ctx.fillText(String(code), cx, cy + 0.5);
      }
    }

    if (includeLegend) {
      const ly0 = gy0 + gridPx + 30;
      const cols = 3;
      const colW = gridPx / cols;
      state.usedSpools.forEach((u, i) => {
        const lc = i % cols;
        const lr = Math.floor(i / cols);
        const lx = gx0 + lc * colW;
        const ly = ly0 + lr * 34;

        ctx.fillStyle = u.spool.hex;
        ctx.beginPath();
        ctx.roundRect(lx, ly, 22, 22, 6);
        ctx.fill();
        ctx.fillStyle = contrastColor(u.spool.hex);
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText(String(u.code), lx + 11, ly + 11.5);

        ctx.fillStyle = "#e4e4e7";
        ctx.font = '600 12.5px "Inter", sans-serif';
        ctx.textAlign = "left";
        ctx.fillText(u.spool.name, lx + 30, ly + 8);

        ctx.fillStyle = "#8b91a0";
        ctx.font = '400 11px "JetBrains Mono", monospace';
        ctx.fillText(u.rawCount + " ducks · " + u.plates + " bed" + (u.plates > 1 ? "s" : ""), lx + 30, ly + 21);
      });
    }

    return { gx0, gy0, gridPx, cell };
  }

  let guideBounds = { gx0: 46, gy0: 44, gridPx: 800, cell: 50 };

  function renderGuideCanvas() {
    guideBounds = drawGuideToCanvas(guideCanvas, false);
  }

  let isPainting = false;
  function paintCellAtEvent(e) {
    const rect = guideCanvas.getBoundingClientRect();
    const scaleX = guideCanvas.width / rect.width;
    const scaleY = guideCanvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    const c = Math.floor((x - guideBounds.gx0) / guideBounds.cell);
    const r = Math.floor((y - guideBounds.gy0) / guideBounds.cell);
    if (c < 0 || c >= state.gridSize || r < 0 || r >= state.gridSize) return;
    const idx = r * state.gridSize + c;
    if (state.grid[idx] !== state.paintSpoolId) {
      state.grid[idx] = state.paintSpoolId;
      recomputePrintPlan();
    }
  }

  guideCanvas.addEventListener("pointerdown", (e) => {
    isPainting = true;
    guideCanvas.setPointerCapture(e.pointerId);
    paintCellAtEvent(e);
  });
  guideCanvas.addEventListener("pointermove", (e) => {
    if (isPainting) paintCellAtEvent(e);
  });
  guideCanvas.addEventListener("pointerup", () => { isPainting = false; });
  guideCanvas.addEventListener("pointercancel", () => { isPainting = false; });

  /* ------------------------------------------------------------------------
     8. Exports: Single Duck STL, Baseplate Sheet STL, Per-Color Bed STLs,
        Full Bambu Studio ZIP Pack, Printable A4 Guide PDF & High-Res PNG
     ------------------------------------------------------------------------ */
  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function slugify(s) {
    return String(s || "color").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function downloadSingleDuckSTL() {
    const verts = DuckGeom.buildScaledDuckVerts(state.pitchMm, "single");
    const stl = DuckGeom.vertsToBinarySTL(verts, "Mini Duck " + state.pitchMm + "mm — Bambu A1 mini");
    triggerBlobDownload(new Blob([stl], { type: "application/octet-stream" }), "mini-duck-" + state.pitchMm.toFixed(1) + "mm.stl");
    showToast("Downloaded single duck STL");
  }

  function downloadColorPlateSTL(u, plateIdx, batchCount) {
    showToast("Packing " + batchCount + " " + u.spool.name + " ducks…");
    setTimeout(() => {
      const { verts } = DuckGeom.buildDuckPlateVerts(batchCount, state.pitchMm, state.printer);
      const fname = "plate-c" + u.code + "-" + slugify(u.spool.name) + "-p" + plateIdx + "-" + batchCount + "ducks.stl";
      const stl = DuckGeom.vertsToBinarySTL(verts, fname);
      triggerBlobDownload(new Blob([stl], { type: "application/octet-stream" }), fname);
      showToast("Downloaded " + fname);
    }, 20);
  }

  function buildDesignSlug() {
    return slugify(state.designName || state.sampleKey || "mosaic");
  }

  function buildFileStamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
  }

  function downloadBaseplateSTLs() {
    const N = state.gridSize;
    const design = buildDesignSlug();
    const stamp = buildFileStamp();
    const tiling = DuckGeom.computeBaseplateTiling(N, N, state.pitchMm, state.printer);
    const opts = {
      pitchMm: state.pitchMm,
      sheetThickMm: state.sheetThickMm,
      clearanceMm: state.clearanceMm,
      socketMode: state.socketMode,
    };

    if (tiling.tiles.length === 1) {
      const verts = DuckGeom.buildBaseplateTileVerts(tiling.tiles[0], opts);
      const fname = "duckframe-" + design + "-baseplate-" + N + "x" + N + "-" + state.socketMode + "-" + stamp + ".stl";
      const stl = DuckGeom.vertsToBinarySTL(verts, fname);
      triggerBlobDownload(new Blob([stl], { type: "application/octet-stream" }), fname);
      showToast("Downloaded thin socket baseplate STL");
    } else {
      const entries = tiling.tiles.map((tile) => {
        const verts = DuckGeom.buildBaseplateTileVerts(tile, opts);
        const fname = "baseplate-tile-r" + (tile.ty + 1) + "c" + (tile.tx + 1) + ".stl";
        return { name: fname, data: DuckGeom.vertsToBinarySTL(verts, fname) };
      });
      entries.push({ name: "TILE-ASSEMBLY-MAP.txt", data: buildTileAssemblyTxt(tiling) });
      const zip = DuckGeom.buildZipBlob(entries);
      triggerBlobDownload(zip, "duckframe-" + design + "-tiles-" + N + "x" + N + "-" + stamp + ".zip");
      showToast("Downloaded " + tiling.tiles.length + " interlocking baseplate tiles (.zip)");
    }
  }

  function buildTilePositionLabel(tile) {
    const vPos = tile.tilesY === 1 ? "" : tile.ty === 0 ? "bottom" : tile.ty === tile.tilesY - 1 ? "top" : "row" + (tile.ty + 1);
    const hPos = tile.tilesX === 1 ? "" : tile.tx === 0 ? "left" : tile.tx === tile.tilesX - 1 ? "right" : "col" + (tile.tx + 1);
    return [vPos, hPos].filter(Boolean).join("-") || "full";
  }

  function buildTileAssemblyTxt(tiling) {
    if (tiling.tiles.length <= 1) return "Single-piece baseplate sheet (no tile assembly needed).\n";
    const lines = [
      "INTERLOCKING DOVETAIL TILE ASSEMBLY MAP (" + tiling.tilesX + " cols x " + tiling.tilesY + " rows)",
      "================================================================",
      "Print each tile flat on your PEI bed, then snap the dovetail tabs together",
      "on a flat table before gluing onto your shadowbox backing board.",
      "",
      "GRID LAYOUT (Looking from the FRONT, Top of picture is UP):",
      "",
    ];
    for (let ty = tiling.tilesY - 1; ty >= 0; ty--) {
      const rowCells = [];
      for (let tx = 0; tx < tiling.tilesX; tx++) {
        const idx = ty * tiling.tilesX + tx;
        const tile = tiling.tiles[idx];
        rowCells.push("[ Tile " + (idx + 1) + ": r" + (ty + 1) + "c" + (tx + 1) + " (" + tile.cols + "x" + tile.rows + ") ]");
      }
      lines.push("  " + rowCells.join(" == "));
      if (ty > 0) lines.push("         ||                      ||");
    }
    lines.push(
      "",
      "NOTES:",
      "  - Male dovetail tabs are on the RIGHT and TOP internal edges.",
      "  - Matching female dovetail sockets (+0.18 mm clearance) are on LEFT and BOTTOM.",
      "  - If tight, press straight down on a flat table or lightly deburr the tab corners.",
      "  - Optional: add a tiny drop of CA superglue inside each dovetail joint, then",
      "    glue the assembled sheet onto your mat/backing board."
    );
    return lines.join("\n");
  }

  function buildBambuReadmeTxt() {
    const N = state.gridSize;
    const printer = DuckGeom.getPrinterProfile(state.printer);
    const dims = DuckGeom.getDuckDimensionsMm(state.pitchMm);
    const tiling = DuckGeom.computeBaseplateTiling(N, N, state.pitchMm, state.printer);
    const lines = [
      "DUCK FRAME STUDIO — COMPLETE PRINT & ASSEMBLY PACK",
      "==================================================",
      "Target Printer:     " + printer.name + " (" + printer.bedW + " x " + printer.bedH + " mm)",
      "Mosaic Grid:        " + N + " x " + N + " (" + (N * N) + " ducks total)",
      "Duck Pitch:         " + state.pitchMm.toFixed(1) + " mm",
      "Single Duck Size:   " + dims.w.toFixed(1) + " x " + dims.l.toFixed(1) + " x " + dims.h.toFixed(1) + " mm (Round peg: " + dims.baseDia.toFixed(1) + " mm)",
      "Base Sheet:         " + Math.round(tiling.totalW) + " x " + Math.round(tiling.totalH) + " x " + state.sheetThickMm.toFixed(1) + " mm (" + state.socketMode + ", +" + state.clearanceMm.toFixed(2) + " mm clearance)",
      "",
      "FOLDER ORDER (PRINT & ASSEMBLE IN THIS ORDER):",
      "  01-Test-Print/        -> Print 1 single duck first to verify fit & finish",
      "  02-Base-Sheet-Tiles/  -> Print baseplate sheet(s) in Matte Charcoal Black",
      "                           (multi-tile sheets snap together via dovetail tabs)",
      "  03-Ducks-By-Color/    -> Print each single-color duck bed (no AMS needed!)",
      "  04-Assembly-Guide/    -> Printable PDF + PNG placement map & tile diagram",
      "",
      "RECOMMENDED BAMBU STUDIO SETTINGS (0.4 mm NOZZLE, PLA):",
      "  - Layer height:   0.16 mm Optimal (or 0.20 mm Standard for faster batch)",
      "  - Wall loops:     2",
      "  - Sparse infill:  10% Gyroid",
      "  - Supports:       OFF (ducks are sculpted support-free!)",
      "  - Brim:           Auto / Outer brim only if your PEI sheet needs extra adhesion",
      "  - Base sheet:     Print flat on textured PEI in Matte Charcoal Black",
      "",
      "PER-COLOR PLATE BREAKDOWN:",
    ];
    state.usedSpools.forEach((u) => {
      lines.push(
        "  [" + u.code + "] " + u.spool.name + " (" + u.spool.hex.toUpperCase() + ") — " +
        u.rawCount + " needed" + (u.spares ? " (+" + u.spares + " spares = " + u.printCount + " packed)" : "") +
        " -> " + u.plates + " plate(s), ~" + u.grams + "g PLA"
      );
    });
    if (tiling.tiles.length > 1) {
      lines.push("", buildTileAssemblyTxt(tiling));
    }
    lines.push("", "GLUE TIP:", "  Snap the base sheet tiles together first, then apply a tiny drop of CA superglue inside each hole and drop each duck in with its beak pointing UP, following 04-Assembly-Guide.");
    return lines.join("\n");
  }

  function dataUrlToBytes(dataUrl) {
    const bin = atob(dataUrl.split(",")[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function buildGuidePngBytes() {
    const out = document.createElement("canvas");
    out.width = 1400;
    out.height = 1620;
    drawGuideToCanvas(out, true);
    return dataUrlToBytes(out.toDataURL("image/png"));
  }

  function downloadFullZipPack() {
    showToast("Building complete Bambu Studio ZIP pack…");
    setTimeout(() => {
      const N = state.gridSize;
      const entries = [];

      // 01-Test-Print
      const singleVerts = DuckGeom.buildScaledDuckVerts(state.pitchMm, "single");
      entries.push({
        name: "01-Test-Print/single-mini-duck-" + state.pitchMm.toFixed(1) + "mm.stl",
        data: DuckGeom.vertsToBinarySTL(singleVerts, "Single Mini Duck"),
      });

      // 02-Base-Sheet-Tiles
      const tiling = DuckGeom.computeBaseplateTiling(N, N, state.pitchMm, state.printer);
      const bpOpts = {
        pitchMm: state.pitchMm,
        sheetThickMm: state.sheetThickMm,
        clearanceMm: state.clearanceMm,
        socketMode: state.socketMode,
      };
      tiling.tiles.forEach((tile, idx) => {
        const bv = DuckGeom.buildBaseplateTileVerts(tile, bpOpts);
        const posLabel = buildTilePositionLabel(tile);
        const name =
          tiling.tiles.length === 1
            ? "02-Base-Sheet-Tiles/baseplate-sheet-" + N + "x" + N + ".stl"
            : "02-Base-Sheet-Tiles/tile-" + (idx + 1) + "-r" + (tile.ty + 1) + "c" + (tile.tx + 1) + "-" + posLabel + ".stl";
        entries.push({ name, data: DuckGeom.vertsToBinarySTL(bv, name) });
      });
      if (tiling.tiles.length > 1) {
        entries.push({
          name: "02-Base-Sheet-Tiles/TILE-ASSEMBLY-MAP.txt",
          data: buildTileAssemblyTxt(tiling),
        });
      }

      // 03-Ducks-By-Color
      state.usedSpools.forEach((u) => {
        const codePad = String(u.code).padStart(2, "0");
        for (let p = 0; p < u.plates; p++) {
          const remaining = u.printCount - p * u.maxPerPlate;
          const batchCount = Math.min(u.maxPerPlate, remaining);
          const { verts } = DuckGeom.buildDuckPlateVerts(batchCount, state.pitchMm, state.printer);
          const name =
            "03-Ducks-By-Color/" + codePad + "-" + slugify(u.spool.name) +
            "-plate-" + (p + 1) + "-of-" + u.plates + "-" + batchCount + "ducks.stl";
          entries.push({ name, data: DuckGeom.vertsToBinarySTL(verts, name) });
        }
      });

      // 04-Assembly-Guide (PDF + PNG + README)
      if (window.jspdf && window.jspdf.jsPDF) {
        const pdfDoc = buildGuidePdfDoc();
        if (pdfDoc) {
          entries.push({
            name: "04-Assembly-Guide/duck-frame-assembly-guide-" + N + "x" + N + ".pdf",
            data: new Uint8Array(pdfDoc.output("arraybuffer")),
          });
        }
      }
      entries.push({
        name: "04-Assembly-Guide/duck-frame-assembly-guide-" + N + "x" + N + ".png",
        data: buildGuidePngBytes(),
      });
      entries.push({
        name: "04-Assembly-Guide/README-bambu-" + state.printer + ".txt",
        data: buildBambuReadmeTxt(),
      });

      const zip = DuckGeom.buildZipBlob(entries);
      const zipName = "duckframe-" + buildDesignSlug() + "-" + state.printer + "-" + N + "x" + N + "-" + buildFileStamp() + ".zip";
      triggerBlobDownload(zip, zipName);
      showToast("Downloaded " + zipName + " (" + entries.length + " files in 4 folders)");
    }, 30);
  }

  function downloadGuidePNG() {
    const out = document.createElement("canvas");
    out.width = 1400;
    out.height = 1620;
    drawGuideToCanvas(out, true);
    const a = document.createElement("a");
    a.download = "duckframe-" + buildDesignSlug() + "-guide-" + state.gridSize + "x" + state.gridSize + "-" + buildFileStamp() + ".png";
    a.href = out.toDataURL("image/png");
    a.click();
    showToast("Downloaded assembly guide PNG");
  }

  function buildGuidePdfDoc() {
    if (!window.jspdf || !window.jspdf.jsPDF) return null;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
    const N = state.gridSize;
    const W = 210, M = 14;

    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 210, 297, "F");

    doc.setTextColor(12, 12, 16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(17);
    doc.text("DUCK FRAME — ASSEMBLY PLACEMENT GUIDE", M, 18);

    doc.setFont("courier", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(90, 96, 108);
    doc.text(
      N + "x" + N + " (" + (N * N) + " DUCKS)  |  " + state.usedSpools.length + " COLORS  |  PITCH " + state.pitchMm.toFixed(1) + "mm  |  BAMBU A1 MINI",
      M,
      24
    );

    const gridMm = 166;
    const gx0 = (W - gridMm) * 0.5 + 3;
    const gy0 = 34;
    const cell = gridMm / N;

    // Backing sheet border
    doc.setDrawColor(210, 214, 222);
    doc.setFillColor(246, 247, 250);
    doc.roundedRect(gx0 - 2, gy0 - 2, gridMm + 4, gridMm + 4, 2, 2, "FD");

    // Column & row coordinates
    doc.setFont("courier", "bold");
    doc.setFontSize(N >= 20 ? 5.5 : 7);
    doc.setTextColor(100, 106, 118);
    for (let c = 0; c < N; c++) {
      doc.text(colLabel(c), gx0 + (c + 0.5) * cell, gy0 - 4, { align: "center" });
    }
    for (let r = 0; r < N; r++) {
      doc.text(String(r + 1), gx0 - 5, gy0 + (r + 0.5) * cell + 1, { align: "center" });
    }

    const codeMap = new Map();
    const rgbMap = new Map();
    state.usedSpools.forEach((u) => {
      codeMap.set(u.spool.id, u.code);
      rgbMap.set(u.spool.id, hexToRgb(u.spool.hex));
    });

    const rad = cell * 0.41;
    doc.setFont("courier", "bold");
    doc.setFontSize(Math.max(4.5, cell * 1.15));

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const id = state.grid[r * N + c];
        const rgb = rgbMap.get(id) || [116, 182, 222];
        const code = codeMap.get(id) || 1;
        const cx = gx0 + (c + 0.5) * cell;
        const cy = gy0 + (r + 0.5) * cell;

        doc.setFillColor(rgb[0], rgb[1], rgb[2]);
        doc.setDrawColor(160, 166, 178);
        doc.setLineWidth(0.15);
        doc.circle(cx, cy, rad, "FD");

        const luma = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
        if (luma > 145) doc.setTextColor(15, 15, 20);
        else doc.setTextColor(255, 255, 255);
        doc.text(String(code), cx, cy + cell * 0.13, { align: "center" });
      }
    }

    // Legend & Filament Checklist
    let ly = gy0 + gridMm + 11;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(18, 18, 22);
    doc.text("FILAMENT CHECKLIST & A1 MINI PLATES", M, ly);
    ly += 5;

    const cols = 2;
    const colW = (W - M * 2) / cols;
    state.usedSpools.forEach((u, i) => {
      const lc = i % cols;
      const lr = Math.floor(i / cols);
      const lx = M + lc * colW;
      const y = ly + lr * 9.5;
      const rgb = hexToRgb(u.spool.hex);

      doc.setFillColor(rgb[0], rgb[1], rgb[2]);
      doc.setDrawColor(180, 184, 192);
      doc.roundedRect(lx, y, 6.2, 6.2, 1.4, 1.4, "FD");

      const luma = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
      doc.setFont("courier", "bold");
      doc.setFontSize(7);
      doc.setTextColor(luma > 145 ? 15 : 255, luma > 145 ? 15 : 255, luma > 145 ? 20 : 255);
      doc.text(String(u.code), lx + 3.1, y + 4.3, { align: "center" });

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(20, 20, 26);
      doc.text(u.spool.name, lx + 8.5, y + 3.1);

      doc.setFont("courier", "normal");
      doc.setFontSize(7);
      doc.setTextColor(100, 106, 118);
      doc.text(
        u.rawCount + " ducks (" + u.printCount + " w/ spares) | " + u.plates + " plate" + (u.plates > 1 ? "s" : "") + " | ~" + u.grams + "g",
        lx + 8.5,
        y + 6.1
      );
    });

    doc.setFont("courier", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(130, 136, 148);
    doc.text("Glue each duck with beak pointing UP into its matching round socket.  |  t0ry003.me/linktree/duckframe", M, 289);

    // Page 2: Interlocking Base Sheet Tile Assembly Map (when multi-tile)
    const tiling = DuckGeom.computeBaseplateTiling(N, N, state.pitchMm, state.printer);
    if (tiling.tiles.length > 1) {
      doc.addPage();
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, 210, 297, "F");

      doc.setTextColor(12, 12, 16);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.text("BASE SHEET TILE ASSEMBLY MAP", M, 20);

      doc.setFont("courier", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(90, 96, 108);
      doc.text(
        tiling.tilesX + " x " + tiling.tilesY + " INTERLOCKING DOVETAIL TILES  |  TOTAL " +
        Math.round(tiling.totalW) + " x " + Math.round(tiling.totalH) + " mm",
        M,
        26
      );

      const mapBox = 148;
      const mx0 = (W - mapBox) * 0.5;
      const my0 = 40;
      const tw = mapBox / tiling.tilesX;
      const th = mapBox / tiling.tilesY;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(30, 32, 40);
      doc.text("TOP OF PICTURE (BEAKS POINT UP)", W * 0.5, my0 - 4, { align: "center" });

      for (let ty = tiling.tilesY - 1; ty >= 0; ty--) {
        for (let tx = 0; tx < tiling.tilesX; tx++) {
          const idx = ty * tiling.tilesX + tx;
          const tile = tiling.tiles[idx];
          const px = mx0 + tx * tw;
          const py = my0 + (tiling.tilesY - 1 - ty) * th;

          doc.setFillColor(242, 244, 248);
          doc.setDrawColor(40, 44, 56);
          doc.setLineWidth(0.5);
          doc.rect(px + 1, py + 1, tw - 2, th - 2, "FD");

          doc.setFont("helvetica", "bold");
          doc.setFontSize(12);
          doc.setTextColor(15, 16, 22);
          doc.text("Tile " + (idx + 1), px + tw * 0.5, py + th * 0.44, { align: "center" });

          doc.setFont("courier", "bold");
          doc.setFontSize(9);
          doc.setTextColor(80, 86, 98);
          doc.text("r" + (ty + 1) + "c" + (tx + 1) + " (" + buildTilePositionLabel(tile) + ")", px + tw * 0.5, py + th * 0.54, { align: "center" });

          doc.setFont("courier", "normal");
          doc.setFontSize(8);
          doc.text(tile.cols + " x " + tile.rows + " holes", px + tw * 0.5, py + th * 0.63, { align: "center" });
        }
      }

      let ny = my0 + mapBox + 14;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(18, 18, 22);
      doc.text("HOW TO ASSEMBLE THE TILES:", M, ny);
      ny += 6;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(55, 60, 70);
      [
        "1. Lay the printed black tiles on a flat table matching the map above.",
        "2. Align the protruding dovetail tabs (right & top seams) with the matching sockets (left & bottom).",
        "3. Press the dovetail joints straight down flat on the table until all seams sit flush.",
        "4. Glue the assembled black sheet onto your white mat / shadowbox backing board.",
        "5. Drop a tiny dot of CA superglue in each hole and seat the ducks following Page 1.",
      ].forEach((line, i) => {
        doc.text(line, M, ny + i * 5.5);
      });
    }

    // 1:1 True-Scale Stencil Underlay Pages (place directly UNDER each 3D-printed through-hole sheet!)
    const dims = DuckGeom.getDuckDimensionsMm(state.pitchMm);
    const holeDia = Math.min(state.pitchMm - 1.1, dims.baseDia + state.clearanceMm);
    const holeR = holeDia * 0.5;
    const pitch = state.pitchMm;

    tiling.tiles.forEach((tile, idx) => {
      const sheetW = tile.cols * pitch + tile.mLeft + tile.mRight;
      const sheetH = tile.rows * pitch + tile.mTop + tile.mBottom;
      // Only add 1:1 underlay if tile fits on A4 (210x297mm) with margins; otherwise auto-chunk by A4-safe cols/rows
      const maxA4W = 188;
      const maxA4H = 248;
      const subCols = sheetW <= maxA4W ? 1 : Math.ceil(tile.cols / Math.floor(maxA4W / pitch));
      const subRows = sheetH <= maxA4H ? 1 : Math.ceil(tile.rows / Math.floor(maxA4H / pitch));

      for (let sy = 0; sy < subRows; sy++) {
        const sr0 = Math.floor((sy * tile.rows) / subRows);
        const sr1 = Math.floor(((sy + 1) * tile.rows) / subRows);
        for (let sx = 0; sx < subCols; sx++) {
          const sc0 = Math.floor((sx * tile.cols) / subCols);
          const sc1 = Math.floor(((sx + 1) * tile.cols) / subCols);

          const mL = sx === 0 ? tile.mLeft : 0;
          const mR = sx === subCols - 1 ? tile.mRight : 0;
          const mB = sy === 0 ? tile.mBottom : 0;
          const mT = sy === subRows - 1 ? tile.mTop : 0;

          const drawCols = sc1 - sc0;
          const drawRows = sr1 - sr0;
          const boxW = drawCols * pitch + mL + mR;
          const boxH = drawRows * pitch + mT + mB;

          doc.addPage();
          doc.setFillColor(255, 255, 255);
          doc.rect(0, 0, 210, 297, "F");

          doc.setTextColor(12, 12, 16);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(12);
          const tileTitle = tiling.tiles.length === 1
            ? "1:1 STENCIL UNDERLAY (SLIDE UNDER BLACK SHEET)"
            : "1:1 STENCIL UNDERLAY — TILE " + (idx + 1) + " (r" + (tile.ty + 1) + "c" + (tile.tx + 1) + " · " + buildTilePositionLabel(tile) + ")";
          doc.text(tileTitle, M, 14);

          doc.setFont("courier", "bold");
          doc.setFontSize(8);
          doc.setTextColor(180, 40, 40);
          doc.text("PRINT AT 100% / ACTUAL SIZE (DO NOT FIT TO PAGE)  |  PITCH = " + pitch.toFixed(1) + " mm  |  HOLE = " + holeDia.toFixed(2) + " mm", M, 19.5);

          // 50mm Calibration Ruler at top right
          const calX = W - M - 50;
          const calY = 12;
          doc.setDrawColor(20, 20, 26);
          doc.setLineWidth(0.4);
          doc.line(calX, calY, calX + 50, calY);
          doc.line(calX, calY - 1.5, calX, calY + 1.5);
          doc.line(calX + 50, calY - 1.5, calX + 50, calY + 1.5);
          doc.setFont("courier", "normal");
          doc.setFontSize(6.5);
          doc.setTextColor(60, 64, 72);
          doc.text("50 mm calibration check", calX + 25, calY + 3.5, { align: "center" });

          // Center 1:1 physical tile footprint on A4 page
          const ox = (W - boxW) * 0.5;
          const oy = 28 + Math.max(0, (254 - boxH) * 0.5);

          // Physical tile outline (matches 3D-printed tile outer edge!)
          doc.setDrawColor(25, 28, 36);
          doc.setLineWidth(0.35);
          doc.setFillColor(250, 251, 253);
          doc.rect(ox, oy, boxW, boxH, "FD");

          // Subtle grid cell lines for visual alignment
          doc.setDrawColor(228, 232, 238);
          doc.setLineWidth(0.15);
          const gx = ox + mL;
          const gy = oy + mT;
          for (let c = 0; c <= drawCols; c++) {
            doc.line(gx + c * pitch, gy, gx + c * pitch, gy + drawRows * pitch);
          }
          for (let r = 0; r <= drawRows; r++) {
            doc.line(gx, gy + r * pitch, gx + drawCols * pitch, gy + r * pitch);
          }

          // Draw exact 1:1 colored circles + code numbers centered in each through-hole
          doc.setFont("courier", "bold");
          doc.setFontSize(Math.max(5.5, holeDia * 1.35));
          for (let dr = 0; dr < drawRows; dr++) {
            // Top-down row index in state.grid: bottom-up row is (tile.r0 + sr1 - 1 - dr)
            const bottomUpR = tile.r0 + sr1 - 1 - dr;
            const gridY = N - 1 - bottomUpR;
            for (let dc = 0; dc < drawCols; dc++) {
              const gridX = tile.c0 + sc0 + dc;
              const id = state.grid[gridY * N + gridX];
              const rgb = rgbMap.get(id) || [116, 182, 222];
              const code = codeMap.get(id) || 1;
              const cx = gx + (dc + 0.5) * pitch;
              const cy = gy + (dr + 0.5) * pitch;

              doc.setFillColor(rgb[0], rgb[1], rgb[2]);
              doc.setDrawColor(120, 126, 138);
              doc.setLineWidth(0.15);
              doc.circle(cx, cy, holeR, "FD");

              const luma = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
              doc.setTextColor(luma > 145 ? 15 : 255, luma > 145 ? 15 : 255, luma > 145 ? 20 : 255);
              doc.text(String(code), cx, cy + holeR * 0.34, { align: "center" });
            }
          }

          doc.setFont("courier", "normal");
          doc.setFontSize(7.5);
          doc.setTextColor(95, 100, 112);
          doc.text(
            "TOP EDGE UP  |  " + boxW.toFixed(1) + " x " + boxH.toFixed(1) + " mm exact footprint  |  " +
            "Set black sheet directly over this page & look through holes",
            M,
            290
          );
        }
      }
    });

    return doc;
  }

  function downloadGuidePDF() {
    const doc = buildGuidePdfDoc();
    if (!doc) {
      showToast("PDF library not loaded yet");
      return;
    }
    doc.save("duckframe-" + buildDesignSlug() + "-guide-" + state.gridSize + "x" + state.gridSize + "-" + buildFileStamp() + ".pdf");
    showToast("Downloaded A4 Assembly Guide PDF");
  }

  /* ------------------------------------------------------------------------
     9. Toast, Theme Toggle & Event Wiring
     ------------------------------------------------------------------------ */
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    requestAnimationFrame(() => toastEl.classList.add("is-visible"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("is-visible");
      setTimeout(() => { toastEl.hidden = true; }, 220);
    }, 2300);
  }

  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    const next = htmlEl.getAttribute("data-theme") === "dark" ? "light" : "dark";
    htmlEl.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
  });

  // Upload & Drag/Drop
  function handleImageFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      showToast("Please upload a PNG, JPG, or WebP image");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        state.uploadedImage = img;
        state.sourceMode = "image";
        state.designName = (file.name || "photo").replace(/\.[^.]+$/, "");
        document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("is-active"));
        quantizeGrid();
        showToast("Converted photo into " + state.usedSpools.length + " filament colors");
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  const fileInput = document.getElementById("image-file-input");
  const dropzone = document.getElementById("dropzone");
  fileInput?.addEventListener("change", () => {
    if (fileInput.files && fileInput.files[0]) handleImageFile(fileInput.files[0]);
  });
  ["dragenter", "dragover"].forEach((ev) => {
    dropzone?.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
  });
  ["dragleave", "drop"].forEach((ev) => {
    dropzone?.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
    });
  });
  dropzone?.addEventListener("drop", (e) => {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageFile(e.dataTransfer.files[0]);
    }
  });

  // Sample presets (real high-res pixel art & logo assets -> works cleanly at any grid resolution!)
  function loadSamplePreset(key) {
    state.sampleKey = key;
    state.designName = key;
    const url = SAMPLE_ASSETS[key];
    if (url) {
      const img = new Image();
      img.onload = () => {
        if (state.sampleKey !== key) return;
        state.uploadedImage = img;
        state.sourceMode = "image";
        quantizeGrid();
      };
      img.onerror = () => {
        state.sourceMode = "sample";
        quantizeGrid();
      };
      img.src = url;
    } else {
      state.sourceMode = "sample";
      quantizeGrid();
    }
  }

  document.querySelectorAll(".preset-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll(".preset-chip").forEach((c) => c.classList.toggle("is-active", c === chip));
      loadSamplePreset(chip.dataset.sample);
    });
  });

  // Sliders & Controls
  const bindRange = (id, labelId, fmt, onChange) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
      const v = Number(el.value);
      setText(labelId, fmt(v));
      onChange(v);
    });
  };

  bindRange("contrast-slider", "contrast-val", (v) => v.toFixed(2) + "×", (v) => { state.contrast = v; quantizeGrid(); });
  bindRange("dither-slider", "dither-val", (v) => v + "%", (v) => { state.dither = v; quantizeGrid(); });
  bindRange("max-colors-slider", "max-colors-val", (v) => v + " colors", (v) => { state.maxColors = v; quantizeGrid(); });
  bindRange("pitch-slider", "pitch-val", (v) => v.toFixed(1) + " mm", (v) => { state.pitchMm = v; recomputePrintPlan(); });
  bindRange("clearance-slider", "clearance-val", (v) => "+" + v.toFixed(2) + " mm", (v) => { state.clearanceMm = v; recomputePrintPlan(); });
  bindRange("sheet-thick-slider", "sheet-thick-val", (v) => v.toFixed(1) + " mm", (v) => { state.sheetThickMm = v; recomputePrintPlan(); });

  document.getElementById("printer-select")?.addEventListener("change", (e) => {
    state.printer = e.target.value;
    recomputePrintPlan();
  });

  document.getElementById("sampling-mode-select")?.addEventListener("change", (e) => {
    state.samplingMode = e.target.value;
    quantizeGrid();
  });

  document.getElementById("opt-despeckle")?.addEventListener("change", (e) => {
    state.despeckle = e.target.checked;
    quantizeGrid();
  });

  document.getElementById("opt-symmetry")?.addEventListener("change", (e) => {
    state.symmetry = e.target.checked;
    quantizeGrid();
  });

  document.getElementById("socket-mode-select")?.addEventListener("change", (e) => {
    state.socketMode = e.target.value;
    recomputePrintPlan();
  });

  document.getElementById("opt-spares")?.addEventListener("change", (e) => {
    state.includeSpares = e.target.checked;
    recomputePrintPlan();
  });

  document.getElementById("opt-shadowbox")?.addEventListener("change", (e) => {
    state.showShadowbox = e.target.checked;
    updateThreeScene();
  });

  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.gridSize = Number(btn.dataset.grid);
      document.querySelectorAll(".seg-btn").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-checked", active ? "true" : "false");
      });
      quantizeGrid();
      setCameraPreset("angle");
    });
  });

  document.getElementById("reset-palette-btn")?.addEventListener("click", () => {
    spools = DEFAULT_SPOOLS.map((s) => ({ ...s }));
    quantizeGrid();
    showToast("Reset to starter PLA palette");
  });

  document.getElementById("custom-spool-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const colorEl = document.getElementById("custom-spool-color");
    const nameEl = document.getElementById("custom-spool-name");
    const hex = colorEl.value || "#a855f7";
    const name = (nameEl.value || "").trim() || "Custom " + hex.toUpperCase();
    const id = "custom-" + Date.now().toString(36);
    spools.push({ id, name, hex, enabled: true });
    state.paintSpoolId = id;
    nameEl.value = "";
    quantizeGrid();
    showToast("Added spool: " + name);
  });

  // View Tabs (3D Preview vs 2D Placement Guide & Paint)
  document.querySelectorAll(".view-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      state.viewMode = tab.dataset.view;
      document.querySelectorAll(".view-tab").forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      });
      const is3d = state.viewMode === "3d";
      threeMount.hidden = !is3d;
      document.getElementById("guide-mount").hidden = is3d;
      document.getElementById("cam-pills").hidden = !is3d;
      document.getElementById("paint-bar").hidden = is3d;
      document.getElementById("stage-hint").textContent = is3d
        ? "Drag to orbit · Scroll to zoom"
        : "Click or drag on cells to paint individual ducks · Pick color in left palette";
      renderSpoolGrid();
      if (!is3d) renderGuideCanvas();
    });
  });

  document.querySelectorAll(".cam-btn").forEach((btn) => {
    btn.addEventListener("click", () => setCameraPreset(btn.dataset.cam));
  });

  // Export Buttons
  document.getElementById("download-single-duck-btn")?.addEventListener("click", downloadSingleDuckSTL);
  document.getElementById("download-baseplate-btn")?.addEventListener("click", downloadBaseplateSTLs);
  document.getElementById("download-zip-btn")?.addEventListener("click", downloadFullZipPack);
  document.getElementById("export-zip-header")?.addEventListener("click", downloadFullZipPack);
  document.getElementById("download-guide-pdf-btn")?.addEventListener("click", downloadGuidePDF);
  document.getElementById("export-guide-header")?.addEventListener("click", downloadGuidePDF);
  document.getElementById("download-guide-png-btn")?.addEventListener("click", downloadGuidePNG);

  /* Bootstrap */
  initThree();
  loadSamplePreset("mario");
  setCameraPreset("angle");
})();
