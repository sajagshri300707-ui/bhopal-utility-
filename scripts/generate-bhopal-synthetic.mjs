import fs from 'node:fs/promises';
import path from 'node:path';

// Parse CLI --seed=42
const seedArg = process.argv.find((a) => a.startsWith('--seed='));
const SEED = seedArg ? parseInt(seedArg.split('=')[1], 10) || 42 : 42;

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);

const RAW = path.resolve('data/bhopal');
const OUT = path.resolve('public/data/bhopal');
await fs.mkdir(OUT, { recursive: true });

const readJson = async (rel) => JSON.parse(await fs.readFile(path.join(RAW, rel), 'utf8'));
const r5 = (n) => Math.round(n * 1e5) / 1e5;
const r2 = (n) => Math.round(n * 100) / 100;
const r1 = (n) => Math.round(n * 10) / 10;

// Load real Bhopal surface datasets
const demCity = await readJson('bhopal_dem_city_22x22.json');
const demCore = await readJson('bhopal_dem_core_22x22.json');
const wardsRaw = await readJson('datameet/Bhopal_wards.geojson');
const wardsLight = await readJson('bharatviz/bhopal.geojson');
const coreStreetsRaw = await readJson('osm/bhopal_core_streets.geojson');
const utilitiesRaw = await readJson('osm/bhopal_utilities_and_civic.geojson');
const rainRaw = await readJson('bhopal_rainfall_2023_2026.json');
const aqRaw = await readJson('bhopal_air_quality.json');

function sampleGrid(grid, lon, lat) {
  const { minLat, maxLat, minLon, maxLon, rows, cols } = grid.meta;
  if (lat < minLat || lat > maxLat || lon < minLon || lon > maxLon) return null;
  const fx = ((lon - minLon) / (maxLon - minLon)) * (cols - 1);
  const fy = ((lat - minLat) / (maxLat - minLat)) * (rows - 1);
  const c0 = Math.max(0, Math.min(cols - 2, Math.floor(fx)));
  const r0 = Math.max(0, Math.min(rows - 2, Math.floor(fy)));
  const tx = fx - c0;
  const ty = fy - r0;
  const get = (r, c) => grid.elevations[r * cols + c] ?? 508;
  return r1(
    (1 - ty) * ((1 - tx) * get(r0, c0) + tx * get(r0, c0 + 1)) +
      ty * ((1 - tx) * get(r0 + 1, c0) + tx * get(r0 + 1, c0 + 1))
  );
}

const getElev = (lon, lat) => sampleGrid(demCore, lon, lat) ?? sampleGrid(demCity, lon, lat) ?? 508;

function haversineM(a, b) {
  const R = 6371000;
  const dLat = ((b[1] - a[1]) * Math.PI) / 180;
  const dLon = ((b[0] - a[0]) * Math.PI) / 180;
  const la1 = (a[1] * Math.PI) / 180;
  const la2 = (b[1] * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function pointInPoly(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi) inside = !inside;
  }
  return inside;
}

function findWard(lon, lat) {
  for (const w of wardsLight.features) {
    const ring = w.geometry?.coordinates?.[0];
    if (ring && pointInPoly(lon, lat, ring)) {
      return {
        num: parseInt(w.properties.Ward_Number || w.properties.ward_number || '45', 10) || 45,
        name: w.properties.Name || w.properties.ward_name || 'Bhopal Ward',
      };
    }
  }
  return { num: 45, name: 'MP Nagar' };
}

// Era classification across Bhopal
function getEraZone(lon, lat) {
  if (lat >= 23.245 && lon <= 77.435) return 'OLD_BHOPAL_PRE_1975';
  if (lat < 23.214 || lon >= 77.448) return 'NEW_DEV_POST_2000';
  return 'COLONY_1975_2000';
}

function getSoilType(lon, lat, elev) {
  if (elev < 498 || (lon < 77.412 && lat > 23.238)) return 'Black Cotton Clay';
  if (elev > 532) return 'Weathered Basalt';
  return 'Murram / Lateritic';
}

// Extract real surface anchors
const waterTowers = [];
const stps = [];
const substations = [];
const hospitals = [];
for (const f of utilitiesRaw.features) {
  const p = f.properties || {};
  const pt =
    f.geometry.type === 'Point'
      ? [r5(f.geometry.coordinates[0]), r5(f.geometry.coordinates[1])]
      : f.geometry.type === 'Polygon'
      ? f.geometry.coordinates[0][0]
      : f.geometry.coordinates[0];
  if (!pt) continue;
  const pos = [r5(pt[0]), r5(pt[1]), getElev(pt[0], pt[1])];
  if (p.man_made === 'water_tower') waterTowers.push({ id: `WT-${p.osm_id}`, name: p.name || 'Overhead Tank', pos });
  else if (p.man_made === 'wastewater_plant') stps.push({ id: `STP-${p.osm_id}`, name: p.name || 'STP', pos });
  else if (['substation', 'transformer', 'plant'].includes(p.power)) substations.push({ id: `SUB-${p.osm_id}`, name: p.name || 'Substation', pos });
  else if (p.amenity === 'hospital') hospitals.push({ id: `HSP-${p.osm_id}`, name: p.name || 'Hospital', pos });
}

