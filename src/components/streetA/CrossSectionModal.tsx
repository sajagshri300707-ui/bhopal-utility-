'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Compass,
  Droplets,
  FileDown,
  FileText,
  Flame,
  Gauge,
  Image as ImageIcon,
  IndianRupee,
  Layers,
  MapPin,
  Radar,
  Radio,
  Send,
  ShieldCheck,
  Thermometer,
  UserCheck,
  Waves,
  Wrench,
  X,
} from 'lucide-react';
import {
  UTILITY_CONFIG,
  type AttachedDocument,
  type InspectionPoint,
  type StreetUtilityType,
} from '@/data/inspectionPoints';
import { CorridorCutaway3D } from '@/components/streetA/CorridorCutaway3D';
import { buildCorridorSensorSuite } from '@/lib/engines/sensorTelemetry';
import { getWardOfficer } from '@/lib/constants/wardOfficers';
import { evaluatePointFaultHistory } from '@/lib/engines/faultHistory';
import { hydrateSegmentStressDetails } from '@/lib/engines/stressTestEngine';
import { APP_REFERENCE_DATE, useGroundTruthStore } from '@/store/useGroundTruthStore';

interface CrossSectionModalProps {
  point: InspectionPoint | null;
  visibleUtilities: Record<StreetUtilityType, boolean>;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
}

type InspectorTab = 'overview' | 'sensors' | 'geology';

