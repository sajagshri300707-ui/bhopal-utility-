'use client';

import React, { useMemo } from 'react';
import { X } from 'lucide-react';
import { UTILITY_BY_ID, riskScoreToHex } from '@/lib/constants/colors';
import { computeSegmentRisk } from '@/lib/engines/predictor';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';

export function RightSegmentPanel() {
  const {
    segmentsById,
    selectedSegmentId,
    verticalExaggeration,
    dispatchedCrewIds,
    selectSegment,
    dispatchCrew,
  } = useGroundTruthStore();

  const seg = useMemo(() => {
    if (!selectedSegmentId) return null;
    return segmentsById.get(selectedSegmentId) || null;
  }, [segmentsById, selectedSegmentId]);

  if (!seg) return null;

  const risk = computeSegmentRisk(seg);
  const utilMeta = UTILITY_BY_ID[seg.utility];
  const riskColor = riskScoreToHex(risk.riskScore);
  const crewSent = dispatchedCrewIds.includes(seg.id);

  return (
    <aside className="fixed right-2 top-14 z-30 w-80 max-w-[92vw] cad-panel flex flex-col max-h-[calc(100vh-14rem)] overflow-y-auto custom-scrollbar">
      <div className="px-3 py-2.5 border-b border-[#2E333D] flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: utilMeta.hex }} />
            <span className="font-mono text-[13px] font-semibold text-[#F9FAFB] tabular">{seg.id}</span>
            {seg.isTrunk && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 border border-[#3B82F6]/40 text-[#93C5FD] rounded-[2px]">
                TRUNK
              </span>
            )}
            {seg.isAbandoned && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 border border-[#D97706]/50 text-[#D97706] rounded-[2px]">
                ABANDONED
              </span>
            )}
          </div>
          <div className="text-[13px] text-[#E5E7EB] font-medium truncate mt-0.5">{seg.streetName}</div>
          <div className="text-[11px] font-mono text-[#9CA3AF] tabular">
            Ward {seg.wardNumber} · {utilMeta.label} · {seg.lengthM.toFixed(1)} m
          </div>
        </div>
        <button
          onClick={() => selectSegment(null, false)}
          aria-label="Close segment panel"
          className="p-1 text-[#9CA3AF] hover:text-[#F9FAFB] rounded-[2px]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {seg.hasRecordedDrift && (
        <div className="mx-3 mt-2.5 p-2 cad-subpanel border-[#D97706]/50 text-[12px]">
          <div className="font-semibold text-[#F59E0B]">Recorded vs Ground Truth Gap</div>
          <div className="text-[#D1D5DB] text-[11px] mt-0.5">
            Legacy municipal CAD alignment drifts laterally from true buried position (ghost dashed in amber).
          </div>
        </div>
      )}

      <div className="p-3 border-b border-[#2E333D]">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] mb-2">
          Subsurface Specs
        </div>
        <dl className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-[12px]">
          <dt className="text-[#9CA3AF]">True Depth (Z)</dt>
          <dd className="text-right font-mono tabular text-[#F9FAFB]">
            {seg.meanDepthM.toFixed(2)} m ({(seg.meanDepthM * verticalExaggeration).toFixed(1)} m @ {verticalExaggeration}x)
          </dd>

          <dt className="text-[#9CA3AF]">Material</dt>
          <dd className="text-right text-[#E5E7EB] truncate">{seg.material}</dd>

          <dt className="text-[#9CA3AF]">Diameter</dt>
          <dd className="text-right font-mono tabular text-[#E5E7EB]">{seg.diameterMm} mm</dd>

          <dt className="text-[#9CA3AF]">Install Year</dt>
          <dd className="text-right font-mono tabular text-[#E5E7EB]">{seg.installYear}</dd>

          <dt className="text-[#9CA3AF]">Era Zone</dt>
          <dd className="text-right text-[#E5E7EB] truncate">{seg.eraLabel}</dd>
        </dl>
      </div>

      <div className="p-3 border-b border-[#2E333D] space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">Risk Score</span>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono tabular text-[19px] font-semibold" style={{ color: riskColor }}>
              {risk.riskScore}
            </span>
            <span className="text-[11px] font-mono text-[#9CA3AF]">/ 100 · {risk.riskTier}</span>
          </div>
        </div>

        <div className="space-y-1.5">
          {risk.topFactors.map((f) => {
            const pct = Math.min(100, Math.round((f.points / f.maxPoints) * 100));
            return (
              <div key={f.label} className="space-y-0.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#D1D5DB]">{f.label}</span>
                  <span className="font-mono tabular text-[#E5E7EB]">+{f.points}</span>
                </div>
                <div className="h-1.5 w-full bg-[#2B2F37] rounded-[1px] overflow-hidden">
                  <div className="h-full" style={{ width: `${pct}%`, backgroundColor: riskColor }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-3 space-y-2">
        <div className="text-[11px] text-[#9CA3AF]">
          Action: <span className="text-[#E5E7EB]">{risk.recommendedAction}</span>
        </div>
        <button
          onClick={() => dispatchCrew(seg.id)}
          disabled={crewSent}
          className={`w-full py-1.5 px-3 text-[12px] font-semibold rounded-[2px] border transition-colors ${
            crewSent
              ? 'bg-[#22262F] border-[#10B981]/50 text-[#10B981]'
              : 'bg-[#2563EB] hover:bg-[#1D4ED8] border-[#3B82F6] text-white'
          }`}
        >
          {crewSent ? 'Crew Dispatched' : 'Send Crew to Segment'}
        </button>
      </div>
    </aside>
  );
}
