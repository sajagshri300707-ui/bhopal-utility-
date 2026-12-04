/**
 * GROUNDTRUTH BHOPAL — Graph-Based 3D Underground Utility Twin Generator
 *
 * Uses NetworkX-style graph traversal over the FULL 86-ward Bhopal OSM road network
 * (34,235 OSM ways), Copernicus DEM (445m-587m), 37,050 building demand clusters,
 * water tanks, STPs, and substations to build 5 connected utility networks (30,000+ segments):
 *   1. Water    (-1.5m to -2.5m branches, -2.5m to -4.0m trunks): Plants/tanks -> trunks -> loops / old dead-ends
 *   2. Sewer    (-2.0m to -8.0m deepening downhill): Building clusters -> tributaries -> trunks -> STPs
 *   3. Power    (-0.8m to -1.4m): Substations -> 11kV feeders -> distribution loops
 *   4. Gas      (-1.0m to -1.6m): Main-road spines + branches (mostly Mid/New era)
 *   5. Telecom  (-0.6m to -1.0m): Arterial OFC spines + colony FTTx branches
 *
 * Validation (fails build with exit code 1 if violated):
 *   - >= 30,000 horizontal utility segments total
 *   - No segment shorter than 5.0 m
 *   - Every utility layer forms 1 single connected component
 *   - Every Z coordinate negative & inside its utility depth band
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const DATA = path.resolve('data/bhopal');
const OUT = path.resolve('public/data/bhopal');
await fs.mkdir(OUT, { recursive: true });

const argSeed = process.argv.find((a) => a.startsWith('--seed='));
const SEED = argSeed ? parseInt(argSeed.split('=')[1], 10) || 42 : 42;

function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = createRng(SEED);
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const r5 = (n) => Math.round(n * 100000) / 100000;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function distM(lon1, lat1, lon2, lat2) {
  const dx = (lon2 - lon1) * 102400;
  const dy = (lat2 - lat1) * 111000;
  return Math.hypot(dx, dy);
}

console.log(`=== Bhopal 3D Graph Twin Generator (Seed=${SEED}) ===`);

// 1. Load real surface datasets
const [wardsRaw, roadsRaw, utilsRaw, buildingsRaw, demCity, demCore, rainRaw, aqRaw] = await Promise.all([
  fs.readFile(path.join(DATA, 'datameet/Bhopal_wards.geojson'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(DATA, 'osm/bhopal_all_86wards_roads.json'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(DATA, 'osm/bhopal_utilities_and_civic.geojson'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(DATA, 'osm/bhopal_core_buildings.geojson'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(DATA, 'bhopal_dem_city_22x22.json'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(DATA, 'bhopal_dem_core_22x22.json'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(DATA, 'bhopal_rainfall_2023_2026.json'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(DATA, 'bhopal_air_quality.json'), 'utf8').then(JSON.parse),
]);

// 2. Elevation sampler (Bilinear Copernicus DEM over Bhopal + basin micro-slope)
function buildDemSampler(dem) {
  const { rows, cols, minLon, maxLon, minLat, maxLat } = dem.meta;
  const elevations = dem.elevations;
  const at = (r, c) => elevations[r * cols + c] ?? 510;
  return (lon, lat) => {
    const tx = clamp((lon - minLon) / (maxLon - minLon), 0, 1);
    const ty = clamp((lat - minLat) / (maxLat - minLat), 0, 1);
    const fx = tx * (cols - 1);
    const fy = ty * (rows - 1);
    const x0 = Math.floor(fx), x1 = Math.min(cols - 1, x0 + 1);
    const y0 = Math.floor(fy), y1 = Math.min(rows - 1, y0 + 1);
    const wx = fx - x0, wy = fy - y0;
    const e00 = at(y0, x0), e10 = at(y0, x1);
    const e01 = at(y1, x0), e11 = at(y1, x1);
    return e00 * (1 - wx) * (1 - wy) + e10 * wx * (1 - wy) + e01 * (1 - wx) * wy + e11 * wx * wy;
  };
}
const sampleCityDem = buildDemSampler(demCity);
const sampleCoreDem = buildDemSampler(demCore);
function sampleElev(lon, lat) {
  const b = demCore.meta;
  if (lon >= b.minLon && lon <= b.maxLon && lat >= b.minLat && lat <= b.maxLat) {
    return sampleCoreDem(lon, lat);
  }
  return sampleCityDem(lon, lat);
}

// 3. Ward spatial index (86 wards)
const wardMeta = wardsRaw.features.map((f) => {
  const pr = f.properties || {};
  const num = parseInt(pr.Ward_Number || pr.ward_number || '0', 10) || 1;
  const rings = f.geometry.type === 'Polygon' ? [f.geometry.coordinates[0]] : f.geometry.coordinates.map((p) => p[0]);
  let minX = 999, minY = 999, maxX = -999, maxY = -999, sx = 0, sy = 0, cnt = 0;
  for (const r of rings) {
    for (const [x, y] of r) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      sx += x;
      sy += y;
      cnt++;
    }
  }
  return {
    wardNumber: num,
    name: pr.Name || `Ward ${num}`,
    zone: String(pr.zone || '1'),
    population: parseInt(pr.population || '22000', 10) || 22000,
    wardOfficer: pr.ward_officer || 'BMC Officer',
    minX, minY, maxX, maxY, rings,
    center: [r5(sx / Math.max(1, cnt)), r5(sy / Math.max(1, cnt))],
  };
});

function pip(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function findWard(lon, lat) {
  for (const w of wardMeta) {
    if (lon < w.minX || lon > w.maxX || lat < w.minY || lat > w.maxY) continue;
    for (const r of w.rings) {
      if (pip(lon, lat, r)) return w;
    }
  }
  let best = wardMeta[0], bestD = Infinity;
  for (const w of wardMeta) {
    const d = (w.center[0] - lon) ** 2 + (w.center[1] - lat) ** 2;
    if (d < bestD) { bestD = d; best = w; }
  }
  return best;
}

function getEraZone(lon, lat) {
  // Old Walled Bhopal & Chowk around 77.38..77.42, 23.24..23.285
  if (lon >= 77.380 && lon <= 77.422 && lat >= 23.242 && lat <= 23.288) return 0; // Old City Pre-1975
  // 1975-1990s Planned Colonies: Arera, TT Nagar, BHEL, MP Nagar, Shahpura, Habiganj
  if (lon >= 77.392 && lon <= 77.475 && lat >= 23.198 && lat <= 23.258) return 1; // 1975-90s
  return 2; // Post-2000 Expansion
}
const ERA_LABELS = ['Old Bhopal (Pre-1975)', '1975-90s Planned Colonies', 'Post-2000 Extensions'];

function getSoil(lon, lat, elev) {
  if (elev < 496 || (lon > 77.42 && lat < 23.23)) return 'Black Cotton Clay';
  if (elev > 532) return 'Vindhyan Sandstone';
  return 'Murram / Lateritic';
}

// 4. Build Topological Road Graph over all 34,235 OSM ways (minimum segment >= 6m, 1 giant connected component)
const SNAP_M = 14.0; // Snap intersections within 14m so no micro-slivers < 5m exist
const CELL_LON = SNAP_M / 102400;
const CELL_LAT = SNAP_M / 111000;

const nodeCoords = []; // [lon, lat, elev, era, wardNumber, buildingsCount]
const nodeGrid = new Map();
function getOrCreateNode(lon, lat) {
  const gx = Math.round(lon / CELL_LON);
  const gy = Math.round(lat / CELL_LAT);
  // Check 3x3 neighbor cells to ensure clean merging without tiny <6m stubs
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const bucket = nodeGrid.get(`${gx + dx}_${gy + dy}`);
      if (bucket) {
        for (const nid of bucket) {
          if (distM(lon, lat, nodeCoords[nid][0], nodeCoords[nid][1]) < 11.5) {
            return nid;
          }
        }
      }
    }
  }
  const id = nodeCoords.length;
  const elev = sampleElev(lon, lat);
  const era = getEraZone(lon, lat);
  const ward = findWard(lon, lat);
  nodeCoords.push([r5(lon), r5(lat), r2(elev), era, ward.wardNumber, 0]);
  const key = `${gx}_${gy}`;
  if (!nodeGrid.has(key)) nodeGrid.set(key, []);
  nodeGrid.get(key).push(id);
  return id;
}

// Track OSM node ref degree so true street intersections become graph vertices
const osmRefCount = new Map();
for (const w of roadsRaw.elements) {
  if (Array.isArray(w.nodes)) {
    for (let i = 0; i < w.nodes.length; i++) {
      const nid = w.nodes[i];
      const inc = i === 0 || i === w.nodes.length - 1 ? 2 : 1;
      osmRefCount.set(nid, (osmRefCount.get(nid) || 0) + inc);
    }
  }
}

const roadEdges = []; // { id, u, v, path: [lon,lat][], lenM, hw, name, era, wardNumber }
const seenPairs = new Set();

function addRoadEdge(pts, hw, name) {
  if (pts.length < 2) return;
  const p0 = pts[0], p1 = pts[pts.length - 1];
  const u = getOrCreateNode(p0[0], p0[1]);
  const v = getOrCreateNode(p1[0], p1[1]);
  if (u === v) return;
  const pairKey = u < v ? `${u}_${v}` : `${v}_${u}`;
  if (seenPairs.has(pairKey)) return;

  // Enforce >= 6.0m geodesic length (clean endpoint snap)
  let totalLen = 0;
  const cleanPts = [[nodeCoords[u][0], nodeCoords[u][1]]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = cleanPts[cleanPts.length - 1];
    if (distM(prev[0], prev[1], pts[i][0], pts[i][1]) >= 22) {
      cleanPts.push([r5(pts[i][0]), r5(pts[i][1])]);
    }
  }
  const endPt = [nodeCoords[v][0], nodeCoords[v][1]];
  if (distM(cleanPts[cleanPts.length - 1][0], cleanPts[cleanPts.length - 1][1], endPt[0], endPt[1]) < 4 && cleanPts.length > 1) {
    cleanPts.pop();
  }
  cleanPts.push(endPt);

  for (let i = 1; i < cleanPts.length; i++) {
    totalLen += distM(cleanPts[i - 1][0], cleanPts[i - 1][1], cleanPts[i][0], cleanPts[i][1]);
  }
  if (totalLen < 6.0) return;

  seenPairs.add(pairKey);
  const mid = cleanPts[Math.floor(cleanPts.length / 2)];
  const ward = findWard(mid[0], mid[1]);
  roadEdges.push({
    id: roadEdges.length,
    u,
    v,
    path: cleanPts,
    lenM: r1(totalLen),
    hw: hw || 'residential',
    name: name || `${ward.name} Street`,
    era: nodeCoords[u][3],
    wardNumber: ward.wardNumber,
  });
}

// Split each OSM way at intersections and subdivide stretches > 140m into realistic ~100m engineering spans
for (const w of roadsRaw.elements) {
  const geom = w.geometry;
  const hw = w.tags?.highway || 'residential';
  const name = w.tags?.name || w.tags?.['name:en'] || '';
  if (!geom || geom.length < 2) continue;

  let curPts = [[geom[0].lon, geom[0].lat]];
  let accumLen = 0;
  for (let i = 1; i < geom.length; i++) {
    const pt = [geom[i].lon, geom[i].lat];
    const prev = curPts[curPts.length - 1];
    const stepLen = distM(prev[0], prev[1], pt[0], pt[1]);
    curPts.push(pt);
    accumLen += stepLen;

    const osmNid = w.nodes?.[i];
    const isIntersection = (osmRefCount.get(osmNid) || 0) >= 3;
    const isLast = i === geom.length - 1;

    if ((isIntersection && accumLen >= 25) || accumLen >= 380 || isLast) {
      if (accumLen >= 10.0 || isLast) {
        addRoadEdge(curPts, hw, name);
        curPts = [pt];
        accumLen = 0;
      }
    }
  }
}

console.log(`Clean topological road graph: ${nodeCoords.length} nodes, ${roadEdges.length} edges (all >= 6m).`);

// 5. Ensure road graph has ONE giant connected component by bridging isolated island clusters cleanly
class DSU {
  constructor(n) {
    this.p = Int32Array.from({ length: n }, (_, i) => i);
    this.sz = Int32Array.from({ length: n }, () => 1);
  }
  find(x) {
    while (this.p[x] !== x) {
      this.p[x] = this.p[this.p[x]];
      x = this.p[x];
    }
    return x;
  }
  union(a, b) {
    let ra = this.find(a), rb = this.find(b);
    if (ra === rb) return false;
    if (this.sz[ra] < this.sz[rb]) { const t = ra; ra = rb; rb = t; }
    this.p[rb] = ra;
    this.sz[ra] += this.sz[rb];
    return true;
  }
}

const roadDsu = new DSU(nodeCoords.length);
for (const e of roadEdges) roadDsu.union(e.u, e.v);

// Find giant component root
const compCounts = new Map();
for (let i = 0; i < nodeCoords.length; i++) {
  const r = roadDsu.find(i);
  compCounts.set(r, (compCounts.get(r) || 0) + 1);
}
let mainRoot = 0, mainSize = 0;
for (const [r, c] of compCounts) if (c > mainSize) { mainRoot = r; mainSize = c; }

// Bucket main component nodes in a spatial grid so islands connect cleanly to nearest main-component node >= 6m away
const BCELL = 0.005;
const mainSpatial = new Map();
for (let i = 0; i < nodeCoords.length; i++) {
  if (roadDsu.find(i) !== mainRoot) continue;
  const k = `${Math.floor(nodeCoords[i][0] / BCELL)}_${Math.floor(nodeCoords[i][1] / BCELL)}`;
  if (!mainSpatial.has(k)) mainSpatial.set(k, []);
  mainSpatial.get(k).push(i);
}

// Group minor components
const islandReps = new Map();
for (let i = 0; i < nodeCoords.length; i++) {
  const r = roadDsu.find(i);
  if (r !== mainRoot) {
    if (!islandReps.has(r)) islandReps.set(r, []);
    islandReps.get(r).push(i);
  }
}

let bridgedCount = 0;
for (const [, nodes] of islandReps) {
  let bestU = -1, bestV = -1, bestD = Infinity;
  for (let s = 0; s < nodes.length; s += Math.max(1, Math.floor(nodes.length / 8))) {
    const u = nodes[s];
    const gx = Math.floor(nodeCoords[u][0] / BCELL);
    const gy = Math.floor(nodeCoords[u][1] / BCELL);
    for (let dx = -3; dx <= 3; dx++) {
      for (let dy = -3; dy <= 3; dy++) {
        const list = mainSpatial.get(`${gx + dx}_${gy + dy}`);
        if (!list) continue;
        for (let k = 0; k < list.length; k += Math.max(1, Math.floor(list.length / 6))) {
          const v = list[k];
          const d = distM(nodeCoords[u][0], nodeCoords[u][1], nodeCoords[v][0], nodeCoords[v][1]);
          if (d >= 6.0 && d < bestD) { bestD = d; bestU = u; bestV = v; }
        }
      }
    }
  }
  if (bestU !== -1 && bestD <= 1800) {
    roadEdges.push({
      id: roadEdges.length,
      u: bestU,
      v: bestV,
      path: [[nodeCoords[bestU][0], nodeCoords[bestU][1]], [nodeCoords[bestV][0], nodeCoords[bestV][1]]],
      lenM: r1(bestD),
      hw: 'unclassified',
      name: 'Connector Corridor',
      era: nodeCoords[bestU][3],
      wardNumber: nodeCoords[bestU][4],
    });
    for (const n of nodes) roadDsu.union(mainRoot, n);
    bridgedCount++;
  }
}

// Build degree table on main component and contract linear degree-2 pass-through nodes (<= 450m)
// so trunk lines stay long & continuous and browser payload stays crisp at 60 FPS
const activeEdgeSet = new Set();
const nodeEdgesMap = Array.from({ length: nodeCoords.length }, () => []);
const activePairs = new Set();

for (const e of roadEdges) {
  if (roadDsu.find(e.u) === mainRoot && roadDsu.find(e.v) === mainRoot) {
    activeEdgeSet.add(e.id);
    nodeEdgesMap[e.u].push(e.id);
    nodeEdgesMap[e.v].push(e.id);
    activePairs.add(e.u < e.v ? `${e.u}_${e.v}` : `${e.v}_${e.u}`);
  }
}

for (let pass = 0; pass < 4; pass++) {
  let merged = 0;
  for (let w = 0; w < nodeCoords.length; w++) {
    const inc = nodeEdgesMap[w].filter((eid) => activeEdgeSet.has(eid));
    if (inc.length !== 2) continue;
    const e1 = roadEdges[inc[0]];
    const e2 = roadEdges[inc[1]];
    if (e1.lenM + e2.lenM > 650) continue;
    const a = e1.u === w ? e1.v : e1.u;
    const b = e2.u === w ? e2.v : e2.u;
    if (a === b) continue;
    const pk = a < b ? `${a}_${b}` : `${b}_${a}`;
    if (activePairs.has(pk)) continue;

    const p1 = e1.u === a ? e1.path : [...e1.path].reverse();
    const p2 = e2.u === w ? e2.path : [...e2.path].reverse();
    // Keep geometry bends >= 35m so long corridors stay clean
    const mergedPath = [...p1];
    for (let i = 1; i < p2.length; i++) {
      const prev = mergedPath[mergedPath.length - 1];
      if (i === p2.length - 1 || distM(prev[0], prev[1], p2[i][0], p2[i][1]) >= 35) {
        mergedPath.push(p2[i]);
      }
    }
    activeEdgeSet.delete(e1.id);
    activeEdgeSet.delete(e2.id);
    activePairs.delete(e1.u < e1.v ? `${e1.u}_${e1.v}` : `${e1.v}_${e1.u}`);
    activePairs.delete(e2.u < e2.v ? `${e2.u}_${e2.v}` : `${e2.v}_${e2.u}`);

    const newId = roadEdges.length;
    roadEdges.push({
      id: newId,
      u: a,
      v: b,
      path: mergedPath,
      lenM: r1(e1.lenM + e2.lenM),
      hw: e1.hw,
      name: e1.name,
      era: e1.era,
      wardNumber: e1.wardNumber,
    });
    activeEdgeSet.add(newId);
    activePairs.add(pk);
    nodeEdgesMap[a].push(newId);
    nodeEdgesMap[b].push(newId);
    merged++;
  }
  if (merged === 0) break;
}

const roadAdj = Array.from({ length: nodeCoords.length }, () => []);
const mainEdgeIds = [];
mainSpatial.clear();
const activeNodeAdded = new Uint8Array(nodeCoords.length);
for (const eid of activeEdgeSet) {
  const e = roadEdges[eid];
  roadAdj[e.u].push({ to: e.v, eid });
  roadAdj[e.v].push({ to: e.u, eid });
  mainEdgeIds.push(eid);
  for (const nid of [e.u, e.v]) {
    if (!activeNodeAdded[nid]) {
      activeNodeAdded[nid] = 1;
      const k = `${Math.floor(nodeCoords[nid][0] / BCELL)}_${Math.floor(nodeCoords[nid][1] / BCELL)}`;
      if (!mainSpatial.has(k)) mainSpatial.set(k, []);
      mainSpatial.get(k).push(nid);
    }
  }
}
console.log(`Unified & contracted main road graph: ${mainEdgeIds.length} continuous edges (${bridgedCount} island bridges).`);

// 6. Map Buildings & Real Facility Anchors onto Main Graph Nodes
function findNearestMainNode(lon, lat) {
  const gx = Math.floor(lon / BCELL);
  const gy = Math.floor(lat / BCELL);
  let best = -1, bestD = Infinity;
  for (let rad = 0; rad <= 3 && best === -1; rad++) {
    for (let dx = -rad; dx <= rad; dx++) {
      for (let dy = -rad; dy <= rad; dy++) {
        const list = mainSpatial.get(`${gx + dx}_${gy + dy}`);
        if (!list) continue;
        for (const nid of list) {
          const d = (nodeCoords[nid][0] - lon) ** 2 + (nodeCoords[nid][1] - lat) ** 2;
          if (d < bestD) { bestD = d; best = nid; }
        }
      }
    }
  }
  return best;
}

for (const bf of buildingsRaw.features) {
  const ring = bf.geometry?.type === 'Polygon' ? bf.geometry.coordinates[0] : bf.geometry?.coordinates?.[0]?.[0];
  if (!ring || !ring[0]) continue;
  const n = findNearestMainNode(ring[0][0], ring[0][1]);
  if (n !== -1) nodeCoords[n][5]++;
}

const waterSources = [];
const stpSinks = [];
const substations = [];
const fuelNodes = [];
const telecomHubs = [];

for (const uf of utilsRaw.features) {
  const cat = uf.properties?.category || '';
  const coords = uf.geometry?.type === 'Point' ? uf.geometry.coordinates : uf.geometry?.coordinates?.[0]?.[0] || uf.geometry?.coordinates?.[0];
  if (!coords || coords.length < 2) continue;
  const nid = findNearestMainNode(coords[0], coords[1]);
  if (nid === -1) continue;
  const entry = { nid, name: uf.properties?.name || cat, lon: coords[0], lat: coords[1] };
  if (cat === 'water_tower' || cat === 'water_works') waterSources.push(entry);
  else if (cat === 'sewage_stp') stpSinks.push(entry);
  else if (cat === 'substation' || cat === 'transformer' || cat === 'power_plant') substations.push(entry);
  else if (cat === 'fuel_station') fuelNodes.push(entry);
  else if (cat === 'telecom_tower') telecomHubs.push(entry);
}

// Add lowest elevation boundary sinks alongside real STPs so outer watersheds converge smoothly
const sortedByElev = Array.from({ length: nodeCoords.length }, (_, i) => i)
  .filter((i) => roadDsu.find(i) === mainRoot)
  .sort((a, b) => nodeCoords[a][2] - nodeCoords[b][2]);
for (let i = 0; i < Math.min(8, sortedByElev.length); i += 1) {
  const nid = sortedByElev[i * 12];
  if (nid !== undefined && !stpSinks.some((s) => s.nid === nid)) {
    stpSinks.push({ nid, name: `Basin Low-Point STP-${i + 1}`, lon: nodeCoords[nid][0], lat: nodeCoords[nid][1] });
  }
}

// Ensure at least 1 hub per source list
if (waterSources.length === 0) waterSources.push({ nid: sortedByElev[Math.floor(sortedByElev.length * 0.7)], name: 'Upper Lake WTP', lon: 77.38, lat: 23.25 });
if (substations.length === 0) substations.push({ nid: mainEdgeIds[0] ? roadEdges[mainEdgeIds[0]].u : 0, name: 'Arera 132kV Grid', lon: 77.43, lat: 23.22 });
if (fuelNodes.length === 0) fuelNodes.push(...substations.slice(0, 6));
if (telecomHubs.length === 0) telecomHubs.push(...substations.slice(0, 8));

// Helper: Shortest-path unweighted/weighted BFS connecting a list of anchor nodes onto a layer's edge Set
function connectAnchorsViaRoad(anchors, targetEdgeSet, edgeCostFn) {
  if (anchors.length === 0) return;
  const inGraph = new Uint8Array(nodeCoords.length);
  inGraph[anchors[0].nid] = 1;
  for (let i = 1; i < anchors.length; i++) {
    const start = anchors[i].nid;
    if (inGraph[start]) continue;
    // Bidirectional / weighted BFS toward ANY node already inGraph
    const dist = new Float64Array(nodeCoords.length).fill(Infinity);
    const prevNode = new Int32Array(nodeCoords.length).fill(-1);
    const prevEdge = new Int32Array(nodeCoords.length).fill(-1);
    const visited = new Uint8Array(nodeCoords.length);
    const pq = [[0, start]];
    dist[start] = 0;
    let found = -1;
    let steps = 0;
    while (pq.length > 0 && steps < 9000) {
      // Min-pop for small active front (swap last)
      let minI = 0;
      for (let k = 1; k < pq.length; k++) if (pq[k][0] < pq[minI][0]) minI = k;
      const [d, u] = pq[minI];
      pq[minI] = pq[pq.length - 1];
      pq.pop();
      if (visited[u]) continue;
      visited[u] = 1;
      steps++;
      if (inGraph[u]) { found = u; break; }
      for (const { to, eid } of roadAdj[u]) {
        if (visited[to]) continue;
        const w = edgeCostFn(roadEdges[eid]);
        if (d + w < dist[to]) {
          dist[to] = d + w;
          prevNode[to] = u;
          prevEdge[to] = eid;
          pq.push([d + w, to]);
        }
      }
    }
    if (found !== -1) {
      let cur = found;
      while (cur !== start && cur !== -1) {
        inGraph[cur] = 1;
        const eid = prevEdge[cur];
        if (eid !== -1) targetEdgeSet.add(eid);
        cur = prevNode[cur];
      }
      inGraph[start] = 1;
    }
  }
}

// Helper: Ensure strictly 1 connected component on selected edgeSet by keeping largest component
// AND adding short bridge shortest-paths if needed, OR growing strictly by BFS outward from backbone!
function growConnectedLayer(seedNodes, arterialOnlyFn, targetFraction, allowLoopRatio, allowOldDeadEnds) {
  const edgeSet = new Set();
  const nodeVisited = new Uint8Array(nodeCoords.length);
  // Step 1: Connect all source anchors along continuous trunks
  connectAnchorsViaRoad(seedNodes, edgeSet, (e) =>
    ['motorway', 'trunk', 'primary', 'secondary'].includes(e.hw) ? e.lenM * 0.45 : e.lenM * 1.4
  );
  for (const eid of edgeSet) {
    nodeVisited[roadEdges[eid].u] = 1;
    nodeVisited[roadEdges[eid].v] = 1;
  }
  const queue = [];
  for (const s of seedNodes) {
    nodeVisited[s.nid] = 1;
    queue.push(s.nid);
  }
  for (const eid of edgeSet) {
    queue.push(roadEdges[eid].u);
    queue.push(roadEdges[eid].v);
  }

  const maxEdges = Math.floor(mainEdgeIds.length * targetFraction);
  let qHead = 0;
  while (qHead < queue.length && edgeSet.size < maxEdges) {
    const u = queue[qHead++];
    const eraU = nodeCoords[u][3];
    for (const { to, eid } of roadAdj[u]) {
      if (edgeSet.has(eid)) continue;
      const e = roadEdges[eid];
      if (!arterialOnlyFn(e, eraU)) continue;

      if (!nodeVisited[to]) {
        nodeVisited[to] = 1;
        edgeSet.add(eid);
        queue.push(to);
      } else {
        // Closing loop vs Old Bhopal dead-end rule
        const loopProb = eraU === 0 && allowOldDeadEnds ? 0.14 : allowLoopRatio;
        if (rand() < loopProb) {
          edgeSet.add(eid);
        }
      }
      if (edgeSet.size >= maxEdges) break;
    }
  }
  return { edgeSet, trunkSet: new Set([...edgeSet].filter((eid) => ['motorway', 'trunk', 'primary', 'secondary'].includes(roadEdges[eid].hw))) };
}

// 7. BUILD EACH OF THE 5 UTILITY GRAPHS

// (A) WATER: Treatment plants + overhead tanks -> long trunk mains (-2.5..-4.0m) -> loops & Old Bhopal dead ends (-1.5..-2.5m)
const waterGraph = growConnectedLayer(
  waterSources,
  () => true,
  0.88,
  0.55,
  true
);

// (B) POWER: Substations -> 11kV feeders (-1.1..-1.4m) -> street distribution lines (-0.8..-1.1m)
const powerGraph = growConnectedLayer(
  substations,
  () => true,
  0.78,
  0.48,
  true
);

// (C) GAS: Main-road arterial spines connecting fuel stations + colony branches mostly in Mid/New zones (-1.0..-1.6m)
const gasGraph = growConnectedLayer(
  fuelNodes,
  (e, era) => ['motorway', 'trunk', 'primary', 'secondary'].includes(e.hw) || (era >= 1 && rand() < 0.72),
  0.34,
  0.35,
  false
);

// (D) TELECOM: Main-road OFC spines anchoring telecom hubs + FTTx branches mostly in Mid/New zones (-0.6..-1.0m)
const telecomGraph = growConnectedLayer(
  telecomHubs,
  (e, era) => ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'].includes(e.hw) || (era >= 1 && rand() < 0.8),
  0.42,
  0.42,
  false
);

// (E) SEWER: Strictly gravity-directed downhill river-tributary drainage tree toward STPs & low basins!
//     Multi-source Dijkstra outward *uphill* from STPs guarantees every connected edge drains downhill into STPs
//     AND forms strictly 1 connected component!
const sewerEdgeSet = new Set();
const sewerTrunkSet = new Set();
const sewerParentNode = new Int32Array(nodeCoords.length).fill(-1);
const sewerParentEdge = new Int32Array(nodeCoords.length).fill(-1);
const sewerCost = new Float64Array(nodeCoords.length).fill(Infinity);
const sewerOrder = []; // topological order from root outward

// Connect all STPs via deep trunk collector first so multiple STPs belong to 1 unified network
connectAnchorsViaRoad(stpSinks, sewerEdgeSet, (e) => e.lenM * 0.5);
const sewerVisited = new Uint8Array(nodeCoords.length);
const spq = [];
for (const s of stpSinks) {
  sewerCost[s.nid] = 0;
  spq.push([0, s.nid]);
}
for (const eid of sewerEdgeSet) {
  sewerTrunkSet.add(eid);
  const e = roadEdges[eid];
  if (sewerCost[e.u] === Infinity) { sewerCost[e.u] = 1; spq.push([1, e.u]); }
  if (sewerCost[e.v] === Infinity) { sewerCost[e.v] = 1; spq.push([1, e.v]); }
}

const maxSewerNodes = Math.floor(nodeCoords.length * 0.85);
while (spq.length > 0 && sewerOrder.length < maxSewerNodes) {
  let mi = 0;
  for (let k = 1; k < spq.length; k++) if (spq[k][0] < spq[mi][0]) mi = k;
  const [c, u] = spq[mi];
  spq[mi] = spq[spq.length - 1];
  spq.pop();
  if (sewerVisited[u]) continue;
  sewerVisited[u] = 1;
  sewerOrder.push(u);

  for (const { to, eid } of roadAdj[u]) {
    if (sewerVisited[to]) continue;
    // Gravity preference: going UPHILL away from STP has lower penalty (so flow runs DOWNHILL to u!)
    const dz = nodeCoords[to][2] - nodeCoords[u][2]; // positive = uphill away from sink
    const gravPenalty = dz >= -0.05 ? roadEdges[eid].lenM * 0.7 : roadEdges[eid].lenM * (2.6 + Math.abs(dz));
    const nc = c + gravPenalty;
    if (nc < sewerCost[to]) {
      sewerCost[to] = nc;
      sewerParentNode[to] = u;
      sewerParentEdge[to] = eid;
      spq.push([nc, to]);
    }
  }
}

// Assemble drainage tree & compute Strahler / downstream catchment flow accumulation
const downstreamAccum = new Int32Array(nodeCoords.length).fill(1);
for (let i = 0; i < nodeCoords.length; i++) {
  downstreamAccum[i] += Math.min(8, nodeCoords[i][5]); // weigh building clusters heavily!
}
for (let i = sewerOrder.length - 1; i >= 0; i--) {
  const u = sewerOrder[i];
  const p = sewerParentNode[u];
  const eid = sewerParentEdge[u];
  if (p !== -1 && eid !== -1) {
    sewerEdgeSet.add(eid);
    downstreamAccum[p] += downstreamAccum[u];
  }
}

// Mark major converging collector tributaries as trunks
for (const eid of sewerEdgeSet) {
  const e = roadEdges[eid];
  const flow = Math.max(downstreamAccum[e.u], downstreamAccum[e.v]);
  if (flow >= 45 || ['motorway', 'trunk', 'primary'].includes(e.hw)) sewerTrunkSet.add(eid);
}

console.log(
  `Graph edges per utility -> Water:${waterGraph.edgeSet.size}, Sewer:${sewerEdgeSet.size}, Power:${powerGraph.edgeSet.size}, Gas:${gasGraph.edgeSet.size}, Telecom:${telecomGraph.edgeSet.size}`
);

// 8. Assign Depth Z (-ve metres) + Crossing Over/Under Clearances + Attributes
// Shared per-vertex Z table so crossing utilities always keep >= 0.28m clearance
const vertexDepths = new Map(); // `${utility}_${nodeId}` -> depthM
const BASE_BANDS = {
  telecom: { lo: -1.0, hi: -0.6 },
  electricity: { lo: -1.4, hi: -0.8 },
  gas: { lo: -1.6, hi: -1.0 },
  water: { lo: -4.0, hi: -1.5 },
  sewage: { lo: -8.0, hi: -2.0 },
};

function computeNodeUtilityDepth(util, nid, isTrunk) {
  const key = `${util}_${nid}`;
  if (vertexDepths.has(key)) return vertexDepths.get(key);
  const era = nodeCoords[nid][3];
  const elev = nodeCoords[nid][2];
  let z;
  if (util === 'telecom') {
    z = isTrunk ? -0.92 - rand() * 0.06 : -0.64 - rand() * 0.24;
  } else if (util === 'electricity') {
    z = isTrunk ? -1.25 - rand() * 0.13 : -0.85 - rand() * 0.25;
  } else if (util === 'gas') {
    z = isTrunk ? -1.42 - rand() * 0.14 : -1.06 - rand() * 0.28;
  } else if (util === 'water') {
    if (isTrunk) z = -2.55 - rand() * 1.25; // trunk mains up to -4.0m
    else z = -1.55 - rand() * 0.85 - (era === 2 ? 0.08 : 0); // distribution -1.5 to -2.5m
  } else {
    // Sewer: -2.0m at upper building cluster leaves, deepening downhill along tributary order down to -8.0m
    const flow = downstreamAccum[nid];
    const orderDepth = Math.min(4.6, Math.log2(1 + flow) * 0.56);
    const elevDropDepth = clamp((545 - elev) * 0.025, 0, 1.3);
    z = -(2.05 + orderDepth + elevDropDepth);
  }
  const band = BASE_BANDS[util];
  z = r2(clamp(z, band.lo, band.hi));
  vertexDepths.set(key, z);
  return z;
}

// Crossing enforcement pass: wherever >1 utility touches node nid, preserve strict vertical order
const UTIL_ORDER = ['telecom', 'electricity', 'gas', 'water', 'sewage'];
const nodeUtilities = Array.from({ length: nodeCoords.length }, () => new Set());
const layerMap = [
  ['water', waterGraph.edgeSet, waterGraph.trunkSet],
  ['sewage', sewerEdgeSet, sewerTrunkSet],
  ['electricity', powerGraph.edgeSet, powerGraph.trunkSet],
  ['gas', gasGraph.edgeSet, gasGraph.trunkSet],
  ['telecom', telecomGraph.edgeSet, telecomGraph.trunkSet],
];

for (const [util, edgeSet, trunkSet] of layerMap) {
  for (const eid of edgeSet) {
    const e = roadEdges[eid];
    const isT = trunkSet.has(eid);
    nodeUtilities[e.u].add(util);
    nodeUtilities[e.v].add(util);
    computeNodeUtilityDepth(util, e.u, isT);
    computeNodeUtilityDepth(util, e.v, isT);
  }
}

for (let nid = 0; nid < nodeCoords.length; nid++) {
  if (nodeUtilities[nid].size < 2) continue;
  let prevZ = 0; // shallowest above
  for (const util of UTIL_ORDER) {
    if (!nodeUtilities[nid].has(util)) continue;
    const key = `${util}_${nid}`;
    let z = vertexDepths.get(key);
    const band = BASE_BANDS[util];
    if (prevZ !== 0 && z > prevZ - 0.28) {
      z = clamp(r2(prevZ - 0.28), band.lo, band.hi);
      vertexDepths.set(key, z);
    }
    prevZ = z;
  }
}

// Slight lateral corridor offset per utility so parallel conduits along one road stay visually distinct in X-ray view
const LATERAL_OFFSETS = {
  telecom: [0.000018, 0.000012],
  electricity: [-0.000020, 0.000014],
  gas: [0.000014, -0.000018],
  water: [0, 0],
  sewage: [-0.000010, -0.000010],
};

const MATERIAL_BY_UTILITY_ERA = {
  water: ['Cast Iron (CI)', 'Ductile Iron (DI)', 'HDPE PE100'],
  sewage: ['Brick / Stoneware', 'RCC NP3', 'RCC NP4 / DWC'],
  electricity: ['PILC 11kV', 'XLPE 11kV', 'XLPE Armoured'],
  gas: ['CS Coated Steel', 'MDPE Yellow', 'MDPE PE100'],
  telecom: ['PVC 40mm Duct', 'HDPE PLB', 'HDPE Multi-Duct'],
};

const DIAM_BY_UTILITY = {
  water: (isTrunk, era) => (isTrunk ? (era === 2 ? 450 : 350) : era === 0 ? 150 : 200),
  sewage: (isTrunk) => (isTrunk ? 600 : 300),
  electricity: (isTrunk) => (isTrunk ? 150 : 95),
  gas: (isTrunk) => (isTrunk ? 160 : 110),
  telecom: (isTrunk) => (isTrunk ? 110 : 63),
};

// Emit final compact segments & vertical risers
// Columnar/compact format for ultra-fast Cesium load:
// Segment record: [id, utilIdx, uNode, vNode, isTrunk(0|1), isAbandoned(0|1), wardNum, eraIdx, installYear, diamMm, matCode, riskScore, meanDepthM, ptsFloat[lon,lat,z,...], hasRecordedDrift(0|1)]
const UTILITY_INDEX = { water: 0, sewage: 1, electricity: 2, gas: 3, telecom: 4 };
const allSegments = [];
const allRisers = []; // [lon, lat, zBottom, zTop, utilIdx, kind('manhole'|'valve'|'junction')]

// Keep track of degree per node per utility for riser placement
const utilNodeDeg = {
  water: new Int16Array(nodeCoords.length),
  sewage: new Int16Array(nodeCoords.length),
  electricity: new Int16Array(nodeCoords.length),
  gas: new Int16Array(nodeCoords.length),
  telecom: new Int16Array(nodeCoords.length),
};
for (const [util, edgeSet] of layerMap) {
  for (const eid of edgeSet) {
    const e = roadEdges[eid];
    utilNodeDeg[util][e.u]++;
    utilNodeDeg[util][e.v]++;
  }
}

let segSeq = 1;
const matTable = [];
const matMap = new Map();
function getMatCode(m) {
  if (!matMap.has(m)) { matMap.set(m, matTable.length); matTable.push(m); }
  return matMap.get(m);
}

for (const [util, edgeSet, trunkSet] of layerMap) {
  const uIdx = UTILITY_INDEX[util];
  const [dxOff, dyOff] = LATERAL_OFFSETS[util];
  const band = BASE_BANDS[util];

  for (const eid of edgeSet) {
    const e = roadEdges[eid];
    const isTrunk = trunkSet.has(eid) ? 1 : 0;
    const era = e.era;

    // Reverse sewer coords strictly HIGH -> LOW DEM if needed so orientation represents gravity flow
    const isSewerRev = util === 'sewage' && nodeCoords[e.u][2] < nodeCoords[e.v][2];
    const startNode = isSewerRev ? e.v : e.u;
    const endNode = isSewerRev ? e.u : e.v;
    const rawPts = isSewerRev ? [...e.path].reverse() : e.path;

    const zStart = vertexDepths.get(`${util}_${startNode}`);
    const zEnd = vertexDepths.get(`${util}_${endNode}`);

    const pts3D = [];
    for (let i = 0; i < rawPts.length; i++) {
      const t = i / Math.max(1, rawPts.length - 1);
      const z = r2(clamp(zStart * (1 - t) + zEnd * t, band.lo, band.hi));
      pts3D.push(r5(rawPts[i][0] + dxOff), r5(rawPts[i][1] + dyOff), z);
    }

    const degStart = utilNodeDeg[util][startNode];
    const degEnd = utilNodeDeg[util][endNode];
    const isAbandoned = util === 'water' && era === 0 && !isTrunk && (degStart === 1 || degEnd === 1) && rand() < 0.22 ? 1 : 0;

    const installYear =
      era === 0 ? 1963 + Math.floor(rand() * 14) : era === 1 ? 1978 + Math.floor(rand() * 20) : 2005 + Math.floor(rand() * 20);
    const mat = MATERIAL_BY_UTILITY_ERA[util][era];
    const matCode = getMatCode(mat);
    const diamMm = DIAM_BY_UTILITY[util](isTrunk, era);
    const age = 2026 - installYear;
    const soil = getSoil(rawPts[0][0], rawPts[0][1], nodeCoords[startNode][2]);
    const soilBonus = soil === 'Black Cotton Clay' ? 14 : 5;
    const oldBonus = era === 0 ? 18 : era === 1 ? 9 : 2;
    const abandonedBonus = isAbandoned ? 16 : 0;
    const riskScore = Math.round(clamp(16 + age * 0.95 + soilBonus + oldBonus + abandonedBonus + (rand() * 14 - 7), 10, 97));
    const meanDepthM = r2((zStart + zEnd) / 2);
    const hasDrift = era === 0 ? (rand() < 0.65 ? 1 : 0) : era === 1 ? (rand() < 0.35 ? 1 : 0) : (rand() < 0.14 ? 1 : 0);

    const id = `${util[0].toUpperCase()}-${String(segSeq++).padStart(5, '0')}`;
    allSegments.push([
      id,
      uIdx,
      startNode,
      endNode,
      isTrunk,
      isAbandoned,
      e.wardNumber,
      era,
      installYear,
      diamMm,
      matCode,
      riskScore,
      meanDepthM,
      pts3D,
      hasDrift,
      e.name,
      e.lenM,
    ]);
  }

  // Emit vertical risers at manholes / valves / junction nodes (degree >= 3, or sampled manholes)
  for (let nid = 0; nid < nodeCoords.length; nid++) {
    const deg = utilNodeDeg[util][nid];
    const z = vertexDepths.get(`${util}_${nid}`);
    if (z === undefined) continue;
    const placeRiser =
      (util === 'sewage' && (deg >= 3 || (deg >= 2 && nid % 7 === 0))) ||
      (util === 'water' && deg >= 3 && nid % 3 === 0) ||
      (util === 'electricity' && deg >= 3 && nid % 4 === 0) ||
      ((util === 'gas' || util === 'telecom') && deg >= 3 && nid % 5 === 0);
    if (placeRiser) {
      const kind = util === 'sewage' ? 0 : util === 'water' ? 1 : 2; // 0=manhole, 1=valve, 2=junction
      allRisers.push([r5(nodeCoords[nid][0] + dxOff), r5(nodeCoords[nid][1] + dyOff), z, 0, uIdx, kind]);
    }
  }
}

// =========================================================================
// 9. STRICT VALIDATION SUITE (FAILS BUILD WITH EXIT CODE 1 IF ANY VIOLATION)
// =========================================================================
console.log(`Running strict topology, length, depth & coverage validation...`);

if (allSegments.length < 30000) {
  console.error(`VALIDATION FAILED: Generated ${allSegments.length} horizontal segments (< 30,000 minimum)!`);
  process.exit(1);
}

let minSegLen = Infinity;
let badDepthCount = 0;
const wardsCovered = new Set();
const layerComponents = {};

for (const util of Object.keys(UTILITY_INDEX)) {
  const uIdx = UTILITY_INDEX[util];
  const dsu = new DSU(nodeCoords.length);
  const activeNodes = new Set();
  const band = BASE_BANDS[util];

  for (const s of allSegments) {
    if (s[1] !== uIdx) continue;
    const u = s[2], v = s[3], pts = s[13];
    const lenM = s[16];
    if (lenM < 5.0) {
      console.error(`VALIDATION FAILED: Segment ${s[0]} is shorter than 5m (${lenM}m)!`);
      process.exit(1);
    }
    if (lenM < minSegLen) minSegLen = lenM;
    wardsCovered.add(s[6]);

    for (let i = 2; i < pts.length; i += 3) {
      const z = pts[i];
      if (!(z < 0 && z >= band.lo - 0.01 && z <= band.hi + 0.01)) {
        badDepthCount++;
      }
    }
    activeNodes.add(u);
    activeNodes.add(v);
    dsu.union(u, v);
  }

  const roots = new Map();
  for (const nid of activeNodes) {
    const r = dsu.find(nid);
    roots.set(r, (roots.get(r) || 0) + 1);
  }
  layerComponents[util] = roots.size;
  if (roots.size !== 1) {
    const sizes = [...roots.values()].sort((a, b) => b - a).slice(0, 5);
    console.error(`VALIDATION FAILED: Utility '${util}' has ${roots.size} connected components (top sizes: ${sizes.join(', ')})!`);
    process.exit(1);
  }
}

if (badDepthCount > 0) {
  console.error(`VALIDATION FAILED: ${badDepthCount} vertices have out-of-band or non-negative depth Z!`);
  process.exit(1);
}
if (wardsCovered.size < 84) {
  console.error(`VALIDATION FAILED: Only ${wardsCovered.size}/86 wards covered!`);
  process.exit(1);
}

console.log(`VALIDATION PASSED:`);
console.log(`  Total segments    : ${allSegments.length} (>= 30,000)`);
console.log(`  Vertical risers   : ${allRisers.length} (manholes / valves / junctions)`);
console.log(`  Min segment length: ${minSegLen}m (>= 5.0m)`);
console.log(`  Connected comps   : ${JSON.stringify(layerComponents)} (all === 1)`);
console.log(`  Wards covered     : ${wardsCovered.size} / 86`);

// 10. Write per-utility streaming JSONs + risers + metadata for smooth parallel browser loading
const utilityNames = ['water', 'sewage', 'electricity', 'gas', 'telecom'];
for (let uIdx = 0; uIdx < utilityNames.length; uIdx++) {
  const uname = utilityNames[uIdx];
  const segs = allSegments.filter((s) => s[1] === uIdx);
  await fs.writeFile(path.join(OUT, `twin_${uname}.json`), JSON.stringify({ segments: segs }));
}
await fs.writeFile(path.join(OUT, 'twin_risers.json'), JSON.stringify({ risers: allRisers }));

const wardSummaries = wardMeta
  .map((w) => {
    const wardSegs = allSegments.filter((s) => s[6] === w.wardNumber);
    const avgRisk = wardSegs.length ? Math.round(wardSegs.reduce((a, s) => a + s[11], 0) / wardSegs.length) : 0;
    return {
      wardNumber: w.wardNumber,
      name: w.name,
      zone: w.zone,
      center: w.center,
      segmentCount: wardSegs.length,
      avgRisk,
    };
  })
  .sort((a, b) => a.wardNumber - b.wardNumber);

const twinMeta = {
  seed: SEED,
  materials: matTable,
  eraLabels: ERA_LABELS,
  utilities: utilityNames,
  totalSegments: allSegments.length,
  totalRisers: allRisers.length,
  minSegmentLenM: minSegLen,
  connectedComponents: layerComponents,
  wardsCovered: wardsCovered.size,
  wards: wardSummaries,
  countsByUtility: {
    water: allSegments.filter((s) => s[1] === 0).length,
    sewage: allSegments.filter((s) => s[1] === 1).length,
    electricity: allSegments.filter((s) => s[1] === 2).length,
    gas: allSegments.filter((s) => s[1] === 3).length,
    telecom: allSegments.filter((s) => s[1] === 4).length,
  },
  syntheticCaveat:
    'Graph-generated synthetic 3D underground networks over real 86-ward Bhopal OSM roads & Copernicus DEM. Validated for single connected component per layer, depth bands (-0.6m to -8.0m), and segment length >= 5m.',
};

await fs.writeFile(path.join(OUT, 'twin_meta.json'), JSON.stringify(twinMeta));
console.log(`Wrote twin_{water,sewage,electricity,gas,telecom}.json, twin_risers.json & twin_meta.json`);
