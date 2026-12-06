'use client';

import React, { useMemo } from 'react';
import { X } from 'lucide-react';
import { UTILITY_BY_ID, riskScoreToHex } from '@/lib/constants/colors';
import { computeCorridorTelemetry } from '@/lib/engines/corridorPhysics';
import { computeSegmentRisk } from '@/lib/engines/predictor';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';

export function RightSegmentPanel() {
  const {
    segmentsById,
    segmentsByUtility,
    selectedSegmentId,
    verticalExaggeration,
    dispatchedCrewIds,
    selectSegment,
    setCrossSectionModalOpen,
    dispatchCrew,
  } = useGroundTruthStore();

  const seg = useMemo(() => {
    if (!selectedSegmentId) return null;
    return segmentsById.get(selectedSegmentId) || null;
  }, [segmentsById, selectedSegmentId]);

  const telemetry = useMemo(() => {
    if (!seg) return null;
    return computeCorridorTelemetry(seg, segmentsByUtility);
  }, [seg, segmentsByUtility]);

  if (!seg || !telemetry) return null;

  const risk = computeSegmentRisk(seg);
  const utilMeta = UTILITY_BY_ID[seg.utility];
  const riskColor = riskScoreToHex(risk.riskScore);
  const crewSent = dispatchedCrewIds.includes(seg.id);

  return (
    <aside className="fixed right-2 top-14 z-30 w-80 max-w-[92vw] cad-panel flex flex-col max-h-[calc(100vh-4.5rem)] overflow-y-auto custom-scrollbar">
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
          Corridor Specs
        </div>
        <dl className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-[12px]">
          <dt className="text-[#9CA3AF]">{seg.meanDepthM >= 0 ? 'Overhead Elev (Z)' : 'Buried Depth (Z)'}</dt>
          <dd className="text-right font-mono tabular text-[#F9FAFB]">
            {seg.meanDepthM >= 0 ? '+' : ''}{seg.meanDepthM.toFixed(2)} m ({seg.meanDepthM >= 0 ? '+' : ''}{(seg.meanDepthM * verticalExaggeration).toFixed(1)} m @ {verticalExaggeration}x)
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

      <div className="p-3 border-b border-[#2E333D]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
            Live Pipe Telemetry
          </span>
          <span
            className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] border ${
              telemetry.conditionSeverity === 'crit'
                ? 'border-red-500/50 bg-red-950/40 text-red-300'
                : telemetry.conditionSeverity === 'warn'
                ? 'border-amber-500/50 bg-amber-950/40 text-amber-300'
                : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
            }`}
          >
            {telemetry.conditionTag}
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-[12px]">
          <dt className="text-[#9CA3AF]">{telemetry.primaryLabel}</dt>
          <dd className="text-right font-mono tabular text-[#F9FAFB]">{telemetry.primaryValue}</dd>

          <dt className="text-[#9CA3AF]">{telemetry.secondaryLabel}</dt>
          <dd className="text-right font-mono tabular text-[#E5E7EB]">{telemetry.secondaryValue}</dd>

          <dt className="text-[#9CA3AF]">{telemetry.tertiaryLabel}</dt>
          <dd className="text-right font-mono tabular text-[#E5E7EB]">{telemetry.tertiaryValue}</dd>
        </dl>
      </div>

      <div className="p-3 border-b border-[#2E333D] space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
          Surrounding Corridor
        </div>
        <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
          <div className="cad-subpanel p-1.5">
            <div className="text-[#9CA3AF] text-[10px]">SOIL PROFILE</div>
            <div className="text-[#E5E7EB] truncate">{telemetry.soilType}</div>
          </div>
          <div className="cad-subpanel p-1.5">
            <div className="text-[#9CA3AF] text-[10px]">WATER TABLE</div>
            <div className="text-cyan-300">-{telemetry.groundwaterLevelM.toFixed(1)} m BGL</div>
          </div>
        </div>
        {telemetry.nearbyUtilities.length > 0 && (
          <div className="space-y-1 pt-1">
            <div className="text-[10px] font-mono text-[#9CA3AF] uppercase">Co-Located Utilities Nearby</div>
            <div className="flex flex-wrap gap-1">
              {telemetry.nearbyUtilities.map((nu) => {
                const nuMeta = UTILITY_BY_ID[nu.utility];
                return (
                  <button
                    key={nu.id}
                    type="button"
                    onClick={() => selectSegment(nu.id, false)}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#1C202A] border border-[#2E333D] hover:border-cyan-400/50 text-[10px] font-mono text-[#E5E7EB]"
                    title={`Jump to ${nu.id}`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: nuMeta.hex }} />
                    <span>{nuMeta.label}</span>
                    <span className="text-[#9CA3AF]">
                      {nu.zM >= 0 ? '+' : ''}{nu.zM.toFixed(1)}m
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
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
          onClick={() => setCrossSectionModalOpen(true)}
          className="w-full py-1.5 px-3 text-[12px] font-mono font-semibold rounded-[2px] border border-cyan-400/50 bg-[#0A1D3B] hover:bg-cyan-950/70 text-cyan-200 transition-colors"
        >
          Open 3D Cross-Section
        </button>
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
