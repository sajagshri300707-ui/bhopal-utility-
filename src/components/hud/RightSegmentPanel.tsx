'use client';

import React, { useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  Box,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Flame,
  IndianRupee,
  MapPin,
  Paperclip,
  Radar,
  Radio,
  Send,
  ShieldCheck,
  UserCheck,
  Waves,
  Wrench,
  X,
} from 'lucide-react';
import { UTILITY_BY_ID, riskScoreToHex } from '@/lib/constants/colors';
import { getWardOfficer } from '@/lib/constants/wardOfficers';
import { computeCorridorTelemetry } from '@/lib/engines/corridorPhysics';
import { computeSegmentRisk } from '@/lib/engines/predictor';
import { hydrateSegmentStressDetails } from '@/lib/engines/stressTestEngine';
import { APP_REFERENCE_DATE, useGroundTruthStore } from '@/store/useGroundTruthStore';

export function RightSegmentPanel() {
  const {
    segmentsById,
    segmentsByUtility,
    selectedSegmentId,
    verticalExaggeration,
    dispatchRecords,
    customRepairsById,
    lodgedComplaints,
    mapRevision,
    stressResultsById,
    stressSummary,
    selectSegment,
    setCrossSectionModalOpen,
    openDispatchModal,
    openMapUpdateModal,
    setComplaintsModalOpen,
    ensureMissedInspectionComplaint,
    setStressModalOpen,
    runCitywideStressTest,
  } = useGroundTruthStore();

  const seg = useMemo(() => {
    if (!selectedSegmentId) return null;
    return segmentsById.get(selectedSegmentId) || null;
  }, [segmentsById, selectedSegmentId, mapRevision]);

  const telemetry = useMemo(() => {
    if (!seg) return null;
    return computeCorridorTelemetry(seg, segmentsByUtility);
  }, [seg, segmentsByUtility, mapRevision]);

  const officer = useMemo(() => {
    if (!seg) return null;
    return getWardOfficer(seg.wardNumber);
  }, [seg]);

  const schedule = useMemo(() => {
    if (!seg) return null;
    const isOverdue = seg.eraIndex === 0 && seg.riskScore >= 72;
    const last = seg.eraIndex === 0 ? '2025-11-18' : '2026-07-14';
    const next = isOverdue ? '2026-12-01' : seg.riskScore >= 70 ? '2026-12-28' : '2027-06-30';
    return { last, next, isOverdue: next < APP_REFERENCE_DATE };
  }, [seg]);

  useEffect(() => {
    if (seg && schedule?.isOverdue) {
      ensureMissedInspectionComplaint({
        segmentId: seg.id,
        streetName: seg.streetName,
        wardNumber: seg.wardNumber,
        dueDate: schedule.next,
      });
    }
  }, [seg, schedule, ensureMissedInspectionComplaint]);

  const stressResult = useMemo(() => {
    if (!seg) return null;
    return stressResultsById.get(seg.id) || null;
  }, [seg, stressResultsById]);

  const stressDetails = useMemo(() => {
    if (!seg || !stressResult) return null;
    return hydrateSegmentStressDetails(seg, stressResult);
  }, [seg, stressResult]);

  if (!seg || !telemetry || !officer || !schedule) return null;

  const customRepairs = customRepairsById[seg.id] || [];
  const risk = computeSegmentRisk(seg, customRepairs, stressResult);
  const utilMeta = UTILITY_BY_ID[seg.utility];
  const riskColor = riskScoreToHex(risk.riskScore);
  const latestDispatch = dispatchRecords.find((d) => d.segmentId === seg.id) || null;
  const activeComplaintsCount = lodgedComplaints.filter((c) => c.status !== 'RESOLVED').length;

  const segHash = Math.abs(seg.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7));
  const dielectricEr = (seg.eraIndex === 0 ? 15.8 : seg.eraIndex === 1 ? 11.4 : 8.2) + (segHash % 24) * 0.1;
  const acousticDb = (seg.riskScore >= 72 ? 54 : 31) + (segHash % 14);
  const soilOhmM = (seg.eraIndex === 0 ? 14 : seg.eraIndex === 1 ? 32 : 68) + (segHash % 18);

  return (
    <aside className="fixed right-3 top-[68px] z-30 w-[340px] max-w-[92vw] cad-panel flex flex-col max-h-[calc(100vh-5.2rem)] overflow-y-auto custom-scrollbar">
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

      {/* Assigned Ward Nodal Officer Identity */}
      <div className="px-3.5 py-2.5 border-b border-white/[0.08] bg-[#161014]/90 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#E196A1]/15 border border-[#E196A1]/35 flex items-center justify-center shrink-0">
            <UserCheck className="w-4 h-4 text-[#E196A1]" />
          </div>
          <div className="min-w-0">
            <div className="text-[9px] font-mono uppercase tracking-wider text-[#E196A1]">
              Assigned Ward Officer
            </div>
            <div className="text-[12.5px] font-semibold text-white truncate">{officer.name}</div>
            <div className="text-[9.5px] font-mono text-white/55 truncate">
              {officer.officerId} · {officer.zone}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setComplaintsModalOpen(true)}
          className="px-2 py-1 rounded-full bg-rose-950/50 border border-rose-400/40 text-[9.5px] font-mono text-rose-200 hover:border-rose-300 shrink-0 inline-flex items-center gap-1"
          title="View active complaints register"
        >
          <ClipboardList className="w-3 h-3" />
          <span>{activeComplaintsCount}</span>
        </button>
      </div>

      {seg.hasRecordedDrift && (
        <div className="mx-3.5 mt-3 p-2.5 rounded-xl border border-amber-500/45 bg-amber-950/25 text-[11px]">
          <div className="font-semibold text-amber-300">Recorded vs Ground Truth Gap</div>
          <div className="text-white/70 text-[10px] mt-0.5 leading-snug">
            Legacy municipal CAD alignment drifts laterally from surveyed pipe position. Use &ldquo;Update Pipeline Map&rdquo; to confirm true alignment.
          </div>
        </div>
      )}

      {/* Corridor Specs */}
      <div className="p-3.5 border-b border-white/[0.08]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#E196A1]">
            Corridor Specifications
          </span>
          <button
            type="button"
            onClick={() =>
              openMapUpdateModal({
                segmentId: seg.id,
                streetName: seg.streetName,
                wardNumber: seg.wardNumber,
                meanDepthM: seg.meanDepthM,
                diameterMm: seg.diameterMm,
                material: seg.material,
                isAbandoned: seg.isAbandoned,
                hasRecordedDrift: seg.hasRecordedDrift,
              })
            }
            className="text-[9.5px] font-mono text-[#F2C8CE] hover:underline inline-flex items-center gap-1"
          >
            <MapPin className="w-3 h-3" />
            <span>Edit Map</span>
          </button>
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
        </dl>
      </div>

      {/* Inspection Schedule + Automated Ward Officer Accountability Notice */}
      <div className="p-3.5 border-b border-white/[0.08] space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#E196A1] flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5" />
            Inspection Schedule
          </span>
          {schedule.isOverdue && (
            <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-rose-500/25 border border-rose-400/60 text-rose-200 animate-pulse">
              OVERDUE · FILED
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 font-mono text-[10.5px]">
          <div className="cad-subpanel p-2">
            <div className="text-white/45 text-[9px]">LAST INSPECTED</div>
            <div className="text-white font-semibold">{schedule.last}</div>
          </div>
          <div className="cad-subpanel p-2">
            <div className="text-white/45 text-[9px]">NEXT INSPECTION DUE</div>
            <div className={`font-bold ${schedule.isOverdue ? 'text-rose-300' : 'text-amber-300'}`}>
              {schedule.next}
            </div>
          </div>
        </div>
        <div className="text-[10px] leading-snug text-rose-200/90 bg-rose-950/30 border border-rose-500/35 rounded-xl px-2.5 py-2">
          If inspection date ({schedule.next}) is missed, the system automatically registers an official complaint against Ward Officer <strong className="text-white">{officer.name}</strong> ({officer.officerId}).
        </div>
      </div>

      {/* Live Pipe & Sensory Snapshot */}
      <div className="p-3.5 border-b border-white/[0.08] space-y-2">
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
        <dl className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-[11px]">
          <dt className="text-white/55">{telemetry.primaryLabel}</dt>
          <dd className="text-right font-mono tabular text-white font-semibold">{telemetry.primaryValue}</dd>
          <dt className="text-white/55">{telemetry.secondaryLabel}</dt>
          <dd className="text-right font-mono tabular text-white/90">{telemetry.secondaryValue}</dd>
        </dl>

        <div className="grid grid-cols-3 gap-1.5 font-mono text-[9.5px]">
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

      {/* Past Faults Fixed, Repair Quality (Genuine vs Patchwork) & Predictive Risk */}
      <div className="p-3.5 border-b border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#E196A1] flex items-center gap-1.5">
            <Wrench className="w-3 h-3" />
            Fault History &amp; Risk Predictor
          </span>
          <span className="font-mono tabular text-[13px] font-bold" style={{ color: riskColor }}>
            {risk.riskScore}/100 ({risk.riskTier})
          </span>
        </div>

        {/* Predictive Recurrence Window */}
        <div className="p-2.5 rounded-xl bg-[#090709] border border-white/[0.08] space-y-1 text-[10.5px]">
          <div className="flex items-center justify-between font-mono">
            <span className="text-white/50">Next Fault Forecast</span>
            <span className={risk.faultSummary.patchworkCount > 0 ? 'text-amber-300 font-bold' : 'text-emerald-300 font-semibold'}>
              {risk.faultSummary.predictedNextFaultWindow}
            </span>
          </div>
          <div className="flex items-center justify-between font-mono text-[10px]">
            <span className="text-white/45">Recurrence Probability</span>
            <span className="text-white font-semibold">{risk.faultSummary.recurrenceProbabilityPct}%</span>
          </div>
          <p className="text-[10px] text-white/65 leading-snug pt-0.5">{risk.faultSummary.predictionHeadline}</p>
        </div>

        {risk.faultSummary.events.length > 0 && (
          <div className="space-y-1.5">
            {risk.faultSummary.events.slice(0, 2).map((ev) => (
              <div
                key={ev.id}
                className={`p-2 rounded-xl border text-[10px] space-y-1 ${
                  ev.repairQuality === 'patchwork'
                    ? 'border-amber-500/45 bg-amber-950/20'
                    : 'border-emerald-400/35 bg-emerald-950/15'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold text-white truncate">{ev.faultType}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full font-mono text-[8px] font-bold uppercase shrink-0 ${
                      ev.repairQuality === 'patchwork'
                        ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                        : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                    }`}
                  >
                    {ev.repairQuality === 'patchwork' ? 'PATCHWORK' : 'GENUINE FIX'}
                  </span>
                </div>
                <div className="text-white/70 leading-snug">Fix: {ev.fixMethod}</div>
                <div className="text-[9px] font-mono text-white/45">{ev.date} · {ev.contractor}</div>
              </div>
            ))}
          </div>
        )}

        {/* Top Risk Breakdown */}
        <div className="space-y-1">
          {risk.topFactors.map((f) => {
            const pct = Math.min(100, Math.round((f.points / f.maxPoints) * 100));
            return (
              <div key={f.label} className="space-y-0.5">
                <div className="flex justify-between text-[10.5px]">
                  <span className="text-white/75">{f.label}</span>
                  <span className="font-mono tabular text-white font-medium">+{f.points}</span>
                </div>
                <div className="h-1 w-full bg-white/[0.08] rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: riskColor }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Attached Stress Test Telemetry & Lowest-Cost Prevention */}
      <div className="p-3.5 border-b border-white/[0.08] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#E196A1] flex items-center gap-1.5">
            <Flame className="w-3 h-3 text-[#ECC0C7]" />
            Stress Test Telemetry
          </span>
          {stressDetails ? (
            <span
              className={`px-2 py-0.5 rounded-full text-[8.5px] font-mono font-bold border ${
                stressDetails.failureTier === 'FIRST-TO-FAIL'
                  ? 'border-rose-500/55 bg-rose-950/50 text-rose-200'
                  : stressDetails.failureTier === 'EARLY FRAGILE'
                  ? 'border-amber-500/50 bg-amber-950/40 text-amber-200'
                  : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
              }`}
            >
              {stressDetails.failureTier}
              {stressDetails.rank ? ` · #${stressDetails.rank}` : ''}
            </span>
          ) : (
            <span className="text-[9px] font-mono text-white/45">
              {stressSummary.status === 'running' ? `Sweeping ${stressSummary.progressPct}%` : 'Not yet swept'}
            </span>
          )}
        </div>

        {stressDetails ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
              <div className="rounded-lg bg-[#090709] border border-white/[0.08] p-2">
                <div className="text-[8.5px] text-white/45">First Failure Load</div>
                <div className="text-[13px] font-bold text-rose-300 tabular">
                  {stressDetails.firstFailMultiplier.toFixed(2)}x
                </div>
              </div>
              <div className="rounded-lg bg-[#090709] border border-white/[0.08] p-2">
                <div className="text-[8.5px] text-white/45">Failed First On</div>
                <div className="text-[11px] font-bold text-[#F2C8CE] truncate">
                  {stressDetails.primaryAxis.code} {stressDetails.primaryAxis.shortName}
                </div>
              </div>
            </div>

            {stressDetails.earlyFailedAxes.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {stressDetails.earlyFailedAxes.map((item) => (
                  <span
                    key={item.axis.code}
                    className="px-1.5 py-0.5 rounded bg-rose-950/45 border border-rose-500/35 text-[9px] font-mono text-rose-200"
                  >
                    {item.axis.code} {item.axis.shortName} ({item.failAt.toFixed(2)}x)
                  </span>
                ))}
              </div>
            )}

            {stressDetails.mitigations[0] && (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-2.5 space-y-1">
                <div className="flex items-center justify-between gap-1 text-[9.5px] font-mono text-emerald-300 font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> Low-Cost Municipal Fix
                  </span>
                  {stressDetails.mitigations[0].zeroDigging && (
                    <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-[8px] text-emerald-200">
                      ZERO DIG
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-semibold text-white">
                  {stressDetails.mitigations[0].actionTitle}
                </div>
                <div className="flex items-center justify-between text-[9.5px] font-mono text-emerald-200/85 pt-0.5">
                  <span className="inline-flex items-center gap-0.5">
                    <IndianRupee className="w-2.5 h-2.5" /> Est: {stressDetails.mitigations[0].estimatedCostInr}
                  </span>
                  <span className="text-white/60">Saves {stressDetails.mitigations[0].avoidedBurstCostInr}</span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setStressModalOpen(true)}
              className="w-full py-1.5 px-3 rounded-lg border border-white/[0.1] bg-white/[0.04] hover:border-[#E196A1]/50 text-[10px] font-mono text-[#F2C8CE] transition-colors"
            >
              Open Full 6-Axis Stress Lab &amp; All Preventive Measures
            </button>
          </div>
        ) : (
          <div className="rounded-xl bg-[#090709] border border-white/[0.08] p-2.5 space-y-2">
            <p className="text-[10px] text-white/65 leading-snug">
              Run citywide exhaustion testing to apply all 6 stress axes, attach failure rankings here, and calculate lowest-cost civic safeguards.
            </p>
            <button
              type="button"
              onClick={runCitywideStressTest}
              className="w-full py-1.5 px-3 rounded-full bg-gradient-to-b from-[#ECC0C7] via-[#DF97A2] to-[#CE7A87] text-[#170C10] text-[10.5px] font-semibold hover:brightness-105 transition-all"
            >
              Test on Stress (All Loaded Pipes)
            </button>
          </div>
        )}
      </div>

      {/* Nearby Utilities */}
      {telemetry.nearbyUtilities.length > 0 && (
        <div className="px-3.5 py-2.5 border-b border-white/[0.08] space-y-1.5">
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
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: nuMeta.hex }} />
                  <span>{nuMeta.label}</span>
                  <span className="text-white/50">{nu.zM >= 0 ? '+' : ''}{nu.zM.toFixed(1)}m</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Signed Crew Dispatch Receipt OR Primary Actions */}
      <div className="p-3.5 space-y-2">
        {latestDispatch && (
          <div className="p-2.5 rounded-xl border border-emerald-400/40 bg-emerald-950/25 text-[10.5px] space-y-1.5">
            <div className="flex items-center justify-between text-emerald-200 font-mono font-semibold">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Crew Dispatched ({latestDispatch.id})
              </span>
              <span className="text-[9px] text-white/55">{latestDispatch.signedAtIso}</span>
            </div>
            <div className="text-white/75 line-clamp-2">{latestDispatch.message}</div>
            <div className="flex items-center justify-between gap-2 pt-1">
              {latestDispatch.attachmentName ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.08] text-[9.5px] font-mono text-[#F2C8CE] truncate">
                  <Paperclip className="w-3 h-3" />
                  {latestDispatch.attachmentName}
                </span>
              ) : (
                <span className="text-[9px] font-mono text-white/45">No file attached</span>
              )}
              <img
                src={latestDispatch.signatureDataUrl}
                alt="Officer Signature"
                className="h-6 w-20 object-contain rounded bg-[#090709] border border-white/10"
              />
            </div>
          </div>
        )}

        <button
          onClick={() => setCrossSectionModalOpen(true)}
          className="w-full py-2 px-4 rounded-full bg-gradient-to-b from-[#ECC0C7] via-[#DF97A2] to-[#CE7A87] text-[#170C10] text-[12px] font-semibold shadow-[0_6px_24px_rgba(225,150,161,0.28)] hover:brightness-105 transition-all flex items-center justify-center gap-2"
        >
          <Box className="w-3.5 h-3.5" />
          <span>Inspect 3D Cross-Section &amp; Sensors</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() =>
              openDispatchModal({
                segmentId: seg.id,
                streetName: seg.streetName,
                wardNumber: seg.wardNumber,
                material: seg.material,
                riskScore: risk.riskScore,
              })
            }
            className="py-2 px-3 text-[11px] font-medium rounded-full border border-white/[0.14] bg-white/[0.06] hover:border-[#E196A1]/60 text-white flex items-center justify-center gap-1.5 transition-colors"
          >
            <Send className="w-3 h-3 text-[#E196A1]" />
            <span>{latestDispatch ? 'Re-Dispatch' : 'Send Crew'}</span>
          </button>

          <button
            onClick={() =>
              openMapUpdateModal({
                segmentId: seg.id,
                streetName: seg.streetName,
                wardNumber: seg.wardNumber,
                meanDepthM: seg.meanDepthM,
                diameterMm: seg.diameterMm,
                material: seg.material,
                isAbandoned: seg.isAbandoned,
                hasRecordedDrift: seg.hasRecordedDrift,
              })
            }
            className="py-2 px-3 text-[11px] font-medium rounded-full border border-white/[0.14] bg-white/[0.04] hover:border-[#E196A1]/60 text-[#F2C8CE] flex items-center justify-center gap-1.5 transition-colors"
          >
            <MapPin className="w-3 h-3" />
            <span>Update Map</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