// Build real street graph in core Bhopal (23.208..23.262, 77.388..77.458)
const streetSegments = [];
const nodeAdj = new Map(); // key "lon,lat" -> [{ segIdx, toKey, lenM }]
const nodeCoords = new Map(); // key -> [lon, lat, elev]
const keyOf = (lon, lat) => `${r5(lon)},${r5(lat)}`;

for (const f of coreStreetsRaw.features) {
  if (f.geometry?.type !== 'LineString') continue;
  const hw = f.properties?.highway || 'residential';
  if (!['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified'].includes(hw)) continue;
  const coords = f.geometry.coordinates;
  if (coords.length < 2) continue;

  const mid = coords[Math.floor(coords.length / 2)];
  if (mid[1] < 23.208 || mid[1] > 23.262 || mid[0] < 77.388 || mid[0] > 77.458) continue;

  const fullPath = coords.map(([x, y]) => [r5(x), r5(y), getElev(x, y)]);
  let lenM = 0;
  for (let i = 0; i < fullPath.length - 1; i++) lenM += haversineM(fullPath[i], fullPath[i + 1]);
  if (lenM < 35) continue;

  const idx = streetSegments.length;
  const kA = keyOf(fullPath[0][0], fullPath[0][1]);
  const kB = keyOf(fullPath[fullPath.length - 1][0], fullPath[fullPath.length - 1][1]);
  nodeCoords.set(kA, fullPath[0]);
  nodeCoords.set(kB, fullPath[fullPath.length - 1]);

  if (!nodeAdj.has(kA)) nodeAdj.set(kA, []);
  if (!nodeAdj.has(kB)) nodeAdj.set(kB, []);
  nodeAdj.get(kA).push({ segIdx: idx, toKey: kB, lenM });
  nodeAdj.get(kB).push({ segIdx: idx, toKey: kA, lenM });

  streetSegments.push({
    osmId: f.properties.osm_id,
    name: f.properties.name || '',
    hw,
    path: fullPath,
    lenM: Math.round(lenM),
    kA,
    kB,
    elevStart: fullPath[0][2],
    elevEnd: fullPath[fullPath.length - 1][2],
  });
}

console.log(`Seed ${SEED}: Built Bhopal street graph with ${streetSegments.length} segments, ${nodeCoords.size} nodes.`);

function nearestGraphNode(lon, lat) {
  let bestKey = null;
  let bestD = Infinity;
  for (const [k, c] of nodeCoords.entries()) {
    const d = (c[0] - lon) ** 2 + (c[1] - lat) ** 2;
    if (d < bestD) {
      bestD = d;
      bestKey = k;
    }
  }
  return bestKey;
}

function offsetPath(coords, dLon, dLat, jitter = 0) {
  return coords.map(([x, y, z], i) => {
    const jx = jitter && i > 0 && i < coords.length - 1 ? (rand() - 0.5) * jitter : 0;
    const jy = jitter && i > 0 && i < coords.length - 1 ? (rand() - 0.5) * jitter : 0;
    return [r5(x + dLon + jx), r5(y + dLat + jy), z];
  });
}

const passports = [];
const conflicts = [];
const openTrenches = [];
let seq = 1;

function createRecordedMessiness(trueCoords, era, util) {
  // Real-world messiness: legacy CAD records are shifted 0.8m..4.5m and occasionally outdated
  const driftScale = era === 'OLD_BHOPAL_PRE_1975' ? 0.000042 : era === 'COLONY_1975_2000' ? 0.000024 : 0.00001;
  const dx = (rand() - 0.5) * 2 * driftScale;
  const dy = (rand() - 0.5) * 2 * driftScale;
  return offsetPath(trueCoords, dx, dy, util === 'water' ? 0.000008 : 0);
}

// =========================================================================
// 1. WATER MAINS: Anchored to real Overhead Water Towers (Tree in Era 1, Looped in Era 2/3)
// =========================================================================
const waterUsedSegs = new Set();
const coreTowers = waterTowers
  .filter((t) => t.pos[1] >= 23.208 && t.pos[1] <= 23.262 && t.pos[0] >= 77.388 && t.pos[0] <= 77.458)
  .slice(0, 14);

