import type { InspectionPoint, StreetUtilityType } from '@/data/inspectionPoints';
import type { UndergroundSegment, UtilityLayer } from '@/types/groundtruth';

export type RepairQuality = 'genuine' | 'patchwork';

export interface FaultRepairEvent {
  id: string;
  date: string;
  faultType: string;
  fixMethod: string;
  repairQuality: RepairQuality;
  contractor: string;
  stationRatio: number; // 0.2..0.8 position along corridor cutaway pipe
  verifiedBy: string;
}

export interface FaultPredictionSummary {
  events: FaultRepairEvent[];
  patchworkCount: number;
  genuineCount: number;
  patchworkRiskPenalty: number;
  recurrenceProbabilityPct: number;
  predictedNextFaultWindow: string;
  predictionHeadline: string;
}

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const PATCHWORK_FIXES: Record<UtilityLayer | StreetUtilityType, { fault: string; fix: string }[]> = {
  water: [
    { fault: 'Bell-joint weeping leak', fix: 'Rubber Wrap + Bolt Split-Collar Clamp (Temporary)' },
    { fault: 'Service ferrule shear crack', fix: 'Cold Epoxy Putty Bandage & Gravel Backfill' },
    { fault: 'Corrosion pinhole spray', fix: 'Bitumen Tape Patch Over Uncleaned Pipe Wall' },
  ],
  sewage: [
    { fault: 'Crown H₂S mortar spalling', fix: 'Quick-Set Cement Plaster Skim Coat (Patchwork)' },
    { fault: 'Sunken socket infiltration', fix: 'Brick Bat + Coir Tar Plug Seal' },
  ],
  sewer: [
    { fault: 'Crown H₂S mortar spalling', fix: 'Quick-Set Cement Plaster Skim Coat (Patchwork)' },
    { fault: 'Sunken socket infiltration', fix: 'Brick Bat + Coir Tar Plug Seal' },
  ],
  gas: [
    { fault: 'Third-party backhoe gouge', fix: 'Temporary Mechanical Wrap Sleeve (Monitor)' },
    { fault: 'Service tee hairline seepage', fix: 'Low-Pressure Reseal Band Clamp' },
  ],
  electricity: [
    { fault: 'Overhead span snap / flashover', fix: 'Mid-Span Twisted Jumper Splice (Temporary Tie)' },
    { fault: 'Armor trench nick during paving', fix: 'PVC Insulation Tape & Sand Cushion Patch' },
  ],
  electric: [
    { fault: 'Overhead span snap / flashover', fix: 'Mid-Span Twisted Jumper Splice (Temporary Tie)' },
    { fault: 'Armor trench nick during paving', fix: 'PVC Insulation Tape & Sand Cushion Patch' },
  ],
  telecom: [
    { fault: 'Messenger sag storm drop', fix: 'Temporary Guy-Wire Tie Without Tensioner' },
    { fault: 'Conduit nick from road cut', fix: 'Split Corrugated Sleeve + Zip Tie' },
  ],
  data: [
    { fault: 'Messenger sag storm drop', fix: 'Temporary Guy-Wire Tie Without Tensioner' },
    { fault: 'Conduit nick from road cut', fix: 'Split Corrugated Sleeve + Zip Tie' },
  ],
};

