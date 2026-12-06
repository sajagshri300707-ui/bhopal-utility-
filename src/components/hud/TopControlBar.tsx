'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ClipboardList, FileBarChart2, Flame, MapPin, RotateCcw, Search } from 'lucide-react';
import { UTILITY_BY_ID } from '@/lib/constants/colors';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';

function TopBrandCompass() {
  return (
    <svg viewBox="0 0 36 36" className="w-5 h-5 shrink-0" aria-hidden="true">
      <circle cx="18" cy="18" r="13" fill="none" stroke="#E598A3" strokeOpacity="0.45" strokeWidth="1.1" />
      <circle cx="18" cy="18" r="8.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="0.8" />
      <polygon points="18,4 20.5,15.5 18,18 15.5,15.5" fill="#F2C8CE" />
      <polygon points="18,32 20.5,20.5 18,18 15.5,20.5" fill="#B56A76" />
      <polygon points="32,18 20.5,20.5 18,18 20.5,15.5" fill="#DE95A0" />
      <polygon points="4,18 15.5,20.5 18,18 15.5,15.5" fill="#9E5763" />
    </svg>
  );
}

export function TopControlBar() {
  const {
    meta,
    segmentsByUtility,
    selectedWardFilter,
    loadingStatus,
    lodgedComplaints,
    selectedSegmentId,
    segmentsById,
    stressSummary,
    hydrateOpsState,
    setSelectedWardFilter,
    selectSegment,
    triggerCameraReset,
    setComplaintsModalOpen,
    openMapUpdateModal,
    setStressModalOpen,
    runCitywideStressTest,
    resetStressTest,
  } = useGroundTruthStore();

  useEffect(() => {
    hydrateOpsState();
  }, [hydrateOpsState]);

  const activeComplaintCount = useMemo(
    () => lodgedComplaints.filter((c) => c.status !== 'RESOLVED').length,
    [lodgedComplaints]
  );

  const [query, setQuery] = useState('');
  const [openSearch, setOpenSearch] = useState(false);
  const [showAudit, setShowAudit] = useState(false);

  const uniqueWards = useMemo(() => {
    return Array.from(new Map((meta?.wards || []).map((w) => [w.wardNumber, w])).values());
  }, [meta?.wards]);

  const searchMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const results = [];
    for (const u of ['water', 'sewage', 'electricity', 'gas', 'telecom'] as const) {
      for (const s of segmentsByUtility[u]) {
        if (s.id.toLowerCase().includes(q) || s.streetName.toLowerCase().includes(q)) {
          results.push(s);
          if (results.length >= 10) return results;
        }
      }
    }
    return results;
  }, [segmentsByUtility, query]);

  return (
    <header className="fixed top-2.5 left-3 right-3 z-30 pointer-events-none">
      <div className="cad-panel px-2.5 py-1.5 flex items-center justify-between gap-2 pointer-events-auto flex-nowrap">
        {/* Left & Center Controls: Strictly Single Horizontal Row */}
        <div className="flex items-center gap-1.5 min-w-0 flex-nowrap">
          <a
            href="/"
            className="flex items-center gap-1.5 px-1.5 py-0.5 rounded-full hover:bg-white/[0.05] transition-colors shrink-0"
            title="Back to TerraLens Landing Page"
          >
            <TopBrandCompass />
            <span className="text-[14px] font-semibold tracking-tight text-white">
              Terra<span className="text-[#E196A1]">lens</span>
            </span>
          </a>

          <span className="hidden md:block h-4 w-px bg-white/[0.1] shrink-0" />

          {/* Ward Filter Dropdown */}
          <select
            aria-label="Filter by Bhopal Ward"
            value={selectedWardFilter ?? ''}
            onChange={(e) => setSelectedWardFilter(e.target.value ? parseInt(e.target.value, 10) : null)}
            className="max-w-[148px] xl:max-w-[185px] truncate bg-[#090709]/90 border border-white/[0.1] hover:border-[#E196A1]/45 focus:border-[#E196A1] rounded-full px-2.5 py-1 text-[11px] text-white/90 focus:outline-none transition-colors cursor-pointer shrink-0"
          >
            <option value="" className="bg-[#120E11] text-white">
              Bhopal: All {meta?.wardsCovered || 86} Wards
            </option>
            {uniqueWards.map((w) => (
              <option key={w.wardNumber} value={w.wardNumber} className="bg-[#120E11] text-white">
                Ward {w.wardNumber} — {w.name} ({w.segmentCount})
              </option>
            ))}
          </select>

          <button
            onClick={triggerCameraReset}
            className="inline-flex items-center gap-1 bg-[#090709]/85 border border-white/[0.1] hover:border-[#E196A1]/50 rounded-full px-2.5 py-1 text-[11px] font-mono text-white/80 hover:text-white transition-colors shrink-0 whitespace-nowrap"
            title="Reset tilted 50° Bhopal overview camera"
          >
            <RotateCcw className="w-3 h-3 text-[#E196A1]" />
            <span className="hidden sm:inline">Reset 50°</span>
          </button>

          {meta && (
            <div className="relative shrink-0 hidden lg:block">
              <button
                onClick={() => setShowAudit((v) => !v)}
                className="inline-flex items-center gap-1.5 bg-[#090709]/85 border border-white/[0.1] hover:border-[#E196A1]/50 rounded-full px-2.5 py-1 text-[10.5px] font-mono text-white/85 tabular transition-colors whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]" />
                <span>
                  {meta.totalSegments.toLocaleString()} segs · {meta.wardsCovered}/86
                </span>
              </button>

              {showAudit && (
                <div className="cad-panel absolute left-0 top-10 w-80 p-3.5 text-[12px] space-y-2.5 z-50">
                  <div className="flex justify-between items-center border-b border-white/[0.08] pb-2">
                    <span className="font-semibold text-white flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-[#E196A1]" />
                      Graph Twin Validation
                    </span>
                    <button
                      onClick={() => setShowAudit(false)}
                      className="text-[11px] font-mono text-[#E196A1] hover:underline"
                    >
                      Close
                    </button>
                  </div>
                  <dl className="grid grid-cols-2 gap-y-1.5 font-mono text-[11px] tabular">
                    <dt className="text-white/55">Total Conduits</dt>
                    <dd className="text-right text-white font-semibold">{meta.totalSegments.toLocaleString()}</dd>
                    <dt className="text-white/55">Vertical Risers</dt>
                    <dd className="text-right text-white">{meta.totalRisers.toLocaleString()}</dd>
                    <dt className="text-white/55">Min Seg Length</dt>
                    <dd className="text-right text-white">{meta.minSegmentLenM} m (&ge;5m)</dd>
                    <dt className="text-white/55">Components/Layer</dt>
                    <dd className="text-right text-emerald-400 font-semibold">1 each (Connected)</dd>
                    <dt className="text-white/55">Graph Seed</dt>
                    <dd className="text-right text-[#F2C8CE]">{meta.seed}</dd>
                  </dl>
                  <div className="pt-2 border-t border-white/[0.08] text-[10.5px] text-amber-300/90 leading-snug">
                    {meta.syntheticCaveat}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Active Lodged Complaints Console Button */}
          <button
            type="button"
            onClick={() => setComplaintsModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-rose-950/50 border border-rose-400/45 hover:border-rose-300 rounded-full px-2.5 py-1 text-[10.5px] font-mono text-rose-100 transition-colors shrink-0 whitespace-nowrap"
            title="View all active lodged complaints & Ward Officer escalation logs"
          >
            <ClipboardList className="w-3 h-3 text-rose-300" />
            <span className="hidden sm:inline">Complaints</span>
            <span className="px-1.5 py-0.2 rounded-full bg-rose-500/30 text-rose-100 font-bold">
              {activeComplaintCount}
            </span>
          </button>

          {/* Quick Update Pipeline Map Button */}
          <button
            type="button"
            onClick={() => {
              const targetSeg =
                (selectedSegmentId ? segmentsById.get(selectedSegmentId) : null) ||
                segmentsByUtility.water[0];
              if (targetSeg) {
                openMapUpdateModal({
                  segmentId: targetSeg.id,
                  streetName: targetSeg.streetName,
                  wardNumber: targetSeg.wardNumber,
                  meanDepthM: targetSeg.meanDepthM,
                  diameterMm: targetSeg.diameterMm,
                  material: targetSeg.material,
                  isAbandoned: targetSeg.isAbandoned,
                  hasRecordedDrift: targetSeg.hasRecordedDrift,
                });
              }
            }}
            className="hidden md:inline-flex items-center gap-1 bg-[#090709]/85 border border-white/[0.1] hover:border-[#E196A1]/50 rounded-full px-2.5 py-1 text-[10.5px] font-mono text-[#F2C8CE] transition-colors shrink-0 whitespace-nowrap"
            title="Edit & update live pipeline map attributes"
          >
            <MapPin className="w-3 h-3 text-[#E196A1]" />
            <span>Update Map</span>
          </button>

          {/* Exhaustive Multi-Axis Stress Test Trigger -> Morphs to View Stress Report */}
          <button
            type="button"
            onClick={() => {
              if (stressSummary.status === 'idle') {
                runCitywideStressTest();
              } else if (stressSummary.status === 'completed') {
                setStressModalOpen(true);
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-mono font-semibold transition-all shrink-0 whitespace-nowrap border ${
              stressSummary.status === 'running'
                ? 'border-rose-400 bg-rose-500/25 text-rose-100 animate-pulse cursor-wait'
                : stressSummary.status === 'completed'
                ? 'border-[#ECC0C7] bg-gradient-to-b from-[#ECC0C7] via-[#DF97A2] to-[#CE7A87] text-[#170C10] shadow-[0_0_20px_rgba(225,150,161,0.35)] hover:brightness-105'
                : 'border-[#E196A1]/60 bg-gradient-to-b from-[#ECC0C7]/20 to-[#CE7A87]/10 text-[#F2C8CE] hover:border-[#ECC0C7]'
            }`}
            title={
              stressSummary.status === 'completed'
                ? 'Open 250-Condition Comprehensive Stress Test Report & Precautionary Plan'
                : 'Start progressive live stress wave across all loaded conduits'
            }
          >
            {stressSummary.status === 'completed' ? (
              <>
                <FileBarChart2 className="w-3 h-3" />
                <span>View Stress Report</span>
              </>
            ) : (
              <>
                <Flame className="w-3 h-3 text-[#ECC0C7]" />
                <span>
                  {stressSummary.status === 'running'
                    ? `Stressing ${stressSummary.progressPct}%`
                    : 'Test on Stress'}
                </span>
              </>
            )}
          </button>

          {stressSummary.status !== 'idle' && (
            <button
              type="button"
              onClick={resetStressTest}
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-mono border border-white/[0.14] bg-[#090709]/85 text-white/75 hover:text-white hover:border-rose-400/50 transition-colors shrink-0 whitespace-nowrap"
              title="Clear stress failure overlay & reset map back to initial state"
            >
              <RotateCcw className="w-3 h-3 text-[#E196A1]" />
              <span>Reset</span>
            </button>
          )}

          {loadingStatus && (
            <div className="hidden 2xl:block px-2 py-1 rounded-full bg-[#E196A1]/15 border border-[#E196A1]/30 text-[10px] font-mono text-[#F2C8CE] shrink-0 whitespace-nowrap">
              {loadingStatus}
            </div>
          )}
        </div>

        {/* Far Top-Right: Pill Segment ID / Street Search */}
        <div className="relative shrink-0 ml-auto">
          <div className="flex items-center gap-1.5 bg-[#090709]/90 border border-white/[0.12] focus-within:border-[#E196A1]/70 rounded-full px-2.5 py-1 transition-colors">
            <Search className="w-3.5 h-3.5 text-[#E196A1] shrink-0" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpenSearch(true);
              }}
              onFocus={() => setOpenSearch(true)}
              onBlur={() => setTimeout(() => setOpenSearch(false), 160)}
              placeholder="Search ID or street..."
              className="w-32 sm:w-40 md:w-44 xl:w-56 bg-transparent text-[11px] font-mono text-white placeholder:text-white/40 focus:outline-none"
            />
          </div>

          {openSearch && searchMatches.length > 0 && (
            <div className="cad-panel absolute right-0 top-9 w-80 max-h-64 overflow-y-auto custom-scrollbar z-50 p-1">
              {searchMatches.map((m) => {
                const um = UTILITY_BY_ID[m.utility];
                return (
                  <button
                    key={m.id}
                    onMouseDown={() => {
                      selectSegment(m.id, true);
                      setQuery('');
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/[0.06] flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: um.hex }} />
                      <span className="text-[12px] text-white truncate">{m.streetName}</span>
                    </div>
                    <span className="text-[10.5px] font-mono text-[#F2C8CE] shrink-0">
                      {m.id} ({m.meanDepthM >= 0 ? '+' : ''}{m.meanDepthM}m)
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
