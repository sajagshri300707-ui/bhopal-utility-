import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve('data/bhopal');
await fs.mkdir(OUT_DIR, { recursive: true });

const report = [];

async function fetchJson(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'GroundTruth-Bhopal-Builder/1.0', ...(opts.headers || {}) },
    method: opts.method || 'GET',
    body: opts.body,
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} for ${url}: ${txt.slice(0, 200)}`);
  }
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'GroundTruth-Bhopal-Builder/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

function summarizeGeoJson(name, gj) {
  const features = gj?.features || [];
  const geomTypes = {};
  const sampleProps = features[0]?.properties ? Object.keys(features[0].properties) : [];
  for (const f of features) {
    const t = f?.geometry?.type || 'None';
    geomTypes[t] = (geomTypes[t] || 0) + 1;
  }
  return { name, featureCount: features.length, geomTypes, sampleProps };
}

// Convert Overpass JSON (nodes + ways) to lightweight GeoJSON FeatureCollection
function overpassToGeoJson(osm) {
  const nodes = new Map();
  for (const el of osm.elements || []) {
    if (el.type === 'node') {
      nodes.set(el.id, [el.lon, el.lat]);
    }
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
        (el.tags.building || el.tags.natural || el.tags.landuse || el.tags.water || el.tags.amenity || el.tags.man_made === 'wastewater_plant' || el.tags.man_made === 'water_works');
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
  return { type: 'FeatureCollection', features };
}

async function queryOverpass(label, ql) {
  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  ];
  let lastErr;
  for (const ep of endpoints) {
    try {
      console.log(`[Overpass] Querying ${label} via ${ep}...`);
      const data = await fetchJson(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(ql),
      });
      return overpassToGeoJson(data);
    } catch (e) {
      lastErr = e;
      console.warn(`[Overpass] Failed on ${ep}: ${e.message}`);
    }
  }
  throw lastErr;
}

// 1. DataMeet Municipal Spatial Data - Bhopal
try {
  console.log('1. Fetching DataMeet Bhopal folder listing...');
  const files = await fetchJson('https://api.github.com/repos/datameet/Municipal_Spatial_Data/contents/Bhopal');
  const dmDir = path.join(OUT_DIR, 'datameet');
  await fs.mkdir(dmDir, { recursive: true });
  for (const f of files) {
    if (!f.download_url) continue;
    const raw = await fetchText(f.download_url);
    const outPath = path.join(dmDir, f.name);
    await fs.writeFile(outPath, raw, 'utf8');
    if (f.name.endsWith('.geojson')) {
      const gj = JSON.parse(raw);
      report.push({ source: 'DataMeet', file: f.name, bytes: raw.length, ...summarizeGeoJson(f.name, gj) });
    } else {
      report.push({ source: 'DataMeet', file: f.name, bytes: raw.length });
    }
  }
} catch (e) {
  report.push({ source: 'DataMeet', error: e.message });
}

// 2. BharatViz Gist (Bhopal wards)
try {
  console.log('2. Fetching BharatViz Bhopal Gist...');
  const gist = await fetchJson('https://api.github.com/gists/081d56fd97703f70c578ff87de677ebc');
  const bvDir = path.join(OUT_DIR, 'bharatviz');
  await fs.mkdir(bvDir, { recursive: true });
  for (const [fname, meta] of Object.entries(gist.files || {})) {
    if (fname.toLowerCase().includes('bhopal')) {
      const raw = await fetchText(meta.raw_url);
      await fs.writeFile(path.join(bvDir, fname), raw, 'utf8');
      const gj = JSON.parse(raw);
      report.push({ source: 'BharatViz Gist', file: fname, bytes: raw.length, ...summarizeGeoJson(fname, gj) });
    }
  }
} catch (e) {
  report.push({ source: 'BharatViz Gist', error: e.message });
}

// 3. Overpass API queries for Bhopal
const osmDir = path.join(OUT_DIR, 'osm');
await fs.mkdir(osmDir, { recursive: true });

const osmQueries = [
  {
    name: 'bhopal_water_bodies.geojson',
    ql: `[out:json][timeout:60];
(
  way["natural"="water"](23.12,77.28,23.36,77.54);
  way["waterway"](23.12,77.28,23.36,77.54);
);
out body; >; out skel qt;`,
  },
  {
    name: 'bhopal_major_roads.geojson',
    ql: `[out:json][timeout:60];
(
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"](23.12,77.28,23.36,77.54);
);
out body; >; out skel qt;`,
  },
  {
    name: 'bhopal_utilities_and_civic.geojson',
    ql: `[out:json][timeout:60];