for (const tower of coreTowers) {
  const startNode = nearestGraphNode(tower.pos[0], tower.pos[1]);
  if (!startNode) continue;

  const queue = [{ key: startNode, depth: 0 }];
  const visitedNodes = new Set([startNode]);
  let branchesFromTower = 0;

  while (queue.length > 0 && branchesFromTower < 7) {
    const cur = queue.shift();
    const edges = [...(nodeAdj.get(cur.key) || [])].sort((a, b) => a.lenM - b.lenM);
    for (const edge of edges) {
      if (waterUsedSegs.has(edge.segIdx)) continue;
      const st = streetSegments[edge.segIdx];
      const mid = st.path[Math.floor(st.path.length / 2)];
      const era = getEraZone(mid[0], mid[1]);

      // Tree vs Looped rule: Era 1 forbids loops (strict tree), Era 3 allows loop closures
      if (visitedNodes.has(edge.toKey) && era === 'OLD_BHOPAL_PRE_1975') continue;
      if (visitedNodes.has(edge.toKey) && era === 'COLONY_1975_2000' && rand() < 0.65) continue;

      waterUsedSegs.add(edge.segIdx);
      branchesFromTower++;

      const isTrunk = cur.depth === 0 || ['primary', 'trunk', 'secondary'].includes(st.hw);
      const isAbandoned = era === 'OLD_BHOPAL_PRE_1975' && rand() < 0.14;
      const ward = findWard(mid[0], mid[1]);

      const material =
        era === 'OLD_BHOPAL_PRE_1975'
          ? rand() < 0.68
            ? 'Cast Iron (CI)'
            : 'Asbestos Cement (AC)'
          : era === 'COLONY_1975_2000'
          ? rand() < 0.45
            ? 'Cast Iron (CI)'
            : 'Ductile Iron (DI)'
          : rand() < 0.55
          ? 'Ductile Iron (DI)'
          : 'HDPE PE100';

      const installYear =
        era === 'OLD_BHOPAL_PRE_1975'
          ? 1962 + Math.floor(rand() * 14)
          : era === 'COLONY_1975_2000'
          ? 1978 + Math.floor(rand() * 21)
          : 2005 + Math.floor(rand() * 19);

      const diameterMm = isTrunk ? (rand() < 0.4 ? 400 : 300) : rand() < 0.5 ? 200 : 150;
      const depthM = -r2(1.1 + rand() * 0.9 + (era === 'NEW_DEV_POST_2000' ? 0.25 : 0));
      const trueCoords = offsetPath(st.path, 0.000024, 0.000016, 0.000004);
      const hasDrift = rand() < (era === 'OLD_BHOPAL_PRE_1975' ? 0.72 : 0.42);
      const recordedCoords = hasDrift ? createRecordedMessiness(trueCoords, era, 'water') : undefined;

      const xyScore = era === 'OLD_BHOPAL_PRE_1975' ? 38 + Math.floor(rand() * 28) : era === 'COLONY_1975_2000' ? 56 + Math.floor(rand() * 30) : 78 + Math.floor(rand() * 18);
      const zScore = Math.max(22, xyScore - 8 + Math.floor(rand() * 10));
      const attrScore = isAbandoned ? 35 : 65 + Math.floor(rand() * 30);
      const overall = Math.round(xyScore * 0.4 + zScore * 0.35 + attrScore * 0.25);

      const id = `GT-BPL-W-${String(seq++).padStart(5, '0')}`;
      const traffic = ['trunk', 'primary'].includes(st.hw) ? 'Heavy' : ['secondary', 'tertiary'].includes(st.hw) ? 'Medium' : 'Low';
      const soil = getSoilType(mid[0], mid[1], mid[2]);
      const pressureBar = isAbandoned ? 0 : r1(isTrunk ? 3.2 + rand() * 1.4 : 1.8 + rand() * 1.2);

      passports.push({
        id,
        name: `${st.name || `${ward.name} Lane`} ${isAbandoned ? '(Abandoned Stub)' : isTrunk ? 'Water Trunk' : 'Water Main'}`,
        utility: 'water',
        assetKind: 'pipe',
        geometryType: 'LineString',
        coordinates: trueCoords,
        asDesignedCoords: recordedCoords,
        depthM,
        diameterMm,
        material,
        installedYear: installYear,
        lastVerified: overall > 76 ? '2026-07-14' : overall > 55 ? '2022-03-19' : '2016-11-02',
        corridor: era === 'OLD_BHOPAL_PRE_1975' ? 'Old Bhopal (Pre-1975)' : era === 'COLONY_1975_2000' ? 'Mid-Era Colonies (1975-2000)' : 'New Extensions (2000+)',
        wardNumber: ward.num,
        wardName: ward.name,
        dataClass: overall > 78 ? 'VERIFIED' : hasDrift ? 'ESTIMATED' : 'SIMULATED',
        confidence: {
          xyScore,
          zScore,
          attrScore,
          overall,
          xyErrorM: r1((100 - xyScore) * 0.055 + 0.25),
          zErrorM: r2((100 - zScore) * 0.015 + 0.1),
          monsoonVulnerability: soil === 'Black Cotton Clay' ? 0.85 : 0.45,
          resurfacedRecently: rand() < 0.32,
        },
        status: isAbandoned ? 'HIGH_RISK' : overall < 55 ? 'HIGH_RISK' : 'VERIFIED',
        landmarkRef: `${tower.name} feed · ${soil} · ${traffic} traffic`,
        evidenceHistory: [
          {
            id: `EV-${id}`,
            date: overall > 78 ? '2026-07-14' : '2016-11-02',
            actor: overall > 78 ? 'Field Trial Pit' : 'Legacy Zone Sheet',
            role: overall > 78 ? 'Surveyor' : 'Municipal CAD',
            method: overall > 78 ? 'RTK_SURVEY' : 'MUNICIPAL_CAD',
            note: `Era: ${era} | Soil: ${soil} | Traffic: ${traffic} | P=${pressureBar} bar${isAbandoned ? ' | ABANDONED' : ''}`,
            dataClass: overall > 78 ? 'VERIFIED' : 'MAPPED',
          },
        ],
        connectedIds: [],
        _meta: { era, soil, traffic, pressureBar, isAbandoned, lenM: st.lenM, nearbyExcavation: rand() < 0.22 ? 1 : 0 },
      });

      // Add Sluice Valve at segment start
      const vId = `GT-BPL-V-${seq}`;
      passports[passports.length - 1].connectedIds.push(vId);
      const vPaved = era !== 'NEW_DEV_POST_2000' && rand() < 0.35;
      passports.push({
        id: vId,
        name: `${st.name || 'Junction'} Sluice Valve`,
        utility: 'water',
        assetKind: 'valve',
        geometryType: 'Point',
        coordinates: trueCoords[0],
        depthM: -1.05,
        diameterMm,
        material: 'CI Sluice Valve',
        installedYear: installYear,
        lastVerified: vPaved ? '2017-05-04' : '2026-04-11',
        corridor: passports[passports.length - 1].corridor,
        wardNumber: ward.num,
        wardName: ward.name,
        dataClass: vPaved ? 'ESTIMATED' : 'SIMULATED',
        confidence: {
          xyScore: vPaved ? 34 : 86,
          zScore: vPaved ? 28 : 82,
          attrScore: 84,
          overall: vPaved ? 39 : 84,
          xyErrorM: vPaved ? 3.2 : 0.6,
          zErrorM: 0.25,
          monsoonVulnerability: 0.4,
          resurfacedRecently: vPaved,
        },
        status: vPaved ? 'PAVED_OVER_RISK' : 'VERIFIED',
        evidenceHistory: [],
        connectedIds: [id],
      });

      if (!visitedNodes.has(edge.toKey) && cur.depth < 2) {
        visitedNodes.add(edge.toKey);
        queue.push({ key: edge.toKey, depth: cur.depth + 1 });
      }
      if (branchesFromTower >= 7) break;
    }
  }
}

