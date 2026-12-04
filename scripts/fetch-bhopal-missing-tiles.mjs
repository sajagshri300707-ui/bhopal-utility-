import fs from 'node:fs/promises';
import path from 'node:path';

const OSM_DIR = path.resolve('data/bhopal/osm');
const existingPath = path.join(OSM_DIR, 'bhopal_core_buildings.geojson');
const existing = JSON.parse(await fs.readFile(existingPath, 'utf8'));
const buildingMap = new Map(existing.features.map((f) => [f.id, f]));
console.log(`Loaded existing buildings: ${buildingMap.size}`);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function queryTile(bbox) {
  const ql = `[out:json][timeout:60];(way["building"](${bbox}););out body;>;out skel qt;`;
  for (const ep of ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter']) {
    try {
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'GroundTruth-Bhopal-Builder/1.0' },
        body: 'data=' + encodeURIComponent(ql),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const osm = await res.json();
      const nodes = new Map();
      for (const el of osm.elements || []) if (el.type === 'node') nodes.set(el.id, [el.lon, el.lat]);
      let added = 0;
      for (const el of osm.elements || []) {
        if (el.type === 'way' && Array.isArray(el.nodes) && el.nodes.length >= 4) {
          const coords = el.nodes.map((id) => nodes.get(id)).filter(Boolean);
          if (coords.length >= 4) {
            const id = `way/${el.id}`;
            if (!buildingMap.has(id)) added++;
            buildingMap.set(id, {
              type: 'Feature',
              id,
              properties: { osm_id: el.id, osm_type: 'way', ...(el.tags || {}) },
              geometry: { type: 'Polygon', coordinates: [coords] },
            });
          }
        }
      }
      console.log(`bbox ${bbox} via ${new URL(ep).hostname}: +${added} (total: ${buildingMap.size})`);
      return;
    } catch (e) {
      console.warn(`  retry ${bbox} (${new URL(ep).hostname}): ${e.message}`);
    }
  }
}

// Split missing regions:
// (1,0): 23.225..23.245, 77.385..77.422 (TT Nagar, New Market, Lower Lake West) -> 2x2
// (1,1): 23.225..23.245, 77.422..77.460 (MP Nagar, Board Office, Subhash Nagar) -> 2x2
// (2,1): 23.245..23.265, 77.422..77.460 (Old City East, Railway Station, Jahangirabad) -> 2x2
const regions = [
  [23.225, 23.245, 77.385, 77.422],
  [23.225, 23.245, 77.422, 77.460],
  [23.245, 23.265, 77.422, 77.460],
];

for (const [s, n, w, e] of regions) {
  const midLat = +((s + n) / 2).toFixed(4);
  const midLon = +((w + e) / 2).toFixed(4);
  const subBoxes = [
    `${s},${w},${midLat},${midLon}`,
    `${s},${midLon},${midLat},${e}`,
    `${midLat},${w},${n},${midLon}`,
    `${midLat},${midLon},${n},${e}`,
  ];
  for (const b of subBoxes) {
    await queryTile(b);
    await sleep(1200);
  }
}

await fs.writeFile(existingPath, JSON.stringify({ type: 'FeatureCollection', features: Array.from(buildingMap.values()) }));
console.log(`Final bhopal_core_buildings.geojson: ${buildingMap.size} unique building polygons`);
