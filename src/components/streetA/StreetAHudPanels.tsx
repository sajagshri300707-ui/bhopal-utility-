'use client';

import React, { useEffect, useMemo } from 'react';
import { ClipboardList } from 'lucide-react';
import {
  INSPECTION_POINTS,
  UTILITY_CONFIG,
  type InspectionPoint,
  type StreetUtilityType,
} from '@/data/inspectionPoints';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';

interface StreetAHudPanelsProps {
  visibleUtilities: Record<StreetUtilityType, boolean>;
  onToggleUtility: (u: StreetUtilityType) => void;
  showRoadSlab: boolean;
  onToggleRoadSlab: () => void;
  selectedPoint: InspectionPoint | null;
  onSelectPoint: (id: string) => void;
}

const UTILITIES_ORDER: StreetUtilityType[] = ['water', 'electric', 'data', 'gas', 'sewer'];

function BrandMark() {
  return (
    <svg viewBox="0 0 36 36" className="w-5 h-5 shrink-0" aria-hidden="true">
      <circle cx="18" cy="18" r="13" fill="none" stroke="#E598A3" strokeOpacity="0.45" strokeWidth="1.1" />
      <polygon points="18,4 20.5,15.5 18,18 15.5,15.5" fill="#F2C8CE" />
      <polygon points="18,32 20.5,20.5 18,18 15.5,20.5" fill="#B56A76" />
      <polygon points="32,18 20.5,20.5 18,18 20.5,15.5" fill="#DE95A0" />
      <polygon points="4,18 15.5,20.5 18,18 15.5,15.5" fill="#9E5763" />
    </svg>
  );
}

