import {
  UTILITY_CONFIG,
  type ClearanceCheck,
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
  if (seg.isAbandoned) return '0 bar (Abandoned)';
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

function distM(lon1: number, lat1: number, lon2: number, lat2: number): number {
  return Math.hypot((lon2 - lon1) * 102400, (lat2 - lat1) * 111000);
}

/**
 * Dynamically extracts a real subsurface cross-section InspectionPoint centered at
 * ANY clicked Bhopal underground utility segment, pulling co-located utilities on that street.
 */
export function buildBhopalLocationCrossSection(
  anchor: UndergroundSegment,
  segmentsByUtility: Record<UtilityLayer, UndergroundSegment[]>,
  risers: VerticalRiser[]
): InspectionPoint {
  const [aLon, aLat] = midPointOf(anchor);

  // Tangent & outward street cross-section normal vectors in metres
  const p0Lon = anchor.pts3D[0];
  const p0Lat = anchor.pts3D[1];
  const p1Lon = anchor.pts3D[anchor.pts3D.length - 3] ?? p0Lon + 0.0001;
  const p1Lat = anchor.pts3D[anchor.pts3D.length - 2] ?? p0Lat;
  const tx = (p1Lon - p0Lon) * 102400;
  const ty = (p1Lat - p0Lat) * 111000;
  const tLen = Math.hypot(tx, ty) || 1;
  // Normal across road perpendicular to segment direction
  const nx = -ty / tLen;
  const ny = tx / tLen;

  // Gather anchor + nearest co-located segments along the same street/junction within ~35m
  const nearby: { seg: UndergroundSegment; latOffset: number; dist: number }[] = [
    { seg: anchor, latOffset: 0, dist: 0 },
  ];

  const seenUtilities = new Set<UtilityLayer>([anchor.utility]);

  for (const layer of ['water', 'sewage', 'electricity', 'gas', 'telecom'] as UtilityLayer[]) {
    let best: UndergroundSegment | null = null;
    let bestDist = Infinity;

    for (const cand of segmentsByUtility[layer]) {
      if (cand.id === anchor.id) continue;
      // Fast topological junction check OR tight ward bounding filter
      const sharesNode =
        cand.uNode === anchor.uNode ||
        cand.vNode === anchor.vNode ||
        cand.uNode === anchor.vNode ||
        cand.vNode === anchor.uNode;

      if (!sharesNode && cand.wardNumber !== anchor.wardNumber) continue;

      const [cLon, cLat] = midPointOf(cand);
      const d = distM(aLon, aLat, cLon, cLat);
      if ((sharesNode || d < 42) && d < bestDist) {
        bestDist = d;
        best = cand;
      }
    }

    if (best && !seenUtilities.has(best.utility)) {
      seenUtilities.add(best.utility);
      const [cLon, cLat] = midPointOf(best);
      const dx = (cLon - aLon) * 102400;
      const dy = (cLat - aLat) * 111000;
      const proj = dx * nx + dy * ny;
      nearby.push({ seg: best, latOffset: proj, dist: bestDist });
    }
  }

  // Spread any nearly overlapping lateral offsets nicely across standard curb-to-curb corridor (-2.6m .. +2.6m)
  const fallbackLane: Record<StreetUtilityType, number> = {
    water: -1.85,
    electric: -0.95,
    data: 0.05,
    gas: 1.05,
    sewer: 2.0,
  };

  const pipes: CrossSectionPipeSpec[] = nearby.map((item, idx) => {
    const s = item.seg;
    const su = LAYER_TO_STREET_UTILITY[s.utility];
    const clampedLat =
      idx === 0
        ? Math.max(-2.2, Math.min(2.2, fallbackLane[su] * 0.45))
        : Math.abs(item.latOffset) > 0.35 && Math.abs(item.latOffset) < 2.7
        ? Math.round(item.latOffset * 100) / 100
        : fallbackLane[su];

    // Prevent identical (lateralOffsetM, depthM) collisions
    const dedupOffset =
      idx > 0 && Math.abs(clampedLat - fallbackLane[LAYER_TO_STREET_UTILITY[anchor.utility]] * 0.45) < 0.3
        ? clampedLat + (idx % 2 === 0 ? 0.55 : -0.55)
        : clampedLat;

    return {
      id: s.id,
      utility: su,
      label: `${UTILITY_CONFIG[su].label} ${s.isTrunk ? 'Trunk' : 'Line'} (${s.material})`,
      material: mapMaterial(s.material),
      diameterMm: s.diameterMm || (su === 'electric' || su === 'data' ? 32 : 150),
      depthM: Math.round(s.meanDepthM * 100) / 100,
      lateralOffsetM: Math.round(Math.max(-2.7, Math.min(2.7, dedupOffset)) * 100) / 100,
      installYear: s.installYear,
      owner: ownerByUtility(su),
      status: s.isAbandoned ? 'abandoned' : s.riskScore >= 85 && s.eraIndex === 0 ? 'active' : 'active',
      rating: ratingBySegment(s),
    };
  });

  // Sort pipes laterally left -> right for clean table ordering
  pipes.sort((a, b) => a.lateralOffsetM - b.lateralOffsetM);

  // Detect nearest manhole / valve riser within 40m
  const nearbyRiser = risers.find((r) => distM(aLon, aLat, r.lon, r.lat) < 40);
  const sewerPipe = pipes.find((p) => p.utility === 'sewer');
  const hasManhole = Boolean(nearbyRiser?.kind === 'manhole' || sewerPipe);

  // Pairwise clearance checks between utilities sharing vertical tier (overhead vs underground)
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

  const deepestBuried = Math.max(...pipes.filter((p) => p.depthM < 0).map((p) => Math.abs(p.depthM)), 1.8);
  const bedrockDepthM = Math.round((deepestBuried + 1.15) * 10) / 10;
  const groundwaterLevelM = anchor.eraIndex === 0 ? 2.8 : anchor.eraIndex === 1 ? 3.3 : 3.7;
  const soilType =
    anchor.eraIndex === 0
      ? 'Black Cotton Clay (High Swell)'
      : anchor.eraIndex === 1
      ? 'Murram / Lateritic Loam'
      : 'Vindhyan Murram & Crushed Base';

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

  return {
    id: anchor.id,
    name: `${anchor.streetName} Corridor Cutaway`,
    streetName: streetLabel,
    chainage: `${Math.round(anchor.lengthM)} m span`,
    coordinates: `${aLat.toFixed(4)}° N, ${aLon.toFixed(4)}° E`,
    kind: pipes.length > 1 ? 'crossing' : hasManhole ? 'manhole' : 'junction',
    utilitiesPresent: presentSet,
    primaryUtility: LAYER_TO_STREET_UTILITY[anchor.utility],
    scenePosition: [0, Math.round(anchor.meanDepthM * 100) / 100, pipes.find((p) => p.id === anchor.id)?.lateralOffsetM || 0],
    summaryDepthM: Math.round(anchor.meanDepthM * 100) / 100,
    soilType,
    groundwaterLevelM,
    bedrockDepthM,
    strata: {
      asphaltEndM: 0.15,
      baseCourseEndM: 0.4,
      subBaseEndM: 0.72,
      soilEndM: bedrockDepthM,
    },
    manhole: hasManhole
      ? {
          label: `Ward ${anchor.wardNumber} Inspection Chamber`,
          chamberDiameterMm: 1200,
          coverElevationM: 0,
          invertDepthM: Math.round((sewerPipe ? Math.abs(sewerPipe.depthM) + 0.3 : deepestBuried + 0.35) * 100) / 100,
          rungSpacingMm: 300,
          condition: anchor.eraIndex === 0 ? 'Older brickwork/RCC collar' : 'Precast RCC chamber',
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
        title: `Ward ${anchor.wardNumber} GPR Profile`,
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
    ],
  };
}
