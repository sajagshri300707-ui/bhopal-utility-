'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Eye, Layers } from 'lucide-react';

interface UtilityStratum {
  id: string;
  name: string;
  depthLabel: string;
  y: number;
  isOverhead: boolean;
  color: string;
  spec: string;
  confidence: 'verified' | 'estimated' | 'outdated';
  confidenceText: string;
  cadDriftY?: number;
}

// Road surface slab is at y = 148..164 (0.0 m). Overhead (+Z) sits above; buried (-Z) sits below.
const STRATA_ROWS: UtilityStratum[] = [
  {
    id: 'power',
    name: '11kV Overhead Feeder',
    depthLabel: '+5.6 m',
    y: 44,
    isOverhead: true,
    color: '#F87171',
    spec: 'ACSR Overhead Pole Line',
    confidence: 'verified',
    confidenceText: 'Verified · Pole GPS & Span Survey',
  },
  {
    id: 'telecom',
    name: 'Aerial OFC Telecom',
    depthLabel: '+4.1 m',
    y: 88,
    isOverhead: true,
    color: '#4ADE80',
    spec: 'ADSS Multi-Core Aerial Fiber',
    confidence: 'outdated',
    confidenceText: 'Outdated · Sag Violation Near 11kV Span',
    cadDriftY: 66,
  },
  {
    id: 'gas',
    name: 'PNG Gas Main',
    depthLabel: '-1.4 m',
    y: 200,
    isOverhead: false,
    color: '#FACC15',
    spec: '160 mm MDPE PE100',
    confidence: 'verified',
    confidenceText: 'Verified · Depth Checked',
  },
  {
    id: 'water',
    name: 'Potable Water Trunk',
    depthLabel: '-2.1 m',
    y: 244,
    isOverhead: false,
    color: '#38BDF8',
    spec: '300 mm Ductile Iron',
    confidence: 'estimated',
    confidenceText: 'Estimated · +0.9m Legacy CAD Drift',
    cadDriftY: 218,
  },
  {
    id: 'sewer',
    name: 'Gravity Trunk Sewer',
    depthLabel: '-3.8 m',
    y: 294,
    isOverhead: false,
    color: '#D97706',
    spec: '600 mm RCC NP4',
    confidence: 'verified',
    confidenceText: 'Verified · MH-01 Invert Survey',
  },
];

const CONFIDENCE_STYLES = {
  verified: {
    label: 'VERIFIED',
    dot: '#10B981',
    badgeClass: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300',
  },
  estimated: {
    label: 'ESTIMATED',
    dot: '#FACC15',
    badgeClass: 'border-amber-400/40 bg-amber-500/10 text-amber-300',
  },
  outdated: {
    label: 'OUTDATED',
    dot: '#EF4444',
    badgeClass: 'border-red-400/40 bg-red-500/10 text-red-300',
  },
};