const GENUINE_FIXES: Record<UtilityLayer | StreetUtilityType, { fault: string; fix: string }[]> = {
  water: [
    { fault: 'Circumferential main burst', fix: 'Full 3.0m DI Spool Replacement + Flanged MJ Collars' },
    { fault: 'Valve bonnet blowout', fix: 'PN16 Resilient Gate Valve Overhaul + Concrete Vault' },
  ],
  sewage: [
    { fault: 'Inverted crown structural failure', fix: 'Precast NP3 RCC Pipe Section Replacement + Elastomeric Gasket' },
    { fault: 'Benching erosion inside MH', fix: 'Vitrified Tile Invert Rebuild + Sulfate-Resistant Grout' },
  ],
  sewer: [
    { fault: 'Inverted crown structural failure', fix: 'Precast NP3 RCC Pipe Section Replacement + Elastomeric Gasket' },
    { fault: 'Benching erosion inside MH', fix: 'Vitrified Tile Invert Rebuild + Sulfate-Resistant Grout' },
  ],
  gas: [
    { fault: 'MDPE squeeze-off deformation', fix: 'Full Pipe Cut-Out & Electrofusion PE100 Coupler Weld' },
    { fault: 'Coatings holiday corrosion', fix: 'Shot-Blast + FBE Sleeve + Sacrificial Magnesium Anode' },
  ],
  electricity: [
    { fault: 'Insulator puncture / hot spot', fix: 'Polymer Pin Insulator Swap & Hydraulic Compression Joint' },
    { fault: 'Cable joint thermal fault', fix: 'Heat-Shrink XLPE Straight-Through Jointing Kit' },
  ],
  electric: [
    { fault: 'Insulator puncture / hot spot', fix: 'Polymer Pin Insulator Swap & Hydraulic Compression Joint' },
    { fault: 'Cable joint thermal fault', fix: 'Heat-Shrink XLPE Straight-Through Jointing Kit' },
  ],
  telecom: [
    { fault: 'Core attenuation spike', fix: 'IP68 Dome FOSC Fusion Re-Splice + Tension Bracket Upgrade' },
  ],
  data: [
    { fault: 'Core attenuation spike', fix: 'IP68 Dome FOSC Fusion Re-Splice + Tension Bracket Upgrade' },
  ],
};

const CONTRACTORS = [
  'Bhopal Municipal Maint. Cell',
  'Vindhya Infraworks Pvt Ltd',
  'Malwa Emergency Utility Squad',
  'Central Circle Civil Division',
];

function summarizePrediction(
  events: FaultRepairEvent[],
  baseRisk: number
): FaultPredictionSummary {
  const patchworkCount = events.filter((e) => e.repairQuality === 'patchwork').length;
  const genuineCount = events.filter((e) => e.repairQuality === 'genuine').length;

  // Genuine recent repairs slightly reduce net repeat-fault risk, whereas patchwork compounds failure hazard
  const rawPenalty = patchworkCount * 14 - genuineCount * 4;
  const patchworkRiskPenalty = Math.max(-6, Math.min(28, rawPenalty));

  let recurrenceProbabilityPct = Math.round(
    Math.max(6, Math.min(93, baseRisk * 0.45 + patchworkCount * 24 - genuineCount * 9))
  );
  if (events.length === 0) {
    recurrenceProbabilityPct = Math.round(Math.max(5, Math.min(48, baseRisk * 0.38)));
  }

  let predictedNextFaultWindow = '5+ yrs (Nominal)';
  let predictionHeadline = 'Zero unaddressed temporary patches on record.';

  if (patchworkCount >= 2) {
    predictedNextFaultWindow = '1–3 months (Critical)';
    predictionHeadline = `${patchworkCount} temporary patchwork repairs detected — high fatigue failure probability under monsoon/traffic load.`;
  } else if (patchworkCount === 1) {
    predictedNextFaultWindow = '4–7 months (Elevated)';
    predictionHeadline = 'Prior emergency patchwork repair requires permanent spool/joint replacement before peak cycle.';
  } else if (genuineCount > 0) {
    predictedNextFaultWindow = '6–9 yrs (Low Risk)';
    predictionHeadline = `${genuineCount} verified genuine engineering overhaul(s) lowered predicted recurrence risk.`;
  }

  return {
    events,
    patchworkCount,
    genuineCount,
    patchworkRiskPenalty,
    recurrenceProbabilityPct,
    predictedNextFaultWindow,
    predictionHeadline,
  };
}

/**
 * Evaluates past faults fixed, classifies Genuine vs Patchwork, and predicts future risk for a Bhopal segment.
 */
