'use client';

import React, { useMemo } from 'react';
import {
  INSPECTION_POINTS,
  UTILITY_CONFIG,
  type InspectionPoint,
  type StreetUtilityType,
} from '@/data/inspectionPoints';

interface StreetAHudPanelsProps {
  visibleUtilities: Record<StreetUtilityType, boolean>;
  onToggleUtility: (u: StreetUtilityType) => void;
  showRoadSlab: boolean;
  onToggleRoadSlab: () => void;
  selectedPoint: InspectionPoint | null;
  onSelectPoint: (id: string) => void;
}

const UTILITIES_ORDER: StreetUtilityType[] = ['water', 'electric', 'data', 'gas', 'sewer'];

export function StreetAHudPanels({
  visibleUtilities,
  onToggleUtility,
  showRoadSlab,
  onToggleRoadSlab,
  selectedPoint,
  onSelectPoint,
}: StreetAHudPanelsProps) {
  // Dynamic Depth Analysis values: reflect selected point's exact utility depths if selected, otherwise corridor standard depths
  const depthMetrics = useMemo(() => {
    return UTILITIES_ORDER.map((u) => {
      const cfg = UTILITY_CONFIG[u];
      const match = selectedPoint?.pipes.filter((p) => p.utility === u) || [];
      const activeDepthM =
        match.length > 0
          ? match.reduce((sum, p) => sum + p.depthM, 0) / match.length
          : cfg.standardDepthM;
      const isHighlighted = selectedPoint ? match.length > 0 : false;
      return {
        utility: u,
        label: cfg.label,
        hex: cfg.hex,
        depthM: activeDepthM,
        isHighlighted,
        dimmed: selectedPoint !== null && !isHighlighted,
      };
    });
  }, [selectedPoint]);

  const clearanceCompliancePct = useMemo(() => {
    const allChecks = INSPECTION_POINTS.flatMap((p) => p.clearances);
    if (allChecks.length === 0) return 100;
    const passCount = allChecks.filter((c) => c.passed).length;
    return Math.round((passCount / allChecks.length) * 100);
  }, []);

  return (
    <>
      {/* Top Floating Holographic Scene Header matching Screenshot */}
      <header className="fixed top-3 left-0 right-0 z-20 pointer-events-none flex flex-col items-center px-3 no-print">
        <h1
          className="text-center font-sans font-semibold tracking-[0.16em] text-[17px] sm:text-[23px] uppercase text-cyan-100/95"
          style={{
            textShadow: '0 0 18px rgba(56, 189, 248, 0.45), 0 0 4px rgba(103, 232, 249, 0.7)',
          }}
        >
          UNDERGROUND UTILITY NETWORK
        </h1>
        <div className="text-[11px] sm:text-[13px] font-mono tracking-[0.22em] text-cyan-300/90 mt-0.5 uppercase">
          CROSS-SECTION VIEW - STREET A
        </div>
        <div className="mt-1.5 flex items-center w-[280px] sm:w-[440px]">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_#67E8F9]" />
          <div className="flex-1 h-[1px] bg-gradient-to-r from-cyan-400/80 via-cyan-200 to-cyan-400/80" />
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_#67E8F9]" />
        </div>
      </header>

      {/* Top-Left Compact Navigation Back to TerraLens Landing & Bhopal City View */}
      <nav
        aria-label="Route navigation"
        className="fixed top-3 left-3 z-20 flex items-center gap-1.5 bg-[#061126]/85 border border-cyan-500/35 px-2 py-1 rounded-[3px] no-print"
      >
        <a
          href="/"
          className="text-[11px] font-mono text-cyan-300 hover:text-cyan-100 transition-colors"
        >
          ← TerraLens
        </a>
        <span className="text-cyan-500/40">|</span>
        <a
          href="/bhopal"
          className="text-[11px] font-mono text-slate-300 hover:text-cyan-200 transition-colors"
        >
          Bhopal 3D
        </a>
      </nav>

      {/* Top-Right Compact Node Quick-Jump Badges */}
      <div className="fixed top-3 right-3 z-20 hidden lg:flex items-center gap-1 bg-[#061126]/85 border border-cyan-500/35 px-2 py-1 rounded-[3px] no-print">
        <span className="text-[10px] font-mono text-cyan-400/80 mr-1 uppercase">Nodes:</span>
        {INSPECTION_POINTS.map((pt) => {
          const active = selectedPoint?.id === pt.id;
          const hasViolation = pt.clearances.some((c) => !c.passed);
          return (
            <button
              key={pt.id}
              onClick={() => onSelectPoint(pt.id)}
              title={`${pt.id}: ${pt.name}`}
              className={`px-1.5 py-0.5 text-[10px] font-mono rounded-[2px] border transition-colors ${
                active
                  ? 'bg-cyan-500/25 border-cyan-300 text-cyan-100'
                  : hasViolation
                  ? 'border-red-500/50 text-red-300 hover:bg-red-950/50'
                  : 'border-cyan-500/25 text-cyan-200/80 hover:border-cyan-400/60'
              }`}
            >
              {pt.id}
            </button>
          );
        })}
      </div>

      {/* Bottom Left HUD Dock: Layer Visibility + Depth Analysis + Project Status */}
      <section
        className="fixed left-3 bottom-9 z-20 max-w-[calc(100vw-24px)] bg-[#061024]/90 border border-cyan-400/40 rounded-[4px] p-2.5 shadow-[0_0_24px_rgba(6,182,212,0.12)] grid grid-cols-1 sm:grid-cols-3 gap-3 backdrop-blur-[2px] no-print"
        aria-label="Scene Control Panels"
      >
        {/* 1. LAYER VISIBILITY */}
        <div className="min-w-[165px] sm:pr-3 sm:border-r border-cyan-500/25">
          <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 mb-2">
            Layer Visibility
          </div>
          <div className="space-y-1">
            {UTILITIES_ORDER.map((u) => {
              const cfg = UTILITY_CONFIG[u];
              const on = visibleUtilities[u];
              return (
                <button
                  key={u}
                  onClick={() => onToggleUtility(u)}
                  className="w-full flex items-center justify-between text-[11px] py-0.5 px-1 rounded-[2px] hover:bg-cyan-950/40 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-[1px] shrink-0"
                      style={{
                        backgroundColor: on ? cfg.hex : '#334155',
                        boxShadow: on ? `0 0 8px ${cfg.hex}` : 'none',
                      }}
                    />
                    <span className={on ? 'text-slate-100' : 'text-slate-500'}>{cfg.label}</span>
                  </span>
                  <span
                    className={`w-6 h-3 rounded-full relative transition-colors ${
                      on ? 'bg-cyan-500/60 border border-cyan-300/70' : 'bg-slate-800 border border-slate-600'
                    }`}
                  >
                    <span
                      className={`absolute top-[1px] w-2 h-2 rounded-full bg-white transition-all ${
                        on ? 'right-[1px]' : 'left-[1px]'
                      }`}
                    />
                  </span>
                </button>
              );
            })}
            <button
              onClick={onToggleRoadSlab}
              className="w-full flex items-center justify-between text-[11px] pt-1 mt-1 border-t border-cyan-500/20 px-1 text-slate-300 hover:text-cyan-100"
            >
              <span>Road Slab Deck</span>
              <span className="font-mono text-[10px] text-cyan-300">{showRoadSlab ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        {/* 2. ELEVATION / DEPTH ANALYSIS (overhead +Z upward vs buried -Z downward around 0.0m ground line) */}
        <div className="min-w-[232px] sm:pr-3 sm:border-r border-cyan-500/25 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300">
              Elevation / Depth (m)
            </span>
            {selectedPoint && (
              <span className="text-[9px] font-mono px-1 py-0.2 bg-cyan-500/20 text-cyan-200 rounded-[2px]">
                {selectedPoint.id}
              </span>
            )}
          </div>
          <div className="relative flex items-stretch justify-between gap-2 h-24 px-1 border-b border-cyan-500/30">
            {/* Ground 0.0m horizon rule across chart */}
            <div className="pointer-events-none absolute left-0 right-0 top-[52%] border-t border-dashed border-cyan-400/50" />
            {depthMetrics.map((m) => {
              const isOverhead = m.depthM >= 0;
              const magPct = isOverhead
                ? Math.min(92, Math.round((m.depthM / 6.2) * 92))
                : Math.min(92, Math.round((Math.abs(m.depthM) / 4.2) * 92));
              const vis = visibleUtilities[m.utility];
              return (
                <div
                  key={m.utility}
                  className={`flex-1 flex flex-col items-center h-full transition-opacity duration-300 ${
                    !vis ? 'opacity-20' : m.dimmed ? 'opacity-30' : 'opacity-100'
                  }`}
                >
                  {/* Top half (+Z overhead) */}
                  <div className="h-[52%] w-full flex flex-col items-center justify-end pb-0.5">
                    {isOverhead && (
                      <>
                        <span
                          className={`text-[9px] font-mono leading-none mb-0.5 ${
                            m.isHighlighted ? 'text-cyan-100 font-bold' : 'text-slate-300'
                          }`}
                        >
                          +{m.depthM.toFixed(1)}
                        </span>
                        <div
                          className="w-full max-w-[18px] rounded-t-[2px] transition-all duration-400"
                          style={{
                            height: `${magPct}%`,
                            backgroundColor: m.hex,
                            boxShadow: m.isHighlighted ? `0 0 12px ${m.hex}` : 'none',
                            border: m.isHighlighted ? '1px solid #ffffff' : '1px solid transparent',
                          }}
                        />
                      </>
                    )}
                  </div>
                  {/* Bottom half (-Z buried) */}
                  <div className="h-[48%] w-full flex flex-col items-center justify-start pt-0.5">
                    {!isOverhead && (
                      <>
                        <div
                          className="w-full max-w-[18px] rounded-b-[2px] transition-all duration-400"
                          style={{
                            height: `${magPct}%`,
                            backgroundColor: m.hex,
                            boxShadow: m.isHighlighted ? `0 0 12px ${m.hex}` : 'none',
                            border: m.isHighlighted ? '1px solid #ffffff' : '1px solid transparent',
                          }}
                        />
                        <span
                          className={`text-[9px] font-mono leading-none mt-0.5 ${
                            m.isHighlighted ? 'text-cyan-100 font-bold' : 'text-slate-400'
                          }`}
                        >
                          {m.depthM.toFixed(1)}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[9px] font-mono text-slate-400 pt-1 px-0.5">
            {depthMetrics.map((m) => (
              <span
                key={m.utility}
                className={`flex-1 text-center truncate ${m.isHighlighted ? 'text-cyan-200 font-semibold' : ''}`}
              >
                {m.label}
              </span>
            ))}
          </div>
        </div>

        {/* 3. PROJECT STATUS */}
        <div className="min-w-[170px] flex flex-col justify-between">
          <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 mb-2">
            Project Status
          </div>
          <div className="space-y-2 text-[10px] font-mono">
            <div>
              <div className="flex justify-between text-slate-200 mb-0.5">
                <span>Network Mapping</span>
                <span className="text-cyan-300">100%</span>
              </div>
              <div className="h-1.5 bg-[#040B1A] border border-cyan-500/25 rounded-[1px] overflow-hidden">
                <div className="h-full w-full bg-cyan-400" />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-slate-200 mb-0.5">
                <span>Clearance Audit</span>
                <span className={clearanceCompliancePct < 100 ? 'text-amber-300' : 'text-emerald-300'}>
                  {clearanceCompliancePct}%
                </span>
              </div>
              <div className="h-1.5 bg-[#040B1A] border border-cyan-500/25 rounded-[1px] overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${clearanceCompliancePct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-slate-200 mb-0.5">
                <span>Inspection Points</span>
                <span className="text-emerald-300">{INSPECTION_POINTS.length} Active</span>
              </div>
              <div className="h-1.5 bg-[#040B1A] border border-cyan-500/25 rounded-[1px] overflow-hidden">
                <div className="h-full w-full bg-emerald-400" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Status Bar */}
      <footer className="fixed bottom-0 left-0 right-0 z-[60] h-7 px-3 bg-[#040A18]/95 border-t border-cyan-500/35 flex items-center justify-between text-[11px] font-mono text-cyan-200 no-print">
        <div className="truncate">
          {selectedPoint
            ? `Selected: ${selectedPoint.id} | ${selectedPoint.streetName} | Chainage ${selectedPoint.chainage}`
            : 'Street A Holographic Twin · Hover or click marker nodes (P-01..P-09) for cross-section'}
        </div>
        <div className="hidden md:flex items-center gap-3 text-[10px] text-cyan-400/75 shrink-0">
          <span>← / → Next Point</span>
          <span>Esc Close</span>
          <a href="/bhopal" className="text-cyan-300 hover:underline">
            Bhopal City View →
          </a>
        </div>
      </footer>
    </>
  );
}