export function SubsurfaceStrataDiagram() {
  const [mode, setMode] = useState<'terralens' | 'legacy'>('terralens');
  const [activeId, setActiveId] = useState<string>('telecom');

  const activeRow = STRATA_ROWS.find((r) => r.id === activeId) || STRATA_ROWS[1];

  return (
    <div className="relative rounded-[4px] border border-cyan-500/35 bg-[#050E22]/90 p-4 sm:p-5 shadow-[0_0_32px_rgba(6,182,212,0.12)] overflow-hidden">
      {/* Moving holographic scan sweep */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-cyan-400/10 via-cyan-300/5 to-transparent tl-scan-sweep" />

      {/* Top Mode Switcher Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-cyan-500/20">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-300" />
          <span className="font-mono text-[11px] uppercase tracking-wider text-cyan-200">
            Corridor Reality Check · Overhead Poles (+Z) &amp; Buried Mains (-Z)
          </span>
        </div>

        <div
          className="inline-flex rounded-[3px] border border-cyan-500/35 bg-[#040B1A] p-0.5 font-mono text-[11px]"
          role="group"
          aria-label="Compare Legacy CAD vs TerraLens Mode"
        >
          <button
            type="button"
            onClick={() => setMode('legacy')}
            className={`px-2.5 py-1 rounded-[2px] transition-colors ${
              mode === 'legacy'
                ? 'bg-red-500/20 text-red-200 border border-red-400/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Legacy CAD Only
          </button>
          <button
            type="button"
            onClick={() => setMode('terralens')}
            className={`px-2.5 py-1 rounded-[2px] transition-colors ${
              mode === 'terralens'
                ? 'bg-cyan-500/25 text-cyan-100 border border-cyan-300/50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            TerraLens Twin
          </button>
        </div>
      </div>

      {/* Main Split: Animated SVG Strata View + Selected Diagnostic Card */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-8 bg-[#030917] border border-cyan-500/25 rounded-[3px] p-2.5">
          <svg
            viewBox="0 0 680 330"
            className="w-full h-auto block select-none"
            role="img"
            aria-label="Vertical corridor diagram showing overhead power/telecom lines (+Z) and underground gas/water/sewer pipes (-Z)"
          >
            <defs>
              <linearGradient id="tlRoadSlab" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#0f2447" stopOpacity="0.65" />
                <stop offset="50%" stopColor="#1e3a6d" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#0f2447" stopOpacity="0.65" />
              </linearGradient>
              <linearGradient id="tlSoilFade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#06142e" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#030816" stopOpacity="0.95" />
              </linearGradient>
            </defs>

            {/* Sky Backdrop (+Z) */}
            <rect x="64" y="16" width="596" height="132" fill="#030815" />

            {/* Soil Background (-Z) */}
            <rect x="64" y="164" width="596" height="152" fill="url(#tlSoilFade)" />

            <text
              x="648"
              y="28"
              textAnchor="end"
              fill="#38BDF8"
              fillOpacity="0.55"
              fontSize="9"
              fontFamily="IBM Plex Mono, monospace"
            >
              OVERHEAD CORRIDOR (+Z)
            </text>
            <text
              x="648"
              y="180"
              textAnchor="end"
              fill="#64748B"
              fontSize="9"
              fontFamily="IBM Plex Mono, monospace"
            >
              SUBSURFACE STRATA (-Z)
            </text>

            {/* Schematic Utility Poles Supporting Overhead Lines */}
            {[86, 616].map((px) => (
              <g key={px}>
                <line x1={px} y1="148" x2={px} y2="30" stroke="#94A3B8" strokeWidth="4" strokeOpacity="0.7" />
                <line x1={px - 10} y1="44" x2={px + 10} y2="44" stroke="#BAE6FD" strokeWidth="2" />
                <line x1={px - 8} y1="88" x2={px + 8} y2="88" stroke="#67E8F9" strokeWidth="1.5" />
              </g>
            ))}

            {/* Horizontal Z Grid Ticks */}
            {STRATA_ROWS.map((row) => (
              <g key={`grid-${row.id}`}>
                <line
                  x1="64"
                  y1={row.y}
                  x2="660"
                  y2={row.y}
                  stroke="#38BDF8"
                  strokeOpacity="0.12"
                  strokeDasharray="3 5"
                />
                <text
                  x="56"
                  y={row.y + 4}
                  textAnchor="end"
                  fill={row.isOverhead ? '#67E8F9' : '#93C5FD'}
                  fillOpacity="0.82"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {row.depthLabel}
                </text>
              </g>
            ))}

            {/* Road Surface Slab (0.0 m) */}
            <rect
              x="64"
              y="148"
              width="596"
              height="16"
              fill="url(#tlRoadSlab)"
              stroke="#67E8F9"
              strokeOpacity="0.65"
              strokeWidth="1"
            />
            <line
              x1="84"
              y1="156"
              x2="640"
              y2="156"
              stroke="#E2E8F0"
              strokeOpacity="0.45"
              strokeDasharray="18 14"
              strokeWidth="2"
            />
            <text
              x="56"
              y="160"
              textAnchor="end"
              fill="#67E8F9"
              fontSize="10"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="600"
            >
              0.0m
            </text>
            <text
              x="76"
              y="142"
              fill="#93C5FD"
              fontSize="9"
              fontFamily="IBM Plex Mono, monospace"
              letterSpacing="1.2"
            >
              STREET SURFACE · ASPHALT + BASE (0.0 m)
            </text>

            {/* Utility Conduits & Aerial Wires */}
            {STRATA_ROWS.map((row) => {
              const isSelected = activeId === row.id;
              const confStyle = CONFIDENCE_STYLES[row.confidence];
              const isHiddenInLegacy = mode === 'legacy' && (row.id === 'gas' || row.id === 'telecom');
              const drawY = mode === 'legacy' && row.cadDriftY ? row.cadDriftY : row.y;

              return (
                <g
                  key={row.id}
                  onClick={() => setActiveId(row.id)}
                  className="cursor-pointer"
                  opacity={isHiddenInLegacy ? 0.14 : 1}
                >
                  {/* Ghost drift comparison when TerraLens active */}
                  {mode === 'terralens' && row.cadDriftY && (
                    <>
                      <line
                        x1="90"
                        y1={row.cadDriftY}
                        x2="620"
                        y2={row.cadDriftY}
                        stroke="#EF4444"
                        strokeOpacity="0.52"
                        strokeWidth="2"
                        strokeDasharray="6 6"
                      />
                      <text
                        x="102"
                        y={row.cadDriftY - 5}
                        fill="#FCA5A5"
                        fontSize="8.5"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {row.isOverhead ? 'SAG / POLE DRIFT' : 'LEGACY CAD DRIFT'}
                      </text>
                    </>
                  )}

                  {/* Outer glow when selected */}
                  {isSelected && (
                    <line
                      x1="90"
                      y1={drawY}
                      x2="620"
                      y2={drawY}
                      stroke={row.color}
                      strokeOpacity="0.24"
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Main Conduit Tube or Aerial Conductor */}
                  <line
                    x1="90"
                    y1={drawY}
                    x2="620"
                    y2={drawY}
                    stroke={row.color}
                    strokeWidth={row.id === 'sewer' ? 7 : row.id === 'water' ? 6 : row.isOverhead ? 3 : 4.2}
                    strokeLinecap="round"
                  />

                  {/* Animated flow pulse */}
                  {mode === 'terralens' && (
                    <line
                      x1="90"
                      y1={drawY}
                      x2="620"
                      y2={drawY}
                      stroke="#FFFFFF"
                      strokeOpacity="0.72"
                      strokeWidth="1.4"
                      strokeDasharray="6 18"
                      className="tl-beam-flow"
                    />
                  )}

                  {/* Label Pill on Left */}
                  <rect
                    x="96"
                    y={drawY - 17}
                    width="156"
                    height="14"
                    rx="2"
                    fill="#040B1A"
                    fillOpacity="0.9"
                    stroke={isSelected ? row.color : '#1E3A8A'}
                    strokeOpacity={isSelected ? 0.9 : 0.45}
                  />
                  <text
                    x="102"
                    y={drawY - 7}
                    fill="#E2E8F0"
                    fontSize="9.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {row.name}
                  </text>

                  {/* Confidence Indicator Dot on Right */}
                  {mode === 'terralens' && (
                    <g>
                      <circle cx="604" cy={drawY} r="4.5" fill={confStyle.dot} />
                      <text
                        x="594"
                        y={drawY - 6}
                        textAnchor="end"
                        fill={confStyle.dot}
                        fontSize="8.8"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="600"
                      >
                        {confStyle.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Overhead Clash Highlight between 11kV Power & Sagging Fiber in TerraLens mode */}
            {mode === 'terralens' && (
              <g>
                <line
                  x1="286"
                  y1="44"
                  x2="286"
                  y2="66"
                  stroke="#EF4444"
                  strokeWidth="2"
                  strokeDasharray="3 2"
                />
                <circle
                  cx="286"
                  cy="55"
                  r="8"
                  fill="#7F1D1D"
                  fillOpacity="0.8"
                  stroke="#F87171"
                  strokeWidth="1.5"
                />
                <text
                  x="300"
                  y="58"
                  fill="#FCA5A5"
                  fontSize="9"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                >
                  SAG CLASH (&lt; 1.20 m MIN)
                </text>
              </g>
            )}
          </svg>
        </div>

        {/* Right Side Dynamic Layer Inspector */}
        <div className="lg:col-span-4 space-y-3">
          <div className="rounded-[3px] border border-cyan-500/30 bg-[#040B1A]/90 p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                Selected Layer Telemetry
              </span>
              <span
                className={`px-2 py-0.5 rounded-[2px] border font-mono text-[10px] ${
                  mode === 'legacy'
                    ? 'border-red-400/40 bg-red-500/10 text-red-300'
                    : CONFIDENCE_STYLES[activeRow.confidence].badgeClass
                }`}
              >
                {mode === 'legacy' ? 'UNVERIFIED' : CONFIDENCE_STYLES[activeRow.confidence].label}
              </span>
            </div>

            <div className="flex items-center gap-2 mb-1">
              <span
                className="w-2.5 h-2.5 rounded-[1px]"
                style={{
                  backgroundColor: activeRow.color,
                  boxShadow: `0 0 8px ${activeRow.color}`,
                }}
              />
              <h4 className="text-[15px] font-semibold text-white">{activeRow.name}</h4>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-3 font-mono text-[11px]">
              <div className="rounded-[2px] bg-[#07132B] border border-cyan-500/20 p-2">
                <div className="text-slate-400 text-[10px]">
                  {activeRow.isOverhead ? 'OVERHEAD ELEV' : 'BURIED DEPTH'}
                </div>
                <div className="text-cyan-200 font-semibold mt-0.5">{activeRow.depthLabel}</div>
              </div>
              <div className="rounded-[2px] bg-[#07132B] border border-cyan-500/20 p-2">
                <div className="text-slate-400 text-[10px]">SPECIFICATION</div>
                <div className="text-cyan-200 font-semibold mt-0.5 truncate">{activeRow.spec}</div>
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-cyan-500/20 text-[12px] text-slate-300 leading-snug">
              {mode === 'legacy' ? (
                <span className="text-red-300 flex items-start gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  Legacy drawings ignore aerial telecom tangles and drift on buried mains by up to 0.9 m — inviting blind trench strikes.
                </span>
              ) : (
                <span className="text-cyan-100/90 flex items-start gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  {activeRow.confidenceText}. Pole &amp; trench clearances checked across all layers.
                </span>
              )}
            </div>
          </div>

          {/* Clickable Quick Layer Selectors */}
          <div className="flex flex-wrap gap-1.5">
            {STRATA_ROWS.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => setActiveId(row.id)}
                className={`px-2 py-1 rounded-[2px] font-mono text-[10px] border transition-colors flex items-center gap-1.5 ${
                  activeId === row.id
                    ? 'border-cyan-300 bg-cyan-500/20 text-white'
                    : 'border-cyan-500/25 bg-[#040B1A] text-slate-400 hover:text-cyan-200'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: row.color }}
                />
                {row.id.toUpperCase()} ({row.depthLabel})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono text-cyan-300/80">
            <Eye className="w-3.5 h-3.5" />
            <span>Toggle &ldquo;Legacy CAD Only&rdquo; above to expose blind spots.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
