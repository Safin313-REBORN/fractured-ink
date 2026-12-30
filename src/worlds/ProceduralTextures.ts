import * as THREE from 'three';

export interface PBRSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

const cache = new Map<string, PBRSet>();

function makeTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildSciFiMetal(): PBRSet {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bctx = b.getContext('2d')!;

  // Base wet dark titanium steel
  ctx.fillStyle = '#182b40';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  // Subtle brushed metal micro-grain
  for (let i = 0; i < 600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 12 + Math.random() * 34;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(148,197,225,0.06)' : 'rgba(5,12,22,0.12)';
    ctx.fillRect(x, y, w, 1.5);
    bctx.fillStyle = i % 2 === 0 ? 'rgba(200,200,200,0.09)' : 'rgba(60,60,60,0.11)';
    bctx.fillRect(x, y, w, 1.5);
  }

  // Riveted panel seams
  ctx.strokeStyle = '#091422';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 248);
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.stroke();

  bctx.strokeStyle = '#202020';
  bctx.lineWidth = 5;
  bctx.strokeRect(4, 4, 248, 248);
  bctx.beginPath();
  bctx.moveTo(0, 128);
  bctx.lineTo(256, 128);
  bctx.moveTo(128, 0);
  bctx.lineTo(128, 256);
  bctx.stroke();

  // Rivet dots
  const rivets = [18, 114, 142, 238];
  for (const rx of rivets) {
    for (const ry of rivets) {
      ctx.fillStyle = '#315072';
      ctx.beginPath();
      ctx.arc(rx, ry, 2.6, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = '#e8e8e8';
      bctx.beginPath();
      bctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  // Subtle cyan circuit micro-traces
  ctx.strokeStyle = 'rgba(34,211,238,0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(28, 64);
  ctx.lineTo(96, 64);
  ctx.lineTo(110, 78);
  ctx.moveTo(156, 192);
  ctx.lineTo(224, 192);
  ctx.stroke();

  return { map: makeTex(c, 2, 1, true), bumpMap: makeTex(b, 2, 1, false) };
}

function buildSciFiAbyss(): PBRSet {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#040a14';
  ctx.fillRect(0, 0, 256, 256);

  // Wet asphalt speckles
  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(56,189,248,0.05)' : 'rgba(255,255,255,0.02)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Rain puddle reflection bands
  ctx.fillStyle = 'rgba(34,211,238,0.07)';
  ctx.fillRect(20, 40, 80, 12);
  ctx.fillRect(140, 160, 95, 16);
  ctx.strokeStyle = 'rgba(14,165,233,0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 252, 252);

  return { map: makeTex(c, 16, 10, true), bumpMap: makeTex(c, 16, 10, false) };
}

function buildFantasyStone(): PBRSet {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = '#2d463c';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#7c7c7c';
  bctx.fillRect(0, 0, 256, 256);

  // Weathered stone blocks
  for (let row = 0; row < 4; row++) {
    const off = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + off;
      const y = row * 64;
      const shade = 38 + Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${shade}, ${shade + 22}, ${shade + 14})`;
      ctx.fillRect(x + 3, y + 3, 58, 58);

      const bs = 110 + Math.floor(Math.random() * 55);
      bctx.fillStyle = `rgb(${bs},${bs},${bs})`;
      bctx.fillRect(x + 3, y + 3, 58, 58);

      // Mossy crevice flecks
      ctx.fillStyle = 'rgba(52,211,153,0.22)';
      ctx.fillRect(x + 2, y + 2, 24 + Math.random() * 24, 6);
    }
  }

  // Organic grain
  for (let i = 0; i < 650; i++) {
    const px = Math.random() * 256;
    const py = Math.random() * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(245,185,66,0.06)' : 'rgba(8,20,16,0.18)';
    ctx.fillRect(px, py, 3, 3);
    bctx.fillStyle = i % 2 === 0 ? 'rgba(235,235,235,0.12)' : 'rgba(40,40,40,0.14)';
    bctx.fillRect(px, py, 3, 3);
  }

  return { map: makeTex(c, 2, 1, true), bumpMap: makeTex(b, 2, 1, false) };
}

function buildFantasyBark(): PBRSet {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#233128';
  ctx.fillRect(0, 0, 128, 256);

  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 128;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(52,211,153,0.14)' : 'rgba(12,18,14,0.45)';
    ctx.lineWidth = 2 + Math.random() * 4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 6, 85, x - 6, 170, x, 256);
    ctx.stroke();
  }
  return { map: makeTex(c, 1, 2, true), bumpMap: makeTex(c, 1, 2, false) };
}

function buildOrigamiPaper(): PBRSet {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2e8d4';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle watercolor paper tooth
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180,150,105,0.08)' : 'rgba(255,255,255,0.14)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  // Folded origami crease diagonals
  ctx.strokeStyle = 'rgba(146,110,60,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(256, 256);
  ctx.moveTo(256, 0);
  ctx.lineTo(0, 256);
  ctx.stroke();
  return { map: makeTex(c, 2, 1, true), bumpMap: makeTex(c, 2, 1, false) };
}

function buildMoltenRock(): PBRSet {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#7c2d12' : '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(Math.random() * 256, Math.random() * 256, 22 + Math.random() * 28, 12 + Math.random() * 14, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return { map: makeTex(c, 3, 2, true), bumpMap: makeTex(c, 3, 2, false) };
}

export function getPBRTextures(kind: 'scifiMetal' | 'scifiAbyss' | 'fantasyStone' | 'fantasyBark' | 'origamiPaper' | 'moltenRock'): PBRSet {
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