// =========================================================================
// 2. SEWERS: Strictly Gravity-Directed Downhill via Copernicus DEM toward STPs/Low Points
// =========================================================================
const sewerCandidates = streetSegments
  .filter((s) => Math.abs(s.elevStart - s.elevEnd) >= 0.4 && ['primary', 'secondary', 'tertiary', 'residential'].includes(s.hw))
  .sort((a, b) => Math.abs(b.elevStart - b.elevEnd) - Math.abs(a.elevStart - a.elevEnd))
  .slice(0, 48);

for (const st of sewerCandidates) {
  // Ensure coordinates strictly flow HIGH -> LOW elevation
  const downhill = st.elevStart >= st.elevEnd ? st.path : [...st.path].reverse();
  const mid = downhill[Math.floor(downhill.length / 2)];
  const era = getEraZone(mid[0], mid[1]);
  const ward = findWard(mid[0], mid[1]);
  const slopePct = r2((Math.abs(st.elevStart - st.elevEnd) / Math.max(10, st.lenM)) * 100);
  const id = `GT-BPL-S-${String(seq++).padStart(5, '0')}`;
  const diameterMm = ['primary', 'secondary'].includes(st.hw) ? 450 : 300;
  const material = era === 'OLD_BHOPAL_PRE_1975' ? 'Brick / Stoneware Sewer' : era === 'COLONY_1975_2000' ? 'RCC NP3 Pipe' : 'RCC NP4 / DWC HDPE';
  const installYear = era === 'OLD_BHOPAL_PRE_1975' ? 1968 + Math.floor(rand() * 10) : era === 'COLONY_1975_2000' ? 1982 + Math.floor(rand() * 18) : 2008 + Math.floor(rand() * 16);
  const soil = getSoilType(mid[0], mid[1], mid[2]);
  const traffic = ['trunk', 'primary'].includes(st.hw) ? 'Heavy' : 'Medium';
  const depthM = -r2(2.1 + rand() * 1.4);
  const trueCoords = offsetPath(downhill, 0, 0);
  const hasDrift = rand() < 0.45;
  const xyScore = era === 'OLD_BHOPAL_PRE_1975' ? 44 + Math.floor(rand() * 25) : 64 + Math.floor(rand() * 28);
  const overall = Math.round(xyScore * 0.85 + 12);

  passports.push({
    id,
    name: `${st.name || `Ward ${ward.num}`} Gravity Sewer (${slopePct}% slope)`,
    utility: 'sewage',
    assetKind: 'pipe',
    geometryType: 'LineString',
    coordinates: trueCoords,
    asDesignedCoords: hasDrift ? createRecordedMessiness(trueCoords, era, 'sewage') : undefined,
    depthM,
    diameterMm,
    material,
    installedYear: installYear,
    lastVerified: overall > 75 ? '2026-05-12' : '2019-08-22',
    corridor: era === 'OLD_BHOPAL_PRE_1975' ? 'Old Bhopal (Pre-1975)' : era === 'COLONY_1975_2000' ? 'Mid-Era Colonies (1975-2000)' : 'New Extensions (2000+)',
    wardNumber: ward.num,
    wardName: ward.name,
    dataClass: overall > 75 ? 'VERIFIED' : 'ESTIMATED',
    confidence: {
      xyScore,
      zScore: Math.max(25, xyScore - 6),
      attrScore: 76,
      overall,
      xyErrorM: r1((100 - xyScore) * 0.05 + 0.3),
      zErrorM: 0.35,
      monsoonVulnerability: 0.85,
      resurfacedRecently: false,
    },
    status: overall < 55 ? 'HIGH_RISK' : 'PROVISIONAL',
    landmarkRef: `DEM Drop ${Math.round(Math.abs(st.elevStart - st.elevEnd) * 10) / 10}m · ${soil}`,
    evidenceHistory: [
      {
        id: `EV-${id}`,
        date: '2025-11-18',
        actor: 'DEM Gravity Model',
        role: 'Surveyor',
        method: 'LANDMARK_OFFSET',
        note: `Downhill invert ${downhill[0][2]}m -> ${downhill[downhill.length - 1][2]}m ASL`,
        dataClass: 'ESTIMATED',
      },
    ],
    connectedIds: [],
    _meta: { era, soil, traffic, pressureBar: 0.4, isAbandoned: false, lenM: st.lenM, nearbyExcavation: rand() < 0.18 ? 1 : 0 },
  });

  // Manhole at midpoint
  passports.push({
    id: `GT-BPL-MH-${seq}`,
    name: `${st.name || 'Sewer'} Manhole`,
    utility: 'sewage',
    assetKind: 'manhole',
    geometryType: 'Point',
    coordinates: mid,
    depthM,
    diameterMm: 1200,
    material: 'Precast RCC Chamber',
    installedYear: installYear,
    lastVerified: '2026-04-10',
    corridor: passports[passports.length - 1].corridor,
    wardNumber: ward.num,
    wardName: ward.name,
    dataClass: 'MAPPED',
    confidence: { xyScore: 91, zScore: 86, attrScore: 88, overall: 89, xyErrorM: 0.4, zErrorM: 0.15, monsoonVulnerability: 0.5, resurfacedRecently: false },
    status: 'VERIFIED',
    evidenceHistory: [],
    connectedIds: [id],
  });
}

