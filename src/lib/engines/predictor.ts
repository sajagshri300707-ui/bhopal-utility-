import type { UndergroundSegment } from '@/types/groundtruth';
import { evaluateSegmentFaultHistory, type FaultPredictionSummary, type FaultRepairEvent } from '@/lib/engines/faultHistory';
import type { CompactSegmentStressResult } from '@/lib/engines/stressTestEngine';

export interface RiskFactorBar {
  label: string;
  points: number;
  maxPoints: number;
}

export interface SegmentRiskAssessment {
  riskScore: number;
  riskTier: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
  topFactors: RiskFactorBar[];
  recommendedAction: string;
  faultSummary: FaultPredictionSummary;
  stressResult: CompactSegmentStressResult | null;
}

export function computeSegmentRisk(
  seg: UndergroundSegment,
  customRepairs: FaultRepairEvent[] = [],
  stressResult?: CompactSegmentStressResult | null
): SegmentRiskAssessment {
  const age = Math.max(1, 2026 - seg.installYear);
  const agePts = Math.min(30, Math.round(age * 0.6));

  const mLower = seg.material.toLowerCase();
  const matPts =
    mLower.includes('cast iron') || mLower.includes('brick') || mLower.includes('pilc') || mLower.includes('acsr') || mLower.includes('copper')
      ? 24
      : mLower.includes('rcc') || mLower.includes('steel')
      ? 15
      : 8;

  const eraPts = seg.eraIndex === 0 ? 22 : seg.eraIndex === 1 ? 12 : 4;
  const isOverhead = seg.meanDepthM > 0;
  const depthCoverPts = isOverhead
    ? seg.meanDepthM < 4.3
      ? 15
      : 8
    : Math.abs(seg.meanDepthM) < 1.1
    ? 16
    : seg.isTrunk
    ? 14
    : 8;
  const uncertaintyPts = seg.hasRecordedDrift ? 18 : 5;
  const abandonedPts = seg.isAbandoned ? 20 : 0;

  const faultSummary = evaluateSegmentFaultHistory(seg, customRepairs);
  const faultFactorPts = Math.max(0, faultSummary.patchworkRiskPenalty);

  const candidates: RiskFactorBar[] = [
    { label: `Asset Age (${age} yr)`, points: agePts, maxPoints: 30 },
    { label: `Material (${seg.material.split(' ')[0]})`, points: matPts, maxPoints: 25 },
    {
      label:
        faultSummary.patchworkCount > 0
          ? `Patchwork Fixes (${faultSummary.patchworkCount})`
          : faultSummary.genuineCount > 0
          ? 'Verified Genuine Repairs'
          : 'No Historical Faults',
      points: faultFactorPts,
      maxPoints: 28,
    },
    { label: seg.eraIndex === 0 ? 'Pre-1975 Corridor Stress' : 'Soil / Corridor Load', points: eraPts, maxPoints: 24 },
    { label: 'Recorded vs Built Drift', points: uncertaintyPts, maxPoints: 20 },
    {
      label: seg.isAbandoned
        ? 'Abandoned Dead-End Stub'
        : isOverhead
        ? 'Overhead Sag / Pole Clearance'
        : 'Cover / Surge Pressure',
      points: Math.max(depthCoverPts, abandonedPts),
      maxPoints: 22,
    },
    ...(stressResult
      ? [
          {
            label: `Stress Fragility (${stressResult.firstFailMultiplier.toFixed(2)}x load)`,
            points: Math.min(26, Math.max(3, Math.round(stressResult.stressRiskDelta + 8))),
            maxPoints: 26,
          },
        ]
      : []),
  ];

  const topFactors = [...candidates].sort((a, b) => b.points - a.points).slice(0, 4);
  const stressDelta = stressResult ? Math.round(stressResult.stressRiskDelta * 0.8) : 0;
  const adjustedScore = seg.riskScore + Math.round(faultSummary.patchworkRiskPenalty * 0.55) + stressDelta;
  const riskScore = Math.max(8, Math.min(99, adjustedScore));
  const riskTier: SegmentRiskAssessment['riskTier'] =
    riskScore >= 75 ? 'CRITICAL' : riskScore >= 55 ? 'HIGH' : riskScore >= 35 ? 'MODERATE' : 'LOW';

  const recommendedAction = seg.isAbandoned
    ? 'Isolate dead-end stub at trunk tee & cap'
    : stressResult && stressResult.firstFailMultiplier <= 1.35
    ? 'Apply low-cost stress mitigation sleeve / valve isolation before monsoon surge'
    : faultSummary.patchworkCount >= 2
    ? 'Replace temporary patchwork clamps with full permanent pipe spool immediately'
    : riskTier === 'CRITICAL'
    ? 'Dispatch crew with Ward Officer sign-off: acoustic sweep + trial pit inspection'
    : riskTier === 'HIGH'
    ? 'Schedule permanent chamber/joint inspection within 14 days'
    : 'Routine corridor monitoring';

  return {
    riskScore,
    riskTier,
    topFactors,
    recommendedAction,
    faultSummary,
    stressResult: stressResult ?? null,
  };
}