(
  node["man_made"~"^(water_tower|water_works|wastewater_plant|reservoir_covered|pipeline|manhole|pumping_station|monitoring_station)$"](23.12,77.28,23.36,77.54);
  way["man_made"~"^(water_tower|water_works|wastewater_plant|reservoir_covered|pipeline|pumping_station)$"](23.12,77.28,23.36,77.54);
  node["power"~"^(substation|plant|transformer)$"](23.12,77.28,23.36,77.54);
  way["power"~"^(substation|plant)$"](23.12,77.28,23.36,77.54);
  node["amenity"~"^(hospital|fire_station)$"](23.12,77.28,23.36,77.54);
  node["station"="subway"](23.12,77.28,23.36,77.54);
  node["railway"="station"](23.12,77.28,23.36,77.54);
  way["railway"="subway"](23.12,77.28,23.36,77.54);
);
out body; >; out skel qt;`,
  },
  {
    // Core urban zone: Upper/Lower Lake edge, TT Nagar, New Market, Arera Colony, MP Nagar, Habibganj/Rani Kamalapati
    name: 'bhopal_core_streets.geojson',
    ql: `[out:json][timeout:60];
(
  way["highway"](23.205,77.385,23.265,77.460);
);
out body; >; out skel qt;`,
  },
  {
    name: 'bhopal_core_buildings.geojson',
    ql: `[out:json][timeout:90];
(
  way["building"](23.210,77.390,23.260,77.455);
);
out body; >; out skel qt;`,
  },
];

for (const q of osmQueries) {
  try {
    const gj = await queryOverpass(q.name, q.ql);
    const jsonStr = JSON.stringify(gj);
    await fs.writeFile(path.join(osmDir, q.name), jsonStr, 'utf8');
    report.push({ source: 'OSM Overpass', file: q.name, bytes: jsonStr.length, ...summarizeGeoJson(q.name, gj) });
  } catch (e) {
    report.push({ source: 'OSM Overpass', file: q.name, error: e.message });
  }
}

// 4. Copernicus DEM Elevation Grids via Open-Meteo Elevation API
async function fetchElevationGrid(name, minLat, maxLat, minLon, maxLon, rows, cols) {
  const points = [];
  for (let r = 0; r < rows; r++) {
    const lat = +(minLat + (r / (rows - 1)) * (maxLat - minLat)).toFixed(5);
    for (let c = 0; c < cols; c++) {
      const lon = +(minLon + (c / (cols - 1)) * (maxLon - minLon)).toFixed(5);
      points.push({ r, c, lat, lon });
    }
  }
  const elevations = [];
  for (let i = 0; i < points.length; i += 100) {
    const batch = points.slice(i, i + 100);
    const lats = batch.map((p) => p.lat).join(',');
    const lons = batch.map((p) => p.lon).join(',');
    const data = await fetchJson(`https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lons}`);
    elevations.push(...(data.elevation || []));
  }
  const grid = {
    meta: { minLat, maxLat, minLon, maxLon, rows, cols, totalPoints: points.length, source: 'Copernicus DEM via Open-Meteo' },
    elevations,
  };
  const out = JSON.stringify(grid);
  await fs.writeFile(path.join(OUT_DIR, name), out, 'utf8');
  const valid = elevations.filter((v) => typeof v === 'number');
  report.push({
    source: 'Open-Meteo DEM',
    file: name,
    bytes: out.length,
    points: valid.length,
    minElevM: Math.min(...valid),
    maxElevM: Math.max(...valid),
  });
}

try {
  console.log('4. Fetching Bhopal city-wide & core Copernicus DEM elevation grids...');
  await fetchElevationGrid('bhopal_dem_city_40x40.json', 23.14, 23.34, 77.30, 77.52, 40, 40);
  await fetchElevationGrid('bhopal_dem_core_30x30.json', 23.205, 23.265, 77.385, 77.460, 30, 30);
} catch (e) {
  report.push({ source: 'Open-Meteo DEM', error: e.message });
}

// 5. Historical Rainfall & Soil Moisture for Bhopal (2023-01-01 to 2026-11-30)
try {
  console.log('5. Fetching Bhopal historical rainfall & soil moisture...');
  const weather = await fetchJson(
    'https://archive-api.open-meteo.com/v1/archive?latitude=23.2599&longitude=77.4126&start_date=2023-01-01&end_date=2026-11-30&daily=precipitation_sum,rain_sum&timezone=Asia%2FKolkata'
  );
  const out = JSON.stringify(weather);
  await fs.writeFile(path.join(OUT_DIR, 'bhopal_rainfall_2023_2026.json'), out, 'utf8');
  report.push({
    source: 'Open-Meteo Archive',
    file: 'bhopal_rainfall_2023_2026.json',
    bytes: out.length,
    days: weather?.daily?.time?.length || 0,
  });
} catch (e) {
  report.push({ source: 'Open-Meteo Archive', error: e.message });
}

await fs.writeFile(path.join(OUT_DIR, 'dataset_report.json'), JSON.stringify(report, null, 2), 'utf8');
console.log('\n=== DATASET REPORT ===');
console.log(JSON.stringify(report, null, 2));
