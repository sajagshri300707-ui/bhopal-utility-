'use client';

import React, { useMemo } from 'react';
import { Box, Radar, Radio, Waves, X } from 'lucide-react';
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

  const segHash = Math.abs(seg.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7));
  const dielectricEr = (seg.eraIndex === 0 ? 15.8 : seg.eraIndex === 1 ? 11.4 : 8.2) + (segHash % 24) * 0.1;
  const acousticDb = (seg.riskScore >= 72 ? 54 : 31) + (segHash % 14);
  const soilOhmM = (seg.eraIndex === 0 ? 14 : seg.eraIndex === 1 ? 32 : 68) + (segHash % 18);

  return (
    <aside className="fixed right-3 top-[72px] z-30 w-[332px] max-w-[92vw] cad-panel flex flex-col max-h-[calc(100vh-5.5rem)] overflow-y-auto custom-scrollbar">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.08] flex items-start justify-between gap-2 bg-white/[0.02]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: utilMeta.hex }} />
            <span className="font-mono text-[13px] font-bold text-white tabular">{seg.id}</span>
            {seg.isTrunk && (
              <span className="text-[9.5px] font-mono px-2 py-0.5 rounded-full border border-[#E196A1]/40 bg-[#E196A1]/15 text-[#F2C8CE]">
                TRUNK
              </span>
            )}
            {seg.isAbandoned && (
              <span className="text-[9.5px] font-mono px-2 py-0.5 rounded-full border border-amber-500/45 bg-amber-950/40 text-amber-300">
                ABANDONED
              </span>
            )}
          </div>
          <div className="text-[13.5px] text-white font-semibold truncate mt-1">{seg.streetName}</div>
          <div className="text-[10.5px] font-mono text-white/55 tabular">
            Ward {seg.wardNumber} · {utilMeta.label} · {seg.lengthM.toFixed(1)} m span
          </div>
        </div>
        <button
          onClick={() => selectSegment(null, false)}
          aria-label="Close segment panel"
          className="p-1.5 text-white/50 hover:text-white rounded-full hover:bg-white/[0.06] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {seg.hasRecordedDrift && (
        <div className="mx-3.5 mt-3 p-2.5 rounded-xl border border-amber-500/45 bg-amber-950/25 text-[11.5px]">
          <div className="font-semibold text-amber-300">Recorded vs Ground Truth Gap</div>
          <div className="text-white/70 text-[10.5px] mt-0.5 leading-snug">
            Legacy municipal CAD alignment drifts laterally from surveyed pipe geometry (ghost dashed in amber).
          </div>
        </div>
      )}

      {/* Corridor Specs */}
      <div className="p-3.5 border-b border-white/[0.08]">
        <div className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#E196A1] mb-2">
          Corridor Specifications
        </div>
        <dl className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-[11.5px]">
          <dt className="text-white/55">{seg.meanDepthM >= 0 ? 'Overhead Elev (Z)' : 'Buried Depth (Z)'}</dt>
          <dd className="text-right font-mono tabular text-white font-medium">
            {seg.meanDepthM >= 0 ? '+' : ''}{seg.meanDepthM.toFixed(2)} m ({seg.meanDepthM >= 0 ? '+' : ''}{(seg.meanDepthM * verticalExaggeration).toFixed(1)}m @ {verticalExaggeration}x)
          </dd>

          <dt className="text-white/55">Material</dt>
          <dd className="text-right text-white/90 truncate">{seg.material}</dd>

          <dt className="text-white/55">Diameter</dt>
          <dd className="text-right font-mono tabular text-white/90">{seg.diameterMm} mm</dd>

          <dt className="text-white/55">Install Year</dt>
          <dd className="text-right font-mono tabular text-white/90">{seg.installYear}</dd>

          <dt className="text-white/55">Era Zone</dt>
          <dd className="text-right text-white/90 truncate">{seg.eraLabel}</dd>
        </dl>
      </div>

      {/* Live Pipe & Sensory Snapshot */}
      <div className="p-3.5 border-b border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#E196A1] flex items-center gap-1.5">
            <Radio className="w-3 h-3" />
            Live Network &amp; Sensory Feed
          </span>
          <span
            className={`px-2 py-0.5 rounded-full font-mono text-[9.5px] font-semibold border ${
              telemetry.conditionSeverity === 'crit'
                ? 'border-rose-500/50 bg-rose-950/45 text-rose-200'
                : telemetry.conditionSeverity === 'warn'
                ? 'border-amber-500/50 bg-amber-950/40 text-amber-200'
                : 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200'
            }`}
          >
            {telemetry.conditionTag}
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-[11.5px]">
          <dt className="text-white/55">{telemetry.primaryLabel}</dt>
          <dd className="text-right font-mono tabular text-white font-semibold">{telemetry.primaryValue}</dd>

          <dt className="text-white/55">{telemetry.secondaryLabel}</dt>
          <dd className="text-right font-mono tabular text-white/90">{telemetry.secondaryValue}</dd>

          <dt className="text-white/55">{telemetry.tertiaryLabel}</dt>
          <dd className="text-right font-mono tabular text-white/90">{telemetry.tertiaryValue}</dd>
        </dl>

        {/* Mini Field Sensory Row */}
        <div className="grid grid-cols-3 gap-1.5 pt-1 font-mono text-[9.5px]">
          <div className="cad-subpanel p-1.5">
            <div className="text-white/45 flex items-center gap-1"><Radar className="w-2.5 h-2.5 text-[#E196A1]" /> GPR εr</div>
            <div className="text-white font-semibold">{dielectricEr.toFixed(1)}</div>
          </div>
          <div className="cad-subpanel p-1.5">
            <div className="text-white/45 flex items-center gap-1"><Waves className="w-2.5 h-2.5 text-[#E196A1]" /> Acoustic</div>
            <div className="text-white font-semibold">{acousticDb} dB</div>
          </div>
          <div className="cad-subpanel p-1.5">
            <div className="text-white/45">Resistivity</div>
            <div className="text-[#F2C8CE] font-semibold">{soilOhmM} Ω·m</div>
          </div>
        </div>
      </div>

      {/* Surrounding Soil & Co-Located Conduits */}
      <div className="p-3.5 border-b border-white/[0.08] space-y-2">
        <div className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#E196A1]">
          Surrounding Corridor
        </div>
        <div className="grid grid-cols-2 gap-2 text-[10.5px] font-mono">
          <div className="cad-subpanel p-2">
            <div className="text-white/45 text-[9px]">SOIL PROFILE</div>
            <div className="text-white/90 truncate mt-0.5">{telemetry.soilType}</div>
          </div>
          <div className="cad-subpanel p-2">
            <div className="text-white/45 text-[9px]">WATER TABLE</div>
            <div className="text-sky-300 font-semibold mt-0.5">-{telemetry.groundwaterLevelM.toFixed(1)} m BGL</div>
          </div>
        </div>
        {telemetry.nearbyUtilities.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="text-[9.5px] font-mono text-white/45 uppercase">Co-Located Utilities Nearby</div>
            <div className="flex flex-wrap gap-1.5">
              {telemetry.nearbyUtilities.map((nu) => {
                const nuMeta = UTILITY_BY_ID[nu.utility];
                return (
                  <button
                    key={nu.id}
                    type="button"
                    onClick={() => selectSegment(nu.id, false)}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.1] hover:border-[#E196A1]/60 text-[10px] font-mono text-white/85 transition-colors"
                    title={`Jump to ${nu.id}`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: nuMeta.hex }} />
                    <span>{nuMeta.label}</span>
                    <span className="text-white/50">
                      {nu.zM >= 0 ? '+' : ''}{nu.zM.toFixed(1)}m
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Risk Breakdown */}
      <div className="p-3.5 border-b border-white/[0.08] space-y-2.5">
        <div className="flex items-baseline justify-between">
          <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#E196A1]">Risk Index</span>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono tabular text-[19px] font-bold" style={{ color: riskColor }}>
              {risk.riskScore}
            </span>
            <span className="text-[10.5px] font-mono text-white/50">/ 100 · {risk.riskTier}</span>
          </div>
        </div>

        <div className="space-y-1.5">
          {risk.topFactors.map((f) => {
            const pct = Math.min(100, Math.round((f.points / f.maxPoints) * 100));
            return (
              <div key={f.label} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-white/75">{f.label}</span>
                  <span className="font-mono tabular text-white font-medium">+{f.points}</span>
                </div>
                <div className="h-1.5 w-full bg-white/[0.08] rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: riskColor }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Actions */}
      <div className="p-3.5 space-y-2">
        <div className="text-[11px] text-white/55">
          Action: <span className="text-white/90">{risk.recommendedAction}</span>
        </div>
        <button
          onClick={() => setCrossSectionModalOpen(true)}
          className="w-full py-2 px-4 rounded-full bg-gradient-to-b from-[#ECC0C7] via-[#DF97A2] to-[#CE7A87] text-[#170C10] text-[12px] font-semibold shadow-[0_6px_24px_rgba(225,150,161,0.28)] hover:brightness-105 transition-all flex items-center justify-center gap-2"
        >
          <Box className="w-3.5 h-3.5" />
          <span>Inspect 3D Cross-Section &amp; Sensors</span>
        </button>
        <button
          onClick={() => dispatchCrew(seg.id)}
          disabled={crewSent}
          className={`w-full py-2 px-4 text-[12px] font-medium rounded-full border transition-colors ${
            crewSent
              ? 'bg-emerald-950/40 border-emerald-400/50 text-emerald-300'
              : 'bg-white/[0.06] hover:bg-white/[0.1] border-white/[0.12] hover:border-[#E196A1]/50 text-white'
          }`}
        >
          {crewSent ? 'Crew Dispatched ✓' : 'Dispatch Field Crew'}
        </button>
      </div>
    </aside>
  );
}
