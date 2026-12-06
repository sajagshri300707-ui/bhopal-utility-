import type { UndergroundSegment, UtilityLayer } from '@/types/groundtruth';

export interface CorridorTelemetry {
  primaryLabel: string;
  primaryValue: string;
  secondaryLabel: string;
  secondaryValue: string;
  tertiaryLabel: string;
  tertiaryValue: string;
  conditionTag: string;
  conditionSeverity: 'ok' | 'warn' | 'crit';
  soilType: string;
  groundwaterLevelM: number;
  nearbyUtilities: {
    utility: UtilityLayer;
    id: string;
    zM: number;
    separationM: number;
  }[];
}

function midCoord(seg: UndergroundSegment): [number, number] {
  const pts = seg.pts3D;
  const i = Math.floor(pts.length / 6) * 3;
  return [pts[i] ?? pts[0] ?? 77.41, pts[i + 1] ?? pts[1] ?? 23.25];
}

function approxDistM(lon1: number, lat1: number, lon2: number, lat2: number): number {
  return Math.hypot((lon2 - lon1) * 102400, (lat2 - lat1) * 111000);
}

/**
 * Computes realistic hydraulic, electrical, soil, and surrounding-utility telemetry
 * around any clicked Bhopal utility segment using its geometry, era, diameter, and Z.
 */