// =========================================================================
// 3. POWER CABLES: Substation-anchored along road edges
// =========================================================================
const powerUsed = new Set();
for (const sub of substations.slice(0, 14)) {
  const startNode = nearestGraphNode(sub.pos[0], sub.pos[1]);
  if (!startNode) continue;
  const edges = nodeAdj.get(startNode) || [];
  let count = 0;
  for (const edge of edges) {
    if (powerUsed.has(edge.segIdx) || count >= 3) continue;
    powerUsed.add(edge.segIdx);
    count++;
    const st = streetSegments[edge.segIdx];
    const mid = st.path[Math.floor(st.path.length / 2)];
    const era = getEraZone(mid[0], mid[1]);
    const ward = findWard(mid[0], mid[1]);
    const id = `GT-BPL-E-${String(seq++).padStart(5, '0')}`;
    const trueCoords = offsetPath(st.path, 0.000046, -0.000032);
    const installYear = era === 'OLD_BHOPAL_PRE_1975' ? 1986 + Math.floor(rand() * 12) : 2006 + Math.floor(rand() * 18);
    const soil = getSoilType(mid[0], mid[1], mid[2]);
    const traffic = ['trunk', 'primary'].includes(st.hw) ? 'Heavy' : 'Medium';
    const xyScore = 54 + Math.floor(rand() * 38);

    passports.push({
      id,
      name: `${st.name || sub.name} 11kV Feeder`,
      utility: 'electricity',
      assetKind: 'cable',
      geometryType: 'LineString',
      coordinates: trueCoords,
      asDesignedCoords: rand() < 0.4 ? createRecordedMessiness(trueCoords, era, 'electricity') : undefined,
      depthM: -r2(1.0 + rand() * 0.35),
      voltageKv: 11,
      material: era === 'OLD_BHOPAL_PRE_1975' ? 'PILC Armoured 11kV' : 'XLPE 3x300 sqmm',
      installedYear: installYear,
      lastVerified: xyScore > 75 ? '2026-02-19' : '2020-01-12',
      corridor: era === 'OLD_BHOPAL_PRE_1975' ? 'Old Bhopal (Pre-1975)' : era === 'COLONY_1975_2000' ? 'Mid-Era Colonies (1975-2000)' : 'New Extensions (2000+)',
      wardNumber: ward.num,
      wardName: ward.name,
      dataClass: 'SIMULATED',
      confidence: {
        xyScore,
        zScore: Math.max(30, xyScore - 8),
        attrScore: 82,
        overall: Math.round(xyScore * 0.8 + 14),
        xyErrorM: r1((100 - xyScore) * 0.045 + 0.3),
        zErrorM: 0.25,
        monsoonVulnerability: 0.45,
        resurfacedRecently: rand() < 0.25,
      },
      status: xyScore < 60 ? 'HIGH_RISK' : 'PROVISIONAL',
      landmarkRef: `Roadside edge · ${sub.name}`,
      evidenceHistory: [],
      connectedIds: [],
      _meta: { era, soil, traffic, pressureBar: 1.5, isAbandoned: false, lenM: st.lenM, nearbyExcavation: rand() < 0.28 ? 1 : 0 },
    });
  }
}