export function StreetAHudPanels({
  visibleUtilities,
  onToggleUtility,
  showRoadSlab,
  onToggleRoadSlab,
  selectedPoint,
  onSelectPoint,
}: StreetAHudPanelsProps) {
  const { lodgedComplaints, hydrateOpsState, setComplaintsModalOpen } = useGroundTruthStore();
  useEffect(() => {
    hydrateOpsState();
  }, [hydrateOpsState]);
  const activeComplaints = useMemo(
    () => lodgedComplaints.filter((c) => c.status !== 'RESOLVED').length,
    [lodgedComplaints]
  );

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
      {/* Unified Obsidian Frosted Top Command Bar */}
      <header className="fixed top-2.5 left-3 right-3 z-20 pointer-events-none no-print">
        <div className="cad-panel px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5 pointer-events-auto">
          <div className="flex items-center gap-2.5">
            <a href="/" className="flex items-center gap-2 hover:opacity-90 transition-opacity">
              <BrandMark />
              <span className="text-[15px] font-semibold tracking-tight text-white">
                Terra<span className="text-[#E196A1]">lens</span>
              </span>
            </a>
            <span className="h-5 w-px bg-white/[0.1]" />
            <nav className="flex items-center gap-1 bg-[#090709]/80 border border-white/[0.08] p-0.5 rounded-full">
              <a
                href="/bhopal"
                className="px-2.5 py-0.5 rounded-full text-[11px] font-mono text-white/60 hover:text-white transition-colors"
              >
                Bhopal 3D
              </a>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-gradient-to-b from-[#ECC0C7] to-[#CE7A87] text-[#170C10] font-semibold">
                Street A Twin
              </span>
            </nav>
          </div>

          <div className="hidden md:flex flex-col items-center">
            <span className="text-[12.5px] font-semibold tracking-[0.14em] uppercase text-white">
              Subsurface &amp; Overhead Corridor
            </span>
            <span className="text-[10px] font-mono tracking-[0.18em] text-[#E196A1] uppercase">
              9 Unique Engineered Cross-Sections (P-01 .. P-09)
            </span>
          </div>

          {/* Node Quick-Jump Badges & Active Complaints Console */}
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setComplaintsModalOpen(true)}
              className="mr-1.5 px-2.5 py-0.5 text-[10.5px] font-mono rounded-full border border-rose-400/50 bg-rose-950/45 text-rose-100 hover:border-rose-300 inline-flex items-center gap-1"
            >
              <ClipboardList className="w-3 h-3 text-rose-300" />
              <span>Complaints ({activeComplaints})</span>
            </button>
            {INSPECTION_POINTS.map((pt) => {
              const active = selectedPoint?.id === pt.id;
              const hasViolation = pt.clearances.some((c) => !c.passed);
              return (
                <button
                  key={pt.id}
                  onClick={() => onSelectPoint(pt.id)}
                  title={`${pt.id}: ${pt.name}`}
                  className={`px-2 py-0.5 text-[10.5px] font-mono rounded-full border transition-all ${
                    active
                      ? 'bg-[#E196A1] border-[#E196A1] text-[#170C10] font-bold shadow-[0_0_12px_rgba(225,150,161,0.4)]'
                      : hasViolation
                      ? 'border-rose-500/60 bg-rose-950/35 text-rose-200 hover:bg-rose-900/45'
                      : 'border-white/[0.12] bg-white/[0.04] text-white/75 hover:border-[#E196A1]/60 hover:text-white'
                  }`}
                >
                  {pt.id}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Bottom Left Obsidian HUD Dock */}
      <section
        className="fixed left-3 bottom-10 z-20 max-w-[calc(100vw-24px)] cad-panel p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-4 no-print"
        aria-label="Scene Control Panels"
      >
        {/* 1. LAYER VISIBILITY */}
        <div className="min-w-[168px] sm:pr-4 sm:border-r border-white/[0.08]">
          <div className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#E196A1] mb-2">
            Layer Stack
          </div>
          <div className="space-y-1">
            {UTILITIES_ORDER.map((u) => {
              const cfg = UTILITY_CONFIG[u];
              const on = visibleUtilities[u];
              return (
                <button
                  key={u}
                  onClick={() => onToggleUtility(u)}
                  className="w-full flex items-center justify-between text-[11.5px] py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: on ? cfg.hex : '#3F3F46',
                        boxShadow: on ? `0 0 8px ${cfg.hex}` : 'none',
                      }}
                    />
                    <span className={on ? 'text-white font-medium' : 'text-white/40'}>{cfg.label}</span>
                  </span>
                  <span
                    className={`w-7 h-3.5 rounded-full relative transition-colors ${
                      on ? 'bg-[#E196A1]/35 border border-[#E196A1]/70' : 'bg-white/[0.06] border border-white/[0.1]'
                    }`}
                  >
                    <span
                      className={`absolute top-[2px] w-2 h-2 rounded-full bg-white transition-all ${
                        on ? 'right-[2px]' : 'left-[2px]'
                      }`}
                    />
                  </span>
                </button>
              );
            })}
            <button
              onClick={onToggleRoadSlab}
              className="w-full flex items-center justify-between text-[11px] pt-1.5 mt-1 border-t border-white/[0.08] px-1.5 text-white/75 hover:text-white"
            >
              <span>Road Slab Deck</span>
              <span className="font-mono text-[10px] text-[#E196A1]">{showRoadSlab ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        {/* 2. ELEVATION / DEPTH PROFILE */}
        <div className="min-w-[238px] sm:pr-4 sm:border-r border-white/[0.08] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#E196A1]">
              Elevation / Depth (m)
            </span>
            {selectedPoint && (
              <span className="text-[9.5px] font-mono px-2 py-0.5 bg-[#E196A1]/20 text-[#F2C8CE] rounded-full">
                {selectedPoint.id}
              </span>
            )}
          </div>
          <div className="relative flex items-stretch justify-between gap-2 h-24 px-1 border-b border-white/[0.1]">
            <div className="pointer-events-none absolute left-0 right-0 top-[52%] border-t border-dashed border-[#E196A1]/50" />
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
                  <div className="h-[52%] w-full flex flex-col items-center justify-end pb-0.5">
                    {isOverhead && (
                      <>
                        <span className={`text-[9px] font-mono leading-none mb-0.5 ${m.isHighlighted ? 'text-white font-bold' : 'text-white/70'}`}>
                          +{m.depthM.toFixed(1)}
                        </span>
                        <div
                          className="w-full max-w-[18px] rounded-t-sm transition-all duration-300"
                          style={{
                            height: `${magPct}%`,
                            backgroundColor: m.hex,
                            boxShadow: m.isHighlighted ? `0 0 12px ${m.hex}` : 'none',
                          }}
                        />
                      </>
                    )}
                  </div>
                  <div className="h-[48%] w-full flex flex-col items-center justify-start pt-0.5">
                    {!isOverhead && (
                      <>
                        <div
                          className="w-full max-w-[18px] rounded-b-sm transition-all duration-300"
                          style={{
                            height: `${magPct}%`,
                            backgroundColor: m.hex,
                            boxShadow: m.isHighlighted ? `0 0 12px ${m.hex}` : 'none',
                          }}
                        />
                        <span className={`text-[9px] font-mono leading-none mt-0.5 ${m.isHighlighted ? 'text-white font-bold' : 'text-white/55'}`}>
                          {m.depthM.toFixed(1)}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[9px] font-mono text-white/55 pt-1 px-0.5">
            {depthMetrics.map((m) => (
              <span key={m.utility} className={`flex-1 text-center truncate ${m.isHighlighted ? 'text-[#F2C8CE] font-semibold' : ''}`}>
                {m.label}
              </span>
            ))}
          </div>
        </div>

        {/* 3. CORRIDOR HEALTH & SENSORY STATUS */}
        <div className="min-w-[175px] flex flex-col justify-between">
          <div className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#E196A1] mb-2">
            Corridor Telemetry
          </div>
          <div className="space-y-2.5 text-[10px] font-mono">
            <div>
              <div className="flex justify-between text-white/85 mb-1">
                <span>GPR + LIDAR Mapping</span>
                <span className="text-[#F2C8CE]">100%</span>
              </div>
              <div className="h-1.5 bg-[#090709] border border-white/[0.08] rounded-full overflow-hidden">
                <div className="h-full w-full bg-gradient-to-r from-[#CE7A87] to-[#ECC0C7]" />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-white/85 mb-1">
                <span>Clearance Compliance</span>
                <span className={clearanceCompliancePct < 100 ? 'text-amber-300' : 'text-emerald-300'}>
                  {clearanceCompliancePct}%
                </span>
              </div>
              <div className="h-1.5 bg-[#090709] border border-white/[0.08] rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${clearanceCompliancePct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-white/85 mb-1">
                <span>Sensory Array Nodes</span>
                <span className="text-emerald-300">{INSPECTION_POINTS.length} Active</span>
              </div>
              <div className="h-1.5 bg-[#090709] border border-white/[0.08] rounded-full overflow-hidden">
                <div className="h-full w-full bg-emerald-400" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Status Bar */}
      <footer className="fixed bottom-0 left-0 right-0 z-[40] h-8 px-4 bg-[#0B090B]/92 backdrop-blur-md border-t border-white/[0.08] flex items-center justify-between text-[11px] font-mono text-white/75 no-print">
        <div className="truncate">
          {selectedPoint
            ? `Selected: ${selectedPoint.id} · ${selectedPoint.streetName} · ${selectedPoint.corridor?.corridorLabel ?? 'Cutaway'} · CH ${selectedPoint.chainage}`
            : 'Click any node (P-01..P-09) in the 3D scene or top bar to inspect its unique cutaway & sensory suite'}
        </div>
        <div className="hidden md:flex items-center gap-3 text-[10px] text-white/50 shrink-0">
          <span>← / → Next Point</span>
          <span>Esc Close</span>
          <a href="/bhopal" className="text-[#E196A1] hover:underline">
            Bhopal 86-Ward X-Ray →
          </a>
        </div>
      </footer>
    </>
  );
}
