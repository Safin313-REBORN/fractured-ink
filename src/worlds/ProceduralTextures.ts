import * as THREE from 'three';

export interface PBRSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
}

const cache = new Map<string, PBRSet>();

function makeTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale height canvas into a tangent-space RGB normal map
 * using a Sobel filter for crisp real-time PBR surface lighting.
 */
function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.4): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const dst = outCtx.createImageData(w, h);
  const d = dst.data;

  const sample = (x: number, y: number) => {
    const sx = ((x % w) + w) % w;
    const sy = ((y % h) + h) % h;
    return src[(sy * w + sx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);

      const i = (y * w + x) * 4;
      d[i] = Math.round(((nx * invLen) * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round(((ny * invLen) * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  outCtx.putImageData(dst, 0, 0);
  return outCanvas;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function packPBR(
  albedo: HTMLCanvasElement,
  height: HTMLCanvasElement,
  rough: HTMLCanvasElement,
  metal: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  normalStrength = 2.4
): PBRSet {
  const normal = heightToNormalCanvas(height, normalStrength);
  return {
    map: makeTex(albedo, repeatX, repeatY, true),
    normalMap: makeTex(normal, repeatX, repeatY, false),
    bumpMap: makeTex(height, repeatX, repeatY, false),
    roughnessMap: makeTex(rough, repeatX, repeatY, false),
    metalnessMap: makeTex(metal, repeatX, repeatY, false),
  };
}

function buildSciFiMetal(): PBRSet {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const [r, rctx] = makeCanvas(256, 256);
  const [m, mctx] = makeCanvas(256, 256);

  // Base dark brushed titanium steel
  ctx.fillStyle = '#182b40';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#848484';
  bctx.fillRect(0, 0, 256, 256);
  rctx.fillStyle = '#5c5c5c'; // ~0.36 roughness
  rctx.fillRect(0, 0, 256, 256);
  mctx.fillStyle = '#d4d4d4'; // ~0.83 metallic steel
  mctx.fillRect(0, 0, 256, 256);

  // Brushed metal micro-grain & subtle wet specular streaks
  for (let i = 0; i < 700; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 12 + Math.random() * 38;
    const bright = i % 2 === 0;
    ctx.fillStyle = bright ? 'rgba(148,197,225,0.07)' : 'rgba(5,12,22,0.14)';
    ctx.fillRect(x, y, w, 1.5);
    bctx.fillStyle = bright ? 'rgba(210,210,210,0.10)' : 'rgba(60,60,60,0.12)';
    bctx.fillRect(x, y, w, 1.5);
    rctx.fillStyle = bright ? 'rgba(40,40,40,0.18)' : 'rgba(145,145,145,0.14)';
    rctx.fillRect(x, y, w, 2);
  }

  // Subtle wet condensation patches (smooth, low roughness)
  for (let i = 0; i < 8; i++) {
    const px = Math.random() * 220;
    const py = Math.random() * 220;
    rctx.fillStyle = 'rgba(28,28,28,0.45)';
    rctx.beginPath();
    rctx.ellipse(px, py, 22 + Math.random() * 20, 14 + Math.random() * 14, Math.random() * Math.PI, 0, Math.PI * 2);
    rctx.fill();
  }

  // Diamond grating tread marks in center quadrants
  for (let y = 24; y < 236; y += 16) {
    for (let x = 24; x < 236; x += 16) {
      if (Math.abs(x - 128) < 12 || Math.abs(y - 128) < 12) continue;
      bctx.fillStyle = '#a8a8a8';
      bctx.fillRect(x, y, 6, 2);
      ctx.fillStyle = 'rgba(120,165,200,0.08)';
      ctx.fillRect(x, y, 6, 2);
    }
  }

  // Riveted panel seams (deep groove, rough, non-metallic dirt inside)
  const drawSeams = (g: CanvasRenderingContext2D, color: string, width: number) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.strokeRect(4, 4, 248, 248);
    g.beginPath();
    g.moveTo(0, 128);
    g.lineTo(256, 128);
    g.moveTo(128, 0);
    g.lineTo(128, 256);
    g.stroke();
  };
  drawSeams(ctx, '#091422', 4);
  drawSeams(bctx, '#1c1c1c', 5);
  drawSeams(rctx, '#c8c8c8', 6);
  drawSeams(mctx, '#383838', 6);

  // Rivet dots
  const rivets = [18, 114, 142, 238];
  for (const rx of rivets) {
    for (const ry of rivets) {
      ctx.fillStyle = '#385b80';
      ctx.beginPath();
      ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = '#f2f2f2';
      bctx.beginPath();
      bctx.arc(rx, ry, 3.0, 0, Math.PI * 2);
      bctx.fill();
      mctx.fillStyle = '#f5f5f5';
      mctx.beginPath();
      mctx.arc(rx, ry, 3.0, 0, Math.PI * 2);
      mctx.fill();
    }
  }

  // Subtle cyan circuit micro-traces
  ctx.strokeStyle = 'rgba(34,211,238,0.34)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(28, 64);
  ctx.lineTo(96, 64);
  ctx.lineTo(110, 78);
  ctx.moveTo(156, 192);
  ctx.lineTo(224, 192);
  ctx.stroke();

  return packPBR(c, b, r, m, 2, 1, 2.6);
}

function buildSciFiAbyss(): PBRSet {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const [r, rctx] = makeCanvas(256, 256);
  const [m, mctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#050b16';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, 256, 256);
  rctx.fillStyle = '#9e9e9e'; // wet rough asphalt
  rctx.fillRect(0, 0, 256, 256);
  mctx.fillStyle = '#2a2a2a';
  mctx.fillRect(0, 0, 256, 256);

  // Asphalt aggregate speckles
  for (let i = 0; i < 900; i++) {
    const px = Math.random() * 256;
    const py = Math.random() * 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(56,189,248,0.06)' : 'rgba(255,255,255,0.025)';
    ctx.fillRect(px, py, 2, 2);
    bctx.fillStyle = i % 2 === 0 ? '#9c9c9c' : '#585858';
    bctx.fillRect(px, py, 2, 2);
  }
  // Rain puddle reflection bands (mirror smooth, slightly reflective)
  const puddles: [number, number, number, number][] = [
    [60, 46, 48, 12],
    [186, 168, 56, 16],
    [118, 214, 38, 10],
  ];
  for (const [px, py, rx, ry] of puddles) {
    ctx.fillStyle = 'rgba(34,211,238,0.09)';
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    rctx.fillStyle = '#181818';
    rctx.beginPath();
    rctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    rctx.fill();
    mctx.fillStyle = '#999999';
    mctx.beginPath();
    mctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    mctx.fill();
  }
  ctx.strokeStyle = 'rgba(14,165,233,0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 252, 252);

  return packPBR(c, b, r, m, 18, 12, 1.8);
}

function buildFantasyStone(): PBRSet {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const [r, rctx] = makeCanvas(256, 256);
  const [m, mctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#1d2f28';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#242424'; // recessed mortar crevices
  bctx.fillRect(0, 0, 256, 256);
  rctx.fillStyle = '#e0e0e0'; // very matte crevices
  rctx.fillRect(0, 0, 256, 256);
  mctx.fillStyle = '#0c0c0c'; // dielectric stone
  mctx.fillRect(0, 0, 256, 256);

  // Carved weathered ashlar stone blocks
  for (let row = 0; row < 4; row++) {
    const off = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + off;
      const y = row * 64;
      const shade = 44 + Math.floor(Math.random() * 26);
      ctx.fillStyle = `rgb(${shade}, ${shade + 24}, ${shade + 16})`;
      ctx.fillRect(x + 3, y + 3, 58, 58);

      const bs = 148 + Math.floor(Math.random() * 52);
      bctx.fillStyle = `rgb(${bs},${bs},${bs})`;
      bctx.fillRect(x + 4, y + 4, 56, 56);

      const rs = 175 + Math.floor(Math.random() * 40);
      rctx.fillStyle = `rgb(${rs},${rs},${rs})`;
      rctx.fillRect(x + 4, y + 4, 56, 56);

      // Subtle beveled top edge catchlight
      bctx.fillStyle = 'rgba(240,240,240,0.5)';
      bctx.fillRect(x + 4, y + 4, 56, 3);

      // Mossy crevice flecks
      ctx.fillStyle = 'rgba(52,211,153,0.28)';
      ctx.fillRect(x + 2, y + 2, 22 + Math.random() * 26, 7);
      rctx.fillStyle = '#f0f0f0';
      rctx.fillRect(x + 2, y + 2, 22 + Math.random() * 26, 7);
    }
  }

  // Organic grain & tiny gold mica flecks
  for (let i = 0; i < 720; i++) {
    const px = Math.random() * 256;
    const py = Math.random() * 256;
    const isGold = i % 19 === 0;
    ctx.fillStyle = isGold ? 'rgba(245,185,66,0.22)' : i % 2 === 0 ? 'rgba(180,210,195,0.06)' : 'rgba(8,20,16,0.20)';
    ctx.fillRect(px, py, 2.5, 2.5);
    bctx.fillStyle = i % 2 === 0 ? 'rgba(235,235,235,0.12)' : 'rgba(40,40,40,0.14)';
    bctx.fillRect(px, py, 3, 3);
    if (isGold) {
      mctx.fillStyle = '#b0b0b0';
      mctx.fillRect(px, py, 3, 3);
      rctx.fillStyle = '#555555';
      rctx.fillRect(px, py, 3, 3);
    }
  }

  return packPBR(c, b, r, m, 2, 1, 3.0);
}

function buildFantasyBark(): PBRSet {
  const [c, ctx] = makeCanvas(128, 256);
  const [b, bctx] = makeCanvas(128, 256);
  const [r, rctx] = makeCanvas(128, 256);
  const [m, mctx] = makeCanvas(128, 256);

  ctx.fillStyle = '#253027';
  ctx.fillRect(0, 0, 128, 256);
  bctx.fillStyle = '#686868';
  bctx.fillRect(0, 0, 128, 256);
  rctx.fillStyle = '#ebebeb';
  rctx.fillRect(0, 0, 128, 256);
  mctx.fillStyle = '#080808';
  mctx.fillRect(0, 0, 128, 256);

  for (let i = 0; i < 110; i++) {
    const x = Math.random() * 128;
    const isMoss = i % 4 === 0;
    const lw = 2 + Math.random() * 4.5;
    ctx.strokeStyle = isMoss ? 'rgba(52,211,153,0.18)' : 'rgba(12,18,14,0.5)';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 8, 85, x - 8, 170, x, 256);
    ctx.stroke();

    bctx.strokeStyle = isMoss ? '#a8a8a8' : '#262626';
    bctx.lineWidth = lw;
    bctx.beginPath();
    bctx.moveTo(x, 0);
    bctx.bezierCurveTo(x + 8, 85, x - 8, 170, x, 256);
    bctx.stroke();
  }
  return packPBR(c, b, r, m, 1, 2, 3.2);
}

function buildOrigamiPaper(): PBRSet {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const [r, rctx] = makeCanvas(256, 256);
  const [m, mctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#f2e8d4';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, 256, 256);
  rctx.fillStyle = '#d8d8d8';
  rctx.fillRect(0, 0, 256, 256);
  mctx.fillStyle = '#050505';
  mctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 950; i++) {
    const px = Math.random() * 256;
    const py = Math.random() * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180,150,105,0.08)' : 'rgba(255,255,255,0.14)';
    ctx.fillRect(px, py, 3, 2);
    bctx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#787878';
    bctx.fillRect(px, py, 3, 2);
  }
  ctx.strokeStyle = 'rgba(146,110,60,0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(256, 256);
  ctx.moveTo(256, 0);
  ctx.lineTo(0, 256);
  ctx.stroke();
  bctx.strokeStyle = '#303030';
  bctx.lineWidth = 3;
  bctx.beginPath();
  bctx.moveTo(0, 0);
  bctx.lineTo(256, 256);
  bctx.moveTo(256, 0);
  bctx.lineTo(0, 256);
  bctx.stroke();

  return packPBR(c, b, r, m, 2, 1, 1.9);
}

function buildMoltenRock(): PBRSet {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const [r, rctx] = makeCanvas(256, 256);
  const [m, mctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, 256, 256);
  rctx.fillStyle = '#383838';
  rctx.fillRect(0, 0, 256, 256);
  mctx.fillStyle = '#141414';
  mctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 28; i++) {
    const px = Math.random() * 256;
    const py = Math.random() * 256;
    const rx = 20 + Math.random() * 28;
    const ry = 10 + Math.random() * 14;
    const ang = Math.random() * Math.PI;
    const isCrust = i % 2 === 0;
    ctx.fillStyle = isCrust ? '#431407' : '#fbbf24';
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, ang, 0, Math.PI * 2);
    ctx.fill();
    bctx.fillStyle = isCrust ? '#d8d8d8' : '#252525';
    bctx.beginPath();
    bctx.ellipse(px, py, rx, ry, ang, 0, Math.PI * 2);
    bctx.fill();
    rctx.fillStyle = isCrust ? '#e2e2e2' : '#202020';
    rctx.beginPath();
    rctx.ellipse(px, py, rx, ry, ang, 0, Math.PI * 2);
    rctx.fill();
  }
  return packPBR(c, b, r, m, 3, 2, 2.8);
}

export function getPBRTextures(
  kind: 'scifiMetal' | 'scifiAbyss' | 'fantasyStone' | 'fantasyBark' | 'origamiPaper' | 'moltenRock'
): PBRSet {
  const existing = cache.get(kind);
  if (existing) return existing;

  let set: PBRSet;
  switch (kind) {
    case 'scifiMetal': set = buildSciFiMetal(); break;
    case 'scifiAbyss': set = buildSciFiAbyss(); break;
    case 'fantasyStone': set = buildFantasyStone(); break;
    case 'fantasyBark': set = buildFantasyBark(); break;
    case 'origamiPaper': set = buildOrigamiPaper(); break;
    case 'moltenRock': set = buildMoltenRock(); break;
  }
  cache.set(kind, set);
  return set;
}