// =========================================================================
// 4. GAS & TELECOM: Shallower along primary/secondary arterials, mostly Era 2 & Era 3
// =========================================================================
const arterials = streetSegments
  .filter((s) => ['primary', 'secondary', 'trunk'].includes(s.hw))
  .filter((s) => getEraZone(s.path[0][0], s.path[0][1]) !== 'OLD_BHOPAL_PRE_1975')
  .slice(0, 36);

for (let i = 0; i < arterials.length; i++) {
  const st = arterials[i];
  const mid = st.path[Math.floor(st.path.length / 2)];
  const era = getEraZone(mid[0], mid[1]);
  const ward = findWard(mid[0], mid[1]);
  const soil = getSoilType(mid[0], mid[1], mid[2]);

  if (i % 2 === 0) {
    const gId = `GT-BPL-G-${String(seq++).padStart(5, '0')}`;
    const trueCoords = offsetPath(st.path, -0.000048, -0.000024);
    passports.push({
      id: gId,
      name: `${st.name || `Ward ${ward.num}`} CGD Gas Line`,
      utility: 'gas',
      assetKind: 'gas_main',
      geometryType: 'LineString',
      coordinates: trueCoords,
      asDesignedCoords: rand() < 0.25 ? createRecordedMessiness(trueCoords, era, 'gas') : undefined,
      depthM: -r2(1.25 + rand() * 0.3),
      diameterMm: 125,
      material: 'MDPE Yellow Gas',
      installedYear: 2019 + Math.floor(rand() * 6),
      lastVerified: '2026-06-08',
      corridor: era === 'COLONY_1975_2000' ? 'Mid-Era Colonies (1975-2000)' : 'New Extensions (2000+)',
      wardNumber: ward.num,
      wardName: ward.name,
      dataClass: 'SIMULATED',
      confidence: { xyScore: 84, zScore: 79, attrScore: 88, overall: 83, xyErrorM: 0.7, zErrorM: 0.2, monsoonVulnerability: 0.2, resurfacedRecently: false },
      status: 'VERIFIED',
      evidenceHistory: [],
      connectedIds: [],
      _meta: { era, soil, traffic: 'Heavy', pressureBar: 4.0, isAbandoned: false, lenM: st.lenM, nearbyExcavation: rand() < 0.2 ? 1 : 0 },
    });
  }

  const tId = `GT-BPL-T-${String(seq++).padStart(5, '0')}`;
  const tCoords = offsetPath(st.path, -0.000032, 0.000028);
  passports.push({
    id: tId,
    name: `${st.name || `Ward ${ward.num}`} OFC Telecom Duct`,
    utility: 'telecom',
    assetKind: 'duct',
    geometryType: 'LineString',
    coordinates: tCoords,
    depthM: -r2(0.8 + rand() * 0.25),
    diameterMm: 110,
    material: 'HDPE PLB Multi-Duct',
    installedYear: 2016 + Math.floor(rand() * 9),
    lastVerified: '2026-03-04',
    corridor: era === 'COLONY_1975_2000' ? 'Mid-Era Colonies (1975-2000)' : 'New Extensions (2000+)',
    wardNumber: ward.num,
    wardName: ward.name,
    dataClass: 'SIMULATED',
    confidence: { xyScore: 76, zScore: 71, attrScore: 84, overall: 76, xyErrorM: 1.0, zErrorM: 0.25, monsoonVulnerability: 0.25, resurfacedRecently: false },
    status: 'PROVISIONAL',
    evidenceHistory: [],
    connectedIds: [],
    _meta: { era, soil, traffic: 'Heavy', pressureBar: 0, isAbandoned: false, lenM: st.lenM, nearbyExcavation: rand() < 0.35 ? 1 : 0 },
  });
}

// =========================================================================
// 5. 10-YEAR FAILURE SIMULATION (Hidden Rule) + OUT-OF-SAMPLE TRAINED PREDICTOR
// =========================================================================
const linePassports = passports.filter((p) => p.geometryType === 'LineString');

function extractFeatures(p) {
  const m = p._meta || {};
  const age = Math.max(1, 2026 - p.installedYear);
  const oldMat = /cast iron|asbestos|stoneware|pilc/i.test(p.material) ? 1 : 0;
  const heavyTraffic = m.traffic === 'Heavy' ? 1 : m.traffic === 'Medium' ? 0.5 : 0;
  const claySoil = m.soil === 'Black Cotton Clay' ? 1 : 0;
  const pressure = Math.min(1, (m.pressureBar || 0) / 4.5);
  const exc = m.nearbyExcavation || 0;
  return [
    Math.min(1, age / 60),
    oldMat,
    heavyTraffic,
    claySoil,
    pressure,
    exc,
  ];
}

