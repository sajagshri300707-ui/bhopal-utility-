'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ClipboardList, MapPin, RotateCcw, Search } from 'lucide-react';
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
    truthView,
    selectedWardFilter,
    loadingStatus,
    lodgedComplaints,
    selectedSegmentId,
    segmentsById,
    hydrateOpsState,
    setTruthView,
    setSelectedWardFilter,
    selectSegment,
    triggerCameraReset,
    setComplaintsModalOpen,
    openMapUpdateModal,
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
      <div className="cad-panel px-3 py-2 flex flex-wrap items-center justify-between gap-2.5 pointer-events-auto">
        {/* Left: Terralens Brand + Route Pills + Truth Switch */}
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/"
            className="flex items-center gap-2 px-1.5 py-0.5 rounded-full hover:bg-white/[0.05] transition-colors group"
            title="Back to TerraLens Landing Page"
          >
            <TopBrandCompass />
            <span className="text-[15px] font-semibold tracking-tight text-white">
              Terra<span className="text-[#E196A1]">lens</span>
            </span>
          </a>

          <span className="hidden sm:block h-5 w-px bg-white/[0.1]" />

          <nav className="hidden lg:flex items-center gap-1 bg-[#090709]/80 border border-white/[0.08] p-0.5 rounded-full">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-white/[0.09] text-[#F2C8CE] font-medium">
              Bhopal 3D
            </span>
            <a
              href="/street-a"
              className="px-2.5 py-0.5 rounded-full text-[11px] font-mono text-white/60 hover:text-white transition-colors"
              title="Open Street A 3D Corridor Twin"
            >
              Street A
            </a>
          </nav>

          {/* Recorded map vs Ground truth pill switch */}
          <div
            className="bg-[#090709]/85 border border-white/[0.1] p-0.5 rounded-full flex items-center"
            role="group"
            aria-label="Truth layer mode"
          >
            <button
              onClick={() => setTruthView('recorded_map')}
              className={`px-3 py-1 text-[11.5px] font-medium rounded-full transition-all ${
                truthView === 'recorded_map'
                  ? 'bg-gradient-to-b from-[#ECC0C7] via-[#DF97A2] to-[#CE7A87] text-[#170C10] font-semibold shadow-sm'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              Recorded Map
            </button>
            <button
              onClick={() => setTruthView('ground_truth')}
              className={`px-3 py-1 text-[11.5px] font-medium rounded-full transition-all ${
                truthView === 'ground_truth'
                  ? 'bg-gradient-to-b from-[#ECC0C7] via-[#DF97A2] to-[#CE7A87] text-[#170C10] font-semibold shadow-sm'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              Ground Truth
            </button>
          </div>
        </div>

        {/* Center: Ward Filter + Reset View + Graph Audit Telemetry */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by Bhopal Ward"
            value={selectedWardFilter ?? ''}
            onChange={(e) => setSelectedWardFilter(e.target.value ? parseInt(e.target.value, 10) : null)}
            className="bg-[#090709]/90 border border-white/[0.1] hover:border-[#E196A1]/45 focus:border-[#E196A1] rounded-full px-3 py-1 text-[11.5px] text-white/90 focus:outline-none transition-colors cursor-pointer"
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
            className="inline-flex items-center gap-1.5 bg-[#090709]/85 border border-white/[0.1] hover:border-[#E196A1]/50 rounded-full px-3 py-1 text-[11.5px] font-mono text-white/80 hover:text-white transition-colors"
            title="Reset tilted 50° Bhopal overview camera"
          >
            <RotateCcw className="w-3 h-3 text-[#E196A1]" />
            <span>Reset 50°</span>
          </button>

          {meta && (
            <div className="relative">
              <button
                onClick={() => setShowAudit((v) => !v)}
                className="inline-flex items-center gap-2 bg-[#090709]/85 border border-white/[0.1] hover:border-[#E196A1]/50 rounded-full px-3 py-1 text-[11px] font-mono text-white/85 tabular transition-colors"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]" />
                <span>
                  {meta.totalSegments.toLocaleString()} segs · {meta.wardsCovered}/86 wards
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

          {loadingStatus && (
            <div className="px-2.5 py-1 rounded-full bg-[#E196A1]/15 border border-[#E196A1]/30 text-[10.5px] font-mono text-[#F2C8CE]">
              {loadingStatus}
            </div>
          )}

          {/* Active Lodged Complaints Console Button */}
          <button
            type="button"
            onClick={() => setComplaintsModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-rose-950/50 border border-rose-400/45 hover:border-rose-300 rounded-full px-3 py-1 text-[11px] font-mono text-rose-100 transition-colors"
            title="View all active lodged complaints & Ward Officer escalation logs"
          >
            <ClipboardList className="w-3.5 h-3.5 text-rose-300" />
            <span>Complaints</span>
            <span className="px-1.5 py-0.2 rounded-full bg-rose-500/30 text-rose-100 font-bold">
              {activeComplaintCount}
            </span>
          </button>

          {/* Quick Update Pipeline Map Button (active segment or quick picker) */}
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
            className="hidden xl:inline-flex items-center gap-1.5 bg-[#090709]/85 border border-white/[0.1] hover:border-[#E196A1]/50 rounded-full px-3 py-1 text-[11px] font-mono text-[#F2C8CE] transition-colors"
            title="Edit & update live pipeline map attributes"
          >
            <MapPin className="w-3 h-3 text-[#E196A1]" />
            <span>Update Map</span>
          </button>
        </div>

        {/* Right: Pill Segment ID / Street Search */}
        <div className="relative">
          <div className="flex items-center gap-2 bg-[#090709]/90 border border-white/[0.1] focus-within:border-[#E196A1]/70 rounded-full px-3 py-1 transition-colors">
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
              className="w-40 lg:w-48 xl:w-60 bg-transparent text-[11.5px] font-mono text-white placeholder:text-white/40 focus:outline-none"
            />
          </div>

          {openSearch && searchMatches.length > 0 && (
            <div className="cad-panel absolute right-0 top-10 w-80 max-h-64 overflow-y-auto custom-scrollbar z-50 p-1">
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
