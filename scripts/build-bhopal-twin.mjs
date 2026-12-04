import fs from 'node:fs/promises';
import path from 'node:path';

const RAW = path.resolve('data/bhopal');
const OUT = path.resolve('public/data/bhopal');
await fs.mkdir(OUT, { recursive: true });

const readJson = async (rel) => JSON.parse(await fs.readFile(path.join(RAW, rel), 'utf8'));

// Round coordinates cleanly to 5 decimal places (~1.1m precision)
const r5 = (n) => Math.round(n * 1e5) / 1e5;
const r1 = (n) => Math.round(n * 10) / 10;

// Load DEM grids for bilinear ground elevation lookup
const demCity = await readJson('bhopal_dem_city_22x22.json');
const demCore = await readJson('bhopal_dem_core_22x22.json');

function sampleGrid(grid, lon, lat) {
  const { minLat, maxLat, minLon, maxLon, rows, cols } = grid.meta;
  if (lat < minLat || lat > maxLat || lon < minLon || lon > maxLon) return null;
  const fx = ((lon - minLon) / (maxLon - minLon)) * (cols - 1);
  const fy = ((lat - minLat) / (maxLat - minLat)) * (rows - 1);
  const c0 = Math.max(0, Math.min(cols - 2, Math.floor(fx)));
  const r0 = Math.max(0, Math.min(rows - 2, Math.floor(fy)));
  const tx = fx - c0;
  const ty = fy - r0;
  const get = (r, c) => grid.elevations[r * cols + c] ?? 505;
  const z00 = get(r0, c0);
  const z10 = get(r0, c0 + 1);
  const z01 = get(r0 + 1, c0);
  const z11 = get(r0 + 1, c0 + 1);
  return r1((1 - ty) * ((1 - tx) * z00 + tx * z10) + ty * ((1 - tx) * z01 + tx * z11));
}

function getElev(lon, lat) {
  return sampleGrid(demCore, lon, lat) ?? sampleGrid(demCity, lon, lat) ?? 508;
}

