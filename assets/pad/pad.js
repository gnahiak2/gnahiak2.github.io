/*
 * getou_ in 3D: the owner's real 12-key macropad, drawn with Three.js.
 *
 *   import { mountPad } from './assets/pad/pad.js';
 *   const pad = mountPad(el, { keys: [{ label, href } x 12], onKey(labelOrNull) {} });
 *   // pad is null when WebGL is unavailable: keep the still image.
 *   pad?.setTheme('dark');   // 'light' | 'dark'
 *   pad?.pressKey(4);        // press key 4 from outside (keyboard focus); pressKey(null) releases
 *   pad?.destroy();
 *   Drag spins the model (touch: sideways only, so the page still scrolls). A click follows the key.
 *
 * From the public gnahiak2/getou_ repository (KiCad board + CAD export): board outline,
 * switch, diode and XIAO positions, the copper traces and vias, the keycap proportions.
 * Modelled by eye: materials, lighting, legends, component bodies, silkscreen layout.
 * Units are millimetres. KiCad to scene: x = -(kicadY - 95), z = kicadX - 126, y up, board top at y = 0.
 */
import * as THREE from './vendor/three.module.min.js';

// ------------------------------------------------------------------ real board data
const BOARD_W = 116, BOARD_D = 60, BOARD_T = 1.6;
const COL_X = [-33.5, -14.5, 4, 23];        // switch columns (KiCad y 128.5, 109.5, 91, 72)
const ROW_Z = [-18, 0.5, 19];               // switch rows    (KiCad x 108, 126.5, 145)
const DIODE_X = -54.81, DIODE_Z0 = -21.15, DIODE_DZ = 3.55, DIODE_SPAN = 7.62; // D1..D12
const XIAO = { x: 45.2315, z: -0.5 };       // Seeed XIAO RP2040 centre; USB-C faces +x
// F.Cu segments [x1, z1, x2, z2, width] and vias [x, z, size] from GETOU_.kicad_pcb
const TRACES = [[23.72,-24.94,25.54,-23.12,0.2],[-48.69,12.85,-48.69,-17.81,0.2],[-48.69,-17.81,-41.56,-24.94,0.2],[-41.56,-24.94,23.72,-24.94,0.2],[-47.19,14.35,-48.69,12.85,0.2],[-13.35,11.5,-18.31,16.46,0.2],[-18.27,-20.5,-18,-20.5,0.2],[-18.31,-20.54,-18.27,-20.5,0.2],[20,11.5,-13.35,11.5,0.2],[27.88,7.12,23.5,11.5,0.2],[37.61,7.12,27.88,7.12,0.2],[-18.31,-2.04,-18.31,16.46,0.2],[-16.89,18.01,-12.81,13.92,0.2],[-32.42,13.31,-32.42,14.53,0.2],[-47.19,-1.45,-32.42,13.31,0.2],[-32.42,14.53,-28.94,18.01,0.2],[-28.94,18.01,-16.89,18.01,0.2],[-12.81,13.92,-11.96,13.92,0.2],[-47.19,-3.4,-47.19,-1.45,0.2],[-27,14.5,-27.5,15,0.2],[-27,9.5,-27,14.5,0.2],[-44.1,-13.71,-37.29,-20.52,0.2],[-37.29,-2.04,-44.1,-8.85,0.2],[-37.29,-2.04,-37.29,5.71,0.2],[-31.21,-8.12,-37.29,-2.04,0.2],[-44.1,-8.85,-44.1,-13.71,0.2],[37.61,-8.12,-31.21,-8.12,0.2],[-37.29,5.71,-37,6,0.2],[-47.19,17.9,-40.59,24.5,0.2],[-40.59,24.5,-31,24.5,0.2],[5.12,-24.54,6.54,-23.12,0.2],[-48.29,-14.51,-38.25,-24.54,0.2],[-47.19,0.15,-48.29,-0.95,0.2],[-38.25,-24.54,5.12,-24.54,0.2],[-48.29,-0.95,-48.29,-14.51,0.2],[-24.11,25,6.5,25,0.2],[6.5,25,7.5,24,0.2],[-41.86,7.25,-24.11,25,0.2],[-47.19,7.25,-41.86,7.25,0.2],[41.7,-8.12,5.08,28.5,0.2],[-54.81,-3.4,-55.91,-4.5,0.2],[-57,9.44,-54.81,7.25,0.2],[42.69,-8.12,41.7,-8.12,0.2],[-55.91,-2.3,-54.81,-3.4,0.2],[-55.91,6.15,-55.91,-2.3,0.2],[5.08,28.5,-54,28.5,0.2],[-54.81,27.69,-54.81,17.9,0.2],[-55.91,-4.5,-55.91,-12.95,0.2],[-57,15.71,-57,9.44,0.2],[-55.91,-12.95,-54.81,-14.05,0.2],[-54,28.5,-54.81,27.69,0.2],[-54.81,17.9,-57,15.71,0.2],[-54.81,7.25,-55.91,6.15,0.2],[-46.06,-12.92,-46.06,-1.18,0.2],[-47.19,-14.05,-46.06,-12.92,0.2],[-46.06,-1.18,-30.96,13.92,0.2],[45.23,-8.95,45.23,-8.12,0.2],[24.69,-4.58,25.54,-4.58,0.2],[16.61,3.5,24.69,-4.58,0.2],[13.5,3.5,16.61,3.5,0.2],[-24.89,-11,-12.81,-23.08,0.2],[-12.81,-23.08,-11.96,-23.08,0.2],[-43.5,-11,-24.89,-11,0.2]];
const VIAS = [[20,11.5,0.6],[23.5,11.5,0.6],[-37,6,0.6],[-27,9.5,0.6],[-27.5,15,0.6],[-31,24.5,0.6],[7.5,24,0.6],[13.5,3.5,0.6],[-43.5,-11,0.6]];

