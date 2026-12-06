'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileDown,
  FileText,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import {
  UTILITY_CONFIG,
  type AttachedDocument,
  type InspectionPoint,
  type StreetUtilityType,
} from '@/data/inspectionPoints';
import { CorridorCutaway3D } from '@/components/streetA/CorridorCutaway3D';

interface CrossSectionModalProps {
  point: InspectionPoint | null;
  visibleUtilities: Record<StreetUtilityType, boolean>;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
}

export function CrossSectionModal({
  point,
  visibleUtilities,
  onClose,
  onPrev,
  onNext,
}: CrossSectionModalProps) {
  const [previewDoc, setPreviewDoc] = useState<AttachedDocument | null>(null);
  const [viewMode, setViewMode] = useState<'split' | '3d' | '2d'>('split');

  const visiblePipes = useMemo(() => {
    if (!point) return [];
    return point.pipes.filter((p) => visibleUtilities[p.utility]);
  }, [point, visibleUtilities]);

  if (!point) return null;

  // Compute SVG CAD coordinate mapping (world metres -> SVG viewport)
  const svgW = 680;
  const svgH = 470;
  const padLeft = 66;
  const padRight = 34;
  const padTop = 36; // space above road surface for surface ticks
  const padBottom = 42; // horizontal scale bar below slice

  const maxOverheadM = Math.max(0, ...point.pipes.filter((p) => visibleUtilities[p.utility]).map((p) => p.depthM));
  const maxElevM = maxOverheadM > 0.2 ? Math.max(6.4, maxOverheadM + 1.0) : 0.85;
  const deepestBuriedM = Math.max(
    4.4,
    point.bedrockDepthM + 0.55,
    ...point.pipes.filter((p) => p.depthM < 0).map((p) => Math.abs(p.depthM) + 0.9)
  );
  const minElevM = -deepestBuriedM;
  const halfSpanM = 3.2; // -3.2m to +3.2m cross-street slice width (6.4m total)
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

  const handleExportPdf = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#020612]/65 backdrop-blur-[2px] p-0 md:p-5 transition-opacity duration-300"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Cross section details for ${point.id}`}
    >
      {/* Large holographic overlay (~74% desktop width, collapses to bottom sheet on mobile) */}
      <div
        className="relative w-full md:w-[88vw] lg:w-[78vw] max-w-6xl max-h-[88vh] md:h-[82vh] bg-[#071124]/95 border border-cyan-400/45 rounded-t-xl md:rounded-[4px] shadow-[0_0_40px_rgba(6,182,212,0.18)] flex flex-col overflow-hidden transition-all duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle holographic scanline overlay */}
        <div
          className="pointer-events-none absolute inset-0 z-10 opacity-20"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(56, 189, 248, 0.08) 2px, rgba(56, 189, 248, 0.08) 4px)',
          }}
        />

        {/* Top Header */}
        <div className="relative z-20 px-4 py-2.5 border-b border-cyan-500/30 bg-[#08152C]/90 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-2.5 py-0.5 rounded-[2px] font-mono text-[13px] font-bold bg-cyan-500/15 border border-cyan-400/60 text-cyan-300">
              {point.id}
            </span>
            <div>
              <h2 className="text-[14px] md:text-[15px] font-semibold text-cyan-50 tracking-wide">
                {point.name}
              </h2>
              <div className="text-[11px] font-mono text-cyan-300/80">
                {point.streetName} · Chainage {point.chainage} · {point.coordinates} ·{' '}
                <span className="uppercase">{point.kind}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onPrev && (
              <button
                onClick={onPrev}
                title="Previous Point (Left Arrow)"
                className="px-2.5 py-1 text-[12px] font-mono rounded-[2px] border border-cyan-500/35 bg-[#0A1B38] hover:bg-cyan-950/60 text-cyan-200 flex items-center gap-1 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Previous Point</span>
              </button>
            )}
            {onNext && (
              <button
                onClick={onNext}
                title="Next Point (Right Arrow)"
                className="px-2.5 py-1 text-[12px] font-mono rounded-[2px] border border-cyan-500/35 bg-[#0A1B38] hover:bg-cyan-950/60 text-cyan-200 flex items-center gap-1 transition-colors"
              >
                <span className="hidden sm:inline">Next Point</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={handleExportPdf}
              className="px-2.5 py-1 text-[12px] font-mono rounded-[2px] border border-cyan-400/50 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-100 flex items-center gap-1 transition-colors no-print"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export PDF</span>
            </button>
            <button
              onClick={onClose}
              aria-label="Close panel"
              className="px-2 py-1 text-[12px] font-mono rounded-[2px] border border-cyan-500/35 bg-[#0A1B38] hover:border-red-400/60 hover:text-red-200 text-cyan-200 flex items-center gap-1 transition-colors no-print"
            >
              <X className="w-4 h-4" />
              <span className="hidden lg:inline">Close</span>
            </button>
          </div>
        </div>

        {/* Main Body: Left SVG Cross-Section + Right Engineering Details Sidebar */}
        <div className="relative z-20 flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
          {/* LEFT: Interactive 3D Cutaway + Vertical Soil Strata 2D Slice */}
          <div className="lg:col-span-7 p-3 border-b lg:border-b-0 lg:border-r border-cyan-500/25 bg-[#050D1E] flex flex-col gap-2 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-cyan-300/80 px-1">
              <span>
                {point.streetName} · {maxOverheadM > 0.2 ? `+${maxElevM.toFixed(1)} m OH to ` : ''}-{deepestBuriedM.toFixed(1)} m BGL
              </span>
              <div className="flex items-center gap-1 bg-[#08152C] border border-cyan-500/30 p-0.5 rounded-[2px]">
                {(['split', '3d', '2d'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setViewMode(m)}
                    className={`px-2 py-0.5 text-[10px] uppercase rounded-[2px] transition-colors ${
                      viewMode === m ? 'bg-cyan-500/30 text-cyan-100' : 'text-slate-400 hover:text-cyan-200'
                    }`}
                  >
                    {m === 'split' ? '3D + 2D Split' : m === '3d' ? '3D Cutaway' : '2D Slice'}
                  </button>
                ))}
              </div>
            </div>

            <div className={`flex-1 min-h-[300px] grid gap-2 ${viewMode === 'split' ? 'grid-rows-2' : 'grid-rows-1'}`}>
              {viewMode !== '2d' && (
                <div className="min-h-[180px] h-full">
                  <CorridorCutaway3D point={point} visibleUtilities={visibleUtilities} />
                </div>
              )}

              {viewMode !== '3d' && (
                <div className="flex items-center justify-center min-h-[190px] border border-cyan-500/20 rounded-[2px] bg-[#040B1A] overflow-hidden">
                  <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    className="w-full h-full max-h-[520px] select-none"
                    role="img"
                    aria-label={`Cross section SVG at ${point.id}`}
                  >
                <defs>
                  <pattern id="hatchBase" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(148,163,184,0.18)" strokeWidth="1.5" />
                  </pattern>
                  <pattern id="hatchBedrock" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
                    <line x1="0" y1="0" x2="0" y2="12" stroke="rgba(56,189,248,0.22)" strokeWidth="1.5" />
                    <line x1="0" y1="6" x2="12" y2="6" stroke="rgba(56,189,248,0.10)" strokeWidth="1" />
                  </pattern>
                </defs>

                {/* --- OVERHEAD SKY ZONE & POLE CLEARANCE (when overhead Power / Telecom exist) --- */}
                {maxOverheadM > 0.2 && (
                  <g>
                    <rect
                      x={padLeft}
                      y={padTop}
                      width={drawW}
                      height={yToPx(0) - padTop}
                      fill="#030917"
                    />
                    <text
                      x={padLeft + drawW - 6}
                      y={padTop + 14}
                      textAnchor="end"
                      fill="#38BDF8"
                      fillOpacity="0.65"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      OVERHEAD SPACE (+Z)
                    </text>
                    {/* Steel utility pole along curb edge supporting aerial crossarms */}
                    {(() => {
                      const ohPipes = visiblePipes.filter((p) => p.depthM > 0);
                      const poleX = xToPx(-2.65);
                      const poleTopY = yToPx(maxOverheadM + 0.45);
                      return (
                        <g>
                          <line
                            x1={poleX}
                            y1={yToPx(0)}
                            x2={poleX}
                            y2={poleTopY}
                            stroke="#94A3B8"
                            strokeWidth="4"
                          />
                          {ohPipes.map((op) => (
                            <line
                              key={`arm-${op.id}`}
                              x1={poleX}
                              y1={yToPx(op.depthM)}
                              x2={xToPx(op.lateralOffsetM)}
                              y2={yToPx(op.depthM)}
                              stroke="#64748B"
                              strokeOpacity="0.65"
                              strokeWidth="1.2"
                              strokeDasharray="3,2"
                            />
                          ))}
                        </g>
                      );
                    })()}
                  </g>
                )}

                {/* --- GEOLOGICAL STRATA BANDS --- */}
                {/* 1. Asphalt */}
                <rect
                  x={padLeft}
                  y={yToPx(0)}
                  width={drawW}
                  height={yToPx(-point.strata.asphaltEndM) - yToPx(0)}
                  fill="#1E293B"
                  stroke="rgba(103,232,249,0.45)"
                  strokeWidth="0.7"
                />
                {/* 2. Base Course */}
                <rect
                  x={padLeft}
                  y={yToPx(-point.strata.asphaltEndM)}
                  width={drawW}
                  height={yToPx(-point.strata.baseCourseEndM) - yToPx(-point.strata.asphaltEndM)}
                  fill="#17253D"
                />
                <rect
                  x={padLeft}
                  y={yToPx(-point.strata.asphaltEndM)}
                  width={drawW}
                  height={yToPx(-point.strata.baseCourseEndM) - yToPx(-point.strata.asphaltEndM)}
                  fill="url(#hatchBase)"
                />
                {/* 3. Sub-base */}
                <rect
                  x={padLeft}
                  y={yToPx(-point.strata.baseCourseEndM)}
                  width={drawW}
                  height={yToPx(-point.strata.subBaseEndM) - yToPx(-point.strata.baseCourseEndM)}
                  fill="#111E35"
                />
                {/* 4. Native Soil / Fill */}
                <rect
                  x={padLeft}
                  y={yToPx(-point.strata.subBaseEndM)}
                  width={drawW}
                  height={yToPx(-point.strata.soilEndM) - yToPx(-point.strata.subBaseEndM)}
                  fill="#0B1629"
                />
                {/* 5. Bedrock */}
                <rect
                  x={padLeft}
                  y={yToPx(-point.bedrockDepthM)}
                  width={drawW}
                  height={yToPx(minElevM) - yToPx(-point.bedrockDepthM)}
                  fill="url(#hatchBedrock)"
                />
                <line
                  x1={padLeft}
                  y1={yToPx(-point.bedrockDepthM)}
                  x2={padLeft + drawW}
                  y2={yToPx(-point.bedrockDepthM)}
                  stroke="rgba(56,189,248,0.4)"
                  strokeDasharray="4,3"
                />

                {/* Stratum labels along right inner edge */}
                <text x={padLeft + drawW - 6} y={yToPx(-0.11)} textAnchor="end" fill="#CBD5E1" fontSize="8.5" fontFamily="monospace">
                  ASPHALT (0–{point.strata.asphaltEndM}m)
                </text>
                {maxOverheadM <= 0.2 && (
                  <>
                    <text
                      x={padLeft + drawW - 6}
                      y={yToPx(-(point.strata.asphaltEndM + point.strata.baseCourseEndM) / 2) + 3}
                      textAnchor="end"
                      fill="#94A3B8"
                      fontSize="8.5"
                      fontFamily="monospace"
                    >
                      BASE COURSE
                    </text>
                    <text
                      x={padLeft + drawW - 6}
                      y={yToPx(-(point.strata.baseCourseEndM + point.strata.subBaseEndM) / 2) + 3}
                      textAnchor="end"
                      fill="#94A3B8"
                      fontSize="8.5"
                      fontFamily="monospace"
                    >
                      SUB-BASE
                    </text>
                  </>
                )}
                <text
                  x={padLeft + drawW - 6}
                  y={yToPx(-point.strata.subBaseEndM - 0.35)}
                  textAnchor="end"
                  fill="#64748B"
                  fontSize="8.5"
                  fontFamily="monospace"
                >
                  SOIL: {point.soilType.split('(')[0].trim().toUpperCase()}
                </text>
                <text
                  x={padLeft + drawW - 6}
                  y={yToPx(-point.bedrockDepthM - 0.25)}
                  textAnchor="end"
                  fill="#38BDF8"
                  fontSize="8.5"
                  fontFamily="monospace"
                >
                  BEDROCK (-{point.bedrockDepthM.toFixed(1)}m)
                </text>

                {/* Road Surface Centerline & Grade Line */}
                <line x1={padLeft} y1={yToPx(0)} x2={padLeft + drawW} y2={yToPx(0)} stroke="#67E8F9" strokeWidth="1.8" />
                <text x={padLeft + 6} y={yToPx(0) - 6} fill="#67E8F9" fontSize="9.5" fontFamily="monospace">
                  ROAD SURFACE 0.00 m
                </text>

                {/* Groundwater Level Table Line */}
                <line
                  x1={padLeft}
                  y1={yToPx(-point.groundwaterLevelM)}
                  x2={padLeft + drawW}
                  y2={yToPx(-point.groundwaterLevelM)}
                  stroke="#38BDF8"
                  strokeWidth="1.2"
                  strokeDasharray="6,4"
                />
                <text
                  x={padLeft + 8}
                  y={yToPx(-point.groundwaterLevelM) - 5}
                  fill="#38BDF8"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  ▼ GROUNDWATER LEVEL (-{point.groundwaterLevelM.toFixed(1)} m)
                </text>

                {/* --- MANHOLE VERTICAL SHAFT SECTION (for manhole points P-02, P-06) --- */}
                {point.manhole && (
                  <g>
                    {(() => {
                      const chamberHalfPx = (point.manhole.chamberDiameterMm / 2000) * pxPerMeterX;
                      const cx = xToPx(0);
                      const topY = yToPx(0);
                      const botY = yToPx(-point.manhole.invertDepthM);
                      const rungs: number[] = [];
                      for (let yd = 0.45; yd < point.manhole.invertDepthM - 0.25; yd += point.manhole.rungSpacingMm / 1000) {
                        rungs.push(yd);
                      }
                      return (
                        <>
                          {/* Chamber walls & interior dark void */}
                          <rect
                            x={cx - chamberHalfPx}
                            y={topY}
                            width={chamberHalfPx * 2}
                            height={botY - topY}
                            fill="rgba(15, 23, 42, 0.72)"
                            stroke="#67E8F9"
                            strokeWidth="1.6"
                          />
                          {/* Heavy Cast-Iron Manhole Cover Collar */}
                          <rect
                            x={cx - chamberHalfPx * 0.68}
                            y={topY - 6}
                            width={chamberHalfPx * 1.36}
                            height={8}
                            fill="#334155"
                            stroke="#BAE6FD"
                            strokeWidth="1.4"
                          />
                          {/* Iron Ladder Rungs */}
                          {rungs.map((ry) => (
                            <line
                              key={ry}
                              x1={cx - chamberHalfPx * 0.45}
                              y1={yToPx(-ry)}
                              x2={cx - chamberHalfPx * 0.12}
                              y2={yToPx(-ry)}
                              stroke="#67E8F9"
                              strokeWidth="2"
                            />
                          ))}
                          <text
                            x={cx}
                            y={topY - 12}
                            textAnchor="middle"
                            fill="#BAE6FD"
                            fontSize="9.5"
                            fontFamily="monospace"
                          >
                            {point.manhole.label} (Ø{point.manhole.chamberDiameterMm}mm)
                          </text>
                        </>
                      );
                    })()}
                  </g>
                )}

                {/* --- UTILITY PIPES & OVERHEAD CONDUCTORS (ONLY those present at this point & enabled) --- */}
                {visiblePipes.map((pipe, idx) => {
                  const isOh = pipe.depthM >= 0;
                  const cx = xToPx(pipe.lateralOffsetM);
                  const cy = yToPx(pipe.depthM);
                  const rPx = isOh
                    ? Math.max(5.5, (pipe.diameterMm / 2000) * avgScale * 1.6)
                    : Math.max(9, (pipe.diameterMm / 2000) * avgScale);
                  const col = UTILITY_CONFIG[pipe.utility].hex;
                  const clearanceM = Math.max(0, Math.abs(pipe.depthM) - pipe.diameterMm / 2000);
                  const isAbandoned = pipe.status === 'abandoned';
                  const isPlanned = pipe.status === 'planned';
                  const zTag = `${pipe.depthM >= 0 ? '+' : ''}${pipe.depthM.toFixed(2)}m`;
                  const labelText = `${pipe.id} · Ø${pipe.diameterMm}mm @ ${zTag}`;
                  const labelW = labelText.length * 5.6 + 8;
                  const labelAbove = isOh ? idx % 2 === 0 : idx === 0 && point.clearances.length > 0 && visiblePipes.length > 1;
                  const labelY = labelAbove ? cy - rPx - 8 : cy + rPx + 14;

                  return (
                    <g key={pipe.id}>
                      {/* Vertical cover-depth or overhead ground clearance dimension line to road deck (0.0m) */}
                      <line
                        x1={cx}
                        y1={yToPx(0)}
                        x2={cx}
                        y2={isOh ? cy + rPx : cy - rPx}
                        stroke={col}
                        strokeOpacity="0.48"
                        strokeWidth="1"
                        strokeDasharray="3,3"
                      />
                      <text
                        x={cx + (idx % 2 === 0 ? -6 : 6)}
                        y={isOh ? yToPx(pipe.depthM * 0.42) : yToPx(-0.82)}
                        textAnchor={idx % 2 === 0 ? 'end' : 'start'}
                        fill={col}
                        fontSize="8.5"
                        fontFamily="monospace"
                      >
                        {isOh ? `OH +${clearanceM.toFixed(2)}m` : `Cov ${clearanceM.toFixed(2)}m`}
                      </text>

                      {/* Outer glow halo */}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={rPx + 4}
                        fill={col}
                        fillOpacity={isAbandoned ? 0.05 : 0.16}
                      />

                      {/* Pipe body & wireframe wall */}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={rPx}
                        fill="#050D1E"
                        stroke={col}
                        strokeWidth={isAbandoned ? 1.5 : 2.5}
                        strokeDasharray={isPlanned ? '4,3' : isAbandoned ? '2,2' : undefined}
                      />
                      {/* Inner hollow bore highlight */}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={Math.max(3, rPx * 0.56)}
                        fill={col}
                        fillOpacity={isAbandoned ? 0.14 : 0.35}
                      />

                      {/* Callout pill for diameter & centerline depth */}
                      <rect
                        x={cx - labelW / 2}
                        y={labelY - 9}
                        width={labelW}
                        height={13}
                        rx={2}
                        fill="#050D1E"
                        fillOpacity="0.88"
                      />
                      <text
                        x={cx}
                        y={labelY}
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="9.2"
                        fontWeight="600"
                        fontFamily="monospace"
                      >
                        {labelText}
                      </text>
                    </g>
                  );
                })}

                {/* --- SPACING & CLEARANCE DIMENSION LINES BETWEEN UTILITIES --- */}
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
                  const lineCol = clr.passed ? '#22C55E' : '#EF4444';

                  return (
                    <g key={clr.id}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={lineCol}
                        strokeWidth={clr.passed ? 1.5 : 2.4}
                        strokeDasharray={clr.passed ? '4,3' : undefined}
                      />
                      <line x1={mx} y1={my} x2={badgeX + (clr.passed ? 0 : 88)} y2={badgeY + 7} stroke={lineCol} strokeWidth="0.9" />
                      <rect
                        x={badgeX}
                        y={badgeY}
                        width={88}
                        height={15}
                        rx={2}
                        fill="#050D1E"
                        stroke={lineCol}
                        strokeWidth="1"
                      />
                      <text
                        x={badgeX + 44}
                        y={badgeY + 10}
                        textAnchor="middle"
                        fill={lineCol}
                        fontSize="8.8"
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        {clr.actualM.toFixed(2)}m {!clr.passed ? '(<' + clr.requiredMinM + 'm!)' : 'OK'}
                      </text>
                    </g>
                  );
                })}

                {/* --- LEFT ELEVATION / DEPTH RULER (maxElevM down to minElevM) --- */}
                <line x1={padLeft - 14} y1={yToPx(maxElevM)} x2={padLeft - 14} y2={yToPx(minElevM)} stroke="#38BDF8" strokeWidth="1" />
                {rulerTicks.map((zVal) => (
                  <g key={zVal}>
                    <line
                      x1={padLeft - 20}
                      y1={yToPx(zVal)}
                      x2={padLeft - 14}
                      y2={yToPx(zVal)}
                      stroke="#38BDF8"
                      strokeWidth={zVal === 0 ? 1.8 : 1.0}
                    />
                    {zVal % tickStep === 0 && (
                      <text
                        x={padLeft - 24}
                        y={yToPx(zVal) + 3}
                        textAnchor="end"
                        fill={zVal > 0 ? '#67E8F9' : '#7DD3FC'}
                        fontSize="9.5"
                        fontFamily="monospace"
                      >
                        {zVal > 0 ? `+${zVal.toFixed(1)}` : zVal.toFixed(1)}m
                      </text>
                    )}
                  </g>
                ))}

                {/* --- BOTTOM HORIZONTAL SCALE BAR --- */}
                <g transform={`translate(${padLeft}, ${svgH - 18})`}>
                  <line x1={0} y1={0} x2={pxPerMeterX * 2} y2={0} stroke="#67E8F9" strokeWidth="1.8" />
                  <line x1={0} y1={-5} x2={0} y2={4} stroke="#67E8F9" strokeWidth="1.5" />
                  <line x1={pxPerMeterX} y1={-4} x2={pxPerMeterX} y2={3} stroke="#67E8F9" strokeWidth="1.2" />
                  <line x1={pxPerMeterX * 2} y1={-5} x2={pxPerMeterX * 2} y2={4} stroke="#67E8F9" strokeWidth="1.5" />
                  <text x={0} y={13} fill="#94A3B8" fontSize="9" fontFamily="monospace">0m</text>
                  <text x={pxPerMeterX} y={13} textAnchor="middle" fill="#94A3B8" fontSize="9" fontFamily="monospace">1.0m</text>
                  <text x={pxPerMeterX * 2} y={13} textAnchor="middle" fill="#94A3B8" fontSize="9" fontFamily="monospace">2.0m HORIZONTAL SCALE</text>
                </g>
              </svg>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Detailed Technical Sidebar */}
          <div className="lg:col-span-5 p-3.5 space-y-3.5 overflow-y-auto custom-scrollbar bg-[#071124]">
            {/* Point Classification & Inspection Status */}
            <div className="p-2.5 rounded-[3px] border border-cyan-500/30 bg-gradient-to-br from-[#0A1833]/90 to-[#071124]/95 text-[11px]">
              <div className="flex items-center justify-between mb-2">
                <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300/80">Point Classification</div>
                <span className={`px-2 py-0.5 rounded-[2px] text-[9px] font-bold uppercase border ${
                  point.kind === 'manhole' ? 'border-purple-500/50 text-purple-200 bg-purple-950/40' :
                  point.kind === 'crossing' ? 'border-red-500/50 text-red-200 bg-red-950/40' :
                  point.kind === 'junction' ? 'border-blue-500/50 text-blue-200 bg-blue-950/40' :
                  point.kind === 'valve' ? 'border-emerald-500/50 text-emerald-200 bg-emerald-950/40' :
                  'border-amber-500/50 text-amber-200 bg-amber-950/40'
                }`}>
                  {point.kind}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
                <div>
                  <span className="text-cyan-400/70">Primary Utility:</span>
                  <div className="mt-0.5 flex items-center gap-1">
                    <span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: UTILITY_CONFIG[point.primaryUtility].hex }} />
                    <span className="text-cyan-50 font-semibold">{UTILITY_CONFIG[point.primaryUtility].label}</span>
                  </div>
                </div>
                <div>
                  <span className="text-cyan-400/70">Utilities Present:</span>
                  <div className="text-cyan-200 font-semibold mt-0.5">{point.utilitiesPresent.length} Networks</div>
                </div>
              </div>
            </div>

            {/* Soil, Groundwater & Geological Strata */}
            <div className="p-2.5 rounded-[3px] border border-cyan-500/25 bg-[#0A1833]/75 text-[11px]">
              <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300/80 mb-2">Geological Profile</div>
              <div className="space-y-2">
                <div>
                  <div className="text-cyan-400/75 text-[10px] uppercase mb-0.5">Soil Classification</div>
                  <div className="text-cyan-50 font-medium text-[10px] leading-tight">{point.soilType}</div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="text-cyan-400/75 text-[9px] uppercase">Groundwater</div>
                    <div className="text-cyan-200 font-semibold">{point.groundwaterLevelM.toFixed(2)} m BGL</div>
                  </div>
                  <div>
                    <div className="text-cyan-400/75 text-[9px] uppercase">Bedrock</div>
                    <div className="text-slate-200 font-semibold">{point.bedrockDepthM.toFixed(2)} m BGL</div>
                  </div>
                </div>
                <div className="pt-1.5 border-t border-cyan-500/15">
                  <div className="text-cyan-400/75 text-[9px] uppercase mb-1">Pavement Strata (m BGL)</div>
                  <div className="grid grid-cols-4 gap-1 text-[9px] font-mono">
                    <div className="bg-[#050D1E] border border-cyan-500/20 rounded-[2px] p-1 text-center">
                      <div className="text-slate-400">Asph</div>
                      <div className="text-cyan-100 font-bold">{point.strata.asphaltEndM.toFixed(2)}</div>
                    </div>
                    <div className="bg-[#050D1E] border border-cyan-500/20 rounded-[2px] p-1 text-center">
                      <div className="text-slate-400">Base</div>
                      <div className="text-cyan-100 font-bold">{point.strata.baseCourseEndM.toFixed(2)}</div>
                    </div>
                    <div className="bg-[#050D1E] border border-cyan-500/20 rounded-[2px] p-1 text-center">
                      <div className="text-slate-400">Sub</div>
                      <div className="text-cyan-100 font-bold">{point.strata.subBaseEndM.toFixed(2)}</div>
                    </div>
                    <div className="bg-[#050D1E] border border-cyan-500/20 rounded-[2px] p-1 text-center">
                      <div className="text-slate-400">Soil</div>
                      <div className="text-cyan-100 font-bold">{point.strata.soilEndM.toFixed(2)}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Inspection Schedule */}
            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-[3px] border border-amber-500/30 bg-amber-950/15 text-[11px] font-mono">
              <div>
                <div className="text-amber-400/75 text-[10px] uppercase">Last Inspection</div>
                <div className="text-slate-200 font-semibold">{point.lastInspection}</div>
              </div>
              <div>
                <div className="text-amber-400/75 text-[10px] uppercase">Next Inspection Due</div>
                <div className="text-amber-300 font-bold">{point.nextInspectionDue}</div>
              </div>
            </div>

            {/* Manhole Technical Specification (if applicable) */}
            {point.manhole && (
              <div className="p-2.5 rounded-[3px] border border-purple-500/30 bg-purple-950/20 text-[11px]">
                <div className="font-mono text-[10px] uppercase tracking-wider text-purple-300/90 mb-2 flex items-center gap-1.5">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-purple-400"></span>
                  Manhole Chamber Specifications
                </div>
                <div className="space-y-1.5 text-[10px] font-mono">
                  <div className="flex justify-between">
                    <span className="text-purple-300/70">Chamber Type:</span>
                    <span className="text-purple-100 font-semibold">{point.manhole.label}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-purple-300/70">Internal Diameter:</span>
                    <span className="text-purple-100 font-semibold">{point.manhole.chamberDiameterMm} mm</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-purple-300/70">Cover Elevation:</span>
                    <span className="text-purple-100 font-semibold">{point.manhole.coverElevationM.toFixed(2)} m</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-purple-300/70">Invert Depth:</span>
                    <span className="text-purple-100 font-semibold">{point.manhole.invertDepthM.toFixed(2)} m BGL</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-purple-300/70">Rung Spacing:</span>
                    <span className="text-purple-100 font-semibold">{point.manhole.rungSpacingMm} mm</span>
                  </div>
                  <div className="pt-1.5 border-t border-purple-500/20">
                    <span className="text-purple-300/70">Condition Assessment:</span>
                    <div className="text-purple-100 mt-0.5 leading-tight">{point.manhole.condition}</div>
                  </div>
                </div>
              </div>
            )}

            {/* Utility Attributes Table (One row per utility at this point) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
                  Asset Inventory · {point.id}
                </div>
                <div className="text-[10px] font-mono text-cyan-400/70">
                  {visiblePipes.length}/{point.pipes.length} visible
                </div>
              </div>
              <div className="overflow-x-auto border border-cyan-500/25 rounded-[3px] bg-[#040B1A]/60">
                <table className="w-full text-left border-collapse text-[10px]">
                  <thead className="bg-[#0B1B3A] font-mono text-[9px] text-cyan-300/80 uppercase sticky top-0">
                    <tr>
                      <th className="p-1.5 border-b border-cyan-500/20">Asset ID · Type</th>
                      <th className="p-1.5 border-b border-cyan-500/20">Material · Spec</th>
                      <th className="p-1.5 border-b border-cyan-500/20">Ø · Position</th>
                      <th className="p-1.5 border-b border-cyan-500/20">Install · Owner</th>
                      <th className="p-1.5 border-b border-cyan-500/20">Rating · Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cyan-500/10">
                    {point.pipes.map((p, idx) => {
                      const cfg = UTILITY_CONFIG[p.utility];
                      const hidden = !visibleUtilities[p.utility];
                      const age = 2026 - p.installYear;
                      const coverM = p.depthM < 0 ? Math.abs(p.depthM) - (p.diameterMm / 2000) : 0;
                      const clearanceM = p.depthM >= 0 ? p.depthM - (p.diameterMm / 2000) : 0;
                      
                      return (
                        <tr key={p.id} className={hidden ? 'opacity-30 bg-[#050C1B]' : 'hover:bg-[#0B1B3A]/60 transition-colors'}>
                          <td className="p-1.5 font-medium">
                            <div className="flex items-center gap-1.5">
                              <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cfg.hex, boxShadow: `0 0 6px ${cfg.hex}` }} />
                              <div>
                                <div className="text-cyan-50 font-semibold leading-tight">{cfg.label}</div>
                                <div className="text-[9px] font-mono text-slate-400">{p.id}</div>
                              </div>
                            </div>
                          </td>
                          <td className="p-1.5">
                            <div className="text-slate-200 font-medium">{p.material}</div>
                            <div className="text-[9px] text-slate-400">{p.label}</div>
                          </td>
                          <td className="p-1.5 font-mono">
                            <div className="text-cyan-100 font-bold">Ø{p.diameterMm}mm</div>
                            <div className="text-[9px] leading-tight">
                              <div className={p.depthM >= 0 ? 'text-sky-300' : 'text-blue-300'}>
                                {p.depthM >= 0 ? `+${p.depthM.toFixed(2)}m OH` : `${p.depthM.toFixed(2)}m BGL`}
                              </div>
                              <div className="text-slate-400">
                                X: {p.lateralOffsetM >= 0 ? '+' : ''}{p.lateralOffsetM.toFixed(2)}m
                              </div>
                              {p.depthM < 0 && (
                                <div className="text-cyan-300">Cov: {coverM.toFixed(2)}m</div>
                              )}
                              {p.depthM >= 0 && (
                                <div className="text-amber-300">Clr: {clearanceM.toFixed(2)}m</div>
                              )}
                            </div>
                          </td>
                          <td className="p-1.5">
                            <div className="text-slate-300 font-mono font-semibold">{p.installYear}</div>
                            <div className="text-[9px] text-slate-400">{age} years old</div>
                            <div className="text-[9px] text-slate-500 truncate max-w-[100px]">{p.owner}</div>
                          </td>
                          <td className="p-1.5">
                            <div className="font-mono text-cyan-200 text-[9px] font-semibold mb-0.5">{p.rating}</div>
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded-[2px] text-[8px] font-mono uppercase font-bold border ${
                                p.status === 'active'
                                  ? 'border-emerald-500/50 text-emerald-200 bg-emerald-500/15'
                                  : p.status === 'planned'
                                  ? 'border-cyan-400/50 text-cyan-200 bg-cyan-500/15'
                                  : 'border-amber-500/50 text-amber-200 bg-amber-500/15'
                              }`}
                            >
                              {p.status}
                            </span>
                            {p.note && (
                              <div className="text-[8px] text-slate-400 mt-0.5 italic">{p.note}</div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Clearance Checks (Pass / Violation Badges) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
                  Proximity & Clearance Analysis
                </div>
                {point.clearances.length > 0 && (
                  <div className="flex items-center gap-1 text-[9px] font-mono">
                    <span className="text-emerald-400">
                      {point.clearances.filter(c => c.passed).length} Pass
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className="text-red-400">
                      {point.clearances.filter(c => !c.passed).length} Fail
                    </span>
                  </div>
                )}
              </div>
              {point.clearances.length === 0 ? (
                <div className="p-2.5 rounded-[3px] border border-cyan-500/20 bg-[#0A1833]/60 text-[10px] text-slate-300">
                  <div className="font-mono text-cyan-400/80 mb-1">✓ Single-Utility Corridor</div>
                  <div className="text-[9px] leading-relaxed">
                    No adjacent utility proximity crossings recorded at this inspection point. Standard minimum separation distances do not apply.
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {point.clearances.map((c, idx) => {
                    const cfgA = UTILITY_CONFIG[c.utilityA];
                    const cfgB = UTILITY_CONFIG[c.utilityB];
                    const exceedance = c.actualM - c.requiredMinM;
                    const margin = ((exceedance / c.requiredMinM) * 100).toFixed(0);
                    
                    return (
                      <div
                        key={c.id}
                        className={`p-2 rounded-[3px] border text-[10px] ${
                          c.passed
                            ? 'border-emerald-500/40 bg-emerald-950/25'
                            : 'border-red-500/70 bg-red-950/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <div className="flex items-start gap-2">
                            {c.passed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            ) : (
                              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 animate-pulse" />
                            )}
                            <div>
                              <div className="font-semibold text-cyan-50 leading-tight mb-0.5">{c.pairLabel}</div>
                              <div className="text-[9px] text-slate-300 leading-tight">{c.note}</div>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-[2px] font-mono text-[9px] font-bold shrink-0 border ${
                              c.passed ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50' : 'bg-red-500/30 text-red-100 border-red-400/70'
                            }`}
                          >
                            {c.passed ? 'COMPLIANT' : 'VIOLATION'}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 mt-2 pt-1.5 border-t border-current/15 font-mono text-[9px]">
                          <div className={c.passed ? 'text-emerald-300/80' : 'text-red-300/80'}>
                            <div className="text-[8px] opacity-70">Actual</div>
                            <div className="font-bold">{c.actualM.toFixed(3)} m</div>
                          </div>
                          <div className={c.passed ? 'text-emerald-300/80' : 'text-red-300/80'}>
                            <div className="text-[8px] opacity-70">Required Min</div>
                            <div className="font-bold">{c.requiredMinM.toFixed(3)} m</div>
                          </div>
                          <div className={c.passed ? 'text-emerald-300/80' : 'text-red-300/80'}>
                            <div className="text-[8px] opacity-70">{c.passed ? 'Margin' : 'Deficit'}</div>
                            <div className="font-bold">
                              {c.passed ? `+${Math.abs(exceedance).toFixed(3)} m` : `${exceedance.toFixed(3)} m`}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Engineering Risk Notes */}
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
                  Field Observations & Risk Assessment
                </div>
                <span className="px-1.5 py-0.5 rounded-[2px] text-[8px] font-mono font-bold bg-slate-700 text-slate-200 border border-slate-600">
                  {point.riskNotes.length} NOTES
                </span>
              </div>
              <ul className="space-y-1.5">
                {point.riskNotes.map((note, idx) => {
                  const isCritical = /violation|below|critical|failed|unsafe/i.test(note);
                  const isWarning = /monitor|inspect|minor|check|review/i.test(note) && !isCritical;
                  const isInfo = !isCritical && !isWarning;
                  
                  return (
                    <li
                      key={idx}
                      className={`px-2.5 py-2 rounded-[3px] border text-[10px] leading-relaxed ${
                        isCritical
                          ? 'border-red-500/60 bg-red-950/30 text-red-100'
                          : isWarning
                          ? 'border-amber-500/50 bg-amber-950/25 text-amber-100'
                          : 'border-cyan-500/25 bg-[#0A1833]/70 text-slate-200'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <span className={`inline-block shrink-0 mt-0.5 w-1.5 h-1.5 rounded-full ${
                          isCritical ? 'bg-red-400 animate-pulse' : isWarning ? 'bg-amber-400' : 'bg-cyan-400'
                        }`}></span>
                        <div>
                          <div className="font-medium mb-0.5">
                            {isCritical && <span className="text-red-300 font-bold uppercase text-[8px] mr-1.5">[CRITICAL]</span>}
                            {isWarning && <span className="text-amber-300 font-bold uppercase text-[8px] mr-1.5">[CAUTION]</span>}
                            {note}
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Attached Documents & Photos (Placeholder Thumbnails) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
                  Engineering Documentation
                </div>
                <div className="text-[9px] font-mono text-cyan-400/70">
                  {point.attachments.length} files
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {point.attachments.map((doc) => {
                  const iconColor = doc.kind === 'photo' ? 'text-blue-400' : 
                                   doc.kind === 'gpr' ? 'text-purple-400' : 
                                   doc.kind === 'cad' ? 'text-green-400' : 'text-amber-400';
                  const bgColor = doc.kind === 'photo' ? 'bg-blue-950/30 border-blue-500/30' : 
                                 doc.kind === 'gpr' ? 'bg-purple-950/30 border-purple-500/30' : 
                                 doc.kind === 'cad' ? 'bg-green-950/30 border-green-500/30' : 'bg-amber-950/30 border-amber-500/30';
                  
                  return (
                    <button
                      key={doc.id}
                      onClick={() => setPreviewDoc(previewDoc?.id === doc.id ? null : doc)}
                      className={`p-2 rounded-[3px] border hover:border-cyan-400 text-left transition-all ${
                        previewDoc?.id === doc.id ? 'border-cyan-400 bg-cyan-950/30' : `${bgColor} hover:scale-105`
                      }`}
                    >
                      <div className={`h-12 mb-1.5 rounded-[2px] border flex items-center justify-center ${
                        previewDoc?.id === doc.id ? 'border-cyan-400/40 bg-cyan-950/40' : 'border-current/20 bg-[#040B1A]'
                      }`}>
                        {doc.kind === 'photo' || doc.kind === 'gpr' ? (
                          <ImageIcon className={`w-5 h-5 ${iconColor}`} />
                        ) : (
                          <FileText className={`w-5 h-5 ${iconColor}`} />
                        )}
                      </div>
                      <div className="text-[9px] font-semibold text-cyan-50 truncate leading-tight mb-0.5">{doc.title}</div>
                      <div className="text-[8px] font-mono text-cyan-300/70 truncate">{doc.code}</div>
                      <div className="text-[8px] text-slate-400 mt-0.5">
                        <span className="uppercase font-bold">{doc.kind}</span> · {doc.date}
                      </div>
                    </button>
                  );
                })}
              </div>
              {previewDoc && (
                <div className="mt-2.5 p-2.5 rounded-[3px] border border-cyan-400/50 bg-[#050E20] text-[10px] font-mono">
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div>
                      <div className="text-cyan-300 font-bold">{previewDoc.code}</div>
                      <div className="text-slate-200 text-[9px] mt-0.5">{previewDoc.title}</div>
                    </div>
                    <button 
                      onClick={() => setPreviewDoc(null)} 
                      className="text-slate-400 hover:text-cyan-100 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 text-[9px] text-slate-400">
                    <span className="uppercase font-bold px-1.5 py-0.5 rounded-[2px] bg-slate-800 text-slate-300">{previewDoc.kind}</span>
                    <span>·</span>
                    <span>{previewDoc.date}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