function pointInPoly(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polyCenter(coords) {
  const ring = coords[0] || coords;
  let sx = 0, sy = 0;
  for (const pt of ring) {
    sx += pt[0];
    sy += pt[1];
  }
  const n = Math.max(1, ring.length);
  return [r5(sx / n), r5(sy / n)];
}

function haversineM(a, b) {
  const R = 6371000;
  const dLat = ((b[1] - a[1]) * Math.PI) / 180;
  const dLon = ((b[0] - a[0]) * Math.PI) / 180;
  const la1 = (a[1] * Math.PI) / 180;
  const la2 = (b[1] * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function offsetPath(coords, dLon, dLat) {
  return coords.map(([x, y, z]) => [r5(x + dLon), r5(y + dLat), z ?? getElev(x, y)]);
}

console.log('Loading raw Bhopal datasets...');
const wardsRaw = await readJson('datameet/Bhopal_wards.geojson');
const wardsLight = await readJson('bharatviz/bhopal.geojson');
const zonesRaw = await readJson('datameet/Zone_Boundary.geojson');
const buildingsRaw = await readJson('osm/bhopal_core_buildings.geojson');
const coreStreetsRaw = await readJson('osm/bhopal_core_streets.geojson');
const majorRoadsRaw = await readJson('osm/bhopal_major_roads.geojson');
const waterBodiesRaw = await readJson('osm/bhopal_water_bodies.geojson');
const utilitiesRaw = await readJson('osm/bhopal_utilities_and_civic.geojson');
const transitParksRaw = await readJson('osm/bhopal_transit_and_parks.geojson');
const energyGasRaw = await readJson('osm/bhopal_energy_power_gas.geojson');
const telecomRaw = await readJson('osm/bhopal_telecom_connectivity.geojson');
const mobilityRaw = await readJson('osm/bhopal_mobility_details.geojson');
const civicMiscRaw = await readJson('osm/bhopal_public_emergency_waste_industry.geojson');
const rainRaw = await readJson('bhopal_rainfall_2023_2026.json');
const aqRaw = await readJson('bhopal_air_quality.json');

// 1. Buildings -> compact WebGL array
const buildingsCompact = [];
for (const f of buildingsRaw.features) {
  const ring = f.geometry?.coordinates?.[0];
  if (!ring || ring.length < 4) continue;
  // Simplify dense rings slightly
  const step = ring.length > 18 ? 2 : 1;
  const pts = [];
  for (let i = 0; i < ring.length; i += step) {
    pts.push([r5(ring[i][0]), r5(ring[i][1])]);
  }
  if (pts[0][0] !== pts[pts.length - 1][0] || pts[0][1] !== pts[pts.length - 1][1]) {
    pts.push(pts[0]);
  }
  const [cx, cy] = polyCenter([pts]);
  const p = f.properties || {};
  const levels = parseFloat(p['building:levels']);
  const explicitH = parseFloat(p.height);
  const bType = p.building || 'yes';
  // Estimate realistic height from levels, OSM type, and footprint spread
  let minX = 999, maxX = -999, minY = 999, maxY = -999;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanM = Math.max(6, (maxX - minX) * 102000 + (maxY - minY) * 111000);
  let h = 9;
  let cls = 0; // 0 residential, 1 commercial/office, 2 civic/public, 3 industrial
  if (!Number.isNaN(explicitH) && explicitH > 2) h = Math.min(85, explicitH);
  else if (!Number.isNaN(levels) && levels > 0) h = Math.min(85, levels * 3.4);
  else if (['commercial', 'office', 'retail', 'hotel'].includes(bType)) {
    h = 14 + (Math.abs(p.osm_id || 1) % 20);
    cls = 1;
  } else if (['hospital', 'school', 'college', 'university', 'public', 'government'].includes(bType)) {
    h = 12 + (Math.abs(p.osm_id || 2) % 14);
    cls = 2;
  } else if (['industrial', 'warehouse'].includes(bType)) {
    h = 10 + (Math.abs(p.osm_id || 3) % 8);
    cls = 3;
  } else if (['apartments'].includes(bType)) {
    h = 18 + (Math.abs(p.osm_id || 5) % 24);
  } else {
    h = Math.min(28, Math.max(6, Math.round(spanM * 0.22 + ((p.osm_id || 7) % 6))));
  }
  buildingsCompact.push({
    p: pts,
    h: r1(h),
    z: getElev(cx, cy),
    c: cls,
    n: p.name || undefined,
  });
}
await fs.writeFile(path.join(OUT, 'buildings.json'), JSON.stringify(buildingsCompact));
console.log(`Wrote buildings.json (${buildingsCompact.length} buildings)`);

// 2. Core streets & major roads
function packRoads(fc) {
  const out = [];
  for (const f of fc.features) {
    if (f.geometry?.type !== 'LineString') continue;
    const coords = f.geometry.coordinates.map(([x, y]) => [r5(x), r5(y), getElev(x, y)]);
    if (coords.length < 2) continue;
    out.push({
      id: f.properties.osm_id,
      name: f.properties.name || '',
      hw: f.properties.highway || 'unclassified',
      path: coords,
    });
  }
  return out;
}
const coreStreets = packRoads(coreStreetsRaw);
const majorRoads = packRoads(majorRoadsRaw);
await fs.writeFile(path.join(OUT, 'streets_core.json'), JSON.stringify(coreStreets));
await fs.writeFile(path.join(OUT, 'major_roads.json'), JSON.stringify(majorRoads));

// 3. Water bodies & zones & light wards
await fs.writeFile(path.join(OUT, 'water_bodies.geojson'), JSON.stringify(waterBodiesRaw));
await fs.writeFile(path.join(OUT, 'zones.geojson'), JSON.stringify(zonesRaw));
await fs.writeFile(path.join(OUT, 'dem_mesh.json'), JSON.stringify({ city: demCity, core: demCore }));

// 4. Civic & Surface features across all 12 categories
const getPt = (f) => {
  if (f.geometry.type === 'Point') return [r5(f.geometry.coordinates[0]), r5(f.geometry.coordinates[1])];
  if (f.geometry.type === 'Polygon') return polyCenter(f.geometry.coordinates);
  if (f.geometry.type === 'LineString') {
    const c = f.geometry.coordinates[Math.floor(f.geometry.coordinates.length / 2)];
    return [r5(c[0]), r5(c[1])];
  }
  return null;
};

const waterTowers = [];
const stps = [];
const substations = [];
const hospitals = [];
const metroLines = [];
const railLines = [];
const stations = [];
const parks = [];
const fuelStations = [];
const hvPowerLines = [];
const telecomTowers = [];
const trafficSignals = [];
const busStops = [];
const publicEmergency = [];
const wasteSites = [];
const industrialPolys = [];
const commercialPolys = [];

for (const f of utilitiesRaw.features) {
  const p = f.properties || {};
  const pt = getPt(f);
  if (!pt) continue;
  const elev = getElev(pt[0], pt[1]);
  if (p.man_made === 'water_tower') {
    waterTowers.push({ id: `WT-${p.osm_id}`, name: p.name || `Overhead Tank #${waterTowers.length + 1}`, pos: [pt[0], pt[1], elev], dataClass: 'MAPPED' });
  } else if (p.man_made === 'wastewater_plant') {
    stps.push({ id: `STP-${p.osm_id}`, name: p.name || `STP Plant #${stps.length + 1}`, pos: [pt[0], pt[1], elev], dataClass: 'MAPPED' });
  } else if (p.power === 'substation' || p.power === 'transformer' || p.power === 'plant') {
    substations.push({ id: `SUB-${p.osm_id}`, name: p.name || `${p.power} #${substations.length + 1}`, kind: p.power, pos: [pt[0], pt[1], elev], dataClass: 'MAPPED' });
  } else if (p.amenity === 'hospital') {
    hospitals.push({ id: `HSP-${p.osm_id}`, name: p.name || `Hospital #${hospitals.length + 1}`, pos: [pt[0], pt[1], elev], dataClass: 'MAPPED' });
  } else if (p.railway === 'subway') {
    if (f.geometry.type === 'LineString') {
      metroLines.push({ id: p.osm_id, name: p.name || 'Bhopal Metro', path: f.geometry.coordinates.map(([x, y]) => [r5(x), r5(y), getElev(x, y)]) });
    }
  } else if (p.railway === 'station') {
    stations.push({ id: `STN-${p.osm_id}`, name: p.name || 'Station', pos: [pt[0], pt[1], elev] });
  }
}

for (const f of transitParksRaw.features) {
  const p = f.properties || {};
  if ((p.railway === 'rail' || p.railway === 'construction') && f.geometry.type === 'LineString') {
    const target = p.railway === 'construction' ? metroLines : railLines;
    target.push({ id: p.osm_id, name: p.name || p.railway, path: f.geometry.coordinates.map(([x, y]) => [r5(x), r5(y), getElev(x, y)]) });
  } else if ((p.leisure === 'park' || p.leisure === 'garden') && f.geometry.type === 'Polygon') {
    parks.push({ id: p.osm_id, name: p.name || 'Park', polygon: f.geometry.coordinates[0].map(([x, y]) => [r5(x), r5(y)]) });
  }
}

for (const f of energyGasRaw.features) {
  const p = f.properties || {};
  if (p.amenity === 'fuel') {
    const pt = getPt(f);
    if (pt) fuelStations.push({ id: `FUEL-${p.osm_id}`, name: p.name || 'Fuel / CNG Station', cng: p['fuel:cng'] === 'yes', pos: [pt[0], pt[1], getElev(pt[0], pt[1])] });
  } else if (p.power === 'line' && f.geometry.type === 'LineString') {
    hvPowerLines.push({ id: p.osm_id, name: p.name || 'HV Transmission Line', path: f.geometry.coordinates.map(([x, y]) => [r5(x), r5(y), getElev(x, y) + 18]) });
  }
}

for (const f of telecomRaw.features) {
  const p = f.properties || {};
  const pt = getPt(f);
  if (pt) telecomTowers.push({ id: `TEL-${p.osm_id}`, name: p.name || p.man_made || 'Telecom Mast', kind: p.internet_access ? 'wlan' : 'tower', pos: [pt[0], pt[1], getElev(pt[0], pt[1])] });
}

for (const f of mobilityRaw.features) {
  const p = f.properties || {};
  const pt = getPt(f);
  if (!pt) continue;
  if (p.highway === 'traffic_signals') trafficSignals.push({ id: p.osm_id, pos: [pt[0], pt[1], getElev(pt[0], pt[1])] });
  else if (p.highway === 'bus_stop') busStops.push({ id: p.osm_id, name: p.name || 'Bus Stop', pos: [pt[0], pt[1], getElev(pt[0], pt[1])] });
}

for (const f of civicMiscRaw.features) {
  const p = f.properties || {};
  if (p.landuse === 'industrial' && f.geometry.type === 'Polygon') {
    industrialPolys.push({ id: p.osm_id, name: p.name || 'Industrial Zone', polygon: f.geometry.coordinates[0].map(([x, y]) => [r5(x), r5(y)]) });
  } else if (p.landuse === 'commercial' && f.geometry.type === 'Polygon') {
    commercialPolys.push({ id: p.osm_id, name: p.name || 'Commercial Zone', polygon: f.geometry.coordinates[0].map(([x, y]) => [r5(x), r5(y)]) });
  } else if (p.landuse === 'landfill' || p.amenity === 'waste_disposal' || p.amenity === 'waste_basket') {
    const pt = getPt(f);
    if (pt) wasteSites.push({ id: `WST-${p.osm_id}`, name: p.name || p.landuse || p.amenity, kind: p.landuse || p.amenity, pos: [pt[0], pt[1], getElev(pt[0], pt[1])], polygon: f.geometry.type === 'Polygon' ? f.geometry.coordinates[0].map(([x, y]) => [r5(x), r5(y)]) : undefined });
  } else if (['police', 'fire_station', 'school', 'college', 'university', 'clinic', 'toilets'].includes(p.amenity) || p.office === 'government') {
    const pt = getPt(f);
    if (pt) publicEmergency.push({ id: `PUB-${p.osm_id}`, name: p.name || p.amenity || 'Govt Office', kind: p.amenity || 'government', pos: [pt[0], pt[1], getElev(pt[0], pt[1])] });
  }
}

await fs.writeFile(
  path.join(OUT, 'civic_and_surface.json'),
  JSON.stringify({
    waterTowers,
    stps,
    substations,
    hospitals,
    metroLines,
    railLines,
    stations,
    parks,
    fuelStations,
    hvPowerLines,
    telecomTowers,
    trafficSignals,
    busStops,
    publicEmergency,
    wasteSites,
    industrialPolys,
    commercialPolys,
  })
);
console.log('Wrote civic_and_surface.json');

// 5. Build Hero Subsurface Multi-Utility Network anchored to real Bhopal streets & landmarks
const HERO_CORRIDORS = [
  { name: 'MP Nagar Zone 1 & 2', bbox: [77.427, 23.227, 77.442, 23.240], wardDefault: 45 },
  { name: 'TT Nagar & New Market', bbox: [77.394, 23.230, 77.410, 23.243], wardDefault: 31 },
  { name: 'Arera Colony E-1 to E-5', bbox: [77.424, 23.208, 77.443, 23.224], wardDefault: 47 },
  { name: 'Bhojtal & Old City Kamla Park', bbox: [77.392, 23.244, 77.412, 23.258], wardDefault: 23 },
  { name: 'Habibganj & Govindpura', bbox: [77.436, 23.220, 77.456, 23.235], wardDefault: 58 },
];

function findWardForPoint(lon, lat) {
  for (const w of wardsLight.features) {
    const ring = w.geometry?.coordinates?.[0];
    if (ring && pointInPoly(lon, lat, ring)) {
      return {
        num: parseInt(w.properties.Ward_Number || w.properties.ward_number || '45', 10) || 45,
        name: w.properties.Name || w.properties.ward_name || 'Bhopal Ward',
      };
    }
  }
  return { num: 45, name: 'महारानी लक्ष्मीबाई (MP Nagar)' };
}

function nearestHospitalNames(lon, lat, count = 2) {
  return hospitals
    .map((h) => ({ name: h.name, d: haversineM([lon, lat], [h.pos[0], h.pos[1]]) }))
    .filter((x) => x.name && !x.name.startsWith('Hospital #'))
    .sort((a, b) => a.d - b.d)
    .slice(0, count)
    .map((x) => `${x.name} (${Math.round(x.d)}m)`);
}

const passports = [];
const conflicts = [];
const openTrenches = [];

// Pick named primary/secondary/tertiary/residential streets inside each hero corridor
const usedStreetIds = new Set();
let pipeSeq = 100;

for (const cor of HERO_CORRIDORS) {
  const [minLon, minLat, maxLon, maxLat] = cor.bbox;
  const candidates = coreStreets
    .filter((s) => {
      if (usedStreetIds.has(s.id) || s.path.length < 3) return false;
      const mid = s.path[Math.floor(s.path.length / 2)];
      return (
        mid[0] >= minLon &&
        mid[0] <= maxLon &&
        mid[1] >= minLat &&
        mid[1] <= maxLat &&
        ['primary', 'secondary', 'tertiary', 'trunk'].includes(s.hw)
      );
    })
    // Prefer named arterial roads with clean geometry
    .sort((a, b) => (b.name ? 15 : 0) + b.path.length - ((a.name ? 15 : 0) + a.path.length))
    .slice(0, 5);

  for (let idx = 0; idx < candidates.length; idx++) {
    const st = candidates[idx];
    usedStreetIds.add(st.id);
    const mid = st.path[Math.floor(st.path.length / 2)];
    const ward = findWardForPoint(mid[0], mid[1]);
    const stLabel = st.name || `${cor.name} Arterial #${idx + 1}`;
    const hospDeps = nearestHospitalNames(mid[0], mid[1], 2);

    // 1. WATER MAIN along street (-1.4m)
    pipeSeq++;
    const wId = `GT-BPL-W-${String(pipeSeq).padStart(5, '0')}`;
    const isHeroConflict = cor.name.startsWith('MP Nagar') && idx === 0;
    const isLowConf = idx % 3 === 1;
    const xyScore = isHeroConflict ? 54 : isLowConf ? 42 : 88 + (idx % 9);
    const zScore = isHeroConflict ? 41 : isLowConf ? 34 : 82 + (idx % 10);
    const attrScore = isHeroConflict ? 48 : isLowConf ? 51 : 90;
    const overall = Math.round(xyScore * 0.4 + zScore * 0.35 + attrScore * 0.25);

    const wCoords = offsetPath(st.path, 0.000028, 0.000018);
    const asDesigned = isHeroConflict || idx % 2 === 0 ? offsetPath(st.path, -0.000035, 0.000028) : undefined;

    passports.push({
      id: wId,
      name: `${stLabel} Water Main`,
      utility: 'water',
      assetKind: 'pipe',
      geometryType: 'LineString',
      coordinates: wCoords,
      asDesignedCoords: asDesigned,
      depthM: -1.45,
      diameterMm: idx < 2 ? 300 : 150,
      material: isHeroConflict ? 'Cast Iron / HDPE Splice' : idx % 2 === 0 ? 'Ductile Iron (DI)' : 'Cast Iron (CI)',
      installedYear: isLowConf ? 2004 : 2019,
      lastVerified: isLowConf ? '2018-04-12' : '2026-08-19',
      corridor: cor.name,
      wardNumber: ward.num,
      wardName: ward.name,
      dataClass: isLowConf ? 'ESTIMATED' : 'SIMULATED',
      confidence: {
        xyScore,
        zScore,
        attrScore,
        overall,
        xyErrorM: r1((100 - xyScore) * 0.05 + 0.25),
        zErrorM: r1((100 - zScore) * 0.015 + 0.1),
        monsoonVulnerability: cor.name.includes('Bhojtal') || cor.name.includes('MP Nagar') ? 0.72 : 0.45,
        resurfacedRecently: isHeroConflict || idx === 2,
      },
      status: isHeroConflict ? 'CONFLICT' : overall < 55 ? 'HIGH_RISK' : 'VERIFIED',
      landmarkRef: `Offset +1.8m E from ${stLabel} kerb`,
      evidenceHistory: [
        {
          id: `EV-${wId}-1`,
          date: '2016-05-10',
          actor: 'BMC Water Cell',
          role: 'Legacy GIS',
          method: 'MUNICIPAL_CAD',
          note: 'Digitized from BMC Zone AutoCAD sheet (nominal 1.2m depth)',
          dataClass: 'MAPPED',
        },
        ...(isLowConf
          ? []
          : [
              {
                id: `EV-${wId}-2`,
                date: '2026-08-19',
                actor: 'Er. Rajesh Tiwari',
                role: 'Municipal Engineer',
                method: 'OPEN_TRENCH_PHOTO',
                note: 'Open-trench verification with scale rod; joint clamp logged',
                dataClass: 'VERIFIED',
              },
            ]),
      ],
      splitLineage: isHeroConflict
        ? {
            parentId: 'GT-BPL-W-00100-LEGACY',
            childIds: [wId, `${wId}-B`],
            reason: '14m Cast Iron burst section spliced with 200mm HDPE during emergency repair',
            splitLengthM: 14,
          }
        : undefined,
      connectedIds: [],
      dependentFacilityNames: hospDeps,
      leakScore: isLowConf || isHeroConflict ? 78 : 22 + (idx * 7),
    });

    // Add 2 Sluice Valves per water main (including intentional PAVED_OVER_RISK valves!)
    const startPt = wCoords[0];
    const endPt = wCoords[wCoords.length - 1];
    const v1Id = `GT-BPL-V-${pipeSeq}A`;
    const v2Id = `GT-BPL-V-${pipeSeq}B`;
    passports[passports.length - 1].connectedIds.push(v1Id, v2Id);

    passports.push({
      id: v1Id,
      name: `${stLabel} North Sluice Valve`,
      utility: 'water',
      assetKind: 'valve',
      geometryType: 'Point',
      coordinates: startPt,
      depthM: -1.1,
      diameterMm: idx < 2 ? 300 : 150,
      material: 'CI Sluice Valve',
      installedYear: 2012,
      lastVerified: '2026-06-05',
      corridor: cor.name,
      wardNumber: ward.num,
      wardName: ward.name,
      dataClass: 'SIMULATED',
      confidence: { xyScore: 91, zScore: 86, attrScore: 92, overall: 90, xyErrorM: 0.4, zErrorM: 0.15, monsoonVulnerability: 0.3, resurfacedRecently: false },
      status: 'VERIFIED',
      landmarkRef: `3.2m from junction corner`,
      evidenceHistory: [{ id: `EV-${v1Id}`, date: '2026-06-05', actor: 'TPIA Field Unit', role: 'TPIA Auditor', method: 'RTK_SURVEY', note: 'Valve box surface ring exposed and GPS tagged', dataClass: 'VERIFIED' }],
      connectedIds: [wId],
      dependentFacilityNames: hospDeps,
    });

    const isPavedOver = idx % 2 === 0;
    passports.push({
      id: v2Id,
      name: `${stLabel} South Isolation Valve`,
      utility: 'water',
      assetKind: 'valve',
      geometryType: 'Point',
      coordinates: endPt,
      depthM: -1.35,
      diameterMm: idx < 2 ? 300 : 150,
      material: 'CI Sluice Valve',
      installedYear: 2011,
      lastVerified: isPavedOver ? '2018-02-14' : '2026-03-11',
      corridor: cor.name,
      wardNumber: ward.num,
      wardName: ward.name,
      dataClass: isPavedOver ? 'ESTIMATED' : 'SIMULATED',
      confidence: isPavedOver
        ? { xyScore: 34, zScore: 26, attrScore: 58, overall: 37, xyErrorM: 3.4, zErrorM: 0.9, monsoonVulnerability: 0.6, resurfacedRecently: true }
        : { xyScore: 84, zScore: 79, attrScore: 88, overall: 83, xyErrorM: 0.8, zErrorM: 0.25, monsoonVulnerability: 0.35, resurfacedRecently: false },
      status: isPavedOver ? 'PAVED_OVER_RISK' : 'VERIFIED',
      landmarkRef: isPavedOver ? 'Estimated under 2024 asphalt overlay (needs metal detector)' : 'Visible cast-iron chamber cover',
      evidenceHistory: [
        {
          id: `EV-${v2Id}`,
          date: isPavedOver ? '2018-02-14' : '2026-03-11',
          actor: isPavedOver ? 'Legacy Ward Sketch' : 'BMC Valve Crew',
          role: 'Municipal Engineer',
          method: isPavedOver ? 'MUNICIPAL_CAD' : 'LANDMARK_OFFSET',
          note: isPavedOver ? 'Box likely buried during 2024 road resurfacing' : 'Valve exercised and chamber cleaned',
          dataClass: isPavedOver ? 'ESTIMATED' : 'VERIFIED',
        },
      ],
      connectedIds: [wId],
      dependentFacilityNames: hospDeps,
    });

    // 2. SEWAGE GRAVITY LINE (-2.5m, or shallow -2.0m for cross-contamination risk on idx === 0)
    const sId = `GT-BPL-S-${String(pipeSeq).padStart(5, '0')}`;
    const sDepth = idx === 0 ? -1.95 : -2.65;
    const sCoords = offsetPath(st.path, 0.0, 0.0);
    passports.push({
      id: sId,
      name: `${stLabel} Gravity Sewer`,
      utility: 'sewage',
      assetKind: 'pipe',
      geometryType: 'LineString',
      coordinates: sCoords,
      depthM: sDepth,
      diameterMm: idx === 0 ? 450 : 300,
      material: 'RCC NP3 Pipe',
      installedYear: 2015,
      lastVerified: idx % 2 === 0 ? '2025-11-20' : '2019-09-02',
      corridor: cor.name,
      wardNumber: ward.num,
      wardName: ward.name,
      dataClass: idx % 2 === 0 ? 'SIMULATED' : 'ESTIMATED',
      confidence: {
        xyScore: idx % 2 === 0 ? 78 : 49,
        zScore: idx % 2 === 0 ? 72 : 44,
        attrScore: 80,
        overall: idx % 2 === 0 ? 76 : 55,
        xyErrorM: idx % 2 === 0 ? 1.1 : 2.6,
        zErrorM: idx % 2 === 0 ? 0.35 : 0.85,
        monsoonVulnerability: 0.85,
        resurfacedRecently: false,
      },
      status: idx === 0 ? 'HIGH_RISK' : 'PROVISIONAL',
      landmarkRef: `Centerline -1.2m W of ${stLabel}`,
      evidenceHistory: [
        { id: `EV-${sId}`, date: '2025-11-20', actor: 'AMRUT 2.0 Survey', role: 'Surveyor', method: 'LANDMARK_OFFSET', note: 'Manhole-to-manhole invert slope verified', dataClass: 'ESTIMATED' },
      ],
      connectedIds: [wId],
      leakScore: idx === 0 ? 74 : 38,
    });

    // Manhole at midpoint of sewer
    passports.push({
      id: `GT-BPL-MH-${pipeSeq}`,
      name: `${stLabel} Manhole #${idx + 1}`,
      utility: 'sewage',
      assetKind: 'manhole',
      geometryType: 'Point',
      coordinates: sCoords[Math.floor(sCoords.length / 2)],
      depthM: sDepth,
      diameterMm: 1200,
      material: 'Precast RCC Chamber',
      installedYear: 2015,
      lastVerified: '2026-04-18',
      corridor: cor.name,
      wardNumber: ward.num,
      wardName: ward.name,
      dataClass: 'SIMULATED',
      confidence: { xyScore: 94, zScore: 89, attrScore: 91, overall: 92, xyErrorM: 0.25, zErrorM: 0.12, monsoonVulnerability: 0.5, resurfacedRecently: false },
      status: 'VERIFIED',
      landmarkRef: `Surface cover visible on ${stLabel}`,
      evidenceHistory: [{ id: `EV-MH-${pipeSeq}`, date: '2026-04-18', actor: 'BMC Sewer Maint', role: 'Contractor', method: 'OPEN_TRENCH_PHOTO', note: 'Desilting & invert depth recorded', dataClass: 'VERIFIED' }],
      connectedIds: [sId],
    });

    // 3. ELECTRICITY UG 11kV FEEDER (-1.1m) on first 4 streets per corridor
    if (idx < 4) {
      const eId = `GT-BPL-E-${String(pipeSeq).padStart(5, '0')}`;
      passports.push({
        id: eId,
        name: `${stLabel} 11kV UG Feeder`,
        utility: 'electricity',
        assetKind: 'cable',
        geometryType: 'LineString',
        coordinates: offsetPath(st.path, 0.000052, -0.000038),
        depthM: -1.1,
        voltageKv: 11,
        material: 'XLPE 3x300 sqmm Armoured',
        installedYear: 2021,
        lastVerified: idx === 1 ? '2020-01-10' : '2025-07-22',
        corridor: cor.name,
        wardNumber: ward.num,
        wardName: ward.name,
        dataClass: 'SIMULATED',
        confidence: {
          xyScore: idx === 1 ? 46 : 82,
          zScore: idx === 1 ? 39 : 76,
          attrScore: 84,
          overall: idx === 1 ? 53 : 80,
          xyErrorM: idx === 1 ? 2.5 : 0.9,
          zErrorM: idx === 1 ? 0.7 : 0.25,
          monsoonVulnerability: 0.4,
          resurfacedRecently: idx === 1,
        },
        status: idx === 1 ? 'HIGH_RISK' : 'PROVISIONAL',
        landmarkRef: `Footpath edge 0.9m below paver blocks`,
        evidenceHistory: [{ id: `EV-${eId}`, date: '2025-07-22', actor: 'MPMKVVCL Feeder Audit (Sim)', role: 'Utility Partner', method: 'MUNICIPAL_CAD', note: 'Underground feeder alignment mapped; household drops gated', dataClass: 'SIMULATED' }],
        connectedIds: [],
        dependentFacilityNames: hospDeps,
      });
    }

    // 4. TELECOM / OFC DUCT (-0.9m) on first 4 streets
    if (idx < 4) {
      const tId = `GT-BPL-T-${String(pipeSeq).padStart(5, '0')}`;
      passports.push({
        id: tId,
        name: `${stLabel} Shared OFC Duct`,
        utility: 'telecom',
        assetKind: 'duct',
        geometryType: 'LineString',
        coordinates: offsetPath(st.path, -0.000048, 0.000032),
        depthM: -0.9,
        diameterMm: 110,
        material: 'HDPE PLB Multi-Duct',
        installedYear: 2022,
        lastVerified: '2026-02-09',
        corridor: cor.name,
        wardNumber: ward.num,
        wardName: ward.name,
        dataClass: 'SIMULATED',
        confidence: { xyScore: 81, zScore: 74, attrScore: 86, overall: 80, xyErrorM: 0.95, zErrorM: 0.3, monsoonVulnerability: 0.25, resurfacedRecently: false },
        status: 'PROVISIONAL',
        landmarkRef: `0.6m inside left curb`,
        evidenceHistory: [{ id: `EV-${tId}`, date: '2026-02-09', actor: 'Smart City RoW Log', role: 'TPIA Auditor', method: 'OPEN_TRENCH_PHOTO', note: '4-way HDPE duct verified prior to trench backfill', dataClass: 'VERIFIED' }],
        connectedIds: [],
      });
    }

    // 5. STORMWATER DRAIN (-1.8m) on first 3 streets
    if (idx < 3) {
      const dId = `GT-BPL-D-${String(pipeSeq).padStart(5, '0')}`;
      passports.push({
        id: dId,
        name: `${stLabel} Stormwater Box Drain`,
        utility: 'stormwater',
        assetKind: 'drain',
        geometryType: 'LineString',
        coordinates: offsetPath(st.path, 0.000072, 0.000045),
        depthM: -1.8,
        diameterMm: 600,
        material: 'RCC Box Culvert',
        installedYear: 2017,
        lastVerified: '2024-06-28',
        corridor: cor.name,
        wardNumber: ward.num,
        wardName: ward.name,
        dataClass: 'ESTIMATED',
        confidence: { xyScore: 75, zScore: 68, attrScore: 78, overall: 73, xyErrorM: 1.2, zErrorM: 0.4, monsoonVulnerability: 0.95, resurfacedRecently: false },
        status: 'PROVISIONAL',
        landmarkRef: `Curb inlet grates every 30m`,
        evidenceHistory: [{ id: `EV-${dId}`, date: '2024-06-28', actor: 'BMC Monsoon Cell', role: 'Municipal Engineer', method: 'LANDMARK_OFFSET', note: 'Pre-monsoon desilting inspection', dataClass: 'ESTIMATED' }],
        connectedIds: [],
      });
    }

    // 6. CITY GAS CGD PIPELINE (-1.35m) on primary/secondary streets
    if (idx < 2) {
      const gId = `GT-BPL-G-${String(pipeSeq).padStart(5, '0')}`;
      passports.push({
        id: gId,
        name: `${stLabel} CGD Gas Main`,
        utility: 'gas',
        assetKind: 'gas_main',
        geometryType: 'LineString',
        coordinates: offsetPath(st.path, -0.000072, -0.000032),
        depthM: -1.35,
        diameterMm: 125,
        material: 'MDPE Yellow Gas Pipe',
        installedYear: 2023,
        lastVerified: idx === 0 ? '2026-05-14' : '2023-11-01',
        corridor: cor.name,
        wardNumber: ward.num,
        wardName: ward.name,
        dataClass: 'SIMULATED',
        confidence: {
          xyScore: idx === 0 ? 89 : 52,
          zScore: idx === 0 ? 84 : 45,
          attrScore: 90,
          overall: idx === 0 ? 87 : 58,
          xyErrorM: idx === 0 ? 0.5 : 2.2,
          zErrorM: idx === 0 ? 0.2 : 0.75,
          monsoonVulnerability: 0.2,
          resurfacedRecently: false,
        },
        status: idx === 0 ? 'VERIFIED' : 'HIGH_RISK',
        landmarkRef: `Yellow CGD marker posts at 50m intervals`,
        evidenceHistory: [{ id: `EV-${gId}`, date: '2026-05-14', actor: 'CGD Safety Corridor (Sim)', role: 'Utility Partner', method: 'RTK_SURVEY', note: 'Hand-dig exclusion zone enforced within 1.5m', dataClass: 'SIMULATED' }],
        connectedIds: [],
      });
    }
  }
}

// Add Real Mapped Water Towers (first 40 as full clickable Passports, all 158 rendered on map)
for (let i = 0; i < Math.min(40, waterTowers.length); i++) {
  const wt = waterTowers[i];
  const ward = findWardForPoint(wt.pos[0], wt.pos[1]);
  passports.push({
    id: `GT-BPL-WT-${String(i + 1).padStart(3, '0')}`,
    name: wt.name,
    utility: 'water',
    assetKind: 'water_tower',
    geometryType: 'Point',
    coordinates: wt.pos,
    depthM: 18,
    diameterMm: 12000,
    material: 'RCC Overhead Service Reservoir',
    installedYear: 2010 + (i % 12),
    lastVerified: '2026-07-01',
    corridor: 'Bhopal Citywide',
    wardNumber: ward.num,
    wardName: ward.name,
    dataClass: 'MAPPED',
    confidence: { xyScore: 96, zScore: 92, attrScore: 84, overall: 92, xyErrorM: 0.8, zErrorM: 0.5, monsoonVulnerability: 0.15, resurfacedRecently: false },
    status: 'VERIFIED',
    landmarkRef: 'OpenStreetMap Mapped Overhead Reservoir',
    evidenceHistory: [{ id: `EV-WT-${i}`, date: '2026-07-01', actor: 'OpenStreetMap + Copernicus DEM', role: 'Public GIS', method: 'MUNICIPAL_CAD', note: `Ground elevation ${wt.pos[2]}m ASL verified`, dataClass: 'MAPPED' }],
    connectedIds: [],
    dependentFacilityNames: nearestHospitalNames(wt.pos[0], wt.pos[1], 2),
  });
}

// Add 3 Real STPs as Passports
for (let i = 0; i < stps.length; i++) {
  const s = stps[i];
  const ward = findWardForPoint(s.pos[0], s.pos[1]);
  passports.push({
    id: `GT-BPL-STP-${i + 1}`,
    name: s.name,
    utility: 'sewage',
    assetKind: 'stp',
    geometryType: 'Point',
    coordinates: s.pos,
    depthM: -4.0,
    material: 'Activated Sludge / SBR Plant',
    installedYear: 2018,
    lastVerified: '2026-09-10',
    corridor: 'Bhopal Citywide',
    wardNumber: ward.num,
    wardName: ward.name,
    dataClass: 'MAPPED',
    confidence: { xyScore: 95, zScore: 88, attrScore: 85, overall: 90, xyErrorM: 1.0, zErrorM: 0.4, monsoonVulnerability: 0.4, resurfacedRecently: false },
    status: 'VERIFIED',
    evidenceHistory: [{ id: `EV-STP-${i}`, date: '2026-09-10', actor: 'OpenStreetMap Civic Layer', role: 'Public GIS', method: 'MUNICIPAL_CAD', note: `STP elevation ${s.pos[2]}m ASL`, dataClass: 'MAPPED' }],
    connectedIds: [],
  });
}

// Add Real Substations (first 20 as Passports)
for (let i = 0; i < Math.min(20, substations.length); i++) {
  const sb = substations[i];
  const ward = findWardForPoint(sb.pos[0], sb.pos[1]);
  passports.push({
    id: `GT-BPL-SUB-${String(i + 1).padStart(3, '0')}`,
    name: sb.name,
    utility: 'electricity',
    assetKind: 'substation',
    geometryType: 'Point',
    coordinates: sb.pos,
    depthM: 4,
    voltageKv: 33,
    material: '33/11kV Distribution Substation',
    installedYear: 2016,
    lastVerified: '2026-06-15',
    corridor: 'Bhopal Citywide',
    wardNumber: ward.num,
    wardName: ward.name,
    dataClass: 'MAPPED',
    confidence: { xyScore: 94, zScore: 90, attrScore: 82, overall: 90, xyErrorM: 1.0, zErrorM: 0.3, monsoonVulnerability: 0.25, resurfacedRecently: false },
    status: 'VERIFIED',
    evidenceHistory: [{ id: `EV-SUB-${i}`, date: '2026-06-15', actor: 'OpenStreetMap Power Layer', role: 'Public GIS', method: 'MUNICIPAL_CAD', note: 'Substation footprint mapped; feeder connections simulated', dataClass: 'MAPPED' }],
    connectedIds: [],
    dependentFacilityNames: nearestHospitalNames(sb.pos[0], sb.pos[1], 3),
  });
}

// Add Bhopal Metro subsurface corridor passports (from real OSM metroLines)
for (let i = 0; i < Math.min(8, metroLines.length); i++) {
  const ml = metroLines[i];
  const mid = ml.path[Math.floor(ml.path.length / 2)];
  const ward = findWardForPoint(mid[0], mid[1]);
  passports.push({
    id: `GT-BPL-M-${String(i + 1).padStart(3, '0')}`,
    name: ml.name || `Bhopal Metro Segment #${i + 1}`,
    utility: 'metro',
    assetKind: 'metro',
    geometryType: 'LineString',
    coordinates: ml.path,
    depthM: -11.5,
    material: 'Reinforced Metro Guideway / Subsurface Pier Zone',
    installedYear: 2025,
    lastVerified: '2026-10-01',
    corridor: 'Bhopal Metro Priority Corridor',
    wardNumber: ward.num,
    wardName: ward.name,
    dataClass: 'MAPPED',
    confidence: { xyScore: 97, zScore: 91, attrScore: 95, overall: 95, xyErrorM: 0.3, zErrorM: 0.2, monsoonVulnerability: 0.1, resurfacedRecently: false },
    status: 'VERIFIED',
    evidenceHistory: [{ id: `EV-M-${i}`, date: '2026-10-01', actor: 'MPMRCL Alignment (OSM)', role: 'Public GIS', method: 'RTK_SURVEY', note: 'Strict 15m no-vibration excavation buffer', dataClass: 'MAPPED' }],
    connectedIds: [],
  });
}

// Create 4 realistic Split-Truth Conflicts linked to real hero pipes
const waterPipes = passports.filter((p) => p.utility === 'water' && p.assetKind === 'pipe');
const sewerPipes = passports.filter((p) => p.utility === 'sewage' && p.assetKind === 'pipe');
const elecPipes = passports.filter((p) => p.utility === 'electricity' && p.assetKind === 'cable');

if (waterPipes[0]) {
  conflicts.push({
    id: 'CONF-MPN-01',
    assetId: waterPipes[0].id,
    title: `${waterPipes[0].name}: Material & Depth Mismatch`,
    corridor: waterPipes[0].corridor,
    wardNumber: waterPipes[0].wardNumber,
    status: 'OPEN',
    recordA: {
      source: '2016 BMC Zone AutoCAD Sheet',
      material: '150mm Cast Iron (CI)',
      diameterMm: 150,
      depthM: -1.2,
      date: '2016-05-10',
      dataClass: 'MAPPED',
      note: 'Legacy municipal record shows unlined CI at 1.2m cover',
    },
    recordB: {
      source: 'Contractor Repair Capture (WhatsApp + Scale Rod)',
      material: '200mm HDPE Splice',
      diameterMm: 200,
      depthM: -1.85,
      date: '2026-11-28',
      dataClass: 'ESTIMATED',
      submittedBy: 'Suresh Verma (Narmada Infra)',
      landmarkAnchor: 'MH-MPN-04 + 12.5m North along kerb',
      voiceNote: '200mm HDPE splice lagaya gaya hai, road overlay ke baad depth 6 foot ke aaspaas hai',
      rodCalibrationMm: 204,
      note: 'Photo shows HDPE fusion sleeve at 1.85m below resurfaced road crown',
    },
  });
}
if (waterPipes[2]) {
  conflicts.push({
    id: 'CONF-TTN-02',
    assetId: waterPipes[2].id,
    title: `${waterPipes[2].name}: Lateral Offset Drift (+2.4m)`,
    corridor: waterPipes[2].corridor,
    wardNumber: waterPipes[2].wardNumber,
    status: 'OPEN',
    recordA: {
      source: '2014 DPR Design Alignment',
      material: '300mm Ductile Iron',
      diameterMm: 300,
      depthM: -1.4,
      date: '2014-03-19',
      dataClass: 'MAPPED',
      note: 'Planned under footpath shoulder',
    },
    recordB: {
      source: 'TPIA Trial-Pit Audit',
      material: '300mm Ductile Iron',
      diameterMm: 300,
      depthM: -1.55,
      date: '2026-11-15',
      dataClass: 'VERIFIED',
      submittedBy: 'Er. Ananya Dubey (TPIA)',
      landmarkAnchor: '2.4m shifted into carriageway to clear storm culvert',
      rodCalibrationMm: 312,
      note: 'As-Built drifted 2.4m east during construction; needs DPR merge',
    },
  });
}
if (sewerPipes[1]) {
  conflicts.push({
    id: 'CONF-ARE-03',
    assetId: sewerPipes[1].id,
    title: `${sewerPipes[1].name}: Shallow Cover Violation (-1.1m)`,
    corridor: sewerPipes[1].corridor,
    wardNumber: sewerPipes[1].wardNumber,
    status: 'OPEN',
    recordA: {
      source: 'AMRUT Design Invert Sheet',
      material: '300mm RCC NP3',
      diameterMm: 300,
      depthM: -2.4,
      date: '2019-09-02',
      dataClass: 'ESTIMATED',
      note: 'Design profile calls for 2.4m depth',
    },
    recordB: {
      source: 'Fiber Crew Open-Trench Sighting',
      material: '300mm RCC NP3',
      diameterMm: 300,
      depthM: -1.15,
      date: '2026-11-30',
      dataClass: 'ESTIMATED',
      submittedBy: 'Vikram Singh (OFC Gang)',
      landmarkAnchor: '14m East of Arera E-3 Transformer',
      voiceNote: 'Fiber khudai mein 1.15m par hi sewer pipe dikh gaya, water line ke bilkul paas',
      rodCalibrationMm: 308,
      note: 'Encountered unexpectedly shallow; high clash risk for nearby digging',
    },
  });
}

// Create 3 Active Open Trenches ("Dig-Once Opportunity Alerts")
[waterPipes[1], waterPipes[4], elecPipes[0]].forEach((p, idx) => {
  if (!p) return;
  const coords = p.coordinates.slice(0, Math.min(4, p.coordinates.length)).map(([x, y]) => [x, y]);
  openTrenches.push({
    id: `TRENCH-OPEN-${idx + 1}`,
    title: idx === 0 ? 'MP Nagar Fiber Joint Pit (OPEN)' : idx === 1 ? 'TT Nagar Road-Cut Repair (OPEN)' : 'Arera Colony 11kV Fault Bay (OPEN)',
    corridor: p.corridor,
    wardNumber: p.wardNumber,
    ownerAgency: idx === 0 ? 'Telecom OFC' : idx === 1 ? 'BMC Roadworks' : 'MPMKVVCL (Sim)',
    path: coords,
    depthM: 1.6,
    widthM: 1.2,
    status: 'OPEN',
    expiresInHours: 18 - idx * 5,
  });
});

// Create 4 Preset Trench Dig Scenarios (MP Nagar Zone-1 Hero first!)
const scenarios = [];
HERO_CORRIDORS.slice(0, 4).forEach((cor, idx) => {
  const corPipe = passports.find((p) => p.corridor === cor.name && p.geometryType === 'LineString');
  if (!corPipe) return;
  const slice = corPipe.coordinates.slice(0, Math.min(5, corPipe.coordinates.length)).map(([x, y]) => [r5(x + 0.00001), r5(y - 0.00001)]);
  scenarios.push({
    id: `SCEN-${idx + 1}`,
    name:
      idx === 0
        ? 'MP Nagar Zone-1: Proposed 1.8m OFC Trench'
        : idx === 1
        ? 'TT Nagar: 2.0m Water Main Replacement Trench'
        : idx === 2
        ? 'Arera Colony: 1.5m Stormwater Culvert Cut'
        : 'Bhojtal / Kamla Park: 2.2m Sewer Interceptor Dig',
    corridor: cor.name,
    wardNumber: corPipe.wardNumber,
    path: slice,
    plannedDepthM: idx === 0 ? 1.8 : idx === 1 ? 2.0 : idx === 2 ? 1.5 : 2.2,
    widthM: 1.1,
    purpose: idx === 0 ? 'Smart City Duct Expansion' : idx === 1 ? 'AMRUT 2.0 Pipe Upgrade' : idx === 2 ? 'Monsoon Drainage Relief' : 'Lake Protection Interceptor',
  });
});

// Build Ward Truth Index for all 86 real Bhopal wards & attach properties to light GeoJSON
const wards = [];
for (const wf of wardsRaw.features) {
  const pr = wf.properties || {};
  const wardNum = parseInt(pr.Ward_Number || '0', 10) || 0;
  // Find matching polygon in light GeoJSON for centroid
  const lightMatch = wardsLight.features.find((lw) => parseInt(lw.properties?.Ward_Number || lw.properties?.ward_number || '0', 10) === wardNum) || wf;
  const center = polyCenter(lightMatch.geometry.coordinates);

  const wardPassports = passports.filter((p) => p.wardNumber === wardNum);
  const wardConflicts = conflicts.filter((c) => c.wardNumber === wardNum).length;
  const wardTrenches = openTrenches.filter((t) => t.wardNumber === wardNum).length;
  const wtCount = waterTowers.filter((w) => pointInPoly(w.pos[0], w.pos[1], lightMatch.geometry.coordinates[0] || [])).length;
  const hCount = hospitals.filter((h) => pointInPoly(h.pos[0], h.pos[1], lightMatch.geometry.coordinates[0] || [])).length;

  let truthIndex = 58 + ((wardNum * 13) % 24);
  let verifiedCount = 0;
  if (wardPassports.length > 0) {
    const avg = wardPassports.reduce((s, p) => s + p.confidence.overall, 0) / wardPassports.length;
    verifiedCount = wardPassports.filter((p) => p.confidence.overall >= 75).length;
    truthIndex = Math.round(avg);
  }
  lightMatch.properties = {
    ...lightMatch.properties,
    wardNumber: wardNum,
    wardName: pr.Name || `Ward ${wardNum}`,
    zone: pr.zone || '1',
    population: parseInt(pr.population || '22000', 10) || 22000,
    truthIndex,
    verifiedCount,
    conflictCount: wardConflicts,
  };
  wards.push({
    wardNumber: wardNum,
    name: pr.Name || `Ward ${wardNum}`,
    zone: String(pr.zone || '1'),
    population: parseInt(pr.population || '22000', 10) || 22000,
    wardOfficer: pr.ward_officer || 'BMC Ward Officer',
    wardOfficerMobile: pr.ward_officer_mobile || '',
    zoneOfficer: pr.zone_officer || 'BMC Zone Officer',
    corporator: pr.corporator || '',
    center,
    truthIndex,
    verifiedCount,
    conflictCount: wardConflicts,
    openTrenchCount: wardTrenches,
    waterTowers: wtCount,
    hospitals: hCount,
  });
}
wards.sort((a, b) => a.wardNumber - b.wardNumber);
await fs.writeFile(path.join(OUT, 'wards.geojson'), JSON.stringify(wardsLight));

// Climate & Air Quality stats
const annualRainMm = {};
const recentDailyRain = [];
const times = rainRaw.daily?.time || [];
const rains = rainRaw.daily?.rain_sum || [];
for (let i = 0; i < times.length; i++) {
  const y = times[i].slice(0, 4);
  annualRainMm[y] = Math.round((annualRainMm[y] || 0) + (rains[i] || 0));
}
for (let i = Math.max(0, times.length - 45); i < times.length; i++) {
  recentDailyRain.push({ date: times[i], mm: r1(rains[i] || 0) });
}
const aqH = aqRaw.hourly || {};
const lastAqIdx = Math.max(0, (aqH.time?.length || 1) - 1);
const climate = {
  annualRainMm,
  recentDailyRain,
  latestAirQuality: {
    time: aqH.time?.[lastAqIdx] || '',
    pm25: r1(aqH.pm2_5?.[lastAqIdx] || 42),
    pm10: r1(aqH.pm10?.[lastAqIdx] || 78),
    no2: r1(aqH.nitrogen_dioxide?.[lastAqIdx] || 19),
    o3: r1(aqH.ozone?.[lastAqIdx] || 52),
  },
  demRange: { minM: 445, maxM: 587 },
};

const bundle = {
  passports,
  conflicts,
  openTrenches,
  scenarios,
  wards,
  climate,
  counts: {
    buildings: buildingsCompact.length,
    streets: coreStreets.length,
    majorRoads: majorRoads.length,
    waterTowers: waterTowers.length,
    stps: stps.length,
    substations: substations.length,
    hospitals: hospitals.length,
    parks: parks.length,
    fuelStations: fuelStations.length,
    telecomTowers: telecomTowers.length,
    schoolsColleges: publicEmergency.length,
    industrialZones: industrialPolys.length,
  },
};

await fs.writeFile(path.join(OUT, 'twin_bundle.json'), JSON.stringify(bundle));
console.log(
  `Wrote twin_bundle.json: ${passports.length} Passports, ${conflicts.length} Conflicts, ${openTrenches.length} Open Trenches, ${scenarios.length} Scenarios, ${wards.length} Wards`
);
