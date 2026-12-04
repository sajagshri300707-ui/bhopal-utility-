import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve('data/bhopal');
const OSM_DIR = path.join(OUT_DIR, 'osm');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
        (el.tags.building ||
          el.tags.natural ||
          el.tags.landuse ||
          el.tags.leisure ||
          el.tags.amenity ||
          el.tags.man_made === 'works' ||
          el.tags.power === 'plant' ||
          el.tags.power === 'substation');
      features.push({
        type: 'Feature',
        id: `way/${el.id}`,
        properties: { osm_id: el.id, osm_type: 'way', ...(el.tags || {}) },
        geometry: isArea ? { type: 'Polygon', coordinates: [coords] } : { type: 'LineString', coordinates: coords },
      });
    }
  }
  return { type: 'FeatureCollection', features };
}

async function queryOverpass(label, ql) {
  const endpoints = [
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass-api.de/api/interpreter',
  ];
  let lastErr;
  for (const ep of endpoints) {
    try {
      console.log(`[Overpass] ${label} via ${new URL(ep).hostname}...`);
      const res = await fetch(ep, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'GroundTruth-Bhopal-Builder/1.0',
        },
        body: 'data=' + encodeURIComponent(ql),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return overpassToGeoJson(data);
    } catch (e) {
      lastErr = e;
      console.warn(`  -> failed (${new URL(ep).hostname}): ${e.message}`);
    }
  }
  throw lastErr;
}

const BBOX = '23.12,77.28,23.36,77.54';

const queries = [
  {
    name: 'bhopal_energy_power_gas.geojson',
    // Cat 1 (Electricity lines, towers, poles, solar, EV) + Cat 7 (Gas/CNG/fuel)
    ql: `[out:json][timeout:60];
(
  way["power"~"^(line|minor_line|cable|substation|plant)$"](${BBOX});
  node["power"~"^(tower|pole|substation|transformer|generator|switchgear)$"](${BBOX});
  node["generator:source"="solar"](${BBOX});
  way["generator:source"="solar"](${BBOX});
  node["amenity"="charging_station"](${BBOX});
  node["highway"="street_lamp"](${BBOX});
  node["amenity"="fuel"](${BBOX});
  way["amenity"="fuel"](${BBOX});
  node["shop"="gas"](${BBOX});
);
out body; >; out skel qt;`,
  },
  {
    name: 'bhopal_telecom_connectivity.geojson',
    // Cat 5: Telecom towers, masts, telecom offices, public Wi-Fi
    ql: `[out:json][timeout:60];
(
  node["man_made"~"^(mast|communications_tower|tower)$"](${BBOX});
  way["man_made"~"^(mast|communications_tower|tower)$"](${BBOX});
  node["tower:type"="communication"](${BBOX});
  node["telecom"](${BBOX});
  way["telecom"](${BBOX});
  node["office"="telecommunication"](${BBOX});
  node["internet_access"="wlan"](${BBOX});
);
out body; >; out skel qt;`,
  },
  {
    name: 'bhopal_mobility_details.geojson',
    // Cat 6: Bridges, flyovers, signals, bus stops, parking, crossings
    ql: `[out:json][timeout:60];
(
  way["bridge"="yes"](${BBOX});
  way["tunnel"="yes"](${BBOX});
  node["highway"="traffic_signals"](${BBOX});
  node["highway"="bus_stop"](${BBOX});
  node["public_transport"="platform"](${BBOX});
  node["amenity"="parking"](${BBOX});
  way["amenity"="parking"](${BBOX});
  node["railway"="level_crossing"](${BBOX});
);
out body; >; out skel qt;`,
  },
  {
    name: 'bhopal_public_emergency_waste_industry.geojson',
    // Cat 10 (Public/Emergency) + Cat 11 (Waste) + Cat 12 (Industry) + Cat 8/9 Landuse
    ql: `[out:json][timeout:60];
(
  node["amenity"~"^(police|fire_station|clinic|doctors|school|college|university|community_centre|toilets|waste_basket|waste_disposal|recycling)$"](${BBOX});
  way["amenity"~"^(police|fire_station|school|college|university|community_centre|waste_disposal|recycling)$"](${BBOX});
  node["office"="government"](${BBOX});
  way["office"="government"](${BBOX});
  way["landuse"~"^(industrial|landfill|forest|commercial|residential|institutional|construction)$"](${BBOX});
  way["natural"~"^(wood|wetland|scrub)$"](${BBOX});
  node["natural"="peak"](${BBOX});
  way["man_made"="works"](${BBOX});
);
out body; >; out skel qt;`,
  },
];

const summary = {};
for (const q of queries) {
  try {
    const gj = await queryOverpass(q.name, q.ql);
    const str = JSON.stringify(gj);
    await fs.writeFile(path.join(OSM_DIR, q.name), str, 'utf8');
    const breakdown = {};
    for (const f of gj.features) {
      const p = f.properties;
      const k =
        p.power ? `power:${p.power}` :
        p.amenity ? `amenity:${p.amenity}` :
        p.man_made ? `man_made:${p.man_made}` :
        p.highway ? `highway:${p.highway}` :
        p.landuse ? `landuse:${p.landuse}` :
        p.natural ? `natural:${p.natural}` :
        p.bridge ? 'bridge' :
        p.tunnel ? 'tunnel' :
        p.office ? `office:${p.office}` :
        p.telecom ? `telecom:${p.telecom}` :
        p.internet_access ? `wlan` :
        p.railway ? `railway:${p.railway}` : 'other';
      breakdown[k] = (breakdown[k] || 0) + 1;
    }
    summary[q.name] = { count: gj.features.length, bytes: str.length, breakdown };
    console.log(`Saved ${q.name}: ${gj.features.length} features`);
  } catch (e) {
    summary[q.name] = { error: e.message };
  }
  await sleep(1500);
}

// Also fetch Open-Meteo Air Quality for Bhopal (Cat 9 Environment)
try {
  const aqRes = await fetch(
    'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=23.2599&longitude=77.4126&hourly=pm10,pm2_5,nitrogen_dioxide,sulphur_dioxide,ozone&past_days=7&forecast_days=2&timezone=Asia%2FKolkata'
  );
  if (aqRes.ok) {
    const aq = await aqRes.json();
    const aqStr = JSON.stringify(aq);
    await fs.writeFile(path.join(OUT_DIR, 'bhopal_air_quality.json'), aqStr, 'utf8');
    summary['bhopal_air_quality.json'] = { hours: aq?.hourly?.time?.length || 0, bytes: aqStr.length };
  }
} catch (e) {
  summary['bhopal_air_quality.json'] = { error: e.message };
}

await fs.writeFile(path.join(OUT_DIR, 'dataset_report_12cats.json'), JSON.stringify(summary, null, 2), 'utf8');
console.log('\n=== 12-CATEGORY AUDIT ===');
console.log(JSON.stringify(summary, null, 2));
