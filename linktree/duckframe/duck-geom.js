"use strict";

/* ==========================================================================
   Duck Frame Studio — Watertight Manifold CAD Geometry, Binary STL & ZIP
   Engineered for Bambu Lab A1 mini (180 × 180 × 180 mm) & Bambu Studio
   ========================================================================== */
(function () {
  /* ------------------------------------------------------------------------
     1. Smooth-Min SDF Mini Duck (Support-Free, Flat Circular Glue Base)
     Unit coordinates (scaled by pitchMm):
       - Z = 0 is the flat build plate bottom
       - X = width (-0.45..+0.45), Y = length (-0.52..+0.54, +Y = beak/front)
       - Z = height (0..~1.24)
       - Circular base diameter ≈ 0.66 * pitchMm (e.g. 6.6 mm at 10 mm pitch)
     ------------------------------------------------------------------------ */
  function smin(a, b, k) {
    const h = Math.max(k - Math.abs(a - b), 0.0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  }

  function sdSphere(px, py, pz, cx, cy, cz, r) {
    const dx = px - cx;
    const dy = py - cy;
    const dz = pz - cz;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
  }

  function sdEllipsoid(px, py, pz, cx, cy, cz, rx, ry, rz) {
    const dx = (px - cx) / rx;
    const dy = (py - cy) / ry;
    const dz = (pz - cz) / rz;
    const k0 = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (k0 < 1e-6) return -Math.min(rx, ry, rz);
    const gx = dx / rx;
    const gy = dy / ry;
    const gz = dz / rz;
    const k1 = Math.sqrt(gx * gx + gy * gy + gz * gz);
    return (k0 * (k0 - 1.0)) / k1;
  }

  function sdCapsule(px, py, pz, ax, ay, az, bx, by, bz, r) {
    const pax = px - ax, pay = py - ay, paz = pz - az;
    const bax = bx - ax, bay = by - ay, baz = bz - az;
    const ba2 = bax * bax + bay * bay + baz * baz;
    const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / ba2));
    const dx = pax - bax * h;
    const dy = pay - bay * h;
    const dz = paz - baz * h;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
  }

  function sdCylinderZ(px, py, pz, cx, cy, z0, z1, r) {
    const dxy = Math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy)) - r;
    const mid = (z0 + z1) * 0.5;
    const half = (z1 - z0) * 0.5;
    const dz = Math.abs(pz - mid) - half;
    const ox = Math.max(dxy, 0);
    const oz = Math.max(dz, 0);
    return Math.min(Math.max(dxy, dz), 0) + Math.sqrt(ox * ox + oz * oz);
  }

  function duckUnitSDF(x, y, z) {
    // 1. Flat circular pedestal base (sits inside round socket hole on sheet!)
    // Clean elephant's-foot chamfer at the bottom so it drops into pockets effortlessly
    const baseR = 0.34 - Math.max(0, 0.05 - z) * 0.45;
    const dBase = sdCylinderZ(x, y, z, 0, -0.02, -0.04, 0.22, baseR);

    // 2. Plump chubby duck body
    const dBody = sdEllipsoid(x, y, z, 0, -0.03, 0.41, 0.40, 0.43, 0.33);

    // 3. Cute upturned tail peak at the rear (-Y), 45+ deg overhang-safe
    const dTail = sdCapsule(x, y, z, 0, -0.24, 0.42, 0, -0.43, 0.62, 0.135);

    // 4. Subtle sculpted side wings (symmetrical +-X)
    const dWing = sdEllipsoid(Math.abs(x), y, z, 0.30, -0.06, 0.42, 0.125, 0.23, 0.165);

    // 5. Rounded head seamlessly blended over front-top of body
    const dHead = sdSphere(x, y, z, 0, 0.14, 0.86, 0.28);

    // 6. Support-free cute beak angled slightly upward (+Z) with generous neck chin blend
    // Ensures >= 50 deg upward slope underneath so 0.4mm nozzle prints with zero drooping
    const dBeakTop = sdCapsule(x, y, z, 0, 0.31, 0.85, 0, 0.47, 0.87, 0.092);
    const dBeakChin = sdCapsule(x, y, z, 0, 0.22, 0.72, 0, 0.44, 0.84, 0.095);
    const dBeak = smin(dBeakTop, dBeakChin, 0.07);

    // Smooth organic blending
    let d = smin(dBase, dBody, 0.10);
    d = smin(d, dTail, 0.14);
    d = smin(d, dWing, 0.08);
    d = smin(d, dHead, 0.15);
    d = smin(d, dBeak, 0.075);

    // Crisp flat build-plate bottom cut at z = 0
    return Math.max(d, -z);
  }

  /* ------------------------------------------------------------------------
     2. Marching Tetrahedra (Guaranteed 100% Watertight Closed Manifold Mesh)
     Each voxel cube splits consistently into 6 tetrahedra sharing diagonal 0->6
     ------------------------------------------------------------------------ */
  const CUBE_OFFSETS = [
    [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0],
    [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1],
  ];

  // Consistent 6-tetrahedra Kuhn triangulation of the unit cube (all positive volume!)
  const TETRAS = [
    [0, 5, 1, 6],
    [0, 1, 2, 6],
    [0, 2, 3, 6],
    [0, 3, 7, 6],
    [0, 7, 4, 6],
    [0, 4, 5, 6],
  ];

  function interpEdge(ax, ay, az, av, bx, by, bz, bv) {
    const denom = bv - av;
    const t = Math.abs(denom) < 1e-9 ? 0.5 : -av / denom;
    const ct = Math.max(0.01, Math.min(0.99, t));
    return [ax + (bx - ax) * ct, ay + (by - ay) * ct, az + (bz - az) * ct];
  }

  function pushOrientedTri(out, a, b, c, refOutPoint) {
    // Orient triangle so normal points toward refOutPoint (where SDF > 0)
    const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    const rx = refOutPoint[0] - a[0];
    const ry = refOutPoint[1] - a[1];
    const rz = refOutPoint[2] - a[2];
    if (nx * rx + ny * ry + nz * rz >= 0) {
      out.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    } else {
      out.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]);
    }
  }

  function extractUnitDuckTriangles(res) {
    const nx = res;
    const ny = Math.round(res * 1.12);
    const nz = Math.round(res * 1.28);

    const x0 = -0.56, x1 = 0.56;
    const y0 = -0.64, y1 = 0.66;
    const z0 = -0.08, z1 = 1.32;

    const dx = (x1 - x0) / nx;
    const dy = (y1 - y0) / ny;
    const dz = (z1 - z0) / nz;

    const sx = nx + 1;
    const sy = ny + 1;
    const sz = nz + 1;
    const field = new Float32Array(sx * sy * sz);

    const idx = (ix, iy, iz) => (iz * sy + iy) * sx + ix;

    for (let iz = 0; iz < sz; iz++) {
      const z = z0 + iz * dz;
      for (let iy = 0; iy < sy; iy++) {
        const y = y0 + iy * dy;
        for (let ix = 0; ix < sx; ix++) {
          const x = x0 + ix * dx;
          let v = duckUnitSDF(x, y, z);
          // Avoid exact 0 degeneracy so topology is 100% strictly manifold
          if (Math.abs(v) < 1e-6) v = 1e-6;
          field[idx(ix, iy, iz)] = v;
        }
      }
    }

    const verts = [];
    const cv = new Float32Array(8);
    const cp = new Array(8);

    for (let iz = 0; iz < nz; iz++) {
      for (let iy = 0; iy < ny; iy++) {
        for (let ix = 0; ix < nx; ix++) {
          let insideCount = 0;
          for (let c = 0; c < 8; c++) {
            const o = CUBE_OFFSETS[c];
            const gx = ix + o[0];
            const gy = iy + o[1];
            const gz = iz + o[2];
            const val = field[idx(gx, gy, gz)];
            cv[c] = val;
            if (val < 0) insideCount++;
          }
          if (insideCount === 0 || insideCount === 8) continue;

          for (let c = 0; c < 8; c++) {
            const o = CUBE_OFFSETS[c];
            cp[c] = [x0 + (ix + o[0]) * dx, y0 + (iy + o[1]) * dy, z0 + (iz + o[2]) * dz];
          }

          for (let t = 0; t < 6; t++) {
            const tet = TETRAS[t];
            const ins = [];
            const outs = [];
            for (let k = 0; k < 4; k++) {
              const ci = tet[k];
              if (cv[ci] < 0) ins.push(ci);
              else outs.push(ci);
            }
            if (ins.length === 0 || ins.length === 4) continue;

            if (ins.length === 1) {
              const i0 = ins[0];
              const o0 = outs[0], o1 = outs[1], o2 = outs[2];
              const p0 = interpEdge(...cp[i0], cv[i0], ...cp[o0], cv[o0]);
              const p1 = interpEdge(...cp[i0], cv[i0], ...cp[o1], cv[o1]);
              const p2 = interpEdge(...cp[i0], cv[i0], ...cp[o2], cv[o2]);
              pushOrientedTri(verts, p0, p1, p2, cp[o0]);
            } else if (ins.length === 3) {
              const o0 = outs[0];
              const i0 = ins[0], i1 = ins[1], i2 = ins[2];
              const p0 = interpEdge(...cp[i0], cv[i0], ...cp[o0], cv[o0]);
              const p1 = interpEdge(...cp[i1], cv[i1], ...cp[o0], cv[o0]);
              const p2 = interpEdge(...cp[i2], cv[i2], ...cp[o0], cv[o0]);
              pushOrientedTri(verts, p0, p1, p2, cp[o0]);
            } else {
              // 2 inside, 2 outside -> 2 triangles (quad)
              const i0 = ins[0], i1 = ins[1];
              const o0 = outs[0], o1 = outs[1];
              const p00 = interpEdge(...cp[i0], cv[i0], ...cp[o0], cv[o0]);
              const p01 = interpEdge(...cp[i0], cv[i0], ...cp[o1], cv[o1]);
              const p10 = interpEdge(...cp[i1], cv[i1], ...cp[o0], cv[o0]);
              const p11 = interpEdge(...cp[i1], cv[i1], ...cp[o1], cv[o1]);
              pushOrientedTri(verts, p00, p01, p11, cp[o0]);
              pushOrientedTri(verts, p00, p11, p10, cp[o0]);
            }
          }
        }
      }
    }

    // Compute exact bounds & shift minimum Z cleanly to 0 (zero triangle collapse!)
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < verts.length; i += 3) {
      if (verts[i] < minX) minX = verts[i];
      if (verts[i] > maxX) maxX = verts[i];
      if (verts[i + 1] < minY) minY = verts[i + 1];
      if (verts[i + 1] > maxY) maxY = verts[i + 1];
      if (verts[i + 2] < minZ) minZ = verts[i + 2];
      if (verts[i + 2] > maxZ) maxZ = verts[i + 2];
    }
    for (let i = 0; i < verts.length; i += 3) {
      verts[i + 2] -= minZ;
    }

    return {
      verts: new Float32Array(verts),
      bounds: {
        w: maxX - minX,
        l: maxY - minY,
        h: maxZ - minZ,
        baseDia: 0.68, // unit circular base diameter
      },
    };
  }

  const unitDuckCache = Object.create(null);

  function getUnitDuck(quality) {
    // "preview" (15): ultra-fast 60fps Three.js instancing
    // "plate"   (13): crisp manifold ducks for multi-duck A1 mini plates (~3.7k tris/duck, fast Bambu Studio load)
    // "single"  (24): extra-smooth manifold single duck (~12.5k tris)
    const key = quality === "single" ? "single" : quality === "plate" ? "plate" : "preview";
    const res = key === "single" ? 24 : key === "plate" ? 13 : 15;
    if (!unitDuckCache[key]) unitDuckCache[key] = extractUnitDuckTriangles(res);
    return unitDuckCache[key];
  }

  function getDuckDimensionsMm(pitchMm) {
    const unit = getUnitDuck("preview");
    return {
      w: unit.bounds.w * pitchMm,
      l: unit.bounds.l * pitchMm,
      h: unit.bounds.h * pitchMm,
      baseDia: unit.bounds.baseDia * pitchMm,
    };
  }

  /* Build scaled single duck Float32Array of triangle vertices (mm) */
  function buildScaledDuckVerts(pitchMm, quality) {
    const q = quality === true ? "single" : quality || "preview";
    const unit = getUnitDuck(q);
    const src = unit.verts;
    const out = new Float32Array(src.length);
    for (let i = 0; i < src.length; i++) {
      out[i] = src[i] * pitchMm;
    }
    return out;
  }

  /* ------------------------------------------------------------------------
     3. Bambu Lab Printer Profiles & Single-Color Plate Auto-Packer
     ------------------------------------------------------------------------ */
  const BAMBU_PRINTERS = {
    a1mini: { name: "Bambu Lab A1 mini", bedW: 180, bedH: 180, safeW: 166, safeH: 166, maxTileMm: 172 },
    a1:     { name: "Bambu Lab A1",      bedW: 256, bedH: 256, safeW: 240, safeH: 240, maxTileMm: 246 },
    p1s:    { name: "Bambu Lab P1P / P1S", bedW: 256, bedH: 256, safeW: 240, safeH: 240, maxTileMm: 246 },
    x1c:    { name: "Bambu Lab X1C / X1E", bedW: 256, bedH: 256, safeW: 240, safeH: 240, maxTileMm: 246 },
    h2d:    { name: "Bambu Lab H2D",     bedW: 350, bedH: 320, safeW: 334, safeH: 304, maxTileMm: 314 },
  };

  function getPrinterProfile(printerKey) {
    return BAMBU_PRINTERS[printerKey] || BAMBU_PRINTERS.a1mini;
  }

  function computePlatePacking(pitchMm, printerKey) {
    const p = getPrinterProfile(printerKey);
    const dims = getDuckDimensionsMm(pitchMm);
    const gapMm = 2.0; // Comfortable nozzle clearance for smooth retraction/no stringing
    const stepX = dims.w + gapMm;
    const stepY = dims.l + gapMm;
    const maxCols = Math.max(1, Math.floor((p.safeW + gapMm) / stepX));
    const maxRows = Math.max(1, Math.floor((p.safeH + gapMm) / stepY));
    return {
      printer: p,
      maxCols,
      maxRows,
      maxPerPlate: maxCols * maxRows,
      stepX,
      stepY,
      dims,
    };
  }

  function buildDuckPlateVerts(count, pitchMm, printerKey) {
    const pack = computePlatePacking(pitchMm, printerKey);
    const single = buildScaledDuckVerts(pitchMm, "plate");
    const cols = Math.min(pack.maxCols, Math.ceil(Math.sqrt(count)));
    const rows = Math.ceil(count / cols);
    const totalW = (cols - 1) * pack.stepX;
    const totalH = (rows - 1) * pack.stepY;

    const out = new Float32Array(single.length * count);
    let offset = 0;
    for (let n = 0; n < count; n++) {
      const c = n % cols;
      const r = Math.floor(n / cols);
      const tx = c * pack.stepX - totalW * 0.5;
      const ty = r * pack.stepY - totalH * 0.5;
      for (let i = 0; i < single.length; i += 3) {
        out[offset++] = single[i] + tx;
        out[offset++] = single[i + 1] + ty;
        out[offset++] = single[i + 2];
      }
    }
    return { verts: out, cols, rows };
  }

  /* ------------------------------------------------------------------------
     4. Analytical Watertight Thin Socket Sheet Baseplate STL
     - Supports Recessed Glue Pockets (solid 0.8mm floor + round glue sockets)
       OR Through-Hole Stencil Sheet!
     - Auto-splits into A1-mini-safe tiles (≤ 172 mm) when mosaic > 172 mm!
     ------------------------------------------------------------------------ */
  function addQuad(out, p0, p1, p2, p3) {
    // Counter-clockwise (p0, p1, p2) + (p0, p2, p3)
    out.push(
      p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2],
      p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]
    );
  }

  function addTri(out, p0, p1, p2) {
    out.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
  }

  function computeBaseplateTiling(gridCols, gridRows, pitchMm, printerKey) {
    const p = getPrinterProfile(printerKey);
    const margin = 3.0;
    const totalW = gridCols * pitchMm + margin * 2;
    const totalH = gridRows * pitchMm + margin * 2;
    const maxTileMm = p.maxTileMm;

    const maxCellsPerAxis = Math.max(1, Math.floor((maxTileMm - margin * 2) / pitchMm));
    const tilesX = totalW <= maxTileMm ? 1 : Math.ceil(gridCols / maxCellsPerAxis);
    const tilesY = totalH <= maxTileMm ? 1 : Math.ceil(gridRows / maxCellsPerAxis);

    const tiles = [];
    for (let ty = 0; ty < tilesY; ty++) {
      const r0 = Math.floor((ty * gridRows) / tilesY);
      const r1 = Math.floor(((ty + 1) * gridRows) / tilesY);
      for (let tx = 0; tx < tilesX; tx++) {
        const c0 = Math.floor((tx * gridCols) / tilesX);
        const c1 = Math.floor(((tx + 1) * gridCols) / tilesX);
        tiles.push({
          tx,
          ty,
          tilesX,
          tilesY,
          cols: c1 - c0,
          rows: r1 - r0,
          mLeft: tx === 0 ? margin : 0,
          mRight: tx === tilesX - 1 ? margin : 0,
          mBottom: ty === 0 ? margin : 0,
          mTop: ty === tilesY - 1 ? margin : 0,
        });
      }
    }
    return { totalW, totalH, tilesX, tilesY, tiles };
  }

  function buildBaseplateTileVerts(tile, opts) {
    const pitch = opts.pitchMm;
    const half = pitch * 0.5;
    const totalH = opts.sheetThickMm;
    const isThrough = opts.socketMode === "through";
    const floorH = isThrough ? 0 : Math.min(0.8, totalH * 0.45);
    const baseDia = getDuckDimensionsMm(pitch).baseDia;
    const holeR = Math.min(half - 0.55, (baseDia + opts.clearanceMm) * 0.5);

    // 28 segments (divisible by 4 -> exact square corners hit cleanly!)
    const SEG = 28;
    const verts = [];

    const xMin = -tile.mLeft;
    const xMax = tile.cols * pitch + tile.mRight;
    const yMin = -tile.mBottom;
    const yMax = tile.rows * pitch + tile.mTop;
    const offX = (xMin + xMax) * 0.5;
    const offY = (yMin + yMax) * 0.5;

    const pt = (x, y, z) => [x - offX, y - offY, z];

    // Precompute unit square perimeter & unit circle points for SEG angles starting at 45°
    // Starting at -3*PI/4 hits all 4 square corners cleanly at indices 0, SEG/4, SEG/2, 3*SEG/4
    const sqPts = [];
    const ciPts = [];
    for (let s = 0; s < SEG; s++) {
      const a = -Math.PI * 0.75 + (s / SEG) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const scale = half / Math.max(Math.abs(ca), Math.abs(sa));
      sqPts.push([ca * scale, sa * scale]);
      ciPts.push([ca * holeR, sa * holeR]);
    }

    // 1. Build every cell (annular top, hole cylinder wall, pocket floor OR bottom annulus)
    for (let r = 0; r < tile.rows; r++) {
      const cy = r * pitch + half;
      for (let c = 0; c < tile.cols; c++) {
        const cx = c * pitch + half;
        const centerFloor = pt(cx, cy, floorH);
        const centerBot = pt(cx, cy, 0);

        for (let s = 0; s < SEG; s++) {
          const sNext = (s + 1) % SEG;
          const s0 = sqPts[s], s1 = sqPts[sNext];
          const c0 = ciPts[s], c1 = ciPts[sNext];

          const topOut0 = pt(cx + s0[0], cy + s0[1], totalH);
          const topOut1 = pt(cx + s1[0], cy + s1[1], totalH);
          const topIn0 = pt(cx + c0[0], cy + c0[1], totalH);
          const topIn1 = pt(cx + c1[0], cy + c1[1], totalH);

          // Top annular deck (+Z normal)
          addQuad(verts, topIn0, topOut0, topOut1, topIn1);

          // Inner circular socket wall (faces toward center of hole!)
          const lowIn0 = pt(cx + c0[0], cy + c0[1], floorH);
          const lowIn1 = pt(cx + c1[0], cy + c1[1], floorH);
          addQuad(verts, topIn0, topIn1, lowIn1, lowIn0);

          if (isThrough) {
            // Bottom annular deck (-Z normal)
            const botOut0 = pt(cx + s0[0], cy + s0[1], 0);
            const botOut1 = pt(cx + s1[0], cy + s1[1], 0);
            addQuad(verts, lowIn0, lowIn1, botOut1, botOut0);
          } else {
            // Recessed glue pocket circular floor (+Z normal)
            addTri(verts, centerFloor, lowIn0, lowIn1);

            // Solid bottom cell face (-Z normal) matching outer perimeter vertices exactly!
            const botOut0 = pt(cx + s0[0], cy + s0[1], 0);
            const botOut1 = pt(cx + s1[0], cy + s1[1], 0);
            addTri(verts, centerBot, botOut1, botOut0);
          }
        }
      }
    }

    // 2. Solid border strips around the tile (stitched cleanly to the cell perimeter vertices!)
    const segSide = SEG / 4; // 7 segments per cell side
    function addBorderStripX(yInner, yOuter, isTopEdge) {
      if (Math.abs(yOuter - yInner) < 1e-6) return;
      for (let c = 0; c < tile.cols; c++) {
        const cx = c * pitch + half;
        // Walk segments along this horizontal edge in increasing X
        for (let k = 0; k < segSide; k++) {
          const t0 = -half + (k / segSide) * pitch;
          const t1 = -half + ((k + 1) / segSide) * pitch;
          // Match exact cell boundary vertex coordinates from sqPts
          const ax = cx + (k === 0 ? -half : k === segSide ? half : sqPts[k][0] * (isTopEdge ? -1 : 1));
          const bx = cx + (k + 1 === segSide ? half : sqPts[k + 1][0] * (isTopEdge ? -1 : 1));
          const xA = isTopEdge ? Math.min(ax, bx) : ax;
          const xB = isTopEdge ? Math.max(ax, bx) : bx;
          // Use exact monotonic boundary X from bottom edge indices 0..segSide
          const ex0 = cx + sqPts[k][0];
          const ex1 = cx + sqPts[k + 1][0];
          const pIn0T = pt(ex0, yInner, totalH);
          const pIn1T = pt(ex1, yInner, totalH);
          const pOut0T = pt(ex0, yOuter, totalH);
          const pOut1T = pt(ex1, yOuter, totalH);
          const pIn0B = pt(ex0, yInner, 0);
          const pIn1B = pt(ex1, yInner, 0);
          const pOut0B = pt(ex0, yOuter, 0);
          const pOut1B = pt(ex1, yOuter, 0);

          if (isTopEdge) {
            addQuad(verts, pIn0T, pIn1T, pOut1T, pOut0T); // +Z
            addQuad(verts, pIn0B, pOut0B, pOut1B, pIn1B); // -Z
            addQuad(verts, pOut0B, pOut0T, pOut1T, pOut1B); // +Y outer wall
          } else {
            addQuad(verts, pOut0T, pOut1T, pIn1T, pIn0T); // +Z
            addQuad(verts, pOut0B, pIn0B, pIn1B, pOut1B); // -Z
            addQuad(verts, pOut0B, pOut1B, pOut1T, pOut0T); // -Y outer wall
          }
          void t0; void t1; void xA; void xB;
        }
      }
    }

    function addBorderStripY(xInner, xOuter, isRightEdge) {
      if (Math.abs(xOuter - xInner) < 1e-6) return;
      for (let r = 0; r < tile.rows; r++) {
        const cy = r * pitch + half;
        for (let k = 0; k < segSide; k++) {
          // Use exact monotonic boundary Y from right edge indices segSide..2*segSide
          const ey0 = cy + sqPts[segSide + k][1];
          const ey1 = cy + sqPts[segSide + k + 1][1];
          const pIn0T = pt(xInner, ey0, totalH);
          const pIn1T = pt(xInner, ey1, totalH);
          const pOut0T = pt(xOuter, ey0, totalH);
          const pOut1T = pt(xOuter, ey1, totalH);
          const pIn0B = pt(xInner, ey0, 0);
          const pIn1B = pt(xInner, ey1, 0);
          const pOut0B = pt(xOuter, ey0, 0);
          const pOut1B = pt(xOuter, ey1, 0);

          if (isRightEdge) {
            addQuad(verts, pIn0T, pOut0T, pOut1T, pIn1T); // +Z
            addQuad(verts, pIn0B, pIn1B, pOut1B, pOut0B); // -Z
            addQuad(verts, pOut0B, pOut1B, pOut1T, pOut0T); // +X outer wall
          } else {
            addQuad(verts, pOut0T, pIn0T, pIn1T, pOut1T); // +Z
            addQuad(verts, pOut0B, pOut1B, pIn1B, pIn0B); // -Z
            addQuad(verts, pOut0B, pOut0T, pOut1T, pOut1B); // -X outer wall
          }
        }
      }
    }

    function addCornerBlock(xa, xb, ya, yb, wallLeft, wallRight, wallBottom, wallTop) {
      if (Math.abs(xb - xa) < 1e-6 || Math.abs(yb - ya) < 1e-6) return;
      const p00T = pt(xa, ya, totalH), p10T = pt(xb, ya, totalH), p11T = pt(xb, yb, totalH), p01T = pt(xa, yb, totalH);
      const p00B = pt(xa, ya, 0), p10B = pt(xb, ya, 0), p11B = pt(xb, yb, 0), p01B = pt(xa, yb, 0);
      addQuad(verts, p00T, p10T, p11T, p01T); // +Z
      addQuad(verts, p00B, p01B, p11B, p10B); // -Z
      if (wallBottom) addQuad(verts, p00B, p10B, p10T, p00T);
      if (wallTop) addQuad(verts, p01B, p01T, p11T, p11B);
      if (wallLeft) addQuad(verts, p00B, p00T, p01T, p01B);
      if (wallRight) addQuad(verts, p10B, p11B, p11T, p10T);
    }

    // Add outer margins or close raw tile walls if margin is 0 (tiled seam)
    const gridW = tile.cols * pitch;
    const gridH = tile.rows * pitch;

    if (tile.mBottom > 0) addBorderStripX(0, -tile.mBottom, false);
    else {
      for (let c = 0; c < tile.cols; c++) {
        const cx = c * pitch + half;
        for (let k = 0; k < segSide; k++) {
          const ex0 = cx + sqPts[k][0], ex1 = cx + sqPts[k + 1][0];
          addQuad(verts, pt(ex0, 0, 0), pt(ex1, 0, 0), pt(ex1, 0, totalH), pt(ex0, 0, totalH));
        }
      }
    }

    if (tile.mTop > 0) addBorderStripX(gridH, gridH + tile.mTop, true);
    else {
      for (let c = 0; c < tile.cols; c++) {
        const cx = c * pitch + half;
        for (let k = 0; k < segSide; k++) {
          const ex0 = cx + sqPts[k][0], ex1 = cx + sqPts[k + 1][0];
          addQuad(verts, pt(ex0, gridH, 0), pt(ex0, gridH, totalH), pt(ex1, gridH, totalH), pt(ex1, gridH, 0));
        }
      }
    }

    if (tile.mLeft > 0) addBorderStripY(0, -tile.mLeft, false);
    else {
      for (let r = 0; r < tile.rows; r++) {
        const cy = r * pitch + half;
        for (let k = 0; k < segSide; k++) {
          const ey0 = cy + sqPts[segSide + k][1], ey1 = cy + sqPts[segSide + k + 1][1];
          addQuad(verts, pt(0, ey0, 0), pt(0, ey0, totalH), pt(0, ey1, totalH), pt(0, ey1, 0));
        }
      }
    }

    if (tile.mRight > 0) addBorderStripY(gridW, gridW + tile.mRight, true);
    else {
      for (let r = 0; r < tile.rows; r++) {
        const cy = r * pitch + half;
        for (let k = 0; k < segSide; k++) {
          const ey0 = cy + sqPts[segSide + k][1], ey1 = cy + sqPts[segSide + k + 1][1];
          addQuad(verts, pt(gridW, ey0, 0), pt(gridW, ey1, 0), pt(gridW, ey1, totalH), pt(gridW, ey0, totalH));
        }
      }
    }

    // 4 Corner margin squares (when adjacent margins exist)
    addCornerBlock(-tile.mLeft, 0, -tile.mBottom, 0, true, false, true, false);
    addCornerBlock(gridW, gridW + tile.mRight, -tile.mBottom, 0, false, true, true, false);
    addCornerBlock(-tile.mLeft, 0, gridH, gridH + tile.mTop, true, false, false, true);
    addCornerBlock(gridW, gridW + tile.mRight, gridH, gridH + tile.mTop, false, true, false, true);

    return new Float32Array(verts);
  }

  /* ------------------------------------------------------------------------
     5. Binary STL Serializer (Direct Bambu Studio Ready)
     ------------------------------------------------------------------------ */
  function vertsToBinarySTL(verts, headerText) {
    const triCount = Math.floor(verts.length / 9);
    const buf = new ArrayBuffer(84 + triCount * 50);
    const view = new DataView(buf);
    const bytes = new Uint8Array(buf);

    const label = (headerText || "Duck Frame Studio — Bambu A1 mini STL").slice(0, 79);
    for (let i = 0; i < label.length; i++) {
      bytes[i] = label.charCodeAt(i) & 0x7f;
    }

    view.setUint32(80, triCount, true);
    let off = 84;

    for (let t = 0; t < triCount; t++) {
      const i = t * 9;
      const ax = verts[i], ay = verts[i + 1], az = verts[i + 2];
      const bx = verts[i + 3], by = verts[i + 4], bz = verts[i + 5];
      const cx = verts[i + 6], cy = verts[i + 7], cz = verts[i + 8];

      const abx = bx - ax, aby = by - ay, abz = bz - az;
      const acx = cx - ax, acy = cy - ay, acz = cz - az;
      let nx = aby * acz - abz * acy;
      let ny = abz * acx - abx * acz;
      let nz = abx * acy - aby * acx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;

      view.setFloat32(off, nx, true); off += 4;
      view.setFloat32(off, ny, true); off += 4;
      view.setFloat32(off, nz, true); off += 4;

      view.setFloat32(off, ax, true); off += 4;
      view.setFloat32(off, ay, true); off += 4;
      view.setFloat32(off, az, true); off += 4;

      view.setFloat32(off, bx, true); off += 4;
      view.setFloat32(off, by, true); off += 4;
      view.setFloat32(off, bz, true); off += 4;

      view.setFloat32(off, cx, true); off += 4;
      view.setFloat32(off, cy, true); off += 4;
      view.setFloat32(off, cz, true); off += 4;

      view.setUint16(off, 0, true); off += 2;
    }

    return new Uint8Array(buf);
  }

  /* ------------------------------------------------------------------------
     6. Zero-Dependency Standard PKZIP Builder (Store Mode)
     ------------------------------------------------------------------------ */
  const CRC_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    CRC_TABLE[i] = c >>> 0;
  }

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function buildZipBlob(entries) {
    // entries: [{ name: string, data: Uint8Array }]
    const enc = new TextEncoder();
    const localChunks = [];
    const centralChunks = [];
    let offset = 0;

    entries.forEach((entry) => {
      const nameBytes = enc.encode(entry.name);
      const data = entry.data instanceof Uint8Array ? entry.data : enc.encode(String(entry.data));
      const crc = crc32(data);

      const lfh = new ArrayBuffer(30 + nameBytes.length);
      const lv = new DataView(lfh);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0, true);
      lv.setUint16(8, 0, true); // store (uncompressed)
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      new Uint8Array(lfh, 30).set(nameBytes);

      localChunks.push(new Uint8Array(lfh), data);

      const cdh = new ArrayBuffer(46 + nameBytes.length);
      const cv = new DataView(cdh);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      new Uint8Array(cdh, 46).set(nameBytes);

      centralChunks.push(new Uint8Array(cdh));
      offset += 30 + nameBytes.length + data.length;
    });

    let cdSize = 0;
    centralChunks.forEach((c) => { cdSize += c.length; });

    const eocd = new ArrayBuffer(22);
    const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localChunks, ...centralChunks, new Uint8Array(eocd)], {
      type: "application/zip",
    });
  }

  window.DuckGeom = {
    BAMBU_PRINTERS,
    getPrinterProfile,
    getUnitDuck,
    getDuckDimensionsMm,
    buildScaledDuckVerts,
    computePlatePacking,
    buildDuckPlateVerts,
    computeBaseplateTiling,
    buildBaseplateTileVerts,
    vertsToBinarySTL,
    buildZipBlob,
  };
})();
