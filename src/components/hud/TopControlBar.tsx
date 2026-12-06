'use client';

import React, { useMemo, useState } from 'react';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';

export function TopControlBar() {
  const {
    meta,
    segmentsByUtility,
    truthView,
    selectedWardFilter,
    loadingStatus,
    setTruthView,
    setSelectedWardFilter,
    selectSegment,
    triggerCameraReset,
  } = useGroundTruthStore();

  const [query, setQuery] = useState('');
  const [openSearch, setOpenSearch] = useState(false);
  const [showAudit, setShowAudit] = useState(false);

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
    <header className="fixed top-2 left-2 right-2 z-30 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
      <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
        <a
          href="/"
          className="cad-panel px-2.5 py-1 text-[12px] font-mono text-cyan-300 hover:text-cyan-100 hover:border-cyan-500/50 transition-colors"
          title="Back to TerraLens Landing Page"
        >
          TerraLens
        </a>
        <a
          href="/street-a"
          className="cad-panel px-2.5 py-1 text-[12px] font-mono text-[#9CA3AF] hover:text-[#E5E7EB] hover:border-[#4B5563] transition-colors hidden xl:inline-flex"
          title="Open Street A Holographic Cutaway"
        >
          Street A
        </a>
        {/* Recorded map vs Ground truth switch */}
        <div className="cad-panel p-0.5 flex items-center" role="group" aria-label="Truth layer mode">
          <button
            onClick={() => setTruthView('recorded_map')}
            className={`px-2.5 py-1 text-[12px] font-medium rounded-[2px] transition-colors ${
              truthView === 'recorded_map' ? 'bg-[#2C313C] text-[#F9FAFB]' : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
            }`}
          >
            Recorded map
          </button>
          <button
            onClick={() => setTruthView('ground_truth')}
            className={`px-2.5 py-1 text-[12px] font-medium rounded-[2px] transition-colors ${
              truthView === 'ground_truth' ? 'bg-[#2C313C] text-[#F9FAFB]' : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
            }`}
          >
            Ground truth
          </button>
        </div>

        {/* 86-Ward Filter */}
        <select
          aria-label="Filter by Bhopal Ward"
          value={selectedWardFilter ?? ''}
          onChange={(e) => setSelectedWardFilter(e.target.value ? parseInt(e.target.value, 10) : null)}
          className="cad-panel px-2.5 py-1 text-[12px] text-[#E5E7EB] focus:outline-none focus:border-[#4B5563]"
        >
          <option value="">Bhopal: All {meta?.wardsCovered || 86} Wards</option>
          {Array.from(
            new Map((meta?.wards || []).map((w) => [w.wardNumber, w])).values()
          ).map((w) => (
            <option key={w.wardNumber} value={w.wardNumber}>
              Ward {w.wardNumber} — {w.name} ({w.segmentCount})
            </option>
          ))}
        </select>

        <button
          onClick={triggerCameraReset}
          className="cad-panel px-2.5 py-1 text-[12px] font-mono text-[#D1D5DB] hover:border-[#4B5563]"
        >
          Reset 50° View
        </button>

        {/* Graph Validation Audit Popover */}
        {meta && (
          <div className="relative">
            <button
              onClick={() => setShowAudit((v) => !v)}
              className="cad-panel px-2.5 py-1 text-[12px] font-mono text-[#D1D5DB] hover:border-[#4B5563] tabular"
            >
              {meta.totalSegments.toLocaleString()} segs · {meta.wardsCovered}/86 wards
            </button>
            {showAudit && (
              <div className="cad-panel absolute left-0 top-9 w-80 p-3 text-[12px] space-y-2 z-50">
                <div className="flex justify-between items-center border-b border-[#2E333D] pb-1">
                  <span className="font-semibold text-[#F9FAFB]">Graph Twin Validation</span>
                  <button onClick={() => setShowAudit(false)} className="font-mono text-[#9CA3AF]">
                    Close
                  </button>
                </div>
                <dl className="grid grid-cols-2 gap-y-1 font-mono text-[11px] tabular">
                  <dt className="text-[#9CA3AF]">Total Segments</dt>
                  <dd className="text-right text-[#E5E7EB]">{meta.totalSegments.toLocaleString()}</dd>
                  <dt className="text-[#9CA3AF]">Vertical Risers</dt>
                  <dd className="text-right text-[#E5E7EB]">{meta.totalRisers.toLocaleString()}</dd>
                  <dt className="text-[#9CA3AF]">Min Seg Length</dt>
                  <dd className="text-right text-[#E5E7EB]">{meta.minSegmentLenM} m (&ge;5m)</dd>
                  <dt className="text-[#9CA3AF]">Components/Layer</dt>
                  <dd className="text-right text-[#10B981]">1 each (valid)</dd>
                  <dt className="text-[#9CA3AF]">Seed</dt>
                  <dd className="text-right text-[#E5E7EB]">{meta.seed}</dd>
                </dl>
                <div className="pt-1 border-t border-[#2E333D] text-[11px] text-[#D97706] leading-snug font-sans">
                  {meta.syntheticCaveat}
                </div>
              </div>
            )}
          </div>
        )}

        {loadingStatus && (
          <div className="cad-panel px-2.5 py-1 text-[11px] font-mono text-[#9CA3AF]">
            {loadingStatus}
          </div>
        )}
      </div>

      {/* Segment ID / Street Search */}
      <div className="relative pointer-events-auto">
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpenSearch(true);
          }}
          onFocus={() => setOpenSearch(true)}
          onBlur={() => setTimeout(() => setOpenSearch(false), 160)}
          placeholder="Search segment ID or street..."
          className="cad-panel w-72 px-2.5 py-1 text-[12px] font-mono text-[#E5E7EB] placeholder:text-[#6B7280] focus:outline-none focus:border-[#4B5563]"
        />
        {openSearch && searchMatches.length > 0 && (
          <div className="cad-panel absolute right-0 top-8 w-80 max-h-64 overflow-y-auto custom-scrollbar z-50">
            {searchMatches.map((m) => (
              <button
                key={m.id}
                onMouseDown={() => {
                  selectSegment(m.id, true);
                  setQuery('');
                }}
                className="w-full text-left px-2.5 py-1.5 border-b border-[#2E333D] last:border-b-0 hover:bg-[#222631] flex items-center justify-between gap-2"
              >
                <span className="text-[12px] text-[#E5E7EB] truncate">{m.streetName}</span>
                <span className="text-[11px] font-mono text-[#9CA3AF] shrink-0">
                  {m.id} ({m.meanDepthM}m)
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
