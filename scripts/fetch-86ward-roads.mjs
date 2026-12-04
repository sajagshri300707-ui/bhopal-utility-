import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('data/bhopal/osm/bhopal_all_86wards_roads.json');
const query = `[out:json][timeout:90];
way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)$"](23.110,77.260,23.340,77.540);
out body geom;`;

const endpoints = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

for (const url of endpoints) {
  try {
    console.log(`Querying ${url}...`);
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 45000);
    const res = await fetch(url, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        Accept: 'application/json',
        'User-Agent': 'GroundTruthBhopal/1.0 (municipal-digital-twin)',
      },
      body: 'data=' + encodeURIComponent(query),
    });
    clearTimeout(t);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const ways = (data.elements || []).filter((el) => el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 2);
    console.log(`Fetched ${ways.length} OSM road ways across all 86 Bhopal wards.`);
    fs.writeFileSync(OUT, JSON.stringify({ elements: ways }));
    console.log(`Saved -> ${OUT}`);
    process.exit(0);
  } catch (err) {
    console.error(`Failed on ${url}:`, err.message);
  }
}
process.exit(1);