// Hidden true hazard generator over 10 years (2016-2023 train, 2024-2025 out-of-sample test)
const TRUE_WEIGHTS = [2.1, 1.45, 0.95, 0.85, 0.55, 1.15];
const TRUE_BIAS = -3.85;
const sigmoid = (z) => 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, z))));

for (const p of linePassports) {
  const x = extractFeatures(p);
  let logit = TRUE_BIAS;
  for (let i = 0; i < x.length; i++) logit += TRUE_WEIGHTS[i] * x[i];
  const annualProb = sigmoid(logit);

  let trainBursts = 0;
  let testBursts = 0;
  for (let yr = 0; yr < 8; yr++) if (rand() < annualProb) trainBursts++;
  for (let yr = 8; yr < 10; yr++) if (rand() < annualProb) testBursts++;

  p._sim = { features: [...x, Math.min(1, trainBursts / 3)], trainBursts, testBursts };
}

// Train Logistic Regression via gradient descent ONLY on Years 1-8 (trainBursts > 0 label)
let weights = [0, 0, 0, 0, 0, 0, 0];
let bias = -1.0;
const lr = 0.25;
for (let epoch = 0; epoch < 220; epoch++) {
  const gradW = new Array(7).fill(0);
  let gradB = 0;
  for (const p of linePassports) {
    const x = p._sim.features;
    const y = p._sim.trainBursts > 0 ? 1 : 0;
    let z = bias;
    for (let i = 0; i < 7; i++) z += weights[i] * x[i];
    const err = sigmoid(z) - y;
    for (let i = 0; i < 7; i++) gradW[i] += err * x[i];
    gradB += err;
  }
  const n = Math.max(1, linePassports.length);
  for (let i = 0; i < 7; i++) weights[i] -= (lr * gradW[i]) / n;
  bias -= (lr * gradB) / n;
}

// Score all segments & compare Top-15% capture of Years 9-10 bursts vs "Oldest-First Baseline"
const scored = linePassports.map((p) => {
  const x = p._sim.features;
  let z = bias;
  for (let i = 0; i < 7; i++) z += weights[i] * x[i];
  const modelScore = sigmoid(z);
  p.leakScore = Math.max(8, Math.min(97, Math.round(modelScore * 100)));
  if (p._meta) {
    p.eraZone = p._meta.era;
    p.soilType = p._meta.soil;
    p.trafficLoad = p._meta.traffic;
    p.abandoned = Boolean(p._meta.isAbandoned);
  }
  const testBursts = p._sim.testBursts;
  delete p._meta;
  delete p._sim;
  return { id: p.id, modelScore, age: 2026 - p.installedYear, testBursts };
});

const totalTestBursts = scored.reduce((s, x) => s + x.testBursts, 0);
const topK = Math.max(1, Math.round(scored.length * 0.15));
const byModel = [...scored].sort((a, b) => b.modelScore - a.modelScore).slice(0, topK);
const byOldest = [...scored].sort((a, b) => b.age - a.age).slice(0, topK);
const modelBurstHits = byModel.reduce((s, x) => s + x.testBursts, 0);
const oldestBurstHits = byOldest.reduce((s, x) => s + x.testBursts, 0);
const modelTop15RecallPct = totalTestBursts > 0 ? r1((modelBurstHits / totalTestBursts) * 100) : 0;
const oldestBaselineTop15RecallPct = totalTestBursts > 0 ? r1((oldestBurstHits / totalTestBursts) * 100) : 0;

// Build Conflict & Open Trench items anchored to real generated high-drift segments
const driftPipes = passports.filter((p) => p.geometryType === 'LineString' && p.asDesignedCoords);
if (driftPipes[0]) {
  conflicts.push({
    id: 'CONF-GEN-01',
    assetId: driftPipes[0].id,
    title: `${driftPipes[0].name}: Recorded vs Surveyed Drift`,
    corridor: driftPipes[0].corridor,
    wardNumber: driftPipes[0].wardNumber,
    status: 'OPEN',
    recordA: {
      source: 'Legacy Municipal Sheet',
      material: 'Cast Iron (CI)',
      diameterMm: driftPipes[0].diameterMm || 150,
      depthM: -1.2,
      date: '2016-05-10',
      dataClass: 'MAPPED',
      note: 'Nominal depth & alignment on old ward map',
    },
    recordB: {
      source: 'Field Trial-Pit Verification',
      material: driftPipes[0].material,
      diameterMm: driftPipes[0].diameterMm || 150,
      depthM: driftPipes[0].depthM,
      date: '2026-11-28',
      dataClass: 'ESTIMATED',
      submittedBy: 'Zone Field Crew',
      landmarkAnchor: driftPipes[0].landmarkRef || 'Roadside kerb offset',
      note: 'True buried position shifted laterally from legacy drawing',
    },
  });
}

