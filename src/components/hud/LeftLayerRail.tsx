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
    <aside className="fixed left-3 top-[68px] z-30 w-64 cad-panel flex flex-col select-none overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-white/[0.08] flex items-center justify-between bg-white/[0.02]">
        <span className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.14em] text-[#E196A1]">
          Elevation Stack (Z)
        </span>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-white/55">
          1–5
        </span>
      </div>

      {/* Listed strictly top -> deep (+7.2m overhead down to -8.0m sewer) */}
      <div className="p-2 space-y-1">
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
              className={`w-full px-2.5 py-2 flex items-center justify-between text-left rounded-xl border transition-all ${
                active
                  ? 'bg-white/[0.06] border-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
                  : 'bg-transparent border-transparent text-white/35 hover:bg-white/[0.03]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-5 h-1.5 rounded-full shrink-0 transition-opacity"
                  style={{
                    backgroundColor: active ? u.hex : '#4B5563',
                    boxShadow: active ? `0 0 10px ${u.hex}` : 'none',
                  }}
                />
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold leading-tight">{u.label}</div>
                  <div className="text-[10px] font-mono text-white/50 tabular">
                    {rangeText} {u.depthM > 0 ? 'OH' : 'BGL'}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
                <div className="text-[10.5px] font-mono tabular text-white/75">
                  {loaded ? count.toLocaleString() : '...'}
                </div>
                <span className="text-[9px] font-mono px-1.5 rounded bg-white/[0.05] text-white/45">
                  {u.keyHint}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Risers & Risk Overlay */}
      <div className="p-2 border-t border-white/[0.08] space-y-1 bg-white/[0.015]">
        <button
          onClick={() => setShowRisers(!showRisers)}
          className={`w-full px-2.5 py-1.5 flex items-center justify-between text-[11.5px] rounded-xl border transition-all ${
            showRisers
              ? 'bg-white/[0.06] border-white/[0.12] text-white'
              : 'border-transparent text-white/45 hover:bg-white/[0.03]'
          }`}
        >
          <span>Poles &amp; Risers</span>
          <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-white/[0.06] text-white/60">M</span>
        </button>

        <button
          onClick={() => setShowRiskHeatmap(!showRiskHeatmap)}
          className={`w-full px-2.5 py-1.5 flex items-center justify-between text-[11.5px] rounded-xl border transition-all ${
            showRiskHeatmap
              ? 'bg-rose-950/50 border-rose-500/60 text-rose-200'
              : 'border-transparent text-white/60 hover:bg-white/[0.03]'
          }`}
        >
          <span className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_#F43F5E]" />
            Critical Risk (&ge;72)
          </span>
          <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-white/[0.06]">R</span>
        </button>
      </div>
    </aside>
  );
}
