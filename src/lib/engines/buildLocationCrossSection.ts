import {
  UTILITY_CONFIG,
  type ClearanceCheck,
  type CorridorArchitecture,
  type CorridorStyle,
  type CrossSectionPipeSpec,
  type InspectionPoint,
  type StreetUtilityType,
} from '@/data/inspectionPoints';
import type { UndergroundSegment, UtilityLayer, VerticalRiser } from '@/types/groundtruth';

const LAYER_TO_STREET_UTILITY: Record<UtilityLayer, StreetUtilityType> = {
  water: 'water',
  sewage: 'sewer',
  electricity: 'electric',
  gas: 'gas',
  telecom: 'data',
};

function mapMaterial(mat: string): CrossSectionPipeSpec['material'] {
  const m = mat.toLowerCase();
  if (m.includes('acsr') || m.includes('aaac') || m.includes('abc')) return 'ACSR';
  if (m.includes('adss') || m.includes('ofc') || m.includes('aerial')) return 'ADSS Fiber';
  if (m.includes('ductile') || m.includes('cast iron')) return 'Ductile Iron';
  if (m.includes('hdpe') || m.includes('mdpe') || m.includes('pe100')) return 'HDPE';
  if (m.includes('rcc') || m.includes('brick') || m.includes('stoneware')) return 'Concrete';
  if (m.includes('steel')) return 'Steel';
  return 'PVC';
}

function ownerByUtility(u: StreetUtilityType): string {
  switch (u) {
    case 'water':
      return 'BMC Water Supply Wing';
    case 'sewer':
      return 'BMC Sewerage & STP';
    case 'electric':
      return 'MPMKVVCL (Bhopal DISCOM)';
    case 'gas':
      return 'ThinkGas / CGD Bhopal';
    case 'data':
      return 'Bhopal Smart City / OFC';
  }
}

function ratingBySegment(seg: UndergroundSegment): string {
  if (seg.isAbandoned) return '0 bar (Capped Stub)';
  if (seg.utility === 'water') return seg.isTrunk ? '4.2 bar Trunk' : '2.4 bar Dist.';
  if (seg.utility === 'sewage') return 'Gravity Flow';
  if (seg.utility === 'electricity') return seg.isTrunk ? '33 kV Feeder' : '11 kV Feeder';
  if (seg.utility === 'gas') return '4.0 bar MDPE';
  return 'Optical Multi-Duct';
}

function midPointOf(seg: UndergroundSegment): [number, number] {
  const pts = seg.pts3D;
  const i = Math.floor(pts.length / 6) * 3;
  return [pts[i] ?? pts[0], pts[i + 1] ?? pts[1]];
}

function segUnitTangent(seg: UndergroundSegment): [number, number] {
  const pts = seg.pts3D;
  const p0Lon = pts[0] ?? 77.41;
  const p0Lat = pts[1] ?? 23.25;
  const p1Lon = pts[pts.length - 3] ?? p0Lon + 0.0001;
  const p1Lat = pts[pts.length - 2] ?? p0Lat;
  const dx = (p1Lon - p0Lon) * 102400;
  const dy = (p1Lat - p0Lat) * 111000;
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len, dy / len];
}

function distM(lon1: number, lat1: number, lon2: number, lat2: number): number {
  return Math.hypot((lon2 - lon1) * 102400, (lat2 - lat1) * 111000);
}

