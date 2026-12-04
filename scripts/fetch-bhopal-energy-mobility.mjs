import fs from 'node:fs/promises';
import path from 'node:path';

const OSM_DIR = path.resolve('data/bhopal/osm');
const BBOX = '23.15,77.32,23.32,77.50';

function overpassToGeoJson(osm) {
  const nodes = new Map();
  for (const el of osm.elements || []) if (el.type === 'node') nodes.set(el.id, [el.lon, el.lat]);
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
      features.push({
        type: 'Feature',
        id: `way/${el.id}`,
        properties: { osm_id: el.id, osm_type: 'way', ...(el.tags || {}) },
        geometry: { type: 'LineString', coordinates: coords },
      });
    }
  }
  return { type: 'FeatureCollection', features };
}

async function queryFast(name, ql) {
  for (const ep of ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']) {
    try {
      const res = await fetch(ep, {
        method: 'POST',
        signal: AbortSignal.timeout(30000),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'GroundTruth-Bhopal-Builder/1.0' },
        body: 'data=' + encodeURIComponent(ql),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const gj = overpassToGeoJson(await res.json());
      if (gj.features.length > 0) {
        const str = JSON.stringify(gj);
        await fs.writeFile(path.join(OSM_DIR, name), str, 'utf8');
        const breakdown = {};
        for (const f of gj.features) {
          const p = f.properties;
          const k = p.power ? `power:${p.power}` : p.amenity ? `amenity:${p.amenity}` : p.highway ? `highway:${p.highway}` : p['generator:source'] ? 'solar' : 'other';
          breakdown[k] = (breakdown[k] || 0) + 1;
        }
        console.log(`Saved ${name}: ${gj.features.length} features`, breakdown);
        return true;
      }
    } catch (e) {
      console.warn(`${name} (${new URL(ep).hostname}): ${e.message}`);
    }
  }
  return false;
}

const ok1 = await queryFast(
  'bhopal_energy_power_gas.geojson',
  `[out:json][timeout:30];(way["power"="line"](${BBOX});node["amenity"="fuel"](${BBOX});node["amenity"="charging_station"](${BBOX});node["generator:source"="solar"](${BBOX}););out body;>;out skel qt;`
);
if (!ok1) await fs.rm(path.join(OSM_DIR, 'bhopal_energy_power_gas.geojson'), { force: true });

const ok2 = await queryFast(
  'bhopal_mobility_details.geojson',
  `[out:json][timeout:30];(node["highway"="bus_stop"](${BBOX});node["highway"="traffic_signals"](${BBOX});node["amenity"="parking"](${BBOX}););out body;>;out skel qt;`
);
if (!ok2) await fs.rm(path.join(OSM_DIR, 'bhopal_mobility_details.geojson'), { force: true });
