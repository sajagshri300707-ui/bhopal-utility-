import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve('data/bhopal');
const OSM_DIR = path.join(OUT_DIR, 'osm');

async function fetchJson(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'GroundTruth-Bhopal-Builder/1.0', ...(opts.headers || {}) },
    method: opts.method || 'GET',
    body: opts.body,
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} for ${url}: ${txt.slice(0, 180)}`);
  }
  return res.json();
}

function overpassToGeoJson(osm) {
  const nodes = new Map();
  for (const el of osm.elements || []) {
    if (el.type === 'node') nodes.set(el.id, [el.lon, el.lat]);
  }
  const features = [];
  for (const el of osm.elements || []) {
    if (el.type === 'node' && el.tags && Object.keys(el.tags).length > 0) {
      features.push({
        type: 'Feature',
        id: `node/${el.id}`,
        properties: { osm_id: el.id, osm_type: 'node', ...el.tags },
        geometry: { type: 'Point', coordinates: [el.lon, el.lat] },
      });
    } else if (el.type === 'way' && Array.isArray(el.nodes) && el.nodes.length >= 2) {
      const coords = el.nodes.map((id) => nodes.get(id)).filter(Boolean);
      if (coords.length < 2) continue;
      const isClosed =
        coords.length >= 4 &&
        coords[0][0] === coords[coords.length - 1][0] &&
        coords[0][1] === coords[coords.length - 1][1];
      const isArea =
        isClosed &&
        el.tags &&
        (el.tags.building || el.tags.natural || el.tags.landuse || el.tags.leisure || el.tags.water || el.tags.amenity);
      features.push({
        type: 'Feature',
        id: `way/${el.id}`,
        properties: { osm_id: el.id, osm_type: 'way', ...(el.tags || {}) },
        geometry: isArea
          ? { type: 'Polygon', coordinates: [coords] }
          : { type: 'LineString', coordinates: coords },
      });
    }
  }
  return features;
}

async function queryOverpass(label, ql) {
  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  ];
  let lastErr;
  for (const ep of endpoints) {
    try {
      console.log(`[Overpass] ${label} via ${new URL(ep).hostname}...`);
      const data = await fetchJson(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(ql),
      });
      return overpassToGeoJson(data);
    } catch (e) {
      lastErr = e;
      console.warn(`  -> failed: ${e.message}`);
    }
  }
  throw lastErr;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 1. Tiled Bhopal core buildings (3x2 grid over 23.205..23.265, 77.385..77.460)
const latSteps = [23.205, 23.225, 23.245, 23.265];
const lonSteps = [77.385, 77.422, 77.460];
const buildingMap = new Map();

for (let i = 0; i < latSteps.length - 1; i++) {
  for (let j = 0; j < lonSteps.length - 1; j++) {
    const bbox = `${latSteps[i]},${lonSteps[j]},${latSteps[i + 1]},${lonSteps[j + 1]}`;
    const ql = `[out:json][timeout:60];(way["building"](${bbox}););out body;>;out skel qt;`;
    try {
      const feats = await queryOverpass(`buildings tile (${i},${j})`, ql);
      for (const f of feats) {
        if (f.geometry.type === 'Polygon') buildingMap.set(f.id, f);
      }
      console.log(`  -> tile (${i},${j}) got ${feats.length} features (total unique polygons: ${buildingMap.size})`);
    } catch (e) {
      console.error(`  -> tile (${i},${j}) error: ${e.message}`);
    }
    await sleep(1500);
  }
}

const buildingsGj = { type: 'FeatureCollection', features: Array.from(buildingMap.values()) };
await fs.writeFile(path.join(OSM_DIR, 'bhopal_core_buildings.geojson'), JSON.stringify(buildingsGj));
console.log(`Saved bhopal_core_buildings.geojson: ${buildingsGj.features.length} building polygons`);

// 2. Metro lines, parks/green spaces, drinking water points in Bhopal
try {
  const qlExtra = `[out:json][timeout:60];
(
  way["railway"~"^(construction|light_rail|subway|rail)$"](23.12,77.28,23.36,77.54);
  node["railway"~"^(station|halt|subway_entrance)$"](23.12,77.28,23.36,77.54);
  node["station"](23.12,77.28,23.36,77.54);
  way["leisure"~"^(park|garden)$"](23.20,77.37,23.27,77.47);
  node["amenity"="drinking_water"](23.12,77.28,23.36,77.54);
);
out body; >; out skel qt;`;
  const extraFeats = await queryOverpass('metro_parks_waterpoints', qlExtra);
  const extraGj = { type: 'FeatureCollection', features: extraFeats };
  await fs.writeFile(path.join(OSM_DIR, 'bhopal_transit_and_parks.geojson'), JSON.stringify(extraGj));
  console.log(`Saved bhopal_transit_and_parks.geojson: ${extraFeats.length} features`);
} catch (e) {
  console.error(`Extra OSM query failed: ${e.message}`);
}

// 3. Elevation grids (500 points each, 5 requests of 100 points, 1.5s apart -> total 10 requests)
async function fetchElevationGrid(name, minLat, maxLat, minLon, maxLon, rows, cols) {
  const points = [];
  for (let r = 0; r < rows; r++) {
    const lat = +(minLat + (r / (rows - 1)) * (maxLat - minLat)).toFixed(5);
    for (let c = 0; c < cols; c++) {
      const lon = +(minLon + (c / (cols - 1)) * (maxLon - minLon)).toFixed(5);
      points.push({ lat, lon });
    }
  }
  const elevations = [];
  for (let i = 0; i < points.length; i += 100) {
    const batch = points.slice(i, i + 100);
    const lats = batch.map((p) => p.lat).join(',');
    const lons = batch.map((p) => p.lon).join(',');
    const data = await fetchJson(`https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lons}`);
    elevations.push(...(data.elevation || []));
    await sleep(1500);
  }
  const grid = {
    meta: { minLat, maxLat, minLon, maxLon, rows, cols, totalPoints: points.length, source: 'Copernicus DEM via Open-Meteo' },
    elevations,
  };
  await fs.writeFile(path.join(OUT_DIR, name), JSON.stringify(grid));
  const valid = elevations.filter((v) => typeof v === 'number');
  console.log(`Saved ${name}: ${valid.length} pts, min=${Math.min(...valid)}m, max=${Math.max(...valid)}m`);
}

try {
  await fetchElevationGrid('bhopal_dem_city_22x22.json', 23.14, 23.34, 77.30, 77.52, 22, 22);
  await sleep(3000);
  await fetchElevationGrid('bhopal_dem_core_22x22.json', 23.205, 23.265, 77.385, 77.460, 22, 22);
} catch (e) {
  console.error(`DEM failed: ${e.message}`);
}