function hashId(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Extracts a cleanly organized, engineered 3D cross-section centered on any clicked
 * Bhopal corridor segment. All primary corridor conduits align to engineered curb-to-curb
 * trench lanes (zero random diagonal scatter), while genuine intersecting junction spurs
 * snap cleanly at 90 deg orthogonal Tees.
 */
export function buildBhopalLocationCrossSection(
  anchor: UndergroundSegment,
  segmentsByUtility: Record<UtilityLayer, UndergroundSegment[]>,
  risers: VerticalRiser[]
): InspectionPoint {
  const [aLon, aLat] = midPointOf(anchor);
  const [tx, ty] = segUnitTangent(anchor);
  const headingDeg = Math.round(((Math.atan2(tx, ty) * 180) / Math.PI + 360) % 360);
  const segSeed = hashId(anchor.id);

  // Longitudinal grade % directly from segment Z change
  const zStart = anchor.pts3D[2] ?? anchor.meanDepthM;
  const zEnd = anchor.pts3D[anchor.pts3D.length - 1] ?? anchor.meanDepthM;
  const rawSlope = ((zEnd - zStart) / Math.max(12, anchor.lengthM)) * 100;
  const gradePct = Number(
    Math.max(-2.6, Math.min(2.6, Math.abs(rawSlope) > 0.12 ? rawSlope : ((segSeed % 13) - 6) * 0.12)).toFixed(2)
  );

  interface NearbySeg {
    seg: UndergroundSegment;
    dist: number;
    isCrossBranch: boolean;
    sharesNode: boolean;
  }

  const nearby: NearbySeg[] = [
    { seg: anchor, dist: 0, isCrossBranch: false, sharesNode: true },
  ];

  const primaryUtilitiesFound = new Set<UtilityLayer>([anchor.utility]);
  const addedIds = new Set<string>([anchor.id]);

  // Pass 1: Nearest co-located conduit of each OTHER utility within ~45m
  for (const layer of ['water', 'sewage', 'electricity', 'gas', 'telecom'] as UtilityLayer[]) {
    let best: { cand: UndergroundSegment; dist: number; sharesNode: boolean } | null = null;

    for (const cand of segmentsByUtility[layer]) {
      if (addedIds.has(cand.id)) continue;
      const sharesNode =
        cand.uNode === anchor.uNode ||
        cand.vNode === anchor.vNode ||
        cand.uNode === anchor.vNode ||
        cand.vNode === anchor.uNode;

      if (!sharesNode && cand.wardNumber !== anchor.wardNumber) continue;

      const [cLon, cLat] = midPointOf(cand);
      const d = distM(aLon, aLat, cLon, cLat);
      if ((sharesNode || d < 45) && (!best || d < best.dist)) {
        best = { cand, dist: d, sharesNode };
      }
    }

    if (best && !primaryUtilitiesFound.has(layer)) {
      primaryUtilitiesFound.add(layer);
      addedIds.add(best.cand.id);
      nearby.push({
        seg: best.cand,
        dist: best.dist,
        isCrossBranch: false,
        sharesNode: best.sharesNode,
      });
    }
  }

  // Pass 2: Check for a genuine orthogonal cross-street branch on the same utility
  let hasOrthogonalCrossing = false;
  for (const cand of segmentsByUtility[anchor.utility]) {
    if (addedIds.has(cand.id)) continue;
    const sharesNode =
      cand.uNode === anchor.uNode ||
      cand.vNode === anchor.vNode ||
      cand.uNode === anchor.vNode ||
      cand.vNode === anchor.uNode;
    if (!sharesNode) continue;
    const [cx, cy] = segUnitTangent(cand);
    const dot = Math.max(-1, Math.min(1, tx * cx + ty * cy));
    const angle = Math.round((Math.acos(dot) * 180) / Math.PI);
    const normalizedAngle = angle > 90 ? 180 - angle : angle;
    if (normalizedAngle >= 48 && cand.meanDepthM < 0) {
      hasOrthogonalCrossing = true;
      addedIds.add(cand.id);
      nearby.push({
        seg: cand,
        dist: 0,
        isCrossBranch: true,
        sharesNode: true,
      });
      break;
    }
  }

  const nearbyRisers = risers.filter((r) => distM(aLon, aLat, r.lon, r.lat) < 45);
  const valveRiser = nearbyRisers.find((r) => r.kind === 'valve');
  const manholeRiser = nearbyRisers.find((r) => r.kind === 'manhole');

  // Structured civil engineering street trench lane assignments (no random zigzags!)
  const standardLane: Record<StreetUtilityType, number> = {
    water: -2.0,
    electric: -1.05,
    data: 0.15,
    gas: 1.15,
    sewer: 2.15,
  };

  const occupiedPositions: { lat: number; z: number }[] = [];

  const pipes: CrossSectionPipeSpec[] = nearby.map((item, idx) => {
    const s = item.seg;
    const su = LAYER_TO_STREET_UTILITY[s.utility];
    let lane = standardLane[su];
    if (item.isCrossBranch) {
      lane = standardLane[su] + (su === 'water' ? 0.35 : -0.35);
    }

    for (const prev of occupiedPositions) {
      if (Math.abs(prev.lat - lane) < 0.35 && Math.abs(prev.z - s.meanDepthM) < 0.4) {
        lane = lane + (idx % 2 === 0 ? 0.55 : -0.55);
      }
    }
    lane = Math.round(Math.max(-2.7, Math.min(2.7, lane)) * 100) / 100;
    occupiedPositions.push({ lat: lane, z: s.meanDepthM });

    return {
      id: s.id,
      utility: su,
      label: `${UTILITY_CONFIG[su].label} ${s.isTrunk ? 'Trunk' : item.isCrossBranch ? 'Cross Spur' : 'Main'} (${s.material})`,
      material: mapMaterial(s.material),
      diameterMm: s.diameterMm || (su === 'electric' || su === 'data' ? 32 : 150),
      depthM: Math.round(s.meanDepthM * 100) / 100,
      lateralOffsetM: lane,
      installYear: s.installYear,
      owner: ownerByUtility(su),
      status: s.isAbandoned ? 'abandoned' : 'active',
      rating: ratingBySegment(s),
      skewAngleDeg: item.isCrossBranch ? 90 : 0,
      hasTeeJunction: item.isCrossBranch,
      hasValveAssembly: (su === 'water' || su === 'gas') && (Boolean(valveRiser) || (s.id === anchor.id && s.isTrunk && (segSeed % 3 === 0))),
      hasDuctBank: su === 'electric' && s.meanDepthM < 0,
      hasSpliceClosure: su === 'data' && (item.sharesNode || segSeed % 2 === 0),
      hasTransformer: su === 'electric' && s.meanDepthM > 0 && (s.isTrunk || segSeed % 4 === 0),
      hasCathodicPost: su === 'gas' && !s.isAbandoned,
    };
  });

  pipes.sort((a, b) => a.lateralOffsetM - b.lateralOffsetM);

  const sewerPipe = pipes.find((p) => p.utility === 'sewer');
  const hasManhole = Boolean(manholeRiser || sewerPipe || (anchor.utility === 'water' && anchor.isTrunk && segSeed % 5 === 0));

  // Pairwise clearance checks between conduits in same vertical domain
  const clearances: ClearanceCheck[] = [];
  for (let i = 0; i < pipes.length; i++) {
    for (let j = i + 1; j < pipes.length; j++) {
      const a = pipes[i];
      const b = pipes[j];
      if ((a.depthM >= 0) !== (b.depthM >= 0)) continue;
      const centerDist = Math.hypot(a.lateralOffsetM - b.lateralOffsetM, a.depthM - b.depthM);
      const edgeGap = Math.max(0.05, Math.round((centerDist - (a.diameterMm + b.diameterMm) / 2000) * 100) / 100);
      const isElecData =
        (a.utility === 'electric' && b.utility === 'data') || (a.utility === 'data' && b.utility === 'electric');
      const isWaterSewer =
        (a.utility === 'water' && b.utility === 'sewer') || (a.utility === 'sewer' && b.utility === 'water');
      const req = isElecData ? 1.2 : isWaterSewer ? 0.8 : 0.45;
      const passed = edgeGap >= req;
      clearances.push({
        id: `CLR-${anchor.id}-${i}-${j}`,
        pairLabel: `${UTILITY_CONFIG[a.utility].label} ↔ ${UTILITY_CONFIG[b.utility].label}`,
        utilityA: a.utility,
        utilityB: b.utility,
        actualM: edgeGap,
        requiredMinM: req,
        passed,
        note: passed
          ? `Measured ${edgeGap.toFixed(2)} m separation meets ${req.toFixed(2)} m engineering minimum.`
          : `Clearance ${edgeGap.toFixed(2)} m falls below ${req.toFixed(2)} m safety minimum at this corridor.`,
      });
    }
  }

  const wardJitter = ((anchor.wardNumber * 7 + segSeed) % 100) / 100;
  const deepestBuried = Math.max(...pipes.filter((p) => p.depthM < 0).map((p) => Math.abs(p.depthM)), 1.8);
  const bedrockDepthM = Math.round((deepestBuried + 0.85 + wardJitter * 0.7) * 10) / 10;
  const groundwaterLevelM = Number(
    (anchor.eraIndex === 0 ? 2.15 + wardJitter * 1.0 : anchor.eraIndex === 1 ? 2.95 + wardJitter * 1.0 : 3.45 + wardJitter * 1.1).toFixed(2)
  );

  const soilType =
    anchor.eraIndex === 0
      ? 'Black Cotton Clay (High Swell CH)'
      : anchor.eraIndex === 1
      ? 'Murram / Lateritic Loam (CL-SC)'
      : 'Vindhyan Murram & Crushed Base (GW)';

  const asphaltEndM = Number((anchor.isTrunk ? 0.18 + wardJitter * 0.05 : 0.12 + wardJitter * 0.04).toFixed(2));
  const baseCourseEndM = Number((asphaltEndM + 0.22 + wardJitter * 0.08).toFixed(2));
  const subBaseEndM = Number((baseCourseEndM + 0.26 + wardJitter * 0.1).toFixed(2));

  let corridorStyle: CorridorStyle = 'residential_street';
  let corridorLabel = 'Urban Distribution Corridor';
  if (anchor.isTrunk && pipes.length >= 4) {
    corridorStyle = 'arterial_boulevard';
    corridorLabel = `Arterial Boulevard · Ward ${anchor.wardNumber}`;
  } else if (hasOrthogonalCrossing) {
    corridorStyle = 'junction_cross';
    corridorLabel = `90° Tee Crossing Junction`;
  } else if (anchor.eraIndex === 0) {
    corridorStyle = 'old_city_lane';
    corridorLabel = 'Old Bhopal Pre-1975 Dense Lane';
  } else if (anchor.utility === 'sewage' && (Math.abs(gradePct) >= 0.8 || hasManhole)) {
    corridorStyle = 'slope_outfall';
    corridorLabel = `Sloped Outfall Interceptor (${gradePct > 0 ? '+' : ''}${gradePct}%)`;
  } else if (anchor.isTrunk) {
    corridorStyle = 'trunk_corridor';
    corridorLabel = 'Primary Trunk Spine & Valve Corridor';
  }

  const roadWidthM =
    corridorStyle === 'arterial_boulevard'
      ? Number((7.6 + wardJitter * 0.8).toFixed(1))
      : corridorStyle === 'old_city_lane'
      ? Number((4.8 + wardJitter * 0.6).toFixed(1))
      : corridorStyle === 'trunk_corridor'
      ? 7.2
      : Number((6.0 + wardJitter * 0.8).toFixed(1));

  const corridor: CorridorArchitecture = {
    corridorStyle,
    corridorLabel,
    roadWidthM,
    sidewalkWidthM: corridorStyle === 'old_city_lane' ? 0.65 : corridorStyle === 'arterial_boulevard' ? 1.3 : 1.0,
    hasMedian: corridorStyle === 'arterial_boulevard' || (anchor.isTrunk && roadWidthM >= 7.2),
    hasSidewalks: true,
    hasStreetlight: corridorStyle === 'arterial_boulevard' || corridorStyle === 'junction_cross' || anchor.isTrunk,
    hasCrossStreetCut: hasOrthogonalCrossing,
    crossStreetAngleDeg: hasOrthogonalCrossing ? 90 : 0,
    gradePct,
    headingDeg,
    strataDipDeg: Number((((segSeed % 7) - 3) * 0.5).toFixed(1)),
    soilColorHex: anchor.eraIndex === 0 ? '#241C19' : anchor.eraIndex === 1 ? '#38271E' : '#3E3022',
    bedrockName:
      anchor.eraIndex === 0
        ? 'Fractured Deccan Trap Basalt'
        : anchor.eraIndex === 1
        ? 'Weathered Lateritic Breccia'
        : 'Upper Vindhyan Quartzite-Sandstone',
  };

  const riskNotes: string[] = [];
  const failedClr = clearances.filter((c) => !c.passed);
  for (const f of failedClr) {
    riskNotes.push(`CRITICAL VIOLATION: ${f.pairLabel} is ${f.actualM.toFixed(2)} m apart (min ${f.requiredMinM.toFixed(2)} m).`);
  }
  if (anchor.hasRecordedDrift) {
    riskNotes.push('Recorded vs Ground Truth Gap: Municipal CAD record drifts laterally from surveyed pipe alignment.');
  }
  if (anchor.isAbandoned) {
    riskNotes.push('Capped/abandoned stub confirmed at this corridor; verify zero live pressure before cutting.');
  }
  if (riskNotes.length === 0) {
    riskNotes.push(`Corridor risk score ${anchor.riskScore}/100 (${anchor.eraLabel}); standard maintenance interval.`);
  }

  const streetLabel = `${anchor.streetName} · Ward ${anchor.wardNumber}`;
  const presentSet = Array.from(new Set(pipes.map((p) => p.utility)));
  const manholeDia = sewerPipe ? Math.max(1200, Math.min(1600, sewerPipe.diameterMm + 800)) : 1200;

  return {
    id: anchor.id,
    name: `${anchor.streetName} Corridor Cutaway`,
    streetName: streetLabel,
    chainage: `${Math.round(anchor.lengthM)} m span · ${headingDeg}° Az`,
    coordinates: `${aLat.toFixed(4)}° N, ${aLon.toFixed(4)}° E`,
    kind: hasOrthogonalCrossing || pipes.length > 1 ? 'crossing' : valveRiser ? 'valve' : hasManhole ? 'manhole' : 'junction',
    utilitiesPresent: presentSet,
    primaryUtility: LAYER_TO_STREET_UTILITY[anchor.utility],
    scenePosition: [0, Math.round(anchor.meanDepthM * 100) / 100, pipes.find((p) => p.id === anchor.id)?.lateralOffsetM || 0],
    summaryDepthM: Math.round(anchor.meanDepthM * 100) / 100,
    soilType,
    groundwaterLevelM,
    bedrockDepthM,
    strata: {
      asphaltEndM,
      baseCourseEndM,
      subBaseEndM,
      soilEndM: bedrockDepthM,
    },
    corridor,
    manhole: hasManhole
      ? {
          label: `Ward ${anchor.wardNumber} ${anchor.eraIndex === 0 ? 'Brick-Masonry' : 'Precast RCC'} Chamber`,
          chamberDiameterMm: manholeDia,
          coverElevationM: 0,
          invertDepthM: Math.round((sewerPipe ? Math.abs(sewerPipe.depthM) + 0.35 : deepestBuried + 0.35) * 100) / 100,
          rungSpacingMm: 300,
          condition: anchor.eraIndex === 0 ? 'Legacy brick benching / DI collar' : 'Precast RCC chamber · elastomeric seal',
        }
      : undefined,
    pipes,
    clearances: clearances.slice(0, 4),
    riskNotes,
    lastInspection: anchor.eraIndex === 0 ? '2025-11-18' : '2026-07-14',
    nextInspectionDue: failedClr.length > 0 || anchor.riskScore >= 75 ? '2026-12-28' : '2027-06-30',
    attachments: [
      {
        id: `GPR-${anchor.id}`,
        title: `Ward ${anchor.wardNumber} ${anchor.eraIndex === 0 ? '250MHz' : '400MHz'} GPR Scan`,
        kind: 'gpr',
        date: '2026-10-12',
        code: `GPR_W${anchor.wardNumber}_${anchor.id}.png`,
      },
      {
        id: `CAD-${anchor.id}`,
        title: `${anchor.streetName.slice(0, 14)} As-Built`,
        kind: 'cad',
        date: `${anchor.installYear}-05-01`,
        code: `BMC_W${anchor.wardNumber}.dwg`,
      },
      {
        id: `PER-${anchor.id}`,
        title: `Sensory Telemetry Log`,
        kind: 'permit',
        date: '2026-12-06',
        code: `SCADA_${anchor.id}.json`,
      },
    ],
  };
}