export function CrossSectionModal({
  point,
  visibleUtilities,
  onClose,
  onPrev,
  onNext,
}: CrossSectionModalProps) {
  const [previewDoc, setPreviewDoc] = useState<AttachedDocument | null>(null);
  const [viewMode, setViewMode] = useState<'split' | '3d' | '2d'>('split');
  const [activeTab, setActiveTab] = useState<InspectorTab>('overview');

  const {
    segmentsById,
    stressResultsById,
    customRepairsById,
    lodgedComplaints,
    openDispatchModal,
    openMapUpdateModal,
    setComplaintsModalOpen,
    ensureMissedInspectionComplaint,
    setStressModalOpen,
    runCitywideStressTest,
  } = useGroundTruthStore();

  useEffect(() => {
    setPreviewDoc(null);
  }, [point?.id]);

  const wardNum = useMemo(() => {
    if (!point) return 12;
    const m = point.streetName.match(/Ward\s+(\d+)/i);
    return m ? parseInt(m[1], 10) : 12;
  }, [point]);

  const officer = useMemo(() => getWardOfficer(wardNum), [wardNum]);

  useEffect(() => {
    if (!point) return;
    if (point.nextInspectionDue < APP_REFERENCE_DATE) {
      ensureMissedInspectionComplaint({
        segmentId: point.id,
        streetName: point.streetName,
        wardNumber: wardNum,
        dueDate: point.nextInspectionDue,
      });
    }
  }, [point, wardNum, ensureMissedInspectionComplaint]);

  const visiblePipes = useMemo(() => {
    if (!point) return [];
    return point.pipes.filter((p) => visibleUtilities[p.utility]);
  }, [point, visibleUtilities]);

  const sensorSuite = useMemo(() => {
    if (!point) return null;
    return buildCorridorSensorSuite(point);
  }, [point]);

  const faultSummary = useMemo(() => {
    if (!point) return null;
    return evaluatePointFaultHistory(point, customRepairsById[point.id] || []);
  }, [point, customRepairsById]);

  const stressDetails = useMemo(() => {
    if (!point) return null;
    const seg = segmentsById.get(point.id);
    const compact = stressResultsById.get(point.id);
    if (!seg || !compact) return null;
    return hydrateSegmentStressDetails(seg, compact);
  }, [point, segmentsById, stressResultsById]);

  if (!point || !sensorSuite || !faultSummary) return null;
  const activeComplaintsCount = lodgedComplaints.filter((c) => c.status !== 'RESOLVED').length;
  const isOverdue = point.nextInspectionDue < APP_REFERENCE_DATE;
  const primaryPipe = point.pipes[0];

  // Compute SVG CAD coordinate mapping (world metres -> SVG viewport)
  const svgW = 680;
  const svgH = 440;
  const padLeft = 66;
  const padRight = 32;
  const padTop = 34;
  const padBottom = 40;

  const maxOverheadM = Math.max(0, ...visiblePipes.map((p) => p.depthM));
  const maxElevM = maxOverheadM > 0.2 ? Math.max(6.4, maxOverheadM + 1.0) : 0.85;
  const deepestBuriedM = Math.max(
    4.3,
    point.bedrockDepthM + 0.55,
    ...point.pipes.filter((p) => p.depthM < 0).map((p) => Math.abs(p.depthM) + 0.9)
  );
  const minElevM = -deepestBuriedM;
  const halfSpanM = Math.max(3.2, ((point.corridor?.roadWidthM ?? 6.4) / 2) + 0.4);
  const drawW = svgW - padLeft - padRight;
  const drawH = svgH - padTop - padBottom;

  const pxPerMeterX = drawW / (halfSpanM * 2);
  const pxPerMeterY = drawH / (maxElevM - minElevM);
  const avgScale = (pxPerMeterX + pxPerMeterY) * 0.5;

  const xToPx = (offsetM: number) => padLeft + (offsetM + halfSpanM) * pxPerMeterX;
  const yToPx = (elevM: number) => padTop + (maxElevM - elevM) * pxPerMeterY;

  const rulerTicks: number[] = [];
  const tickStep = maxElevM > 3 ? 2 : 1;
  for (let z = Math.ceil(minElevM); z <= Math.floor(maxElevM); z += 1) {
    rulerTicks.push(z);
  }

  const failedCount = point.clearances.filter((c) => !c.passed).length;

  // Build GPR A-scan SVG polyline path
  const gprPath = sensorSuite.gpr.aScanTrace
    .map((amp, idx) => {
      const x = (idx / Math.max(1, sensorSuite.gpr.aScanTrace.length - 1)) * 280;
      const y = 52 - amp * 46;
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#060406]/78 backdrop-blur-md p-0 md:p-4 transition-opacity duration-300"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Cross section details for ${point.id}`}
    >
      <div
        className="relative w-full md:w-[92vw] lg:w-[86vw] max-w-[1360px] max-h-[92vh] md:h-[88vh] bg-[#0B090B]/96 border border-white/[0.12] rounded-t-2xl md:rounded-2xl shadow-[0_32px_96px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Rose-Obsidian Studio Header */}
        <div className="relative z-20 px-4 sm:px-5 py-3 border-b border-white/[0.09] bg-[#130F12]/95 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <span className="px-3 py-1 rounded-full font-mono text-[12px] font-bold bg-gradient-to-b from-[#ECC0C7] via-[#DF97A2] to-[#CE7A87] text-[#170C10] shadow-[0_0_20px_rgba(225,150,161,0.28)] shrink-0">
              {point.id}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[15px] sm:text-[16px] font-semibold text-[#F5F2F3] tracking-tight truncate">
                  {point.name}
                </h2>
                {point.corridor && (
                  <span className="px-2 py-0.5 rounded-full font-mono text-[9.5px] uppercase tracking-wider bg-[#E196A1]/12 border border-[#E196A1]/30 text-[#F2C8CE]">
                    {point.corridor.corridorLabel}
                  </span>
                )}
                {failedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full font-mono text-[9.5px] uppercase font-bold bg-rose-950/70 border border-rose-400/50 text-rose-200 animate-pulse">
                    {failedCount} Clash Alert
                  </span>
                )}
              </div>
              <div className="text-[11px] font-mono text-white/55 truncate mt-0.5">
                {point.streetName} · CH {point.chainage} · Officer:{' '}
                <span className="text-[#F2C8CE]">{officer.name} ({officer.officerId})</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                openDispatchModal({
                  segmentId: point.id,
                  streetName: point.streetName,
                  wardNumber: wardNum,
                  material: primaryPipe?.material || 'Standard',
                  riskScore: failedCount > 0 ? 88 : 54,
                })
              }
              className="px-3 py-1.5 text-[11px] font-mono rounded-full bg-gradient-to-b from-[#ECC0C7] to-[#CE7A87] text-[#170C10] font-semibold flex items-center gap-1.5 no-print"
              title="Attach complaint file, message & Ward Officer signature"
            >
              <Send className="w-3 h-3" />
              <span>Send Crew</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openMapUpdateModal({
                  segmentId: point.id,
                  streetName: point.streetName,
                  wardNumber: wardNum,
                  meanDepthM: primaryPipe?.depthM ?? point.summaryDepthM,
                  diameterMm: primaryPipe?.diameterMm ?? 200,
                  material: primaryPipe?.material ?? 'Ductile Iron',
                  isAbandoned: primaryPipe?.status === 'abandoned',
                  hasRecordedDrift: false,
                })
              }
              className="px-3 py-1.5 text-[11px] font-mono rounded-full border border-white/[0.12] bg-white/[0.04] hover:border-[#E196A1]/50 text-[#F2C8CE] flex items-center gap-1.5 no-print"
            >
              <MapPin className="w-3 h-3" />
              <span className="hidden xl:inline">Update Map</span>
            </button>
            <button
              type="button"
              onClick={() => setComplaintsModalOpen(true)}
              className="px-3 py-1.5 text-[11px] font-mono rounded-full border border-rose-400/40 bg-rose-950/40 text-rose-200 hover:border-rose-300 flex items-center gap-1 no-print"
            >
              <ClipboardList className="w-3 h-3" />
              <span>{activeComplaintsCount}</span>
            </button>
            {onPrev && (
              <button
                onClick={onPrev}
                title="Previous Point (Left Arrow)"
                className="px-3 py-1.5 text-[11.5px] font-mono rounded-full border border-white/[0.12] bg-white/[0.04] hover:border-[#E196A1]/50 hover:text-white text-white/80 flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#E196A1]" />
                <span className="hidden sm:inline">Previous</span>
              </button>
            )}
            {onNext && (
              <button
                onClick={onNext}
                title="Next Point (Right Arrow)"
                className="px-3 py-1.5 text-[11.5px] font-mono rounded-full border border-white/[0.12] bg-white/[0.04] hover:border-[#E196A1]/50 hover:text-white text-white/80 flex items-center gap-1.5 transition-colors"
              >
                <span className="hidden sm:inline">Next</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#E196A1]" />
              </button>
            )}
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 text-[11.5px] font-mono rounded-full border border-[#E196A1]/40 bg-[#E196A1]/15 hover:bg-[#E196A1]/25 text-[#FCE7EB] flex items-center gap-1.5 transition-colors no-print"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export PDF</span>
            </button>
            <button
              onClick={onClose}
              aria-label="Close panel"
              className="px-3 py-1.5 text-[11.5px] font-mono rounded-full border border-white/[0.12] bg-white/[0.04] hover:border-rose-400/60 hover:text-rose-200 text-white/75 flex items-center gap-1 transition-colors no-print"
            >
              <X className="w-4 h-4" />
              <span className="hidden lg:inline">Close</span>
            </button>
          </div>
        </div>

        {/* Main Body: Left 3D Studio + 2D CAD Slice | Right Tabbed Engineering & Sensory Inspector */}
        <div className="relative z-20 flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
          {/* LEFT: 3D Corridor PBR Cutaway + 2D Engineered Section */}
          <div className="lg:col-span-7 p-3.5 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#090709] flex flex-col gap-2.5 overflow-hidden">
            {/* Corridor Geometry Summary & View Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-white/60">
                <span className="text-[#E196A1] font-medium">
                  {maxOverheadM > 0.2 ? `+${maxElevM.toFixed(1)}m OH` : 'Subsurface'} .. -{deepestBuriedM.toFixed(1)}m BGL
                </span>
                {point.corridor && (
                  <>
                    <span className="text-white/20">·</span>
                    <span>Width {point.corridor.roadWidthM}m</span>
                    <span className="text-white/20">·</span>
                    <span>
                      Grade {point.corridor.gradePct > 0 ? '+' : ''}
                      {point.corridor.gradePct}%
                    </span>
                    <span className="text-white/20">·</span>
                    <span>{point.corridor.headingDeg}° Az</span>
                  </>
                )}
              </div>

              <div className="inline-flex items-center gap-1 bg-[#141013] border border-white/[0.1] p-0.5 rounded-full">
                {(['split', '3d', '2d'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setViewMode(m)}
                    className={`px-3 py-0.5 text-[10px] font-mono uppercase rounded-full transition-colors ${
                      viewMode === m
                        ? 'bg-[#E196A1] text-[#170C10] font-semibold'
                        : 'text-white/55 hover:text-white'
                    }`}
                  >
                    {m === 'split' ? '3D + 2D Split' : m === '3d' ? '3D Studio' : '2D CAD'}
                  </button>
                ))}
              </div>
            </div>

            <div className={`flex-1 min-h-[320px] grid gap-2.5 ${viewMode === 'split' ? 'grid-rows-2' : 'grid-rows-1'}`}>
              {viewMode !== '2d' && (
                <div className="min-h-[200px] h-full">
                  <CorridorCutaway3D
                    point={point}
                    visibleUtilities={visibleUtilities}
                    faultEvents={faultSummary.events}
                  />
                </div>
              )}

              {viewMode !== '3d' && (
                <div className="relative flex items-center justify-center min-h-[200px] border border-white/[0.09] rounded-xl bg-[#070507] overflow-hidden">
                  <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    className="w-full h-full max-h-[520px] select-none"
                    role="img"
                    aria-label={`Cross section CAD SVG at ${point.id}`}
                  >
                    <defs>
                      <pattern id="tlHatchBase" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                        <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(225,150,161,0.16)" strokeWidth="1.4" />
                      </pattern>
                      <pattern id="tlHatchBedrock" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
                        <line x1="0" y1="0" x2="0" y2="12" stroke="rgba(225,150,161,0.22)" strokeWidth="1.4" />
                        <line x1="0" y1="6" x2="12" y2="6" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
                      </pattern>
                    </defs>

                    {/* Overhead Sky Zone (+Z) */}
                    {maxOverheadM > 0.2 && (
                      <g>
                        <rect x={padLeft} y={padTop} width={drawW} height={yToPx(0) - padTop} fill="#09070B" />
                        <text
                          x={padLeft + drawW - 6}
                          y={padTop + 14}
                          textAnchor="end"
                          fill="#E196A1"
                          fillOpacity="0.7"
                          fontSize="8.5"
                          fontFamily="monospace"
                        >
                          OVERHEAD CORRIDOR (+Z)
                        </text>
                        {(() => {
                          const ohPipes = visiblePipes.filter((p) => p.depthM > 0);
                          const poleX = xToPx(-halfSpanM * 0.78);
                          const poleTopY = yToPx(maxOverheadM + 0.5);
                          return (
                            <g>
                              <line x1={poleX} y1={yToPx(0)} x2={poleX} y2={poleTopY} stroke="#9CA3AF" strokeWidth="4.5" />
                              {ohPipes.map((op) => (
                                <line
                                  key={`arm-${op.id}`}
                                  x1={poleX}
                                  y1={yToPx(op.depthM)}
                                  x2={xToPx(op.lateralOffsetM)}
                                  y2={yToPx(op.depthM)}
                                  stroke="#E196A1"
                                  strokeOpacity="0.6"
                                  strokeWidth="1.3"
                                  strokeDasharray="3,2"
                                />
                              ))}
                            </g>
                          );
                        })()}
                      </g>
                    )}

                    {/* Geological Strata Profile */}
                    <rect
                      x={padLeft}
                      y={yToPx(0)}
                      width={drawW}
                      height={yToPx(-point.strata.asphaltEndM) - yToPx(0)}
                      fill="#231D20"
                      stroke="rgba(225,150,161,0.45)"
                      strokeWidth="0.7"
                    />
                    <rect
                      x={padLeft}
                      y={yToPx(-point.strata.asphaltEndM)}
                      width={drawW}
                      height={yToPx(-point.strata.baseCourseEndM) - yToPx(-point.strata.asphaltEndM)}
                      fill="#2E2523"
                    />
                    <rect
                      x={padLeft}
                      y={yToPx(-point.strata.asphaltEndM)}
                      width={drawW}
                      height={yToPx(-point.strata.baseCourseEndM) - yToPx(-point.strata.asphaltEndM)}
                      fill="url(#tlHatchBase)"
                    />
                    <rect
                      x={padLeft}
                      y={yToPx(-point.strata.baseCourseEndM)}
                      width={drawW}
                      height={yToPx(-point.strata.subBaseEndM) - yToPx(-point.strata.baseCourseEndM)}
                      fill="#221B1A"
                    />
                    <rect
                      x={padLeft}
                      y={yToPx(-point.strata.subBaseEndM)}
                      width={drawW}
                      height={yToPx(-point.strata.soilEndM) - yToPx(-point.strata.subBaseEndM)}
                      fill={point.corridor?.soilColorHex ?? '#1D1517'}
                      fillOpacity="0.72"
                    />
                    <rect
                      x={padLeft}
                      y={yToPx(-point.bedrockDepthM)}
                      width={drawW}
                      height={yToPx(minElevM) - yToPx(-point.bedrockDepthM)}
                      fill="url(#tlHatchBedrock)"
                    />
                    <line
                      x1={padLeft}
                      y1={yToPx(-point.bedrockDepthM)}
                      x2={padLeft + drawW}
                      y2={yToPx(-point.bedrockDepthM)}
                      stroke="rgba(225,150,161,0.45)"
                      strokeDasharray="4,3"
                    />

                    {/* Central Median & Sidewalk Curbs in 2D */}
                    {point.corridor?.hasMedian && (
                      <rect
                        x={xToPx(0) - 10}
                        y={yToPx(0) - 8}
                        width={20}
                        height={8}
                        fill="#3F363B"
                        stroke="#E196A1"
                        strokeWidth="1"
                      />
                    )}
                    {point.corridor?.hasSidewalks && (
                      <>
                        <rect x={padLeft} y={yToPx(0) - 6} width={22} height={6} fill="#362E32" stroke="#E196A1" strokeOpacity="0.5" strokeWidth="0.8" />
                        <rect x={padLeft + drawW - 22} y={yToPx(0) - 6} width={22} height={6} fill="#362E32" stroke="#E196A1" strokeOpacity="0.5" strokeWidth="0.8" />
                      </>
                    )}

                    {/* Strata Labels */}
                    <text x={padLeft + drawW - 6} y={yToPx(-0.1)} textAnchor="end" fill="#F2C8CE" fontSize="8" fontFamily="monospace">
                      ASPHALT (0–{point.strata.asphaltEndM}m)
                    </text>
                    <text x={padLeft + drawW - 6} y={yToPx(-point.strata.subBaseEndM - 0.32)} textAnchor="end" fill="#9CA3AF" fontSize="8" fontFamily="monospace">
                      {point.soilType.split('(')[0].trim().toUpperCase()}
                    </text>
                    <text x={padLeft + drawW - 6} y={yToPx(-point.bedrockDepthM - 0.2)} textAnchor="end" fill="#E196A1" fontSize="8" fontFamily="monospace">
                      {(point.corridor?.bedrockName ?? 'BEDROCK').toUpperCase()} (-{point.bedrockDepthM.toFixed(1)}m)
                    </text>

                    {/* Road Surface Horizon */}
                    <line x1={padLeft} y1={yToPx(0)} x2={padLeft + drawW} y2={yToPx(0)} stroke="#E196A1" strokeWidth="1.8" />
                    <text x={padLeft + 6} y={yToPx(0) - 6} fill="#FCE7EB" fontSize="9" fontFamily="monospace">
                      DATUM 0.00 m ({point.corridor?.roadWidthM ?? 6.4}m Carriageway)
                    </text>

                    {/* Groundwater Line */}
                    <line
                      x1={padLeft}
                      y1={yToPx(-point.groundwaterLevelM)}
                      x2={padLeft + drawW}
                      y2={yToPx(-point.groundwaterLevelM)}
                      stroke="#38BDF8"
                      strokeWidth="1.2"
                      strokeDasharray="6,4"
                    />
                    <text x={padLeft + 8} y={yToPx(-point.groundwaterLevelM) - 5} fill="#38BDF8" fontSize="8.5" fontFamily="monospace">
                      ▼ WATER TABLE (-{point.groundwaterLevelM.toFixed(2)} m · Piezo {sensorSuite.geotech.porePressureKpa} kPa)
                    </text>

                    {/* Manhole Shaft in 2D */}
                    {point.manhole && (() => {
                      const chamberHalfPx = (point.manhole.chamberDiameterMm / 2000) * pxPerMeterX;
                      const sewerLateral = point.pipes.find((p) => p.utility === 'sewer')?.lateralOffsetM ?? 0;
                      const cx = xToPx(sewerLateral);
                      const topY = yToPx(0);
                      const botY = yToPx(-point.manhole.invertDepthM);
                      const rungs: number[] = [];
                      for (let yd = 0.45; yd < point.manhole.invertDepthM - 0.25; yd += point.manhole.rungSpacingMm / 1000) {
                        rungs.push(yd);
                      }
                      return (
                        <g>
                          <rect
                            x={cx - chamberHalfPx}
                            y={topY}
                            width={chamberHalfPx * 2}
                            height={botY - topY}
                            fill="rgba(25, 19, 23, 0.78)"
                            stroke="#E196A1"
                            strokeWidth="1.5"
                          />
                          <rect
                            x={cx - chamberHalfPx * 0.68}
                            y={topY - 6}
                            width={chamberHalfPx * 1.36}
                            height={7}
                            fill="#3F3F46"
                            stroke="#FCE7EB"
                            strokeWidth="1.2"
                          />
                          {rungs.map((ry) => (
                            <line
                              key={ry}
                              x1={cx - chamberHalfPx * 0.45}
                              y1={yToPx(-ry)}
                              x2={cx - chamberHalfPx * 0.12}
                              y2={yToPx(-ry)}
                              stroke="#E196A1"
                              strokeWidth="1.8"
                            />
                          ))}
                          <text x={cx} y={topY - 11} textAnchor="middle" fill="#FCE7EB" fontSize="8.5" fontFamily="monospace">
                            {point.manhole.label} (Ø{point.manhole.chamberDiameterMm}mm)
                          </text>
                        </g>
                      );
                    })()}

                    {/* Pipes & Conductors */}
                    {visiblePipes.map((pipe, idx) => {
                      const isOh = pipe.depthM >= 0;
                      const cx = xToPx(pipe.lateralOffsetM);
                      const cy = yToPx(pipe.depthM);
                      const rPx = isOh
                        ? Math.max(5.5, (pipe.diameterMm / 2000) * avgScale * 1.6)
                        : Math.max(8.5, (pipe.diameterMm / 2000) * avgScale);
                      const col = UTILITY_CONFIG[pipe.utility].hex;
                      const clearanceM = Math.max(0, Math.abs(pipe.depthM) - pipe.diameterMm / 2000);
                      const isAbandoned = pipe.status === 'abandoned';
                      const zTag = `${pipe.depthM >= 0 ? '+' : ''}${pipe.depthM.toFixed(2)}m`;
                      const skewTag = pipe.skewAngleDeg ? ` · ${Math.abs(pipe.skewAngleDeg)}°` : '';
                      const labelText = `${pipe.id} · Ø${pipe.diameterMm}mm @ ${zTag}${skewTag}`;
                      const labelW = labelText.length * 5.3 + 10;
                      const labelAbove = isOh ? idx % 2 === 0 : idx % 2 === 1;
                      const stagger = (idx % 3) * 12;
                      const labelY = labelAbove ? cy - rPx - 8 - stagger * 0.4 : cy + rPx + 14 + stagger * 0.4;

                      return (
                        <g key={pipe.id}>
                          {/* Valve Stem indicator in 2D */}
                          {pipe.hasValveAssembly && !isOh && (
                            <g>
                              <line x1={cx} y1={yToPx(0)} x2={cx} y2={cy - rPx} stroke="#E196A1" strokeWidth="2.4" />
                              <rect x={cx - 8} y={yToPx(0) - 5} width={16} height={6} fill="#E196A1" />
                            </g>
                          )}

                          <line
                            x1={cx}
                            y1={yToPx(0)}
                            x2={cx}
                            y2={isOh ? cy + rPx : cy - rPx}
                            stroke={col}
                            strokeOpacity="0.45"
                            strokeWidth="1"
                            strokeDasharray="3,3"
                          />
                          <text
                            x={cx + (idx % 2 === 0 ? -6 : 6)}
                            y={isOh ? yToPx(pipe.depthM * 0.45) : yToPx(-0.85)}
                            textAnchor={idx % 2 === 0 ? 'end' : 'start'}
                            fill={col}
                            fontSize="8"
                            fontFamily="monospace"
                          >
                            {isOh ? `OH +${clearanceM.toFixed(2)}m` : `Cov ${clearanceM.toFixed(2)}m`}
                          </text>

                          <circle cx={cx} cy={cy} r={rPx + 4} fill={col} fillOpacity={isAbandoned ? 0.05 : 0.16} />
                          <circle
                            cx={cx}
                            cy={cy}
                            r={rPx}
                            fill="#09070B"
                            stroke={col}
                            strokeWidth={isAbandoned ? 1.4 : 2.5}
                            strokeDasharray={isAbandoned ? '2,2' : undefined}
                          />
                          <circle cx={cx} cy={cy} r={Math.max(3, rPx * 0.54)} fill={col} fillOpacity={isAbandoned ? 0.12 : 0.38} />

                          <rect x={cx - labelW / 2} y={labelY - 9} width={labelW} height={13} rx={3} fill="#120E11" stroke="rgba(255,255,255,0.14)" strokeWidth="0.6" />
                          <text x={cx} y={labelY} textAnchor="middle" fill="#F8FAFC" fontSize="8.8" fontWeight="600" fontFamily="monospace">
                            {labelText}
                          </text>
                        </g>
                      );
                    })}

                    {/* Clearance Beams */}
                    {point.clearances.map((clr, idx) => {
                      const pA = visiblePipes.find((p) => p.utility === clr.utilityA);
                      const pB = visiblePipes.find((p) => p.utility === clr.utilityB);
                      if (!pA || !pB) return null;
                      const x1 = xToPx(pA.lateralOffsetM);
                      const y1 = yToPx(pA.depthM);
                      const x2 = xToPx(pB.lateralOffsetM);
                      const y2 = yToPx(pB.depthM);
                      const mx = (x1 + x2) / 2;
                      const my = (y1 + y2) / 2;
                      const badgeX = mx + (clr.passed ? 14 : -96);
                      const badgeY = my - 8 + (idx % 2) * 14;
                      const lineCol = clr.passed ? '#34D399' : '#FB7185';
                      return (
                        <g key={clr.id}>
                          <line
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke={lineCol}
                            strokeWidth={clr.passed ? 1.4 : 2.3}
                            strokeDasharray={clr.passed ? '4,3' : undefined}
                          />
                          <rect x={badgeX} y={badgeY} width={92} height={15} rx={3} fill="#120E11" stroke={lineCol} strokeWidth="1" />
                          <text x={badgeX + 46} y={badgeY + 10} textAnchor="middle" fill={lineCol} fontSize="8.5" fontWeight="700" fontFamily="monospace">
                            {clr.actualM.toFixed(2)}m {!clr.passed ? `(<${clr.requiredMinM}m!)` : 'OK'}
                          </text>
                        </g>
                      );
                    })}

                    {/* Left Elevation Ruler */}
                    <line x1={padLeft - 14} y1={yToPx(maxElevM)} x2={padLeft - 14} y2={yToPx(minElevM)} stroke="#E196A1" strokeOpacity="0.6" strokeWidth="1" />
                    {rulerTicks.map((zVal) => (
                      <g key={zVal}>
                        <line x1={padLeft - 20} y1={yToPx(zVal)} x2={padLeft - 14} y2={yToPx(zVal)} stroke="#E196A1" strokeOpacity="0.65" strokeWidth={zVal === 0 ? 1.8 : 1} />
                        {zVal % tickStep === 0 && (
                          <text x={padLeft - 24} y={yToPx(zVal) + 3} textAnchor="end" fill={zVal >= 0 ? '#FCE7EB' : '#E196A1'} fontSize="9" fontFamily="monospace">
                            {zVal > 0 ? `+${zVal.toFixed(1)}` : zVal.toFixed(1)}m
                          </text>
                        )}
                      </g>
                    ))}

                    {/* Horizontal Scale Bar */}
                    <g transform={`translate(${padLeft}, ${svgH - 18})`}>
                      <line x1={0} y1={0} x2={pxPerMeterX * 2} y2={0} stroke="#E196A1" strokeWidth="1.6" />
                      <line x1={0} y1={-5} x2={0} y2={4} stroke="#E196A1" strokeWidth="1.4" />
                      <line x1={pxPerMeterX} y1={-4} x2={pxPerMeterX} y2={3} stroke="#E196A1" strokeWidth="1.1" />
                      <line x1={pxPerMeterX * 2} y1={-5} x2={pxPerMeterX * 2} y2={4} stroke="#E196A1" strokeWidth="1.4" />
                      <text x={0} y={13} fill="#9CA3AF" fontSize="8.5" fontFamily="monospace">0m</text>
                      <text x={pxPerMeterX} y={13} textAnchor="middle" fill="#9CA3AF" fontSize="8.5" fontFamily="monospace">1.0m</text>
                      <text x={pxPerMeterX * 2} y={13} textAnchor="middle" fill="#9CA3AF" fontSize="8.5" fontFamily="monospace">2.0m HORIZONTAL</text>
                    </g>
                  </svg>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Tabbed Engineering, Full Sensory Matrix & Geotechnical/Risk Inspector */}
          <div className="lg:col-span-5 flex flex-col bg-[#0D0A0D] overflow-hidden">
            {/* Sticky Quick Multi-Sensor Telemetry Ribbon */}
            <div className="px-4 py-3 border-b border-white/[0.08] bg-[#130F12]/90 space-y-2.5 shrink-0">
              <div className="grid grid-cols-4 gap-2">
                <div className="rounded-xl border border-white/[0.08] bg-[#0B090B]/90 px-2.5 py-2">
                  <div className="text-[9px] font-mono uppercase text-white/45">Health Index</div>
                  <div className={`text-[15px] font-mono font-bold tabular ${sensorSuite.overallHealthIndex >= 70 ? 'text-emerald-300' : sensorSuite.overallHealthIndex >= 48 ? 'text-amber-300' : 'text-rose-300'}`}>
                    {sensorSuite.overallHealthIndex}%
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#0B090B]/90 px-2.5 py-2">
                  <div className="text-[9px] font-mono uppercase text-white/45">Sensors Live</div>
                  <div className="text-[15px] font-mono font-bold tabular text-[#F2C8CE]">
                    {sensorSuite.sensorsOnline}
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#0B090B]/90 px-2.5 py-2">
                  <div className="text-[9px] font-mono uppercase text-white/45">GPR εr / Void</div>
                  <div className="text-[13px] font-mono font-semibold tabular text-white">
                    {sensorSuite.gpr.dielectricEr} · {sensorSuite.gpr.voidWashoutPct}%
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#0B090B]/90 px-2.5 py-2">
                  <div className="text-[9px] font-mono uppercase text-white/45">Acoustic / Vib</div>
                  <div className="text-[13px] font-mono font-semibold tabular text-white">
                    {sensorSuite.acousticDas.hydrophoneDb}dB
                  </div>
                </div>
              </div>

              {/* Clean Obsidian Segmented Inspector Tabs */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#090709] border border-white/[0.08]">
                {[
                  { id: 'overview', label: '01 · Conduits & CAD' },
                  { id: 'sensors', label: `02 · All Sensors (${sensorSuite.sensorsOnline})` },
                  { id: 'geology', label: '03 · Geology & Risk' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as InspectorTab)}
                    className={`py-1.5 px-2 rounded-full text-[10.5px] font-mono transition-all ${
                      activeTab === t.id
                        ? 'bg-gradient-to-b from-[#ECC0C7] to-[#CE7A87] text-[#170C10] font-semibold shadow-sm'
                        : 'text-white/60 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab Content Area */}
            <div className="flex-1 p-4 space-y-3.5 overflow-y-auto custom-scrollbar">
              {activeTab === 'overview' && (
                <>
                  {/* Corridor Classification & Geometry Specs */}
                  <div className="p-3.5 rounded-2xl border border-white/[0.09] bg-[#141013]/85 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#E196A1] flex items-center gap-1.5">
                        <Compass className="w-3.5 h-3.5" />
                        Corridor Classification
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[9.5px] font-mono uppercase font-semibold bg-white/[0.06] border border-white/[0.12] text-white/90">
                        {point.kind}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-[11px] font-mono">
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.07] p-2">
                        <span className="text-white/45 text-[9.5px] uppercase block">Assigned Ward Officer</span>
                        <span className="mt-0.5 inline-flex items-center gap-1.5 text-white font-semibold">
                          <UserCheck className="w-3.5 h-3.5 text-[#E196A1]" />
                          {officer.name}
                        </span>
                        <span className="block text-[9px] text-white/45">{officer.officerId} · {officer.zone}</span>
                      </div>
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.07] p-2">
                        <span className="text-white/45 text-[9.5px] uppercase block">Primary Network</span>
                        <span className="mt-0.5 inline-flex items-center gap-1.5 text-white font-semibold">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: UTILITY_CONFIG[point.primaryUtility].hex }} />
                          {UTILITY_CONFIG[point.primaryUtility].label} ({point.utilitiesPresent.length} Nets)
                        </span>
                        <span className="block text-[9px] text-[#F2C8CE]">
                          Forecast: {faultSummary.predictedNextFaultWindow}
                        </span>
                      </div>
                      {point.corridor && (
                        <>
                          <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.07] p-2">
                            <span className="text-white/45 text-[9.5px] uppercase block">Carriageway / Curb</span>
                            <span className="text-white mt-0.5 block">
                              {point.corridor.roadWidthM}m {point.corridor.hasMedian ? '+ Median' : '+ Sidewalks'}
                            </span>
                          </div>
                          <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.07] p-2">
                            <span className="text-white/45 text-[9.5px] uppercase block">Grade / Dip</span>
                            <span className="text-white mt-0.5 block">
                              {point.corridor.gradePct > 0 ? '+' : ''}{point.corridor.gradePct}% · Dip {point.corridor.strataDipDeg}°
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Asset Inventory Table */}
                  <div className="rounded-2xl border border-white/[0.09] bg-[#141013]/85 overflow-hidden">
                    <div className="px-3.5 py-2.5 border-b border-white/[0.08] flex items-center justify-between">
                      <span className="text-[10.5px] font-mono uppercase tracking-wider text-[#E196A1] flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        Conduit Asset Inventory · {point.id}
                      </span>
                      <span className="text-[10px] font-mono text-white/55">
                        {visiblePipes.length}/{point.pipes.length} Visible
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[10.5px]">
                        <thead className="bg-[#0B090B] font-mono text-[9px] text-white/55 uppercase">
                          <tr>
                            <th className="p-2 border-b border-white/[0.07]">Network</th>
                            <th className="p-2 border-b border-white/[0.07]">Material · Features</th>
                            <th className="p-2 border-b border-white/[0.07]">Ø · Elevation</th>
                            <th className="p-2 border-b border-white/[0.07]">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          {point.pipes.map((p) => {
                            const cfg = UTILITY_CONFIG[p.utility];
                            const hidden = !visibleUtilities[p.utility];
                            const tags: string[] = [];
                            if (p.skewAngleDeg) tags.push(`Skew ${p.skewAngleDeg}°`);
                            if (p.bendAngleDeg) tags.push(`Bend ${p.bendAngleDeg}°`);
                            if (p.hasValveAssembly) tags.push('Valve');
                            if (p.hasTeeJunction) tags.push('Tee');
                            if (p.hasTransformer) tags.push('Tx');
                            if (p.hasSpliceClosure) tags.push('FOSC');
                            if (p.hasCathodicPost) tags.push('CP');

                            return (
                              <tr key={p.id} className={hidden ? 'opacity-30' : 'hover:bg-white/[0.03] transition-colors'}>
                                <td className="p-2">
                                  <div className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cfg.hex }} />
                                    <div>
                                      <div className="text-white font-medium leading-tight">{cfg.label}</div>
                                      <div className="text-[9px] font-mono text-white/45">{p.id}</div>
                                    </div>
                                  </div>
                                </td>
                                <td className="p-2">
                                  <div className="text-white/90 font-medium">{p.material}</div>
                                  <div className="text-[9px] text-white/45">{p.installYear} · {p.owner.split(' ')[0]}</div>
                                  {tags.length > 0 && (
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      {tags.map((tg) => (
                                        <span key={tg} className="px-1.5 py-0.2 rounded-full text-[8px] font-mono bg-[#E196A1]/15 text-[#F2C8CE] border border-[#E196A1]/25">
                                          {tg}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </td>
                                <td className="p-2 font-mono">
                                  <div className="text-white font-semibold">Ø{p.diameterMm}mm</div>
                                  <div className={p.depthM >= 0 ? 'text-[#F2C8CE] text-[9.5px]' : 'text-sky-300 text-[9.5px]'}>
                                    {p.depthM >= 0 ? `+${p.depthM.toFixed(2)}m OH` : `${p.depthM.toFixed(2)}m BGL`}
                                  </div>
                                  <div className="text-[9px] text-white/45">X:{p.lateralOffsetM >= 0 ? '+' : ''}{p.lateralOffsetM.toFixed(2)}m</div>
                                </td>
                                <td className="p-2">
                                  <div className="font-mono text-white/75 text-[9px] mb-1">{p.rating}</div>
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded-full text-[8.5px] font-mono uppercase border ${
                                      p.status === 'active'
                                        ? 'border-emerald-400/40 text-emerald-200 bg-emerald-500/10'
                                        : 'border-amber-400/40 text-amber-200 bg-amber-500/10'
                                    }`}
                                  >
                                    {p.status}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Manhole Specs if present */}
                  {point.manhole && (
                    <div className="p-3.5 rounded-2xl border border-[#E196A1]/25 bg-[#161015]/85 space-y-2 text-[11px] font-mono">
                      <div className="text-[10px] uppercase tracking-wider text-[#E196A1] flex items-center justify-between">
                        <span>Cutaway Manhole Chamber</span>
                        <span className="text-white/60">Ø{point.manhole.chamberDiameterMm} mm</span>
                      </div>
                      <div className="grid grid-cols-2 gap-y-1 text-[10px]">
                        <span className="text-white/50">Structure</span>
                        <span className="text-right text-white">{point.manhole.label}</span>
                        <span className="text-white/50">Invert Depth</span>
                        <span className="text-right text-[#F2C8CE]">{point.manhole.invertDepthM.toFixed(2)} m BGL</span>
                        <span className="text-white/50">Step Rung Spacing</span>
                        <span className="text-right text-white">{point.manhole.rungSpacingMm} mm</span>
                        <span className="text-white/50">Condition</span>
                        <span className="text-right text-white/85 truncate">{point.manhole.condition}</span>
                      </div>
                    </div>
                  )}

                  {/* Quick Clearance Alert Banner if Violation */}
                  {failedCount > 0 && (
                    <div className="p-3 rounded-2xl border border-rose-500/50 bg-rose-950/30 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-[11px] text-rose-100">
                        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                        <span>{failedCount} critical clearance violation detected at this corridor.</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('geology')}
                        className="px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-400/50 text-[10px] font-mono text-rose-100 shrink-0"
                      >
                        Audit →
                      </button>
                    </div>
                  )}
                </>
              )}

              {activeTab === 'sensors' && (
                <>
                  {/* 1. GPR 400MHz & EM PIPE LOCATOR */}
                  <div className="p-3.5 rounded-2xl border border-white/[0.09] bg-[#141013]/88 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#E196A1] flex items-center gap-1.5">
                        <Radar className="w-3.5 h-3.5" />
                        GPR ({sensorSuite.gpr.frequencyMhz} MHz) &amp; EM {sensorSuite.gpr.emFreqKhz} kHz Locator
                      </span>
                      <span className="text-[9.5px] font-mono text-white/50">{sensorSuite.gatewayId}</span>
                    </div>

                    {/* Live GPR A-Scan Reflection Waveform */}
                    <div className="rounded-xl bg-[#090709] border border-white/[0.07] p-2.5">
                      <div className="flex items-center justify-between text-[9px] font-mono text-white/50 mb-1">
                        <span>GPR A-SCAN REFLECTION AMPLITUDE (0m → {point.bedrockDepthM.toFixed(1)}m)</span>
                        <span className="text-[#F2C8CE]">Apex {sensorSuite.gpr.peakHyperbolaDb} dB</span>
                      </div>
                      <svg viewBox="0 0 280 56" className="w-full h-14 overflow-visible">
                        <line x1="0" y1="28" x2="280" y2="28" stroke="rgba(255,255,255,0.08)" strokeDasharray="3,3" />
                        <path d={gprPath} fill="none" stroke="#E196A1" strokeWidth="1.7" />
                      </svg>
                    </div>

                    <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.06] p-2">
                        <div className="text-white/45 text-[8.5px]">DIELECTRIC εr</div>
                        <div className="text-white font-semibold">{sensorSuite.gpr.dielectricEr}</div>
                        <div className="text-[8.5px] text-white/45">{sensorSuite.gpr.waveVelocityMns} m/ns</div>
                      </div>
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.06] p-2">
                        <div className="text-white/45 text-[8.5px]">ATTENUATION</div>
                        <div className="text-white font-semibold">{sensorSuite.gpr.attenuationDbM} dB/m</div>
                        <div className="text-[8.5px] text-white/45">Depth {sensorSuite.gpr.maxPenetrationM}m</div>
                      </div>
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.06] p-2">
                        <div className="text-white/45 text-[8.5px]">VOID WASHOUT</div>
                        <div className={`font-semibold ${sensorSuite.gpr.voidWashoutPct > 28 ? 'text-amber-300' : 'text-emerald-300'}`}>
                          {sensorSuite.gpr.voidWashoutPct}%
                        </div>
                        <div className="text-[8.5px] text-white/45">EM {sensorSuite.gpr.emSignalDbUv} dBµV</div>
                      </div>
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.06] p-2">
                        <div className="text-white/45 text-[8.5px]">TRACE CURRENT</div>
                        <div className="text-white font-semibold">{sensorSuite.gpr.inducedCurrentMa} mA</div>
                      </div>
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.06] p-2 col-span-2">
                        <div className="text-white/45 text-[8.5px]">RECORDED-VS-BUILT DRIFT ΔX</div>
                        <div className={`font-semibold ${sensorSuite.gpr.lateralDriftM > 0.3 ? 'text-amber-300' : 'text-emerald-300'}`}>
                          {sensorSuite.gpr.lateralDriftM > 0.3 ? `±${sensorSuite.gpr.lateralDriftM} m Offset Detected` : `${sensorSuite.gpr.lateralDriftM} m (Nominal)`}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 2. GEOTECHNICAL, PIEZOMETER, THERMAL & CORROSION */}
                  <div className="p-3.5 rounded-2xl border border-white/[0.09] bg-[#141013]/88 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#E196A1] flex items-center gap-1.5">
                        <Thermometer className="w-3.5 h-3.5" />
                        Geotech, Piezometer &amp; DTS Thermal Matrix
                      </span>
                      <span className="text-[9.5px] font-mono text-sky-300">{sensorSuite.geotech.piezometerStatus}</span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.06] p-2">
                        <div className="text-white/45 text-[8.5px]">TDR MOISTURE</div>
                        <div className="text-sky-300 font-semibold">{sensorSuite.geotech.soilMoisturePct}% VWC</div>
                      </div>
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.06] p-2">
                        <div className="text-white/45 text-[8.5px]">PORE PRESSURE</div>
                        <div className="text-white font-semibold">{sensorSuite.geotech.porePressureKpa} kPa</div>
                      </div>
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.06] p-2">
                        <div className="text-white/45 text-[8.5px]">SOIL RESISTIVITY</div>
                        <div className={`font-semibold ${sensorSuite.geotech.corrosivityClass === 'Severe' ? 'text-rose-300' : 'text-amber-200'}`}>
                          {sensorSuite.geotech.soilResistivityOhmM} Ω·m
                        </div>
                        <div className="text-[8px] text-white/45">{sensorSuite.geotech.corrosivityClass} Corr.</div>
                      </div>
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.06] p-2">
                        <div className="text-white/45 text-[8.5px]">CLAY SWELL</div>
                        <div className="text-white font-semibold">{sensorSuite.geotech.claySwellKpa} kPa</div>
                      </div>
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.06] p-2">
                        <div className="text-white/45 text-[8.5px]">DTS SKIN ΔT</div>
                        <div className="text-white font-semibold">
                          {sensorSuite.geotech.subsurfaceTempC}°C (+{sensorSuite.geotech.thermalDeltaC}°)
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.06] p-2">
                        <div className="text-white/45 text-[8.5px]">AXLE VIBRATION</div>
                        <div className="text-white font-semibold">{sensorSuite.geotech.vibrationRmsMmS} mm/s</div>
                        <div className="text-[8px] text-white/45">{sensorSuite.geotech.surgeEvents24h} surges/24h</div>
                      </div>
                    </div>
                  </div>

                  {/* 3. ACOUSTIC LEAK CORRELATOR & DAS FIBER SENSING */}
                  <div className="p-3.5 rounded-2xl border border-white/[0.09] bg-[#141013]/88 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#E196A1] flex items-center gap-1.5">
                        <Waves className="w-3.5 h-3.5" />
                        Acoustic Hydrophone &amp; DAS Fiber Array
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-semibold border ${
                          sensorSuite.acousticDas.digTamperStatus === 'CLEAR'
                            ? 'border-emerald-400/35 text-emerald-300 bg-emerald-500/10'
                            : 'border-amber-400/45 text-amber-200 bg-amber-500/15'
                        }`}
                      >
                        {sensorSuite.acousticDas.digTamperStatus}
                      </span>
                    </div>

                    {/* 24-Bin FFT Acoustic Spectrum */}
                    <div className="rounded-xl bg-[#090709] border border-white/[0.07] p-2.5">
                      <div className="flex items-center justify-between text-[9px] font-mono text-white/50 mb-1.5">
                        <span>FFT HYDROPHONE SPECTRUM (Peak {sensorSuite.acousticDas.peakFreqHz} Hz)</span>
                        <span className="text-[#F2C8CE]">Coherence r={sensorSuite.acousticDas.correlationCoherence}</span>
                      </div>
                      <div className="flex items-end gap-1 h-11">
                        {sensorSuite.acousticDas.spectrumBins.map((v, i) => (
                          <div
                            key={i}
                            className="flex-1 rounded-t-[2px]"
                            style={{
                              height: `${Math.round(v * 100)}%`,
                              backgroundColor: v > 0.72 ? '#FB7185' : '#E196A1',
                              opacity: 0.45 + v * 0.55,
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.06] p-2">
                        <div className="text-white/45 text-[8.5px]">NOISE FLOOR</div>
                        <div className="text-white font-semibold">{sensorSuite.acousticDas.hydrophoneDb} dB</div>
                      </div>
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.06] p-2">
                        <div className="text-white/45 text-[8.5px]">UT WALL LOSS</div>
                        <div className="text-white font-semibold">{sensorSuite.acousticDas.wallThicknessLossMm} mm</div>
                      </div>
                      <div className="rounded-xl bg-[#0B090B]/80 border border-white/[0.06] p-2">
                        <div className="text-white/45 text-[8.5px]">DAS FIBER STRAIN</div>
                        <div className="text-white font-semibold">{sensorSuite.acousticDas.dasStrainUe} µε</div>
                      </div>
                    </div>
                  </div>

                  {/* 4. NETWORK-SPECIFIC LIVE SENSOR CHANNELS */}
                  <div className="space-y-2.5">
                    <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#E196A1] flex items-center gap-1.5">
                      <Radio className="w-3.5 h-3.5" />
                      Active Conduit Telemetry Nodes ({sensorSuite.channels.length})
                    </div>
                    {sensorSuite.channels.map((ch) => {
                      const cfg = UTILITY_CONFIG[ch.utility];
                      return (
                        <div key={ch.pipeId} className="p-3 rounded-2xl border border-white/[0.09] bg-[#141013]/85 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cfg.hex }} />
                              <div className="min-w-0">
                                <div className="text-[11.5px] font-semibold text-white truncate">
                                  {cfg.label} · {ch.sensorNodeId}
                                </div>
                                <div className="text-[9px] font-mono text-white/45 truncate">
                                  {ch.protocol} · {ch.samplingHz}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold border shrink-0 ${
                                ch.status === 'ALERT'
                                  ? 'border-rose-400/50 bg-rose-950/50 text-rose-200'
                                  : ch.status === 'WATCH'
                                  ? 'border-amber-400/50 bg-amber-950/40 text-amber-200'
                                  : 'border-emerald-400/40 bg-emerald-950/35 text-emerald-200'
                              }`}
                            >
                              {ch.status}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono text-[9.5px]">
                            {ch.metrics.map((m) => (
                              <div key={m.label} className="rounded-lg bg-[#0B090B]/85 border border-white/[0.06] px-2 py-1.5">
                                <div className="text-white/45 text-[8px] uppercase truncate">{m.label}</div>
                                <div
                                  className={`font-semibold truncate ${
                                    m.status === 'crit'
                                      ? 'text-rose-300'
                                      : m.status === 'warn'
                                      ? 'text-amber-300'
                                      : 'text-white'
                                  }`}
                                >
                                  {m.value}
                                </div>
                                {m.unit && <div className="text-[8.5px] text-white/50 truncate">{m.unit}</div>}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {activeTab === 'geology' && (
                <>
                  {/* Geological Profile & Borehole */}
                  <div className="p-3.5 rounded-2xl border border-white/[0.09] bg-[#141013]/88 space-y-3">
                    <div className="font-mono text-[10.5px] uppercase tracking-wider text-[#E196A1] flex items-center gap-1.5">
                      <Droplets className="w-3.5 h-3.5" />
                      Borehole Log &amp; Hydrogeological Profile
                    </div>
                    <div className="space-y-2 text-[11px]">
                      <div>
                        <div className="text-white/45 text-[9.5px] font-mono uppercase">Soil Classification</div>
                        <div className="text-white font-medium">{point.soilType}</div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 font-mono">
                        <div className="rounded-xl bg-[#0B090B]/85 border border-white/[0.06] p-2">
                          <div className="text-white/45 text-[9px] uppercase">Water Table</div>
                          <div className="text-sky-300 font-semibold">{point.groundwaterLevelM.toFixed(2)} m BGL</div>
                        </div>
                        <div className="rounded-xl bg-[#0B090B]/85 border border-white/[0.06] p-2">
                          <div className="text-white/45 text-[9px] uppercase">Bedrock Formation</div>
                          <div className="text-[#F2C8CE] font-semibold">-{point.bedrockDepthM.toFixed(2)} m</div>
                          <div className="text-[8.5px] text-white/45 truncate">{point.corridor?.bedrockName ?? 'Basalt/Sandstone'}</div>
                        </div>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5 text-[9.5px] font-mono">
                        {[
                          { k: 'Asphalt', v: point.strata.asphaltEndM },
                          { k: 'Base', v: point.strata.baseCourseEndM },
                          { k: 'Sub-Base', v: point.strata.subBaseEndM },
                          { k: 'Bedrock', v: point.strata.soilEndM },
                        ].map((s) => (
                          <div key={s.k} className="bg-[#0B090B] border border-white/[0.07] rounded-lg p-1.5 text-center">
                            <div className="text-white/45 text-[8.5px]">{s.k}</div>
                            <div className="text-[#F2C8CE] font-bold">{s.v.toFixed(2)}m</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Clearance Audit */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10.5px] font-mono uppercase tracking-wider text-[#E196A1]">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Proximity &amp; Clearance Audit
                      </span>
                      <span className="text-white/60">
                        {point.clearances.filter((c) => c.passed).length} Pass · {failedCount} Fail
                      </span>
                    </div>

                    {point.clearances.length === 0 ? (
                      <div className="p-3 rounded-2xl border border-white/[0.08] bg-[#141013]/80 text-[10.5px] text-white/70">
                        Single-utility corridor — no cross-utility clash envelopes violated.
                      </div>
                    ) : (
                      point.clearances.map((c) => {
                        const exceedance = c.actualM - c.requiredMinM;
                        return (
                          <div
                            key={c.id}
                            className={`p-3 rounded-2xl border text-[10.5px] ${
                              c.passed
                                ? 'border-emerald-400/30 bg-emerald-950/20'
                                : 'border-rose-500/55 bg-rose-950/35'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2 mb-1.5">
                              <div className="flex items-start gap-2">
                                {c.passed ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                ) : (
                                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 animate-pulse" />
                                )}
                                <div>
                                  <div className="font-semibold text-white">{c.pairLabel}</div>
                                  <div className="text-[10px] text-white/65 mt-0.5">{c.note}</div>
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full font-mono text-[8.5px] font-bold border ${
                                  c.passed
                                    ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/40'
                                    : 'bg-rose-500/25 text-rose-100 border-rose-400/60'
                                }`}
                              >
                                {c.passed ? 'COMPLIANT' : 'VIOLATION'}
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/[0.08] font-mono text-[9.5px] text-white/75">
                              <div>Actual: <strong className="text-white">{c.actualM.toFixed(2)}m</strong></div>
                              <div>Min Req: <strong className="text-white">{c.requiredMinM.toFixed(2)}m</strong></div>
                              <div>
                                {c.passed ? 'Margin:' : 'Deficit:'}{' '}
                                <strong className={c.passed ? 'text-emerald-300' : 'text-rose-300'}>
                                  {c.passed ? `+${exceedance.toFixed(2)}m` : `${exceedance.toFixed(2)}m`}
                                </strong>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Past Faults, Repair Method (Genuine vs Patchwork) & Predictive Risk */}
                  <div className="p-3.5 rounded-2xl border border-white/[0.09] bg-[#141013]/88 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-mono uppercase tracking-wider text-[#E196A1] flex items-center gap-1.5">
                        <Wrench className="w-3.5 h-3.5" />
                        Past Faults, Repair Quality &amp; Risk Predictor
                      </span>
                      <span className={`font-mono text-[10.5px] font-bold ${faultSummary.patchworkCount > 0 ? 'text-amber-300' : 'text-emerald-300'}`}>
                        {faultSummary.recurrenceProbabilityPct}% Recurrence Risk
                      </span>
                    </div>
                    <p className="text-[11px] text-white/70 leading-snug">{faultSummary.predictionHeadline}</p>
                    <div className="space-y-1.5">
                      {faultSummary.events.length === 0 ? (
                        <div className="text-[10.5px] text-white/55 font-mono">No historical faults recorded for this corridor.</div>
                      ) : (
                        faultSummary.events.map((ev) => (
                          <div
                            key={ev.id}
                            className={`p-2.5 rounded-xl border text-[10.5px] space-y-1 ${
                              ev.repairQuality === 'patchwork'
                                ? 'border-amber-500/45 bg-amber-950/20'
                                : 'border-emerald-400/35 bg-emerald-950/15'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-white">{ev.faultType}</span>
                              <span
                                className={`px-2 py-0.5 rounded-full font-mono text-[8.5px] font-bold uppercase ${
                                  ev.repairQuality === 'patchwork'
                                    ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                                    : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                                }`}
                              >
                                {ev.repairQuality === 'patchwork' ? 'PATCHWORK' : 'GENUINE REPAIR'}
                              </span>
                            </div>
                            <div className="text-white/75">Fix Method: {ev.fixMethod}</div>
                            <div className="text-[9.5px] font-mono text-white/45">
                              {ev.date} · {ev.contractor} · Verified by {ev.verifiedBy}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Stress Test Telemetry & Lowest-Effort / Lowest-Cost Municipal Measures */}
                  <div className="p-3.5 rounded-2xl border border-white/[0.09] bg-[#141013]/88 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-mono uppercase tracking-wider text-[#E196A1] flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-[#ECC0C7]" />
                        Stress Test Telemetry &amp; Municipal Prevention
                      </span>
                      {stressDetails && (
                        <span className="font-mono text-[10px] font-bold text-rose-300">
                          {stressDetails.firstFailMultiplier.toFixed(2)}x Fail
                          {stressDetails.rank ? ` · Rank #${stressDetails.rank}` : ''}
                        </span>
                      )}
                    </div>

                    {stressDetails ? (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-1.5 font-mono text-[9.5px]">
                          {stressDetails.allAxisBreakdowns.map((b) => {
                            const isPrimary = b.axis.code === stressDetails.primaryAxis.code;
                            return (
                              <div
                                key={b.axis.code}
                                className={`rounded-xl border p-2 ${
                                  isPrimary
                                    ? 'border-rose-500/55 bg-rose-950/35'
                                    : b.earlyBreach
                                    ? 'border-amber-500/40 bg-amber-950/20'
                                    : 'border-white/[0.08] bg-[#0B090B]'
                                }`}
                              >
                                <div className="flex items-center justify-between font-bold text-white">
                                  <span>{b.axis.code} {b.axis.shortName}</span>
                                  <span className={isPrimary ? 'text-rose-300' : b.earlyBreach ? 'text-amber-300' : 'text-emerald-300'}>
                                    {b.failAt.toFixed(2)}x
                                  </span>
                                </div>
                                <div className="text-[9px] text-white/60 mt-0.5 font-sans leading-snug">{b.note}</div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-2.5 space-y-2">
                          <div className="text-[9.5px] font-mono uppercase tracking-wider text-emerald-300 font-bold flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Lowest-Effort &amp; Lowest-Cost Civic Safeguards
                          </div>
                          {stressDetails.mitigations.map((m, idx) => (
                            <div key={`${m.axisCode}-${idx}`} className="rounded-lg bg-[#0B090B]/90 border border-white/[0.08] p-2 space-y-1 text-[10px]">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-white">
                                  [{m.axisCode}] {m.actionTitle}
                                </span>
                                {m.zeroDigging && (
                                  <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-200 font-mono text-[8px] font-bold">
                                    ZERO DIG
                                  </span>
                                )}
                              </div>
                              <div className="text-white/70 leading-snug">{m.explanation}</div>
                              <div className="flex flex-wrap items-center gap-2 font-mono text-[9px] text-emerald-200">
                                <span className="inline-flex items-center gap-0.5">
                                  <IndianRupee className="w-2.5 h-2.5" /> Est: {m.estimatedCostInr}
                                </span>
                                <span className="text-[#F2C8CE]">Saves: {m.avoidedBurstCostInr}</span>
                                <span className="text-white/60">Effort: {m.crewEffort}</span>
                              </div>
                            </div>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            setStressModalOpen(true);
                          }}
                          className="w-full py-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] hover:border-[#E196A1]/50 text-[10px] font-mono text-[#F2C8CE] transition-colors"
                        >
                          Open Citywide Stress Lab Overview
                        </button>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-[#0B090B] border border-white/[0.08] p-3 space-y-2">
                        <p className="text-[10.5px] text-white/65 leading-snug">
                          Citywide multi-axis stress sweep has not yet been executed on all loaded pipes. Run it to attach full ST-1..ST-6 yield metrics and lowest-cost preventive fixes here.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            runCitywideStressTest();
                          }}
                          className="w-full py-1.5 rounded-full bg-gradient-to-b from-[#ECC0C7] via-[#DF97A2] to-[#CE7A87] text-[#170C10] text-[11px] font-semibold hover:brightness-105 transition-all"
                        >
                          Test on Stress (All Loaded Pipes)
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Field Notes & Inspection Compliance Rule */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10.5px] font-mono uppercase tracking-wider text-[#E196A1]">
                      <span className="flex items-center gap-1.5">
                        <CalendarClock className="w-3.5 h-3.5" />
                        Inspection Accountability ({point.lastInspection} → {point.nextInspectionDue})
                      </span>
                      {isOverdue && (
                        <span className="px-2 py-0.5 rounded-full text-[8.5px] bg-rose-500/25 border border-rose-400/60 text-rose-200 font-bold">
                          OVERDUE · LOGGED
                        </span>
                      )}
                    </div>
                    <div className="p-2.5 rounded-xl border border-rose-500/35 bg-rose-950/25 text-[10.5px] text-rose-200 leading-snug">
                      Missing the next inspection date ({point.nextInspectionDue}) automatically registers an accountability complaint against Ward Officer <strong className="text-white">{officer.name}</strong> ({officer.officerId}).
                    </div>
                    {point.riskNotes.map((note, idx) => {
                      const isCrit = /violation|below|critical|failed/i.test(note);
                      return (
                        <div
                          key={idx}
                          className={`p-2.5 rounded-xl border text-[10.5px] leading-relaxed ${
                            isCrit
                              ? 'border-rose-500/50 bg-rose-950/25 text-rose-100'
                              : 'border-white/[0.08] bg-[#141013]/85 text-white/80'
                          }`}
                        >
                          {note}
                        </div>
                      );
                    })}
                  </div>

                  {/* Engineering Attachments */}
                  <div className="space-y-2">
                    <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#E196A1] flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5" />
                      Engineering Archive ({point.attachments.length})
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {point.attachments.map((doc) => (
                        <button
                          key={doc.id}
                          onClick={() => setPreviewDoc(previewDoc?.id === doc.id ? null : doc)}
                          className={`p-2.5 rounded-xl border text-left transition-all ${
                            previewDoc?.id === doc.id
                              ? 'border-[#E196A1] bg-[#E196A1]/15'
                              : 'border-white/[0.08] bg-[#141013]/80 hover:border-[#E196A1]/45'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            {doc.kind === 'photo' || doc.kind === 'gpr' ? (
                              <ImageIcon className="w-4 h-4 text-[#E196A1]" />
                            ) : (
                              <FileText className="w-4 h-4 text-[#E196A1]" />
                            )}
                            <span className="text-[8.5px] font-mono uppercase text-white/45">{doc.kind}</span>
                          </div>
                          <div className="text-[10px] font-medium text-white truncate">{doc.title}</div>
                          <div className="text-[8.5px] font-mono text-white/45 truncate mt-0.5">{doc.code}</div>
                        </button>
                      ))}
                    </div>
                    {previewDoc && (
                      <div className="p-3 rounded-xl border border-[#E196A1]/45 bg-[#161014] text-[10.5px] font-mono flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[#F2C8CE] font-semibold">{previewDoc.code}</div>
                          <div className="text-white/65 text-[9.5px]">{previewDoc.title} · {previewDoc.date}</div>
                        </div>
                        <button onClick={() => setPreviewDoc(null)} className="text-white/50 hover:text-white">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