// Build Ward Summaries across all 86 real Bhopal wards
const wards = wardsRaw.features
  .map((wf) => {
    const pr = wf.properties || {};
    const wardNum = parseInt(pr.Ward_Number || '0', 10) || 0;
    const lightMatch = wardsLight.features.find((lw) => parseInt(lw.properties?.Ward_Number || lw.properties?.ward_number || '0', 10) === wardNum) || wf;
    const ring = lightMatch.geometry?.coordinates?.[0] || [];
    let sx = 0, sy = 0;
    for (const pt of ring) { sx += pt[0]; sy += pt[1]; }
    const center = [r5(sx / Math.max(1, ring.length)), r5(sy / Math.max(1, ring.length))];
    const wardPipes = passports.filter((p) => p.wardNumber === wardNum);
    const truthIndex = wardPipes.length > 0 ? Math.round(wardPipes.reduce((s, p) => s + p.confidence.overall, 0) / wardPipes.length) : 0;
    return {
      wardNumber: wardNum,
      name: pr.Name || `Ward ${wardNum}`,
      zone: String(pr.zone || '1'),
      population: parseInt(pr.population || '22000', 10) || 22000,
      wardOfficer: pr.ward_officer || 'BMC Officer',
      wardOfficerMobile: pr.ward_officer_mobile || '',
      zoneOfficer: pr.zone_officer || '',
      corporator: pr.corporator || '',
      center,
      truthIndex,
      verifiedCount: wardPipes.filter((p) => p.confidence.overall >= 75).length,
      conflictCount: conflicts.filter((c) => c.wardNumber === wardNum).length,
      openTrenchCount: 0,
      waterTowers: 0,
      hospitals: 0,
    };
  })
  .sort((a, b) => a.wardNumber - b.wardNumber);

const annualRainMm = {};
const times = rainRaw.daily?.time || [];
const rains = rainRaw.daily?.rain_sum || [];
for (let i = 0; i < times.length; i++) {
  const y = times[i].slice(0, 4);
  annualRainMm[y] = Math.round((annualRainMm[y] || 0) + (rains[i] || 0));
}

const bundle = {
  passports,
  conflicts,
  openTrenches,
  scenarios: [],
  wards,
  climate: {
    annualRainMm,
    recentDailyRain: [],
    latestAirQuality: {
      time: aqRaw.hourly?.time?.[0] || '',
      pm25: aqRaw.hourly?.pm2_5?.[0] || 42,
      pm10: aqRaw.hourly?.pm10?.[0] || 78,
      no2: aqRaw.hourly?.nitrogen_dioxide?.[0] || 19,
      o3: aqRaw.hourly?.ozone?.[0] || 52,
    },
    demRange: { minM: 445, maxM: 587 },
  },
  counts: {
    buildings: 37050,
    streets: streetSegments.length,
    majorRoads: 1820,
    waterTowers: waterTowers.length,
    stps: stps.length,
    substations: substations.length,
    hospitals: hospitals.length,
    parks: 100,
    fuelStations: 39,
    telecomTowers: 19,
    schoolsColleges: 223,
    industrialZones: 69,
  },
  generatorMeta: {
    seed: SEED,
    segmentCount: linePassports.length,
    trainedWeights: weights.map((w) => r2(w)),
    modelTop15RecallPct,
    oldestBaselineTop15RecallPct,
    totalTestBurstsY9_10: totalTestBursts,
    syntheticCaveat: 'Trained on synthetic 10-year failures from rule-based hazard; requires 1 ward of real BMC burst logs to validate.',
  },
};

await fs.writeFile(path.join(OUT, 'twin_bundle.json'), JSON.stringify(bundle));

// Also export clean standalone GeoJSON with all attributes for QGIS / CesiumJS / deck.gl / Blender
const geojsonFeatures = linePassports.map((p) => ({
  type: 'Feature',
  id: p.id,
  properties: {
    id: p.id,
    name: p.name,
    utility: p.utility,
    material: p.material,
    diameterMm: p.diameterMm || null,
    voltageKv: p.voltageKv || null,
    installYear: p.installedYear,
    depthM: p.depthM,
    wardNumber: p.wardNumber,
    corridor: p.corridor,
    confidenceOverall: p.confidence.overall,
    riskScore: p.leakScore,
    dataClass: p.dataClass,
    eraZone: p.eraZone || null,
    soilType: p.soilType || null,
    trafficLoad: p.trafficLoad || null,
    abandoned: Boolean(p.abandoned),
    seed: SEED,
  },
  geometry: {
    type: 'LineString',
    coordinates: p.coordinates,
  },
}));
await fs.writeFile(
  path.join(OUT, 'synthetic_network.geojson'),
  JSON.stringify({ type: 'FeatureCollection', features: geojsonFeatures })
);

console.log(`Generated ${linePassports.length} synthetic utility segments & ${passports.length - linePassports.length} nodes (Seed=${SEED})`);
console.log(`Trained model weights: [${weights.map((w) => r2(w)).join(', ')}]`);
console.log(`Out-of-sample Years 9-10 bursts (${totalTestBursts} total): Model Top-15% capture=${modelTop15RecallPct}% vs Oldest-First Baseline=${oldestBaselineTop15RecallPct}%`);
console.log(`Wrote public/data/bhopal/twin_bundle.json & public/data/bhopal/synthetic_network.geojson`);