// ------------------------------------------------------------------ modelled by eye
// Keycap: 18.8 mm base, ~15.3 mm top (from the board's CAD), kept low with small edge radii.
const CAP = { baseHalf: 9.4, topHalf: 7.65, height: 6.4, rest: 4.8, fillet: 0.38, dish: 0.12 };
const TRAVEL_HOVER = 1.6, TRAVEL_DOWN = 3.2;     // mm of key travel
const LEGENDS = ['Claude', 'Border', 'dont', 'Carbon', 'getou_', 'Tokens', 'Life', 'Hack Club', 'About', 'Say hi', 'GitHub', 'Email'];
// width / height of the container: the framed board plus an even margin (same for the stills)
export const PAD_ASPECT = 2.0;

const THEMES = {
  light: { exposure: 1.05, envI: 0.65, keyI: 2.6, fillI: 0.4, shadowOp: 0.2, blob: 0.28, blobWide: 0.13, blobColor: 0x1a1a1a },
  dark:  { exposure: 1.0, envI: 0.6, keyI: 2.5, fillI: 0.35, shadowOp: 0.42, blob: 0.48, blobWide: 0.24, blobColor: 0x000000 },
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ keycap geometry
function capGeometry() {
  const { baseHalf: HB, topHalf: HC, height: H, fillet: RF, dish: DISH } = CAP;
  const hAt = (y) => HB - (HB - HC) * (y / H);
  const rings = []; // [halfSize, y, cornerRadius]
  const cornerAt = (y) => 0.8 + 0.35 * (y / H);
  const nSide = 3;
  for (let i = 0; i <= nSide; i++) { const y = ((H - RF) * i) / nSide; rings.push([hAt(y), y, cornerAt(y)]); }
  const A = [hAt(H - RF), H - RF], C = [HC, H], E = [HC - RF * 1.1, H];
  const nF = 6;
  for (let k = 1; k <= nF; k++) {
    const t = k / nF, u = 1 - t;
    const h = u * u * A[0] + 2 * u * t * C[0] + t * t * E[0];
    const y = u * u * A[1] + 2 * u * t * C[1] + t * t * E[1];
    rings.push([h, y, Math.min(cornerAt(y) + 0.2, h * 0.95)]);
  }
  const topStart = rings.length - 1; // ring at the flat edge of the top
  const hE = E[0], nT = 8;
  for (let j = 1; j <= nT; j++) {
    const h = Math.max(hE * (1 - j / nT), 0.002);
    const r = Math.min(2.0, h * 0.95);
    rings.push([h, H - DISH * (1 - (h / hE) * (h / hE)), r]);
  }
  const NC = 10, N = NC * 4;
  const pos = new Float32Array(rings.length * N * 3), uv = new Float32Array(rings.length * N * 2);
  rings.forEach(([h, y, r], i) => {
    r = Math.min(r, h * 0.999);
    for (let c = 0; c < 4; c++) {
      const sx = [1, -1, -1, 1][c], sz = [1, 1, -1, -1][c];
      for (let k = 0; k < NC; k++) {
        const a = (c * Math.PI) / 2 + ((k / (NC - 1)) * Math.PI) / 2;
        // quadrant c covers angles [c*90, c*90+90] clockwise seen from above
        const cx = sx * (h - r), cz = sz * (h - r);
        const px = cx + r * Math.cos(a), pz = cz + r * Math.sin(a);
        const n = i * N + c * NC + k;
        pos[n * 3] = px; pos[n * 3 + 1] = y; pos[n * 3 + 2] = pz;
        uv[n * 2] = px / (2 * hE) + 0.5; uv[n * 2 + 1] = 0.5 - pz / (2 * hE);
      }
    }
  });
  const idx = [];
  const ringTris = (i) => {
    for (let j = 0; j < N; j++) {
      const j1 = (j + 1) % N;
      const p00 = i * N + j, p01 = i * N + j1, p10 = (i + 1) * N + j, p11 = (i + 1) * N + j1;
      idx.push(p00, p11, p01, p00, p10, p11);
    }
  };
  for (let i = 0; i < topStart; i++) ringTris(i);
  const sideCount = idx.length;
  for (let i = topStart; i < rings.length - 1; i++) ringTris(i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.addGroup(0, sideCount, 0);
  g.addGroup(sideCount, idx.length - sideCount, 1);
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ small geometry helpers
function roundedRectShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// box with rounded vertical edges and bevelled top, sitting on y = 0, w along x, d along z
function slab(w, d, h, r, bevel = 0.12) {
  const g = new THREE.ExtrudeGeometry(roundedRectShape(w, d, r), {
    depth: Math.max(h - bevel * 2, 0.01), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 2, curveSegments: 6,
  });
  g.rotateX(-Math.PI / 2); // extrude +z becomes +y; shape y becomes -z
  g.translate(0, bevel, 0);
  return g;
}

// ------------------------------------------------------------------ board texture (colour + data)
function makeBoardTextures(aniso) {
  const PC = 24, PD = 12;
  const mk = (ppm) => {
    const cv = document.createElement('canvas');
    cv.width = Math.round(BOARD_W * ppm); cv.height = Math.round(BOARD_D * ppm);
    const ctx = cv.getContext('2d');
    ctx.setTransform(ppm, 0, 0, ppm, (BOARD_W / 2) * ppm, (BOARD_D / 2) * ppm);
    return [cv, ctx];
  };
  const [cc, c] = mk(PC), [dc, d] = mk(PD);
  const MASK = '#38564e';
  // data canvas: R height, G roughness, B metalness
  const D = (h, r, m) => `rgb(${h},${r},${m})`;
  const BASE = D(96, 158, 0);
  c.fillStyle = MASK; c.fillRect(-60, -32, 120, 64);
  d.fillStyle = BASE; d.fillRect(-60, -32, 120, 64);
  // faint fibre mottling in the mask
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 40000; i++) {
    const x = (rnd() - 0.5) * BOARD_W, z = (rnd() - 0.5) * BOARD_D, s = 0.08 + rnd() * 0.3;
    c.fillStyle = rnd() < 0.5 ? 'rgba(150,215,180,0.03)' : 'rgba(0,15,8,0.045)';
    c.fillRect(x, z, s, s * (0.4 + rnd()));
  }
  // slow unevenness in the mask, as on a real panel
  for (let i = 0; i < 70; i++) {
    const x = (rnd() - 0.5) * BOARD_W, z = (rnd() - 0.5) * BOARD_D, r = 6 + rnd() * 16;
    const gr = c.createRadialGradient(x, z, 0, x, z, r);
    const l = rnd() < 0.5; gr.addColorStop(0, l ? 'rgba(120,190,150,0.05)' : 'rgba(0,12,6,0.06)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gr; c.fillRect(x - r, z - r, 2 * r, 2 * r);
  }
  const line = (x1, y1, x2, y2, w, cs, ds, cap = 'round') => {
    for (const [ctx, st] of [[c, cs], [d, ds]]) {
      if (!st) continue;
      ctx.strokeStyle = st; ctx.lineWidth = w; ctx.lineCap = cap; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
  };
  const disc = (x, y, r, cs, ds) => {
    for (const [ctx, st] of [[c, cs], [d, ds]]) {
      if (!st) continue;
      ctx.fillStyle = st; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  };
  const rect = (x, y, w, h, cs, ds) => {
    if (cs) { c.fillStyle = cs; c.fillRect(x, y, w, h); }
    if (ds) { d.fillStyle = ds; d.fillRect(x, y, w, h); }
  };
  const text = (str, x, y, size, align, cs, ds, weight = 'normal') => {
    for (const [ctx, st] of [[c, cs], [d, ds]]) {
      if (!st) continue;
      ctx.fillStyle = st; ctx.font = `${weight} ${size}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
      ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(str, x, y);
    }
  };

  // copper under the mask: lighter, slightly raised
  for (const [x1, z1, x2, z2, w] of TRACES) {
    line(x1, z1, x2, z2, w + 0.16, 'rgba(155,180,160,0.09)', D(120, 160, 0));
    line(x1, z1, x2, z2, w, '#4b6a5c', D(160, 160, 0));
  }
  for (const [x, z, s] of VIAS) {
    disc(x, z, s / 2 + 0.12, '#456458', D(150, 155, 0));
    disc(x, z, s / 2 - 0.05, '#bf9a3e', D(140, 95, 200));
    disc(x, z, 0.12, '#0d1a12', D(70, 200, 0));
  }

  const GOLD_C = '#b79b58', GOLD_D = D(150, 115, 255), HOLE_D = D(40, 200, 0);
  const SILK = '#d8d8cd', SILK_D = D(112, 180, 0);
  const pad = (x, z, r = 0.9, hole = 0.45) => {
    disc(x, z, r + 0.08, '#12402b', D(100, 150, 0));
    disc(x, z, r, GOLD_C, GOLD_D);
    disc(x, z, hole, '#050807', HOLE_D);
  };

  // diodes D1..D12: pads, silkscreen outline, labels
  for (let i = 0; i < 12; i++) {
    const z = DIODE_Z0 + i * DIODE_DZ, x0 = DIODE_X, x1 = DIODE_X + DIODE_SPAN, xc = (x0 + x1) / 2;
    line(xc - 2.55, z - 1.2, xc + 2.55, z - 1.2, 0.15, SILK, SILK_D, 'butt');
    line(xc - 2.55, z + 1.2, xc + 2.55, z + 1.2, 0.15, SILK, SILK_D, 'butt');
    line(xc - 2.55, z - 1.2, xc - 2.55, z + 1.2, 0.15, SILK, SILK_D, 'butt');
    line(xc + 2.55, z - 1.2, xc + 2.55, z + 1.2, 0.15, SILK, SILK_D, 'butt');
    line(xc - 2.1, z - 1.2, xc - 2.1, z + 1.2, 0.3, SILK, SILK_D, 'butt');
    text(`D${i + 1}`, xc, z - 1.5, 1.0, 'center', SILK, SILK_D);
    text('K', x0 - 1.7, z - 0.55, 0.9, 'center', SILK, SILK_D);
  }
  // pads drawn last on top of silkscreen
  for (let i = 0; i < 12; i++) {
    const z = DIODE_Z0 + i * DIODE_DZ;
    pad(DIODE_X, z); pad(DIODE_X + DIODE_SPAN, z);
  }
  // XIAO footprint pads (two rows of 7)
  for (let n = 0; n < 7; n++) {
    const lx = 7.62 - 2.54 * n;
    for (const ly of [-7.62, 7.62]) pad(XIAO.x + lx, XIAO.z + ly, 0.8, 0.5);
    for (const ly of [-8.455, 8.455]) rect(XIAO.x + lx - 0.8, XIAO.z + ly - 0.5, 1.6, 1.0, GOLD_C, GOLD_D);
  }
  // switch reference designators peek out in the gaps between caps
  const refs = [['S1', 'S4', 'S7', 'S10'], ['S2', 'S5', 'S8', 'S11'], ['S3', 'S6', 'S9', 'S12']];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
    text(refs[r][k], COL_X[k] - 2, ROW_Z[r] + 9.3, 0.9, 'center', SILK, SILK_D);
    // switch footprint outline (14 x 14) mostly hidden, helps the corners that peek out
    const x = COL_X[k], z = ROW_Z[r];
    for (const [ax, az, bx, bz] of [[-7, -7, 7, -7], [7, -7, 7, 7], [7, 7, -7, 7], [-7, 7, -7, -7]])
      line(x + ax, z + az, x + bx, z + bz, 0.12, SILK, SILK_D, 'butt');
  }
  text('U1', XIAO.x + 1, XIAO.z - 10.6, 1.1, 'center', SILK, SILK_D);
  text('getou_', 40, -26.6, 2.4, 'left', SILK, SILK_D, 'bold');
  text('Made by Kaihang(gnahiak2)', 36.2, -24.1, 1.25, 'left', SILK, SILK_D);
  // board edge: a thin lighter rim where the mask ends
  c.strokeStyle = 'rgba(170,190,130,0.28)'; c.lineWidth = 0.2;
  c.strokeRect(-BOARD_W / 2 + 0.11, -BOARD_D / 2 + 0.11, BOARD_W - 0.22, BOARD_D - 0.22);

  const map = new THREE.CanvasTexture(cc); map.colorSpace = THREE.SRGBColorSpace;
  const data = new THREE.CanvasTexture(dc);
  for (const t of [map, data]) { t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
  return { map, data };
}

// ------------------------------------------------------------------ legends on the caps
// pastel caps: one colour per diagonal, blue / pink / white / pink / blue from the top left
const STRIPES = ['#5bcefa', '#f5a9b8', '#f4f2f0', '#f5a9b8', '#5bcefa', '#5bcefa'];
const capColor = (i) => STRIPES[Math.floor(i / 4) + (i % 4)];
const CAP_INK = '#3a2a36', CAP_INK_ON = '#0b4fa8';
function legendTexture(index, label, aniso, on) {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.fillStyle = capColor(index); g.fillRect(0, 0, S, S);
  // very fine PBT grain
  let seed = 11 + index * 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const im = g.getImageData(0, 0, S, S), d = im.data;
  for (let p = 0; p < d.length; p += 4) { const n = (rnd() - 0.5) * 9; d[p] += n; d[p + 1] += n; d[p + 2] += n * 1.05; }
  g.putImageData(im, 0, 0);
  const word = LEGENDS[index] || String(label || '').split(' ')[0];
  const family = '"Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif';
  g.textBaseline = 'alphabetic';
  if (index === 4) {
    const ink = '#4a2b32';
    g.fillStyle = g.strokeStyle = ink;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const x of [190, 322]) {
      g.beginPath(); g.arc(x, 202, 23, 0, Math.PI * 2); g.fill();
    }
    g.beginPath();
    g.moveTo(244, 250); g.quadraticCurveTo(256, 242, 268, 250);
    g.quadraticCurveTo(270, 260, 256, 270); g.quadraticCurveTo(242, 260, 244, 250);
    g.fill();
    g.lineWidth = 13;
    g.beginPath();
    g.moveTo(256, 270); g.lineTo(256, 280);
    g.moveTo(256, 280); g.bezierCurveTo(249, 301, 225, 303, 219, 282);
    g.moveTo(256, 280); g.bezierCurveTo(263, 301, 287, 303, 293, 282);
    g.stroke();
    g.lineWidth = 12;
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(side * 106 + 256, 260); g.lineTo(side * 166 + 256, 248);
      g.moveTo(side * 106 + 256, 290); g.lineTo(side * 166 + 256, 301);
      g.stroke();
    }
    g.fillStyle = ink; g.textAlign = 'center'; g.font = `600 40px ${family}`;
    g.fillText(word, 256, 450);
  } else {
    let size = 66;
    g.textAlign = 'left'; g.font = `600 ${size}px ${family}`;
    while (g.measureText(word).width > S * 0.78 && size > 22) { size -= 2; g.font = `600 ${size}px ${family}`; }
    g.globalAlpha = 0.94; g.fillStyle = on ? CAP_INK_ON : CAP_INK;
    g.fillText(word, 54, 54 + size * 0.72);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  return t;
}
function grainTexture() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), im = g.createImageData(S, S);
  let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let p = 0; p < S * S; p++) { const v = 128 + (rnd() - 0.5) * 24; im.data[p * 4] = im.data[p * 4 + 1] = im.data[p * 4 + 2] = v; im.data[p * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(24, 24); t.anisotropy = 4;
  return t;
}

function addCatArtisan(group, material) {
  const earShape = new THREE.Shape();
  earShape.moveTo(-2.2, 0);
  earShape.quadraticCurveTo(-2.5, 0.4, -1.9, 1.4);
  earShape.quadraticCurveTo(-1.15, 3.5, -0.38, 4.9);
  earShape.quadraticCurveTo(0, 5.65, 0.38, 4.9);
  earShape.quadraticCurveTo(1.15, 3.5, 1.9, 1.4);
  earShape.quadraticCurveTo(2.5, 0.4, 2.2, 0);
  earShape.quadraticCurveTo(0, -0.35, -2.2, 0);
  const depth = 1.35, bevel = 0.22;
  const earGeo = new THREE.ExtrudeGeometry(earShape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 4, curveSegments: 12,
  });
  earGeo.translate(0, 0, -depth / 2);

  const innerShape = new THREE.Shape();
  innerShape.moveTo(-1.2, 0.65);
  innerShape.quadraticCurveTo(0, 0.35, 1.2, 0.65);
  innerShape.quadraticCurveTo(0.75, 2.25, 0.28, 3.8);
  innerShape.quadraticCurveTo(0, 4.25, -0.28, 3.8);
  innerShape.quadraticCurveTo(-0.75, 2.25, -1.2, 0.65);
  const innerGeo = new THREE.ShapeGeometry(innerShape, 12);
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xe78399, roughness: 0.9, metalness: 0 });

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, material);
    ear.position.set(side * 4.55, CAP.height - 0.4, -6.55);
    ear.rotation.z = -side * 0.1;
    ear.castShadow = ear.receiveShadow = true;
    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.position.z = depth / 2 + bevel + 0.012;
    inner.receiveShadow = true;
    ear.add(inner);
    group.add(ear);
  }
}

// soft rounded-rect shadow sprite: returns CanvasTexture with alpha only
function blobTexture(w, h, inset, blur) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'), off = 4000;
  g.shadowColor = '#000'; g.shadowBlur = blur; g.shadowOffsetX = off; g.fillStyle = '#000';
  g.fillRect(inset - off, inset, w - inset * 2, h - inset * 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function radialTexture(stops) {
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(cv);
}

// ------------------------------------------------------------------ neutral room environment
function envScene() {
  const sc = new THREE.Scene();
  const sg = new THREE.SphereGeometry(60, 48, 24), col = [];
  const top = new THREE.Color(0x8c8c8c), mid = new THREE.Color(0x626262), bot = new THREE.Color(0x3c3c3c);
  const p = sg.attributes.position, c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 60;
    if (y >= 0) c.copy(mid).lerp(top, Math.pow(y, 0.7)); else c.copy(mid).lerp(bot, Math.pow(-y, 0.7));
    col.push(c.r, c.g, c.b);
  }
  sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  sc.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const box = (w, h, x, y, z, intensity) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m);
  };
  box(40, 34, -36, 38, 6, 5.0);    // window, upper left
  box(30, 20, 30, 20, -30, 0.9);   // weak fill, right
  return sc;
}

// ------------------------------------------------------------------ mount
export function mountPad(container, opts = {}) {
  const keys = (opts.keys || []).slice(0, 12);
  const onKey = typeof opts.onKey === 'function' ? opts.onKey : () => {};
  let theme = opts.theme === 'dark' ? 'dark' : 'light';

  // WebGL probe: bail out cleanly so the page keeps its still image
  let renderer;
  try {
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return null;
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { return null; }

  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.setAttribute('role', 'presentation');
  const edgeFade = 'linear-gradient(to bottom, #000 96%, transparent 100%)';
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%', outline: 'none', webkitTapHighlightColor: 'transparent', maskImage: edgeFade, webkitMaskImage: edgeFade });
  container.appendChild(canvas);

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const reduced = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false, addEventListener() {}, removeEventListener() {} };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(12, 1, 100, 3000);
  const rig = new THREE.Group();
  scene.add(rig);

  // ---- lights: one soft window-like key from the upper left, weak fill from the right
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
  keyLight.position.set(-55, 145, 35);
  keyLight.target.position.set(0, 0, 0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  Object.assign(keyLight.shadow.camera, { left: -78, right: 78, top: 46, bottom: -46, near: 20, far: 340 });
  keyLight.shadow.radius = 5; keyLight.shadow.bias = -0.0003; keyLight.shadow.normalBias = 0.05;
  const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
  fillLight.position.set(90, 80, -20);
  scene.add(keyLight, keyLight.target, fillLight);

  // ---- ground: a short real shadow plus soft contact blobs; every layer is alpha 0 well inside the canvas
  const floorY = -BOARD_T - 0.02;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(260, 160), new THREE.ShadowMaterial({ opacity: 0.3 }));
  floor.material.depthWrite = false; floor.rotation.x = -Math.PI / 2; floor.position.y = floorY; floor.receiveShadow = true;
  scene.add(floor);
  const blobWide = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_W + 22, BOARD_D + 22),
    new THREE.MeshBasicMaterial({ map: blobTexture(512, Math.round(512 * (BOARD_D + 22) / (BOARD_W + 22)), 40, 16), transparent: true, depthWrite: false, opacity: 0.2 }));
  blobWide.rotation.x = -Math.PI / 2; blobWide.position.set(1.2, floorY - 0.01, 1.6); scene.add(blobWide);
  const blobTight = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_W + 10, BOARD_D + 10),
    new THREE.MeshBasicMaterial({ map: blobTexture(512, Math.round(512 * (BOARD_D + 10) / (BOARD_W + 10)), 30, 8), transparent: true, depthWrite: false, opacity: 0.4 }));
  blobTight.rotation.x = -Math.PI / 2; blobTight.position.set(0.5, floorY - 0.005, 0.8); scene.add(blobTight);

  // ---- the board
  const { map: pcbMap, data: pcbData } = makeBoardTextures(aniso);
  const pcbTop = new THREE.MeshStandardMaterial({
    map: pcbMap, bumpMap: pcbData, bumpScale: 1.2, roughnessMap: pcbData, metalnessMap: pcbData,
    roughness: 1, metalness: 1,
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_W, BOARD_D), pcbTop);
  top.rotation.x = -Math.PI / 2; top.position.y = 0.0; top.receiveShadow = true;
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x7c7650, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W, BOARD_T, BOARD_D), edgeMat);
  body.position.y = -BOARD_T / 2 - 0.01; body.castShadow = true; body.receiveShadow = true;
  rig.add(body, top);

  // ---- diodes
  const diodeBody = new THREE.CylinderGeometry(0.95, 0.95, 3.7, 20); diodeBody.rotateZ(Math.PI / 2);
  const diodeBand = new THREE.CylinderGeometry(0.99, 0.99, 0.7, 20); diodeBand.rotateZ(Math.PI / 2);
  const lead = new THREE.CylinderGeometry(0.2, 0.2, 1, 8);
  const mCyan = new THREE.MeshStandardMaterial({ color: 0x287881, roughness: 0.52 });
  const mRed = new THREE.MeshStandardMaterial({ color: 0x773629, roughness: 0.65 });
  const mWire = new THREE.MeshStandardMaterial({ color: 0xc4c6c8, metalness: 1, roughness: 0.4 });
  const diodes = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const z = DIODE_Z0 + i * DIODE_DZ, xc = DIODE_X + DIODE_SPAN / 2, y = 1.05;
    const b = new THREE.Mesh(diodeBody, mCyan); b.position.set(xc, y, z); b.castShadow = true;
    const band = new THREE.Mesh(diodeBand, mRed); band.position.set(xc - 1.45, y, z);
    const band2 = new THREE.Mesh(diodeBand, mRed); band2.scale.set(0.35, 1, 1); band2.position.set(xc - 0.55, y, z);
    diodes.add(b, band, band2);
    for (const sx of [-1, 1]) {
      const h = new THREE.Mesh(lead, mWire); h.rotation.z = Math.PI / 2; h.scale.y = DIODE_SPAN / 2 - 1.85;
      h.position.set(xc + sx * ((DIODE_SPAN / 2 + 1.85) / 2), y, z);
      const v = new THREE.Mesh(lead, mWire); v.scale.y = y + 0.4; v.position.set(xc + sx * DIODE_SPAN / 2, (y - 0.4) / 2, z);
      diodes.add(h, v);
    }
  }
  rig.add(diodes);

  // ---- XIAO RP2040
  const xiao = new THREE.Group(); xiao.position.set(XIAO.x, 0, XIAO.z);
  const mBlack = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.7 });
  const xb = new THREE.Mesh(slab(21, 17.8, 1.0, 0.5, 0.06), mBlack); xb.position.y = 0.55; xb.castShadow = xb.receiveShadow = true; xiao.add(xb);
  const mGold = new THREE.MeshStandardMaterial({ color: 0xd9ad4a, metalness: 1, roughness: 0.4 });
  const castel = new THREE.BoxGeometry(1.35, 0.12, 1.05);
  for (let n = 0; n < 7; n++) for (const sz of [-1, 1]) {
    const m = new THREE.Mesh(castel, mGold); m.position.set(7.62 - 2.54 * n, 1.6, sz * 8.1); xiao.add(m);
  }
  // silver shield with print
  const sh = document.createElement('canvas'); sh.width = 256; sh.height = 320;
  { const g = sh.getContext('2d'); g.fillStyle = '#c9ccd1'; g.fillRect(0, 0, 256, 320);
    const gr = g.createLinearGradient(0, 0, 256, 320); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 320);
    g.fillStyle = '#23252b'; g.font = '700 34px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center';
    g.save(); g.translate(128, 170); g.rotate(-Math.PI / 2); g.fillText('seeed studio', 0, 0); g.restore();
    g.font = '700 30px Arial'; g.fillText('FCC', 60, 70); g.font = '700 26px Arial'; g.fillText('CE', 60, 112);
    g.strokeStyle = '#23252b'; g.lineWidth = 4; g.strokeRect(24, 40, 80, 90); }
  const shTex = new THREE.CanvasTexture(sh); shTex.colorSpace = THREE.SRGBColorSpace; shTex.anisotropy = aniso;
  const shieldTop = new THREE.MeshStandardMaterial({ map: shTex, metalness: 0.85, roughness: 0.5 });
  const shield = new THREE.Mesh(new THREE.BoxGeometry(9.4, 1.5, 12.2), [mGold, mGold, shieldTop, mGold, mGold, mGold].map((m, i) => i === 2 ? shieldTop : new THREE.MeshStandardMaterial({ color: 0xbfc3c9, metalness: 1, roughness: 0.45 })));
  shield.position.set(-0.9, 1.3, 0); shield.castShadow = true; xiao.add(shield);
  const btn = new THREE.BoxGeometry(2.6, 1.4, 3.4);
  const mBtn = new THREE.MeshStandardMaterial({ color: 0xb9bdc4, metalness: 1, roughness: 0.45 });
  for (const sz of [-1, 1]) { const m = new THREE.Mesh(btn, mBtn); m.position.set(-8.3, 1.2, sz * 4.2); m.castShadow = true; xiao.add(m); }
  // USB-C receptacle (stadium section extruded along x)
  const stadium = new THREE.Shape(); { const w = 8.94 / 2, h = 3.2 / 2, r = h; stadium.moveTo(-w + r, -h); stadium.lineTo(w - r, -h); stadium.absarc(w - r, 0, r, -Math.PI / 2, Math.PI / 2); stadium.lineTo(-w + r, h); stadium.absarc(-w + r, 0, r, Math.PI / 2, Math.PI * 1.5); }
  const usbG = new THREE.ExtrudeGeometry(stadium, { depth: 7.4, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 14 });
  usbG.rotateY(Math.PI / 2);                       // shape x -> world z, extrude -> +x
  const usb = new THREE.Mesh(usbG, new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 1, roughness: 0.38 }));
  usb.position.set(4.6, 2.35, 0); usb.castShadow = true; xiao.add(usb);
  const usbDimpleMat = new THREE.MeshStandardMaterial({ color: 0x55575a, metalness: 0.85, roughness: 0.55 });
  for (const side of [-1, 1]) {
    const dimple = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.65), usbDimpleMat);
    dimple.rotation.x = -Math.PI / 2; dimple.position.set(9.7, 4.05, side * 2.35); xiao.add(dimple);
  }
  const slot = new THREE.Mesh(new THREE.ShapeGeometry(stadium), new THREE.MeshBasicMaterial({ color: 0x07080a }));
  slot.scale.set(0.82, 0.55, 1); slot.rotation.y = Math.PI / 2; slot.position.set(12.05, 2.35, 0); xiao.add(slot);
  rig.add(xiao);

  // ---- switches + caps
  const capGeo = capGeometry();
  const hitGeo = new THREE.BoxGeometry(18.6, 14, 18.6);
  const mHousing = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.7 });
  const mHousingTop = new THREE.MeshStandardMaterial({ color: 0x232427, roughness: 0.65 });
  const lowG = slab(14, 14, 3.0, 0.6, 0.1), upG = slab(15.6, 15.6, 2.0, 0.8, 0.12);
  const aoTex = blobTexture(128, 128, 22, 20);
  const aoGeo = new THREE.PlaneGeometry(26, 26);
  const grain = grainTexture();
  const hitMeshes = [], keyState = [];
  const capBase = { color: 0xffffff, roughness: 0.86, metalness: 0.0, bumpMap: grain, bumpScale: 0.035 };
  for (let i = 0; i < 12; i++) {
    const x = COL_X[i % 4], z = ROW_Z[Math.floor(i / 4)];
    const low = new THREE.Mesh(lowG, mHousing); low.position.set(x, 0.1, z); low.castShadow = low.receiveShadow = true;
    const up = new THREE.Mesh(upG, mHousingTop); up.position.set(x, 2.5, z); up.castShadow = up.receiveShadow = true;
    const artisan = i === 4;
    const sideMat = new THREE.MeshStandardMaterial({ color: capColor(i), roughness: 0.88, metalness: 0, bumpMap: grain, bumpScale: 0.025 });
    const whiteMap = legendTexture(i, keys[i] && keys[i].label, aniso, false);
    const onMap = legendTexture(i, keys[i] && keys[i].label, aniso, true);
    const topMat = new THREE.MeshStandardMaterial({ ...capBase, map: whiteMap });
    const cap = new THREE.Mesh(capGeo, [sideMat, topMat]);
    cap.castShadow = true; cap.receiveShadow = true;
    const capG = new THREE.Group(); capG.position.set(x, CAP.rest, z); capG.add(cap);
    if (artisan) addCatArtisan(capG, sideMat);
    const ao = new THREE.Mesh(aoGeo, new THREE.MeshBasicMaterial({ map: aoTex, color: 0x020a06, transparent: true, depthWrite: false, opacity: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }));
    ao.rotation.x = -Math.PI / 2; ao.position.set(x, 0.03, z);
    const hit = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(x, 7, z); hit.userData.index = i;
    rig.add(low, up, capG, ao, hit);
    hitMeshes.push(hit);
    keyState.push({ capG, topMat, sideMat, ao, whiteMap, onMap, pos: 0, target: 0, on: false });
  }

  // ---- environment (cached per theme)
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envCache = {};
  const getEnv = (t) => envCache[t] || (envCache[t] = pmrem.fromScene(envScene(), 0.035).texture);

  function applyTheme() {
    const T = THEMES[theme];
    scene.environment = getEnv(theme);
    scene.environmentIntensity = T.envI;
    renderer.toneMappingExposure = T.exposure;
    keyLight.intensity = T.keyI; fillLight.intensity = T.fillI;
    floor.material.opacity = T.shadowOp;
    blobWide.material.color.setHex(T.blobColor); blobWide.material.opacity = T.blobWide;
    blobTight.material.color.setHex(T.blobColor); blobTight.material.opacity = T.blob;
  }

  // ---- framing: orbit camera; whatever the angle, the whole model stays in view
  const VIEW = { yaw: -20, el: 46, fov: 16, pad: 0.93, elMin: 14, elMax: 88 };
  const size = { w: 0, h: 0 };
  const hullPts = [];
  for (const x of [-BOARD_W / 2, BOARD_W / 2]) for (const z of [-BOARD_D / 2, BOARD_D / 2]) for (const y of [-BOARD_T, 0]) hullPts.push([x, y, z]);
  for (const x of [COL_X[0] - CAP.baseHalf, COL_X[3] + CAP.baseHalf]) for (const z of [ROW_Z[0] - CAP.baseHalf, ROW_Z[2] + CAP.baseHalf]) for (const y of [0, CAP.rest + CAP.height]) hullPts.push([x, y, z]);
  function frame() {
    if (!size.w) return;
    const aspect = size.w / size.h;
    camera.fov = VIEW.fov; camera.aspect = aspect;
    const tanV = Math.tan((VIEW.fov * Math.PI) / 360), tanH = tanV * aspect;
    const el = (VIEW.el * Math.PI) / 180;
    const yaw = (VIEW.yaw * Math.PI) / 180;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
    const fwd = dir.clone().negate(), right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const upv = new THREE.Vector3().crossVectors(right, fwd);
    const rel = new THREE.Vector3(), target = new THREE.Vector3(0, 0, 0);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y, z] of hullPts) {
      rel.set(x, y, z); const px = rel.dot(right), py = rel.dot(upv);
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    target.addScaledVector(right, (x0 + x1) / 2).addScaledVector(upv, (y0 + y1) / 2);
    let dist = 0;
    for (const [x, y, z] of hullPts) {
      rel.set(x, y, z).sub(target);
      const px = rel.dot(right), py = rel.dot(upv), pd = rel.dot(dir);
      dist = Math.max(dist, pd + Math.abs(px) / (tanH * VIEW.pad), pd + Math.abs(py) / (tanV * VIEW.pad));
    }
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.up.set(0, 1, 0); camera.lookAt(target);
    camera.updateProjectionMatrix();
    if (window.__padDebug) window.__padDebug.framed = { w: x1 - x0, h: y1 - y0 };
  }

  // ---- state + loop
  let hover = -1, down = -1, ext = -1, touchActive = false;
  let drag = null, spun = false, spinV = 0;      // drag: { id, x, y, yaw, el, moved }
  let visible = true, running = false, raf = 0, last = 0, dirty = true, destroyed = false, lost = false;

  function targetDepth(i) {
    if (i === down) return TRAVEL_DOWN;
    if (i === hover || i === ext) return TRAVEL_HOVER;
    return 0;
  }
  function wake() {
    dirty = true;
    if (!running && visible && !document.hidden && !lost && !destroyed) { running = true; last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  function syncTargets() {
    const instant = reduced.matches;
    keyState.forEach((k, i) => {
      k.target = targetDepth(i);
      if (instant) k.pos = k.target;
    });
    wake();
  }
  function applyState() {
    for (const k of keyState) {
      k.capG.position.y = CAP.rest - k.pos;
      const on = k.target > 0;
      if (on !== k.on) { k.on = on; k.topMat.map = on ? k.onMap : k.whiteMap; }
      k.ao.material.opacity = 0.36 + 0.12 * clamp(k.pos / 3.2, 0, 1);
    }
  }
  function render() {
    applyState();
    renderer.render(scene, camera);
    dirty = false;
  }
  function tick(now) {
    raf = 0;
    if (destroyed) return;
    if (!visible || document.hidden || lost) { running = false; return; }
    const dt = clamp((now - last) / 1000, 0, 1 / 20); last = now;
    let moving = false;
    for (const k of keyState) {
      // quick, critically damped: no bounce
      k.pos += (k.target - k.pos) * (1 - Math.exp(-dt * 38));
      if (Math.abs(k.pos - k.target) > 0.01) moving = true; else k.pos = k.target;
    }
    if (!drag && Math.abs(spinV) > 2) {           // a little follow-through after a flick, then rest
      VIEW.yaw += spinV * dt; spinV *= Math.exp(-dt * 5); frame(); moving = true;
    } else if (!drag) spinV = 0;
    render();
    if (moving) raf = requestAnimationFrame(tick); else running = false;
  }

  // ---- sizing
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    size.w = w; size.h = h;
    frame(); wake();
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  if (ro) ro.observe(container);
  window.addEventListener('resize', resize);

  // ---- pointer
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(cx, cy) {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return -1;
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    camera.updateMatrixWorld(); rig.updateMatrixWorld(true);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(hitMeshes, false)[0];
    return hit ? hit.object.userData.index : -1;
  }
  const labelOf = (i) => (keys[i] ? keys[i].label : null);
  function setHover(i) {
    if (i === hover) return;
    hover = i;
    canvas.style.cursor = i >= 0 ? 'pointer' : 'grab';
    syncTargets();
    onKey(i >= 0 ? labelOf(i) : null);
  }
  function follow(i) {
    const k = keys[i]; if (!k || !k.href) return;
    const a = document.createElement('a'); a.href = k.href;
    if (/^https?:/i.test(k.href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
  }
  function orbit(e) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 6) return;
      drag.moved = true; down = -1; touchActive = false; setHover(-1); syncTargets();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
    }
    const k = 220 / Math.max(320, size.w), prev = VIEW.yaw, now = performance.now();
    VIEW.yaw = drag.yaw - dx * k;
    if (e.pointerType !== 'touch') VIEW.el = clamp(drag.el + dy * k, VIEW.elMin, VIEW.elMax);
    const step = Math.max(8, now - drag.t) / 1000; drag.t = now;
    spinV = reduced.matches ? 0 : clamp(0.6 * spinV + 0.4 * (VIEW.yaw - prev) / step, -240, 240);
    canvas.style.cursor = 'grabbing';
    frame(); wake();
  }
  const endDrag = () => {
    if (!drag) return;
    spun = drag.moved;                             // the click that follows a spin is not a key press
    if (performance.now() - drag.t > 80) spinV = 0;
    drag = null; canvas.style.cursor = 'grab'; wake();
  };
  const onMove = (e) => { if (drag && e.pointerId === drag.id) { orbit(e); if (drag.moved) return; } if (e.pointerType === 'touch') return; setHover(pick(e.clientX, e.clientY)); };
  const onLeave = (e) => { if (e.pointerType === 'touch' || (drag && drag.moved)) return; down = -1; setHover(-1); };
  const onDown = (e) => {
    if (e.button > 0 || (drag && drag.id !== e.pointerId)) return;
    spinV = 0; spun = false;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: VIEW.yaw, el: VIEW.el, moved: false, t: performance.now() };
    const i = pick(e.clientX, e.clientY);
    if (e.pointerType === 'touch') { touchActive = true; hover = i; onKey(i >= 0 ? labelOf(i) : null); }
    else if (hover !== i) setHover(i);
    down = i; syncTargets();
  };
  const onUp = (e) => {
    if (drag && e.pointerId === drag.id) endDrag();
    down = -1;
    if (e.pointerType === 'touch') { touchActive = false; hover = -1; onKey(null); }
    syncTargets();
  };
  const onCancel = (e) => { if (drag && e.pointerId === drag.id) { endDrag(); spun = false; spinV = 0; } down = -1; if (touchActive) { touchActive = false; hover = -1; onKey(null); } syncTargets(); };
  const onClick = (e) => { if (spun) { spun = false; return; } const i = pick(e.clientX, e.clientY); if (i >= 0) follow(i); };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('click', onClick);

  const onReduced = () => { if (reduced.matches) syncTargets(); };
  if (reduced.addEventListener) reduced.addEventListener('change', onReduced);

  // ---- pause when hidden, resume when seen
  const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) wake(); }, { threshold: 0 }) : null;
  if (io) io.observe(container);
  const onVis = () => { if (!document.hidden) wake(); };
  document.addEventListener('visibilitychange', onVis);

  // ---- context loss
  const onLost = (e) => { e.preventDefault(); lost = true; running = false; cancelAnimationFrame(raf); };
  const onRestored = () => {
    lost = false; for (const k of Object.keys(envCache)) delete envCache[k];
    try { applyTheme(); } catch (e) { /* keep going */ }
    resize(); wake();
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  canvas.style.cursor = 'grab';
  applyTheme();
  resize();
  if (!size.w) { size.w = 1600; size.h = Math.round(1600 / PAD_ASPECT); frame(); }
  wake();

  return {
    setTheme(t) {
      const n = t === 'dark' ? 'dark' : 'light';
      if (n === theme) return;
      theme = n; applyTheme(); wake();
    },
    pressKey(i) {
      const n = Number.isInteger(i) && i >= 0 && i < 12 ? i : -1;
      if (n === ext) return;
      ext = n; syncTargets();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true; cancelAnimationFrame(raf);
      if (ro) ro.disconnect(); if (io) io.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
      if (reduced.removeEventListener) reduced.removeEventListener('change', onReduced);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of ms) { for (const key of Object.keys(m)) if (m[key] && m[key].isTexture) m[key].dispose(); m.dispose(); }
      });
      for (const k of Object.keys(envCache)) envCache[k].dispose();
      pmrem.dispose(); renderer.dispose();
      try { renderer.forceContextLoss(); } catch (e) { /* already gone */ }
      canvas.remove();
    },
  };
}