export function computeCorridorTelemetry(
  seg: UndergroundSegment,
  segmentsByUtility: Record<UtilityLayer, UndergroundSegment[]>
): CorridorTelemetry {
  const [lon, lat] = midCoord(seg);
  const seed = Math.abs(
    seg.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)
  );
  const frac = (seed % 100) / 100;

  // Soil & groundwater profile by era/ward zone
  const soilType =
    seg.eraIndex === 0
      ? 'Black Cotton Clay (High Swell)'
      : seg.eraIndex === 1
      ? 'Murram / Lateritic Loam'
      : 'Vindhyan Murram & Crushed Base';
  const groundwaterLevelM = seg.eraIndex === 0 ? 2.8 : seg.eraIndex === 1 ? 3.3 : 3.8;

  // Find nearest co-located other-utility conduits within ~35m
  const nearbyUtilities: CorridorTelemetry['nearbyUtilities'] = [];
  for (const u of ['electricity', 'telecom', 'gas', 'water', 'sewage'] as UtilityLayer[]) {
    if (u === seg.utility) continue;
    let best: UndergroundSegment | null = null;
    let bestD = Infinity;
    for (const cand of segmentsByUtility[u]) {
      if (cand.wardNumber !== seg.wardNumber && Math.abs(cand.wardNumber - seg.wardNumber) > 1) continue;
      if (cand.uNode === seg.uNode || cand.vNode === seg.vNode || cand.uNode === seg.vNode || cand.vNode === seg.uNode) {
        best = cand;
        bestD = 0;
        break;
      }
      const [cLon, cLat] = midCoord(cand);
      const d = approxDistM(lon, lat, cLon, cLat);
      if (d < 35 && d < bestD) {
        bestD = d;
        best = cand;
      }
    }
    if (best) {
      nearbyUtilities.push({
        utility: u,
        id: best.id,
        zM: best.meanDepthM,
        separationM: Math.round(Math.abs(best.meanDepthM - seg.meanDepthM) * 100) / 100,
      });
    }
  }

  if (seg.utility === 'water') {
    if (seg.isAbandoned) {
      return {
        primaryLabel: 'Line Pressure',
        primaryValue: '0.00 bar (Capped)',
        secondaryLabel: 'Flow Velocity',
        secondaryValue: '0.00 m/s (Static)',
        tertiaryLabel: 'Soil Cover',
        tertiaryValue: `${Math.max(0.4, Math.abs(seg.meanDepthM) - seg.diameterMm / 2000).toFixed(2)} m`,
        conditionTag: 'DEAD STUB',
        conditionSeverity: 'warn',
        soilType,
        groundwaterLevelM,
        nearbyUtilities,
      };
    }
    const baseBar = seg.isTrunk ? 3.9 + frac * 0.7 : seg.eraIndex === 0 ? 1.35 + frac * 0.65 : 2.35 + frac * 0.75;
    const leakPenalty = seg.riskScore >= 75 ? 0.55 : 0;
    const pressureBar = Math.max(0.8, baseBar - leakPenalty);
    const velocityMs = seg.isTrunk ? 1.15 + frac * 0.55 : 0.48 + frac * 0.45;
    const areaM2 = Math.PI * Math.pow(seg.diameterMm / 2000, 2);
    const flowLs = areaM2 * velocityMs * 1000;
    const lowPressure = pressureBar < 1.6;
    return {
      primaryLabel: 'Line Pressure',
      primaryValue: `${pressureBar.toFixed(2)} bar`,
      secondaryLabel: 'Flow & Velocity',
      secondaryValue: `${flowLs.toFixed(1)} L/s · ${velocityMs.toFixed(2)} m/s`,
      tertiaryLabel: 'Soil Cover',
      tertiaryValue: `${Math.max(0.4, Math.abs(seg.meanDepthM) - seg.diameterMm / 2000).toFixed(2)} m`,
      conditionTag: lowPressure ? 'PRESSURE DROP' : seg.riskScore >= 75 ? 'LEAK WATCH' : 'NOMINAL HEAD',
      conditionSeverity: lowPressure ? 'crit' : seg.riskScore >= 75 ? 'warn' : 'ok',
      soilType,
      groundwaterLevelM,
      nearbyUtilities,
    };
  }

  if (seg.utility === 'sewage') {
    const zStart = seg.pts3D[2] ?? seg.meanDepthM;
    const zEnd = seg.pts3D[seg.pts3D.length - 1] ?? seg.meanDepthM;
    const slopePct = Math.max(0.35, Math.min(2.8, (Math.abs(zEnd - zStart) / Math.max(15, seg.lengthM)) * 100 + 0.45));
    const velocityMs = 0.52 + slopePct * 0.38;
    const fillPct = Math.round(38 + frac * 34 + (seg.isTrunk ? 12 : 0));
    const silting = velocityMs < 0.65;
    return {
      primaryLabel: 'Hydraulic Slope',
      primaryValue: `${slopePct.toFixed(2)}% Grade`,
      secondaryLabel: 'Self-Cleansing Vel.',
      secondaryValue: `${velocityMs.toFixed(2)} m/s (${fillPct}% full)`,
      tertiaryLabel: 'Invert Depth',
      tertiaryValue: `${Math.abs(seg.meanDepthM).toFixed(2)} m BGL`,
      conditionTag: silting ? 'SILTING RISK' : fillPct >= 78 ? 'SURCHARGE WATCH' : 'GRAVITY OK',
      conditionSeverity: silting ? 'warn' : fillPct >= 78 ? 'crit' : 'ok',
      soilType,
      groundwaterLevelM,
      nearbyUtilities,
    };
  }

  if (seg.utility === 'electricity') {
    const kV = seg.isTrunk ? 33 : 11;
    const loadPct = Math.round(42 + frac * 44 + (seg.eraIndex === 0 ? 10 : 0));
    const amps = Math.round((seg.isTrunk ? 420 : 210) * (loadPct / 100));
    const lowSag = seg.meanDepthM < 5.05;
    return {
      primaryLabel: 'Feeder Load',
      primaryValue: `${kV} kV · ${amps} A (${loadPct}%)`,
      secondaryLabel: 'Ground Clearance',
      secondaryValue: `+${seg.meanDepthM.toFixed(2)} m OH`,
      tertiaryLabel: 'Conductor Spec',
      tertiaryValue: `${seg.diameterMm} mm Ø`,
      conditionTag: lowSag ? 'LOW SAG ALERT' : loadPct >= 85 ? 'PEAK THERMAL' : 'CLEARANCE OK',
      conditionSeverity: lowSag ? 'crit' : loadPct >= 85 ? 'warn' : 'ok',
      soilType,
      groundwaterLevelM,
      nearbyUtilities,
    };
  }

  if (seg.utility === 'gas') {
    const pressureBar = seg.isTrunk ? 4.0 : 0.8 + frac * 0.4;
    const flowScmh = Math.round((seg.isTrunk ? 280 : 65) * (0.65 + frac * 0.5));
    return {
      primaryLabel: 'Operating Pressure',
      primaryValue: `${pressureBar.toFixed(2)} bar`,
      secondaryLabel: 'Gas Flow Rate',
      secondaryValue: `${flowScmh} SCM/hr`,
      tertiaryLabel: 'Soil Cover',
      tertiaryValue: `${Math.max(0.5, Math.abs(seg.meanDepthM) - seg.diameterMm / 2000).toFixed(2)} m`,
      conditionTag: 'ODORANT ACTIVE',
      conditionSeverity: 'ok',
      soilType,
      groundwaterLevelM,
      nearbyUtilities,
    };
  }

  // Telecom overhead OFC
  const fibers = seg.isTrunk ? 288 : 96;
  const utilPct = Math.round(35 + frac * 52);
  const lowSpan = seg.meanDepthM < 3.5;
  return {
    primaryLabel: 'Optical Capacity',
    primaryValue: `${fibers}F · ${utilPct}% Lit`,
    secondaryLabel: 'Pole Elevation',
    secondaryValue: `+${seg.meanDepthM.toFixed(2)} m OH`,
    tertiaryLabel: 'Span Length',
    tertiaryValue: `${seg.lengthM.toFixed(1)} m`,
    conditionTag: lowSpan ? 'LOW POLE SPAN' : 'SIGNAL NOMINAL',
    conditionSeverity: lowSpan ? 'warn' : 'ok',
    soilType,
    groundwaterLevelM,
    nearbyUtilities,
  };
}
