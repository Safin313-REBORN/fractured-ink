/**
 * Seamless 512x512 Tileable PBR Texture Generator for FRACTURED INK.
 * Uses pure built-in Node.js zlib/fs (zero external dependencies) to output:
 *   - scifi_metal_{albedo,normal,roughness,ao,metalness}.png
 *   - scifi_asphalt_{albedo,normal,roughness,ao}.png
 *   - scifi_carbon_{albedo,normal,roughness,metalness}.png
 *   - fantasy_cobble_{albedo,normal,roughness,ao}.png
 *   - fantasy_terrain_{albedo,normal,roughness,ao}.png
 *   - fantasy_bark_{albedo,normal,roughness,ao}.png
 *   - fantasy_foliage_{albedo,normal,roughness}.png
 *   - cloud_puff.png (256x256 RGBA soft volumetric billow for Drei <Clouds>)
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT_DIR = path.resolve('public/textures');
fs.mkdirSync(OUT_DIR, { recursive: true });

// ---- Pure JS PNG Writer (RGBA or RGB, 8-bit) ----
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combo = Buffer.concat([t, data]);
  crcBuf.writeUInt32BE(crc32(combo), 0);
  return Buffer.concat([len, combo, crcBuf]);
}
function writePNG(filename, width, height, rgbaData, hasAlpha = false) {
  const channels = hasAlpha ? 4 : 3;
  const stride = width * channels + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter: None
    for (let x = 0; x < width; x++) {
      const si = (y * width + x) * 4;
      const di = y * stride + 1 + x * channels;
      raw[di] = rgbaData[si];
      raw[di + 1] = rgbaData[si + 1];
      raw[di + 2] = rgbaData[si + 2];
      if (hasAlpha) raw[di + 3] = rgbaData[si + 3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = hasAlpha ? 6 : 2; // RGBA or RGB
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 6 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
  fs.writeFileSync(path.join(OUT_DIR, filename), png);
}

// ---- Tileable Hash & Periodic Multi-Octave Value Noise ----
function hash2(ix, iy, period, seed) {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function smooth(t) { return t * t * (3 - 2 * t); }
function tileNoise(u, v, period, seed) {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const a = hash2(ix, iy, period, seed);
  const b = hash2(ix + 1, iy, period, seed);
  const c = hash2(ix, iy + 1, period, seed);
  const d = hash2(ix + 1, iy + 1, period, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(u, v, basePeriod, octaves, seed) {
  let sum = 0, amp = 0.5, norm = 0, p = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += tileNoise(u, v, p, seed + o * 31) * amp;
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

function clamp(v, lo = 0, hi = 1) { return v < lo ? lo : v > hi ? hi : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function setPx(buf, w, x, y, r, g, b, a = 255) {
  const i = (y * w + x) * 4;
  buf[i] = clamp(r, 0, 255) | 0;
  buf[i + 1] = clamp(g, 0, 255) | 0;
  buf[i + 2] = clamp(b, 0, 255) | 0;
  buf[i + 3] = clamp(a, 0, 255) | 0;
}
function setGray(buf, w, x, y, val) {
  const c = clamp(val * 255, 0, 255) | 0;
  setPx(buf, w, x, y, c, c, c, 255);
}

// ---- Tangent-Space Sobel Normal Map from Heightfield ----
function saveNormalFromHeight(filename, w, h, height, strength = 4.0) {
  const out = new Uint8Array(w * h * 4);
  const smp = (x, y) => height[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = smp(x - 1, y - 1), t = smp(x, y - 1), tr = smp(x + 1, y - 1);
      const l = smp(x - 1, y), r = smp(x + 1, y);
      const bl = smp(x - 1, y + 1), b = smp(x, y + 1), br = smp(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dx, ny = dy, nz = 1.0; // OpenGL +Y up normal
      const inv = 1 / Math.hypot(nx, ny, nz);
      setPx(out, w, x, y, (nx * inv * 0.5 + 0.5) * 255, (ny * inv * 0.5 + 0.5) * 255, (nz * inv * 0.5 + 0.5) * 255);
    }
  }
  writePNG(filename, w, h, out);
}

const S = 512;

// 1. SCI-FI METAL GRATING & RIVETED TITANIUM DECK
{
  const alb = new Uint8Array(S * S * 4);
  const rgh = new Uint8Array(S * S * 4);
  const ao = new Uint8Array(S * S * 4);
  const met = new Uint8Array(S * S * 4);
  const hgt = new Float32Array(S * S);

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const brushed = fbm(u * 2, v * 12, 8, 3, 11);
      const grime = fbm(u, v, 6, 4, 23);
      const puddle = clamp((fbm(u, v, 4, 3, 37) - 0.56) * 5.0);

      // Panel grid (2x2 plates)
      const px = (x % 256), py = (y % 256);
      const edgeDist = Math.min(px, 255 - px, py, 255 - py);
      const seam = edgeDist < 5 ? 1 - edgeDist / 5 : 0;

      // Diamond plate tread studs inside inner quadrant
      const inTread = px > 24 && px < 232 && py > 24 && py < 232 && Math.abs(px - 128) > 10 && Math.abs(py - 128) > 10;
      const gx = (x % 32) - 16, gy = (y % 32) - 16;
      const d1 = Math.abs(gx + gy) < 3.2 && Math.abs(gx - gy) < 9.5;
      const d2 = Math.abs(gx - gy) < 3.2 && Math.abs(gx + gy) < 9.5;
      const parity = ((x >> 5) + (y >> 5)) & 1;
      const stud = inTread && (parity ? d1 : d2) ? 1 : 0;

      // Rivets at panel corners
      const rx = px < 128 ? px - 18 : px - 238;
      const ry = py < 128 ? py - 18 : py - 238;
      const rivet = Math.hypot(rx, ry) < 4.5 ? 1 - Math.hypot(rx, ry) / 4.5 : 0;

      // Subtle cyan circuit trace lines
      const circuit =
        (Math.abs(py - 128) < 2 && px > 18 && px < 238) ||
        (Math.abs(px - 128) < 2 && py > 18 && py < 238);

      let h = 0.52 + brushed * 0.08 - grime * 0.07 - seam * 0.44 + stud * 0.22 + rivet * 0.28;
      hgt[y * S + x] = clamp(h);

      let r = 34 + brushed * 16 - seam * 22 + stud * 18 + rivet * 28 - grime * 10;
      let g = 50 + brushed * 20 - seam * 30 + stud * 22 + rivet * 34 - grime * 12;
      let b = 68 + brushed * 26 - seam * 36 + stud * 26 + rivet * 38 - grime * 10;
      if (circuit) { r = 46; g = 185; b = 220; }
      if (puddle > 0.1) { r *= 1 - puddle * 0.2; g = lerp(g, 76, puddle * 0.2); b = lerp(b, 108, puddle * 0.25); }

      setPx(alb, S, x, y, r, g, b);
      setGray(rgh, S, x, y, lerp(0.32 + grime * 0.32 + seam * 0.45 - stud * 0.1, 0.08, puddle));
      setGray(ao, S, x, y, clamp(1.0 - seam * 0.65 - (inTread ? 0.06 : 0) + stud * 0.06));
      setGray(met, S, x, y, clamp(0.86 - seam * 0.55 - grime * 0.2 + rivet * 0.1));
    }
  }
  writePNG('scifi_metal_albedo.png', S, S, alb);
  writePNG('scifi_metal_roughness.png', S, S, rgh);
  writePNG('scifi_metal_ao.png', S, S, ao);
  writePNG('scifi_metal_metalness.png', S, S, met);
  saveNormalFromHeight('scifi_metal_normal.png', S, S, hgt, 4.2);
}

// 2. SCI-FI WET ASPHALT / CONCRETE ABYSS DECK
{
  const alb = new Uint8Array(S * S * 4);
  const rgh = new Uint8Array(S * S * 4);
  const ao = new Uint8Array(S * S * 4);
  const hgt = new Float32Array(S * S);

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const grit = fbm(u, v, 32, 3, 51);
      const patch = fbm(u, v, 6, 4, 67);
      const puddle = clamp((fbm(u, v, 3, 4, 83) - 0.50) * 4.2);

      // Concrete slab expansion joints
      const ex = Math.min(x % 256, 255 - (x % 256));
      const ey = Math.min(y % 256, 255 - (y % 256));
      const joint = Math.min(ex, ey) < 3 ? 1 - Math.min(ex, ey) / 3 : 0;

      // Faded industrial hazard lane stripe
      const stripe = y > 246 && y < 266 && ((x >> 5) & 1) === 0;

      const h = 0.5 + grit * 0.2 + patch * 0.12 - joint * 0.42 - puddle * 0.08;
      hgt[y * S + x] = clamp(h);

      let r = 18 + grit * 14 + patch * 10 - joint * 12;
      let g = 26 + grit * 16 + patch * 14 - joint * 14;
      let b = 38 + grit * 20 + patch * 18 - joint * 16;
      if (stripe) { r = lerp(r, 42, 0.55); g = lerp(g, 130, 0.55); b = lerp(b, 165, 0.55); }
      if (puddle > 0) { r *= 1 - puddle * 0.35; g = lerp(g, 48, puddle * 0.25); b = lerp(b, 74, puddle * 0.32); }

      setPx(alb, S, x, y, r, g, b);
      setGray(rgh, S, x, y, lerp(0.72 + grit * 0.18 - patch * 0.12, 0.06, puddle));
      setGray(ao, S, x, y, clamp(1.0 - joint * 0.62 - (1 - patch) * 0.15));
    }
  }
  writePNG('scifi_asphalt_albedo.png', S, S, alb);
  writePNG('scifi_asphalt_roughness.png', S, S, rgh);
  writePNG('scifi_asphalt_ao.png', S, S, ao);
  saveNormalFromHeight('scifi_asphalt_normal.png', S, S, hgt, 3.6);
}

// 3. SCI-FI CARBON-FIBER WALL PANELS
{
  const alb = new Uint8Array(S * S * 4);
  const rgh = new Uint8Array(S * S * 4);
  const met = new Uint8Array(S * S * 4);
  const hgt = new Float32Array(S * S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      // Twill weave 2x2 diagonal pattern
      const cx = (x >> 2), cy = (y >> 2);
      const twill = ((cx + cy) & 3) < 2;
      const fx = (x % 4) / 3, fy = (y % 4) / 3;
      const fiber = twill ? Math.sin(fx * Math.PI) : Math.sin(fy * Math.PI);
      const rib = (x % 128 < 4 || y % 128 < 4) ? 1 : 0;

      hgt[y * S + x] = clamp(0.45 + fiber * 0.25 - rib * 0.32);
      const base = (twill ? 28 : 18) + fiber * 16 - rib * 12;
      setPx(alb, S, x, y, base * 0.85, base * 1.05, base * 1.28);
      setGray(rgh, S, x, y, twill ? 0.24 : 0.42);
      setGray(met, S, x, y, rib ? 0.45 : 0.72);
    }
  }
  writePNG('scifi_carbon_albedo.png', S, S, alb);
  writePNG('scifi_carbon_roughness.png', S, S, rgh);
  writePNG('scifi_carbon_metalness.png', S, S, met);
  saveNormalFromHeight('scifi_carbon_normal.png', S, S, hgt, 3.2);
}

// 4. FANTASY MOSSY COBBLESTONE RUINS
{
  const alb = new Uint8Array(S * S * 4);
  const rgh = new Uint8Array(S * S * 4);
  const ao = new Uint8Array(S * S * 4);
  const hgt = new Float32Array(S * S);

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const warpX = (fbm(u, v, 8, 3, 101) - 0.5) * 14;
      const warpY = (fbm(u, v, 8, 3, 113) - 0.5) * 14;
      const wx = ((x + warpX) % S + S) % S;
      const wy = ((y + warpY) % S + S) % S;

      const rowH = 64;
      const colW = 128;
      const row = Math.floor(wy / rowH);
      const ox = (row & 1) * (colW / 2);
      const sx = (wx + ox) % colW;
      const sy = wy % rowH;
      const col = Math.floor(((wx + ox) % S) / colW);

      const dEdge = Math.min(sx, colW - sx, sy, rowH - sy);
      const bevel = clamp(dEdge / 10);
      const crack = clamp((0.08 - Math.abs(fbm(u, v, 10, 4, 131) - 0.5)) * 18);
      const stoneVar = hash2(col, row, 16, 149);
      const rockDetail = fbm(u, v, 24, 4, 157);
      const mossNoise = fbm(u, v, 8, 4, 173);
      const isMoss = clamp((1 - bevel) * 1.45 + (mossNoise - 0.56) * 2.4 + crack * 0.45);
      const goldLichen = clamp((fbm(u, v, 18, 3, 191) - 0.72) * 5.0);

      const h = lerp(0.18, 0.72 + stoneVar * 0.14 + rockDetail * 0.14 - crack * 0.35, bevel) + isMoss * 0.08;
      hgt[y * S + x] = clamp(h);

      let sr = 66 + stoneVar * 32 + rockDetail * 24 - crack * 38;
      let sg = 76 + stoneVar * 28 + rockDetail * 22 - crack * 42;
      let sb = 70 + stoneVar * 24 + rockDetail * 18 - crack * 36;
      // Blend lush emerald moss into crevices & edges
      sr = lerp(sr, 28 + rockDetail * 22, isMoss);
      sg = lerp(sg, 96 + mossNoise * 42, isMoss);
      sb = lerp(sb, 54 + rockDetail * 20, isMoss);
      // Tiny golden-amber lichen flecks
      sr = lerp(sr, 196, goldLichen * 0.55);
      sg = lerp(sg, 164, goldLichen * 0.55);
      sb = lerp(sb, 78, goldLichen * 0.35);

      setPx(alb, S, x, y, sr, sg, sb);
      setGray(rgh, S, x, y, lerp(0.76 + rockDetail * 0.18, 0.94, isMoss));
      setGray(ao, S, x, y, clamp(lerp(0.32, 1.0, bevel) - crack * 0.48));
    }
  }
  writePNG('fantasy_cobble_albedo.png', S, S, alb);
  writePNG('fantasy_cobble_roughness.png', S, S, rgh);
  writePNG('fantasy_cobble_ao.png', S, S, ao);
  saveNormalFromHeight('fantasy_cobble_normal.png', S, S, hgt, 5.2);
}

// 5. FANTASY FOREST FLOOR TERRAIN (Grass + Soil + Pebbles + Fallen Amber Leaves)
{
  const alb = new Uint8Array(S * S * 4);
  const rgh = new Uint8Array(S * S * 4);
  const ao = new Uint8Array(S * S * 4);
  const hgt = new Float32Array(S * S);

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const macro = fbm(u, v, 4, 4, 211);
      const fine = fbm(u, v, 24, 4, 223);
      const tuft = fbm(u, v, 40, 2, 239);
      const grassMask = clamp((macro - 0.36) * 3.2);
      const pebble = clamp((fbm(u, v, 32, 2, 251) - 0.74) * 7.0);
      const leaf = clamp((fbm(u, v, 20, 3, 263) - 0.73) * 6.5) * (1 - pebble);

      hgt[y * S + x] = clamp(0.35 + macro * 0.25 + fine * 0.15 + grassMask * 0.12 + pebble * 0.25);

      // Rich damp soil
      let r = 48 + fine * 26;
      let g = 38 + fine * 20;
      let b = 26 + fine * 14;
      // Lush mossy forest grass
      r = lerp(r, 24 + tuft * 30, grassMask);
      g = lerp(g, 76 + tuft * 48 + macro * 18, grassMask);
      b = lerp(b, 38 + tuft * 18, grassMask);
      // Small forest pebbles
      r = lerp(r, 108, pebble * 0.7);
      g = lerp(g, 112, pebble * 0.7);
      b = lerp(b, 104, pebble * 0.7);
      // Fallen amber leaves
      r = lerp(r, 184, leaf * 0.75);
      g = lerp(g, 118, leaf * 0.75);
      b = lerp(b, 38, leaf * 0.7);

      setPx(alb, S, x, y, r, g, b);
      setGray(rgh, S, x, y, clamp(0.84 + fine * 0.12 - pebble * 0.22));
      setGray(ao, S, x, y, clamp(0.68 + macro * 0.24 + pebble * 0.08 - (1 - fine) * 0.12));
    }
  }
  writePNG('fantasy_terrain_albedo.png', S, S, alb);
  writePNG('fantasy_terrain_roughness.png', S, S, rgh);
  writePNG('fantasy_terrain_ao.png', S, S, ao);
  saveNormalFromHeight('fantasy_terrain_normal.png', S, S, hgt, 4.4);
}

// 6. FANTASY WEATHERED TREE BARK
{
  const alb = new Uint8Array(S * S * 4);
  const rgh = new Uint8Array(S * S * 4);
  const ao = new Uint8Array(S * S * 4);
  const hgt = new Float32Array(S * S);

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const ridge = fbm(u * 3.0, v * 0.5, 12, 4, 307);
      const fiber = fbm(u * 2.0, v, 24, 3, 313);
      const moss = clamp((fbm(u, v, 8, 3, 331) - 0.62) * 3.6) * (1 - ridge);
      const groove = clamp((0.52 - ridge) * 3.2);

      hgt[y * S + x] = clamp(ridge * 0.72 + fiber * 0.28);

      let r = lerp(62 + fiber * 24, 24, groove * 0.75);
      let g = lerp(46 + fiber * 18, 19, groove * 0.75);
      let b = lerp(34 + fiber * 12, 14, groove * 0.75);
      r = lerp(r, 34, moss * 0.75);
      g = lerp(g, 98, moss * 0.85);
      b = lerp(b, 56, moss * 0.75);

      setPx(alb, S, x, y, r, g, b);
      setGray(rgh, S, x, y, 0.88 + groove * 0.1);
      setGray(ao, S, x, y, clamp(1.0 - groove * 0.58));
    }
  }
  writePNG('fantasy_bark_albedo.png', S, S, alb);
  writePNG('fantasy_bark_roughness.png', S, S, rgh);
  writePNG('fantasy_bark_ao.png', S, S, ao);
  saveNormalFromHeight('fantasy_bark_normal.png', S, S, hgt, 6.0);
}

// 7. FANTASY PAINTERLY FOLIAGE LEAF CLUSTERS
{
  const alb = new Uint8Array(S * S * 4);
  const rgh = new Uint8Array(S * S * 4);
  const hgt = new Float32Array(S * S);

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const leaves = fbm(u, v, 18, 4, 401);
      const gold = clamp((fbm(u, v, 10, 3, 419) - 0.65) * 4.0);
      hgt[y * S + x] = leaves;
      const r = lerp(18 + leaves * 38, 168, gold * 0.45);
      const g = lerp(64 + leaves * 86, 152, gold * 0.35);
      const b = lerp(34 + leaves * 38, 46, gold * 0.4);
      setPx(alb, S, x, y, r, g, b);
      setGray(rgh, S, x, y, 0.74 + (1 - leaves) * 0.18);
    }
  }
  writePNG('fantasy_foliage_albedo.png', S, S, alb);
  writePNG('fantasy_foliage_roughness.png', S, S, rgh);
  saveNormalFromHeight('fantasy_foliage_normal.png', S, S, hgt, 4.5);
}

// 8. LOCAL VOLUMETRIC CLOUD PUFF (256x256 RGBA — zero external Drei CDN requests!)
{
  const CS = 256;
  const out = new Uint8Array(CS * CS * 4);
  for (let y = 0; y < CS; y++) {
    const dy = (y / (CS - 1)) * 2 - 1;
    for (let x = 0; x < CS; x++) {
      const dx = (x / (CS - 1)) * 2 - 1;
      const dist = Math.hypot(dx, dy);
      const n = fbm(x / CS, y / CS, 4, 4, 509);
      const radial = clamp(1 - dist);
      const alpha = clamp((radial * radial * 1.35 + (n - 0.48) * 0.65) * radial);
      const shade = clamp(0.84 + n * 0.18 - dy * 0.08);
      setPx(out, CS, x, y, shade * 255, shade * 252, shade * 246, alpha * 235);
    }
  }
  writePNG('cloud_puff.png', CS, CS, out, true);
}

// 9. SEAMLESS PUDDLE MASK & ROUGHNESS MAP (512x512 — mirror pools vs damp stone/steel)
{
  const mask = new Uint8Array(S * S * 4);
  const rough = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const n1 = fbm(u, v, 3, 4, 613);
      const n2 = fbm(u, v, 8, 3, 641);
      const pool = clamp((n1 * 0.78 + n2 * 0.22 - 0.44) * 5.2);
      const soft = smooth(pool);
      // Mask: 1 inside water pool, 0 on dry/damp surrounding deck
      setGray(mask, S, x, y, soft);
      // Roughness: 0.05 mirror water inside pool, 0.46 damp sheen outside
      setGray(rough, S, x, y, lerp(0.46 + n2 * 0.09, 0.05 + n2 * 0.04, soft));
    }
  }
  writePNG('puddle_mask.png', S, S, mask);
  writePNG('puddle_roughness.png', S, S, rough);
}

console.log('Generated all tileable PBR PNG textures in', OUT_DIR);
