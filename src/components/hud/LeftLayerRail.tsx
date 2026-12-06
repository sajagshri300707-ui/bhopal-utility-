'use client';

import React from 'react';
import { CORE_UTILITIES } from '@/lib/constants/colors';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';

export function LeftLayerRail() {
  const {
    meta,
    visibleUtilities,
    loadedUtilities,
    showRisers,
    showRiskHeatmap,
    toggleUtility,
    setShowRisers,
    setShowRiskHeatmap,
  } = useGroundTruthStore();

  return (
    <aside className="fixed left-2 top-14 z-30 w-60 cad-panel flex flex-col select-none">
      <div className="px-2.5 py-2 border-b border-[#2E333D] flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
          Elevation &amp; Depth (Z)
        </span>
        <span className="text-[11px] font-mono text-[#6B7280]">1–5</span>
      </div>

      {/* Listed strictly top -> deep (+7.2m overhead down to -8.0m sewer) */}
      <div className="p-1.5 space-y-0.5">
        {CORE_UTILITIES.map((u) => {
          const active = visibleUtilities[u.id];
          const count = meta?.countsByUtility?.[u.id] || 0;
          const loaded = loadedUtilities[u.id];
          const fmtZ = (v: number) => `${v >= 0 ? '+' : ''}${v}`;
          const rangeText = `${fmtZ(u.depthBand[0])}..${fmtZ(u.depthBand[1])}m`;
          return (
            <button
              key={u.id}
              onClick={() => toggleUtility(u.id)}
              title={`Key ${u.keyHint}: Toggle ${u.label} (${rangeText})`}
              className={`w-full px-2 py-1.5 flex items-center justify-between text-left rounded-[2px] border transition-colors ${
                active
                  ? 'bg-[#222631] border-[#363C4A] text-[#F9FAFB]'
                  : 'bg-transparent border-transparent text-[#6B7280] hover:bg-[#1E222B]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <svg width="24" height="8" className="shrink-0">
                  <line
                    x1="0"
                    y1="4"
                    x2="24"
                    y2="4"
                    stroke={active ? u.hex : '#4B5563'}
                    strokeWidth={3}
                  />
                </svg>
                <div className="min-w-0">
                  <div className="text-[12px] font-medium leading-tight">{u.label}</div>
                  <div className="text-[10px] font-mono text-[#9CA3AF] tabular">
                    {rangeText} {u.depthM > 0 ? 'OH' : ''}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[11px] font-mono tabular text-[#9CA3AF]">
                  {loaded ? count.toLocaleString() : '...'}
                </div>
                <div className="text-[10px] font-mono text-[#6B7280]">[{u.keyHint}]</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Risers & Risk Overlay */}
      <div className="p-1.5 border-t border-[#2E333D] space-y-1">
        <button
          onClick={() => setShowRisers(!showRisers)}
          className={`w-full px-2 py-1.5 flex items-center justify-between text-[12px] rounded-[2px] border ${
            showRisers
              ? 'bg-[#222631] border-[#363C4A] text-[#E5E7EB]'
              : 'border-transparent text-[#6B7280] hover:bg-[#1E222B]'
          }`}
        >
          <span>Poles &amp; Risers</span>
          <span className="font-mono text-[11px] text-[#9CA3AF]">[M]</span>
        </button>

        <button
          onClick={() => setShowRiskHeatmap(!showRiskHeatmap)}
          className={`w-full px-2 py-1.5 flex items-center justify-between text-[12px] rounded-[2px] border ${
            showRiskHeatmap
              ? 'bg-[#2E1E20] border-[#DC2626] text-[#FCA5A5]'
              : 'border-transparent text-[#9CA3AF] hover:bg-[#1E222B]'
          }`}
        >
          <span className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-[1px] bg-[#EF4444]" />
            Critical Risk (&ge;72)
          </span>
          <span className="font-mono text-[11px]">[R]</span>
        </button>
      </div>
    </aside>
  );
}
