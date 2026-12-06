'use client';

import React from 'react';
import {
  Activity,
  Eye,
  EyeOff,
  FileBarChart2,
  Flame,
  FastForward,
  RotateCcw,
} from 'lucide-react';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';

export function StressDemoOverlay() {
  const {
    stressSummary,
    stressModalOpen,
    stressRedMapActive,
    stressSuiteReport,
    setStressModalOpen,
    setStressRedMapActive,
    skipStressWaveToEnd,
    runCitywideStressTest,
    resetStressTest,
  } = useGroundTruthStore();

  if (stressSummary.status === 'idle' || stressModalOpen) return null;

  const isRunning = stressSummary.status === 'running';
  const total = Math.max(1, stressSummary.totalCount);
  const failedPct = ((stressSummary.failedCountAtCurrentLoad / total) * 100).toFixed(1);

  if (!isRunning) {
    return (
      <div className="fixed top-[64px] left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
        <div className="cad-panel border-rose-500/40 bg-[#0D090B]/95 px-3 py-1.5 flex items-center gap-2.5 shadow-[0_14px_40px_rgba(220,38,38,0.22)] whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_10px_#EF4444]" />
          <span className="text-[11px] font-mono text-white/90">
            <strong className="text-rose-300">100% Conduits Failed</strong>
            <span className="text-white/40"> · </span>
            <span className="text-[#F2C8CE]">
              {stressSuiteReport ? `${stressSuiteReport.totalRollup.failed}/250 Conditions Flagged` : '250 Conditions'}
            </span>
          </span>

          <button
            type="button"
            onClick={() => setStressRedMapActive(!stressRedMapActive)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border transition-colors ${
              stressRedMapActive
                ? 'border-rose-400/60 bg-rose-500/20 text-rose-100'
                : 'border-white/[0.12] bg-white/[0.04] text-white/65 hover:text-white'
            }`}
            title="Toggle glowing red stress failure overlay on the 3D globe"
          >
            {stressRedMapActive ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            <span>Red Map: {stressRedMapActive ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={runCitywideStressTest}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border border-white/[0.12] bg-white/[0.04] text-white/75 hover:text-white transition-colors"
            title="Replay progressive red failure wave demo"
          >
            <RotateCcw className="w-3 h-3 text-[#E196A1]" />
            <span>Re-Run</span>
          </button>

          <button
            type="button"
            onClick={resetStressTest}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border border-white/[0.12] bg-white/[0.04] text-white/75 hover:text-white hover:border-rose-400/50 transition-colors"
            title="Clear red failure overlay & reset back to default view"
          >
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={() => setStressModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-b from-[#ECC0C7] via-[#DF97A2] to-[#CE7A87] text-[#170C10] text-[10.5px] font-semibold hover:brightness-105 transition-all"
          >
            <FileBarChart2 className="w-3 h-3" />
            <span>View Stress Report</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed top-[64px] left-1/2 -translate-x-1/2 z-30 w-[470px] max-w-[92vw] pointer-events-auto">
      <div className="cad-panel border-rose-500/50 bg-[#0D090B]/95 p-3 space-y-2 shadow-[0_18px_52px_rgba(239,68,68,0.28)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping shrink-0" />
            <span className="text-[10.5px] font-mono font-bold uppercase tracking-[0.14em] text-rose-300 flex items-center gap-1.5 truncate">
              <Flame className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              Live Citywide Stress Cascade · Turning Failing Conduits Red
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={skipStressWaveToEnd}
              className="px-2 py-0.5 rounded-full border border-white/[0.14] bg-white/[0.06] hover:border-[#E196A1] text-[9.5px] font-mono text-white/80 hover:text-white inline-flex items-center gap-1 transition-colors"
              title="Skip remaining animation waves straight to 100% completion"
            >
              <FastForward className="w-2.5 h-2.5" />
              <span>Skip</span>
            </button>
            <button
              type="button"
              onClick={resetStressTest}
              className="px-2 py-0.5 rounded-full border border-white/[0.14] bg-white/[0.04] hover:border-rose-400/55 text-[9.5px] font-mono text-white/70 hover:text-white transition-colors"
              title="Cancel live sweep & reset map"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="text-[10.5px] font-mono text-[#F2C8CE] truncate">
          {stressSummary.currentWaveTitle}
        </div>

        <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
          <div className="rounded-lg bg-[#090709] border border-white/[0.08] px-2.5 py-1.5">
            <div className="text-[8.5px] text-white/45">Applied Load</div>
            <div className="text-[13px] font-bold text-[#ECC0C7] tabular">
              {stressSummary.currentLoadMultiplier.toFixed(2)}x <span className="text-[9px] text-white/40">/ 3.60x</span>
            </div>
          </div>
          <div className="rounded-lg bg-[#090709] border border-rose-500/30 px-2.5 py-1.5">
            <div className="text-[8.5px] text-rose-300/80">Failing Now (Red)</div>
            <div className="text-[13px] font-bold text-rose-400 tabular">
              {stressSummary.failedCountAtCurrentLoad.toLocaleString()}{' '}
              <span className="text-[9px] text-rose-200/75">({failedPct}%)</span>
            </div>
          </div>
          <div className="rounded-lg bg-[#090709] border border-white/[0.08] px-2.5 py-1.5">
            <div className="text-[8.5px] text-white/45">Suite Matrix</div>
            <div className="text-[13px] font-bold text-white tabular flex items-center gap-1">
              <Activity className="w-3 h-3 text-rose-400" />
              {stressSummary.conditionsEvaluated}/250
            </div>
          </div>
        </div>

        <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-rose-500 to-red-600 transition-all duration-300"
            style={{ width: `${stressSummary.progressPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
