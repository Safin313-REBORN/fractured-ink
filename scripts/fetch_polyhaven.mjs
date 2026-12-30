import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const UA = 'FracturedInk-AssetBuilder/1.0';

const TEXTURES = [
  'asphalt_02',
  'concrete_floor_worn_001',
  'metal_plate',
  'cobblestone_floor_08',
  'forest_ground_04',
  'bark_brown_02',
  'rough_linen',
];

const SKIES = [
  'qwantani_dusk_2_puresky',
  'kloppenheim_02_puresky',
];

const MODELS = [
  'street_lamp_01',
  'concrete_road_barrier',
  'Barrel_01',
  'utility_box_01',
  'exterior_aircon_unit',
  'boulder_01',
  'tree_stump_01',
  'shrub_02',
];

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function downloadFile(url, dest) {
  if (fs.existsSync(dest) && fs.statSync(dest).size > 256) {
    return; // idempotent skip
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
}

async function fetchTextures() {
  for (const slug of TEXTURES) {
    const manifest = await fetchJson(`https://api.polyhaven.com/files/${slug}`);
    const outDir = path.join(ROOT, 'public', 'textures', 'ph', slug);
    const mapSpec = [
      ['Diffuse', 'diff.jpg'],
      ['nor_gl', 'nor.jpg'],
      ['Rough', 'rough.jpg'],
      ['AO', 'ao.jpg'],
    ];
    for (const [key, fname] of mapSpec) {
      const entry = manifest[key]?.['1k']?.jpg;
      if (!entry?.url) {
        console.log(`  [tex] ${slug} missing ${key} 1k jpg`);
        continue;
      }
      await downloadFile(entry.url, path.join(outDir, fname));
    }
    console.log(`[tex OK] ${slug}`);
  }
}

async function fetchSkies() {
  const outDir = path.join(ROOT, 'public', 'textures', 'ph', 'skies');
  for (const slug of SKIES) {
    const manifest = await fetchJson(`https://api.polyhaven.com/files/${slug}`);
    const url = manifest.hdri?.['2k']?.hdr?.url;
    if (!url) throw new Error(`Missing 2k HDR for ${slug}`);
    await downloadFile(url, path.join(outDir, `${slug}_2k.hdr`));
    console.log(`[sky OK] ${slug}_2k.hdr`);
  }
}

async function fetchModels() {
  for (const slug of MODELS) {
    const manifest = await fetchJson(`https://api.polyhaven.com/files/${slug}`);
    const gltfInfo = manifest.gltf?.['1k']?.gltf;
    if (!gltfInfo?.url) throw new Error(`Missing 1k gltf for ${slug}`);
    const outDir = path.join(ROOT, 'public', 'models', 'ph', slug);
    await downloadFile(gltfInfo.url, path.join(outDir, `${slug}.gltf`));
    const includes = gltfInfo.include || {};
    for (const [relPath, info] of Object.entries(includes)) {
      await downloadFile(info.url, path.join(outDir, relPath));
    }
    console.log(`[model OK] ${slug} (${Object.keys(includes).length + 1} files)`);
  }
}

(async () => {
  await fetchTextures();
  await fetchSkies();
  await fetchModels();
  console.log('ALL POLY HAVEN CC0 ASSETS READY.');
})().catch((err) => {
  console.error('FETCH FAILED:', err);
  process.exit(1);
});