export function evaluateSegmentFaultHistory(
  seg: UndergroundSegment,
  customEvents: FaultRepairEvent[] = []
): FaultPredictionSummary {
  const seed = hashStr(seg.id);
  const events: FaultRepairEvent[] = [];
  const age = Math.max(1, 2026 - seg.installYear);

  // Older or higher-risk segments deterministically carry documented repair histories
  if (age >= 12 || seg.riskScore >= 46 || seg.eraIndex === 0) {
    const patchPool = PATCHWORK_FIXES[seg.utility];
    const genPool = GENUINE_FIXES[seg.utility];
    const prefersPatchwork = seg.riskScore >= 60 || seg.eraIndex === 0 || seed % 3 !== 0;

    if (prefersPatchwork) {
      const pick = patchPool[seed % patchPool.length];
      const yr = Math.min(2025, Math.max(seg.installYear + 4, 2019 + (seed % 6)));
      const mo = String(1 + (seed % 11)).padStart(2, '0');
      const dy = String(10 + (seed % 18)).padStart(2, '0');
      events.push({
        id: `FLT-${seg.id}-A`,
        date: `${yr}-${mo}-${dy}`,
        faultType: pick.fault,
        fixMethod: pick.fix,
        repairQuality: 'patchwork',
        contractor: CONTRACTORS[seed % CONTRACTORS.length],
        stationRatio: 0.34 + ((seed % 25) * 0.01),
        verifiedBy: `Ward ${seg.wardNumber} Field Squad`,
      });
    }

    if (seg.riskScore >= 74 && age >= 18) {
      const pick2 = patchPool[(seed + 1) % patchPool.length];
      events.push({
        id: `FLT-${seg.id}-B`,
        date: `2025-07-${String(12 + (seed % 15)).padStart(2, '0')}`,
        faultType: pick2.fault,
        fixMethod: pick2.fix,
        repairQuality: 'patchwork',
        contractor: CONTRACTORS[(seed + 2) % CONTRACTORS.length],
        stationRatio: 0.66,
        verifiedBy: 'Emergency Night Crew',
      });
    } else if (age >= 10 || seed % 2 === 0) {
      const gPick = genPool[seed % genPool.length];
      const yr = Math.min(2025, Math.max(seg.installYear + 3, 2017 + (seed % 8)));
      events.push({
        id: `FLT-${seg.id}-G`,
        date: `${yr}-03-${String(11 + (seed % 14)).padStart(2, '0')}`,
        faultType: gPick.fault,
        fixMethod: gPick.fix,
        repairQuality: 'genuine',
        contractor: CONTRACTORS[(seed + 1) % CONTRACTORS.length],
        stationRatio: 0.56,
        verifiedBy: `BMC QA Audit`,
      });
    }
  }

  const combined = [...customEvents, ...events];
  return summarizePrediction(combined, seg.riskScore);
}

/**
 * Evaluates past faults and predictions for InspectionPoint (Street A or modal points).
 */
export function evaluatePointFaultHistory(
  point: InspectionPoint,
  customEvents: FaultRepairEvent[] = []
): FaultPredictionSummary {
  const seed = hashStr(point.id);
  const events: FaultRepairEvent[] = [];
  const hasViolation = point.clearances.some((c) => !c.passed);
  const primary = point.pipes[0];
  const age = primary ? 2026 - primary.installYear : 10;
  const u = point.primaryUtility;

  if (hasViolation || point.pipes.some((p) => p.status === 'abandoned') || age >= 10 || seed % 2 === 1) {
    const patchPool = PATCHWORK_FIXES[u];
    const genPool = GENUINE_FIXES[u];
    if (hasViolation || point.pipes.some((p) => p.status === 'abandoned') || seed % 3 !== 0) {
      const p = patchPool[seed % patchPool.length];
      events.push({
        id: `FLT-${point.id}-P1`,
        date: '2024-08-22',
        faultType: p.fault,
        fixMethod: p.fix,
        repairQuality: 'patchwork',
        contractor: CONTRACTORS[seed % CONTRACTORS.length],
        stationRatio: 0.38,
        verifiedBy: 'Rapid Leak Team',
      });
    }
    if (age >= 10 || seed % 2 === 0) {
      const g = genPool[seed % genPool.length];
      events.push({
        id: `FLT-${point.id}-G1`,
        date: '2022-04-14',
        faultType: g.fault,
        fixMethod: g.fix,
        repairQuality: 'genuine',
        contractor: CONTRACTORS[(seed + 1) % CONTRACTORS.length],
        stationRatio: 0.64,
        verifiedBy: 'Municipal Quality Lab',
      });
    }
  }

  return summarizePrediction([...customEvents, ...events], hasViolation ? 84 : 42);
}
