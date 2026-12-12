"use strict";

/* ==========================================================================
   Duck Frame Studio — Watertight Manifold CAD Geometry, Binary STL & ZIP
   Engineered for Bambu Lab A1 mini (180 × 180 × 180 mm) & Bambu Studio
   ========================================================================== */
(function () {
  /* ------------------------------------------------------------------------
     1. Sleek Analytical CAD Mini Duck (Single Closed Lofted Manifold)
     - ~576 clean triangles (vs 12,500+ voxel triangles!) -> ~28 KB per duck!
     - Zero voxel stair-stepping, zero overhangs > 45°, flat round glue base
     - Coordinates scaled by pitchMm: Z=0 flat base, +Y = beak front
     ------------------------------------------------------------------------ */
  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function gauss(x, mu, sigma) {
    const d = (x - mu) / sigma;
    return Math.exp(-0.5 * d * d);
  }

  function extractAnalyticalDuck(radialSegs, heightRings) {
    const S = radialSegs;
    const R = heightRings;
    const verts = [];

    // Ring profile table: for height u in [0..1]
    // Returns { z, cy, rx, ry, tailPull, beakPull }
    function ringProfile(u) {
      // Base cylinder (0..0.16) -> Body (0.16..0.52) -> Neck (0.52..0.64) -> Head (0.64..1.0)
      const z = u * 1.16;

      // Pedestal base radius (0.31 chamfered bottom -> 0.34 -> 0.32)
      const baseChamfer = 0.31 + 0.03 * smoothstep(0.0, 0.04, u);
      const wBase = 1.0 - smoothstep(0.14, 0.22, u);

      // Plump body (peaks around u = 0.35)
      const wBody = smoothstep(0.12, 0.25, u) * (1.0 - smoothstep(0.46, 0.62, u));
      // Smooth neck transition (around u = 0.58)
      const wNeck = smoothstep(0.46, 0.58, u) * (1.0 - smoothstep(0.58, 0.72, u));
      // Rounded head dome (u = 0.64..1.0)
      const headT = Math.max(0, Math.min(1, (u - 0.62) / 0.38));
      // Circular dome curve sqrt(1 - (2*headT - 1)^2)
      const dome = Math.sqrt(Math.max(0.0001, 1.0 - Math.pow(headT * 1.92 - 0.92, 2)));
      const wHead = smoothstep(0.58, 0.68, u);

      const rx =
        wBase * baseChamfer +
        wBody * (0.39 * Math.sin(Math.PI * smoothstep(0.10, 0.64, u)) + 0.02) +
        wNeck * 0.21 +
        wHead * (0.265 * dome);

      const ry =
        wBase * baseChamfer +
        wBody * (0.42 * Math.sin(Math.PI * smoothstep(0.10, 0.64, u)) + 0.02) +
        wNeck * 0.22 +
        wHead * (0.275 * dome);

      // Center Y shifts forward cleanly from body (-0.03) to head (+0.13)
      const cy = -0.02 + 0.15 * smoothstep(0.38, 0.68, u);

      // Cute upturned tail at rear (-Y) around u = 0.34..0.54
      const tailPull = 0.19 * gauss(u, 0.43, 0.085);

      // Support-free cute beak at front (+Y) around u = 0.72..0.85
      // Slopes upward from u=0.67 so underside angle is >= 50 deg (zero supports!)
      const beakPull = 0.21 * gauss(u, 0.77, 0.048);

      return { z, cy, rx: Math.max(0.02, rx), ry: Math.max(0.02, ry), tailPull, beakPull };
    }

    // Build rings from u > 0 up to u < 1
    const rings = [];
    for (let ir = 0; ir < R; ir++) {
      // Cluster slightly more rings around base chamfer & beak for crisp silhouette
      const u = 0.02 + (ir / (R - 1)) * 0.955;
      const p = ringProfile(u);
      const ring = [];
      for (let is = 0; is < S; is++) {
        const theta = (is / S) * Math.PI * 2;
        const ct = Math.cos(theta);
        const st = Math.sin(theta);

        // +Y is front (st > 0), -Y is rear (st < 0)
        const frontFactor = Math.pow(Math.max(0, st), 3.2);
        const rearFactor = Math.pow(Math.max(0, -st), 2.8);

        const x = ct * p.rx;
        const y = p.cy + st * p.ry + frontFactor * p.beakPull - rearFactor * p.tailPull;
        ring.push([x, y, p.z]);
      }
      rings.push(ring);
    }

    // Bottom cap at z = 0 (outward normal = -Z)
    const botProfile = ringProfile(0);
    const botRing = [];
    for (let is = 0; is < S; is++) {
      const theta = (is / S) * Math.PI * 2;
      botRing.push([Math.cos(theta) * botProfile.rx, botProfile.cy + Math.sin(theta) * botProfile.ry, 0]);
    }
    const botCenter = [0, botProfile.cy, 0];
    for (let is = 0; is < S; is++) {
      const next = (is + 1) % S;
      // Clockwise when viewed from +Z => normal points -Z
      verts.push(
        botCenter[0], botCenter[1], botCenter[2],
        botRing[next][0], botRing[next][1], botRing[next][2],
        botRing[is][0], botRing[is][1], botRing[is][2]
      );
    }

    // Stitch bottom ring (z=0) to first loft ring
    const allRings = [botRing, ...rings];
    for (let r = 0; r < allRings.length - 1; r++) {
      const r0 = allRings[r];
      const r1 = allRings[r + 1];
      for (let is = 0; is < S; is++) {
        const next = (is + 1) % S;
        const a = r0[is], b = r0[next], c = r1[next], d = r1[is];
        // Outward normal
        verts.push(
          a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2],
          a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]
        );
      }
    }

    // Top cap pole (outward normal = +Z)
    const topRing = allRings[allRings.length - 1];
    const topP = ringProfile(1.0);
    const topCenter = [0, topP.cy, 1.16];
    for (let is = 0; is < S; is++) {
      const next = (is + 1) % S;
      verts.push(
        topCenter[0], topCenter[1], topCenter[2],
        topRing[is][0], topRing[is][1], topRing[is][2],
        topRing[next][0], topRing[next][1], topRing[next][2]
      );
    }

    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < verts.length; i += 3) {
      if (verts[i] < minX) minX = verts[i];
      if (verts[i] > maxX) maxX = verts[i];
      if (verts[i + 1] < minY) minY = verts[i + 1];
      if (verts[i + 1] > maxY) maxY = verts[i + 1];
      if (verts[i + 2] > maxZ) maxZ = verts[i + 2];
    }

    return {
      verts: new Float32Array(verts),
      bounds: {
        w: maxX - minX,
        l: maxY - minY,
        h: maxZ,
        baseDia: 0.62,
      },
    };
  }

  const unitDuckCache = Object.create(null);

  function decodeBase64Bytes(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function decodeBundledDuckMesh() {
    const data = window.DUCK_MESH_DATA;
    if (!data) return null;
    const vBytes = decodeBase64Bytes(data.vertsB64);
    const iBytes = decodeBase64Bytes(data.indicesB64);
    const qVerts = new Int16Array(vBytes.buffer);
    const indices = new Uint16Array(iBytes.buffer);

    const indexedPositions = new Float32Array(qVerts.length);
    for (let i = 0; i < qVerts.length; i++) {
      indexedPositions[i] = qVerts[i] * data.scale;
    }

    const triVerts = new Float32Array(indices.length * 3);
    let out = 0;
    for (let i = 0; i < indices.length; i++) {
      const vi = indices[i] * 3;
      triVerts[out++] = indexedPositions[vi];
      triVerts[out++] = indexedPositions[vi + 1];
      triVerts[out++] = indexedPositions[vi + 2];
    }

    return {
      verts: triVerts,
      indexedPositions,
      indices,
      bounds: data.bounds,
    };
  }

  function getUnitDuck(quality) {
    if (window.DUCK_MESH_DATA) {
      if (!unitDuckCache.stl) unitDuckCache.stl = decodeBundledDuckMesh();
      return unitDuckCache.stl;
    }
    const key = quality === "single" ? "single" : quality === "plate" ? "plate" : "preview";
    if (!unitDuckCache[key]) {
      unitDuckCache[key] = key === "single" ? extractAnalyticalDuck(24, 22) : extractAnalyticalDuck(16, 16);
    }
    return unitDuckCache[key];
  }

  function getDuckDimensionsMm(pitchMm) {
    const unit = getUnitDuck("preview");
    return {
      w: unit.bounds.w * pitchMm,
      l: unit.bounds.l * pitchMm,
      h: unit.bounds.h * pitchMm,
      baseDia: unit.bounds.baseDia * pitchMm,
      pegH: (unit.bounds.pegH || 0.11) * pitchMm,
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

  /* Build scaled indexed duck { positions, indices } for smooth WebGL vertex normals */
  function buildScaledDuckIndexed(pitchMm) {
    const unit = getUnitDuck("preview");
    if (!unit.indexedPositions || !unit.indices) return null;
    const src = unit.indexedPositions;
    const positions = new Float32Array(src.length);
    for (let i = 0; i < src.length; i++) {
      positions[i] = src[i] * pitchMm;
    }
    return { positions, indices: unit.indices };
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
          c0,
          c1,
          r0,
          r1,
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

    // Interlocking dovetail joint positions along internal seams (between holes, at j * pitch)
    function jointIndices(count) {
      if (count >= 4) return [Math.round(count * 0.25), Math.round(count * 0.75)];
      if (count >= 2) return [Math.floor(count * 0.5)];
      return [];
    }
    const leftJoints = tile.mLeft === 0 ? new Set(jointIndices(tile.rows)) : new Set();
    const rightJoints = tile.mRight === 0 ? jointIndices(tile.rows) : [];
    const botJoints = tile.mBottom === 0 ? new Set(jointIndices(tile.cols)) : new Set();
    const topJoints = tile.mTop === 0 ? jointIndices(tile.cols) : [];

    const tabDepth = Math.min(2.1, pitch * 0.22);
    const tipHalf = Math.min(1.65, pitch * 0.17);
    const neckHalf = Math.min(1.15, pitch * 0.12);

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

    function cellSqPt(c, r, s) {
      const cx = c * pitch + half;
      const cy = r * pitch + half;
      const si = s % SEG;
      let px = cx + sqPts[si][0];
      let py = cy + sqPts[si][1];

      // Female dovetail cutouts along left seam (x = 0)
      if (c === 0 && leftJoints.size > 0) {
        if (leftJoints.has(r + 1)) {
          const jy = (r + 1) * pitch;
          if (si === 21) return [tabDepth, jy];
          if (si === 22) return [tabDepth, jy - tipHalf];
          if (si === 23) return [0, jy - neckHalf];
        }
        if (leftJoints.has(r)) {
          const jy = r * pitch;
          if (si === 0) return [tabDepth, jy];
          if (si === 27) return [tabDepth, jy + tipHalf];
          if (si === 26) return [0, jy + neckHalf];
        }
      }

      // Female dovetail cutouts along bottom seam (y = 0)
      if (r === 0 && botJoints.size > 0) {
        if (botJoints.has(c + 1)) {
          const jx = (c + 1) * pitch;
          if (si === 7) return [jx, tabDepth];
          if (si === 6) return [jx - tipHalf, tabDepth];
          if (si === 5) return [jx - neckHalf, 0];
        }
        if (botJoints.has(c)) {
          const jx = c * pitch;
          if (si === 0) return [jx, tabDepth];
          if (si === 1) return [jx + tipHalf, tabDepth];
          if (si === 2) return [jx + neckHalf, 0];
        }
      }

      return [px, py];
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
          const sp0 = cellSqPt(c, r, s);
          const sp1 = cellSqPt(c, r, sNext);
          const c0 = ciPts[s], c1 = ciPts[sNext];

          const topOut0 = pt(sp0[0], sp0[1], totalH);
          const topOut1 = pt(sp1[0], sp1[1], totalH);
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
            const botOut0 = pt(sp0[0], sp0[1], 0);
            const botOut1 = pt(sp1[0], sp1[1], 0);
            addQuad(verts, lowIn0, lowIn1, botOut1, botOut0);
          } else {
            // Recessed glue pocket circular floor (+Z normal)
            addTri(verts, centerFloor, lowIn0, lowIn1);

            // Solid bottom cell face (-Z normal) matching outer perimeter vertices exactly!
            const botOut0 = pt(sp0[0], sp0[1], 0);
            const botOut1 = pt(sp1[0], sp1[1], 0);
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
            if (c === 0 && k === 0 && tile.mLeft === 0) addQuad(verts, pIn0B, pIn0T, pOut0T, pOut0B); // -X
            if (c === tile.cols - 1 && k === segSide - 1 && tile.mRight === 0) addQuad(verts, pIn1B, pOut1B, pOut1T, pIn1T); // +X
          } else {
            addQuad(verts, pOut0T, pOut1T, pIn1T, pIn0T); // +Z
            addQuad(verts, pOut0B, pIn0B, pIn1B, pOut1B); // -Z
            addQuad(verts, pOut0B, pOut1B, pOut1T, pOut0T); // -Y outer wall
            if (c === 0 && k === 0 && tile.mLeft === 0) addQuad(verts, pOut0B, pOut0T, pIn0T, pIn0B); // -X
            if (c === tile.cols - 1 && k === segSide - 1 && tile.mRight === 0) addQuad(verts, pOut1B, pIn1B, pIn1T, pOut1T); // +X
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
            if (r === 0 && k === 0 && tile.mBottom === 0) addQuad(verts, pIn0B, pOut0B, pOut0T, pIn0T);
            if (r === tile.rows - 1 && k === segSide - 1 && tile.mTop === 0) addQuad(verts, pIn1B, pIn1T, pOut1T, pOut1B);
          } else {
            addQuad(verts, pOut0T, pIn0T, pIn1T, pOut1T); // +Z
            addQuad(verts, pOut0B, pOut1B, pIn1B, pIn0B); // -Z
            addQuad(verts, pOut0B, pOut0T, pOut1T, pOut1B); // -X outer wall
            if (r === 0 && k === 0 && tile.mBottom === 0) addQuad(verts, pOut0B, pIn0B, pIn0T, pOut0T);
            if (r === tile.rows - 1 && k === segSide - 1 && tile.mTop === 0) addQuad(verts, pOut1B, pOut1T, pIn1T, pIn1B);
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
        for (let k = 0; k < segSide; k++) {
          const sp0 = cellSqPt(c, 0, k), sp1 = cellSqPt(c, 0, k + 1);
          addQuad(verts, pt(sp0[0], sp0[1], 0), pt(sp1[0], sp1[1], 0), pt(sp1[0], sp1[1], totalH), pt(sp0[0], sp0[1], totalH));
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
        for (let k = 0; k < segSide; k++) {
          // Left edge goes downward from s=21 to s=28(=0)
          const sp0 = cellSqPt(0, r, 3 * segSide + k);
          const sp1 = cellSqPt(0, r, 3 * segSide + k + 1);
          addQuad(verts, pt(sp0[0], sp0[1], 0), pt(sp1[0], sp1[1], 0), pt(sp1[0], sp1[1], totalH), pt(sp0[0], sp0[1], totalH));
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

    // Male interlocking dovetail tabs on right (x = gridW) and top (y = gridH) internal seams
    const mDepth = Math.max(0.8, tabDepth - 0.18);
    const mNeck = Math.max(0.5, neckHalf - 0.16);
    const mTip = Math.max(0.7, tipHalf - 0.18);
    function addDovetailPrism(xBase, yBase, isHorizontal) {
      // Closed 6-sided trapezoidal prism overlapping 0.02mm into tile wall
      const ov = 0.02;
      let q2d;
      if (isHorizontal) {
        // Protrudes +X from xBase - ov to xBase + mDepth
        q2d = [
          [xBase - ov, yBase - mNeck],
          [xBase + mDepth, yBase - mTip],
          [xBase + mDepth, yBase + mTip],
          [xBase - ov, yBase + mNeck],
        ];
      } else {
        // Protrudes +Y from yBase - ov to yBase + mDepth
        q2d = [
          [xBase + mNeck, yBase - ov],
          [xBase + mTip, yBase + mDepth],
          [xBase - mTip, yBase + mDepth],
          [xBase - mNeck, yBase - ov],
        ];
      }
      const b = q2d.map((p) => pt(p[0], p[1], 0));
      const t = q2d.map((p) => pt(p[0], p[1], totalH));
      addQuad(verts, t[0], t[1], t[2], t[3]); // +Z
      addQuad(verts, b[0], b[3], b[2], b[1]); // -Z
      for (let i = 0; i < 4; i++) {
        const ni = (i + 1) % 4;
        addQuad(verts, b[i], b[ni], t[ni], t[i]);
      }
    }
    rightJoints.forEach((j) => addDovetailPrism(gridW, j * pitch, true));
    topJoints.forEach((j) => addDovetailPrism(j * pitch, gridH, false));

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
    buildScaledDuckIndexed,
    computePlatePacking,
    buildDuckPlateVerts,
    computeBaseplateTiling,
    buildBaseplateTileVerts,
    vertsToBinarySTL,
    buildZipBlob,
  };
})();
