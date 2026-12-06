'use client';

import React from 'react';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';

const DEPTH_MARKS = [
  { z: 6.0, label: 'Power (+6.0m)', color: '#D97706' },
  { z: 4.1, label: 'Telecom (+4.1m)', color: '#14B8A6' },
  { z: -1.3, label: 'Gas (-1.3m)', color: '#EA580C' },
  { z: -2.0, label: 'Water (-2.0m)', color: '#3B82F6' },
  { z: -3.2, label: 'W-Trunk (-3.2m)', color: '#2563EB' },
  { z: -6.5, label: 'Sewer (-2..-8m)', color: '#A39857' },
];

export function DepthAndExagControls() {
  const {
    verticalExaggeration,
    depthFocusM,
    globeAlpha,
    selectedSegmentId,
    setVerticalExaggeration,
    setDepthFocusM,
    setGlobeAlpha,
  } = useGroundTruthStore();

  return (
    <>
      {/* Left-Bottom: Vertical Exaggeration (1x-10x) & Surface Alpha */}
      <div className="fixed left-3 bottom-3 z-30 w-60 cad-panel p-3 space-y-3 select-none">
        <div>
          <div className="flex items-center justify-between text-[11.5px] mb-1.5">
            <span className="text-white/60 font-medium">Z Exaggeration</span>
            <span className="font-mono tabular text-[#F2C8CE] font-semibold">
              {verticalExaggeration.toFixed(1)}x
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={10}
            step={0.5}
            value={verticalExaggeration}
            onChange={(e) => setVerticalExaggeration(parseFloat(e.target.value))}
            aria-label="Vertical exaggeration"
            className="w-full accent-[#E196A1] cursor-pointer"
          />
          <div className="flex justify-between text-[9.5px] font-mono text-white/40 tabular mt-0.5">
            <span>1x True</span>
            <span>5x Default</span>
            <span>10x</span>
          </div>
        </div>

        <div className="pt-2.5 border-t border-white/[0.08]">
          <div className="flex items-center justify-between text-[11.5px] mb-1.5">
            <span className="text-white/60 font-medium">Surface Alpha</span>
            <span className="font-mono tabular text-white">
              {Math.round(globeAlpha * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.05}
            max={0.6}
            step={0.05}
            value={globeAlpha}
            onChange={(e) => setGlobeAlpha(parseFloat(e.target.value))}
            aria-label="Ground surface translucency"
            className="w-full accent-[#E196A1] cursor-pointer"
          />
        </div>
      </div>

      {/* Right-Bottom: Vertical Depth Slice Control */}
      <aside
        className={`fixed bottom-3 z-30 cad-panel p-3 flex flex-col gap-2 w-52 select-none transition-all duration-200 ${
          selectedSegmentId ? 'right-[356px]' : 'right-3'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
          <span className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.14em] text-[#E196A1]">
            Depth Slice
          </span>
          <button
            onClick={() => setDepthFocusM(null)}
            className={`px-2 py-0.5 text-[10px] font-mono rounded-full border transition-colors ${
              depthFocusM === null
                ? 'bg-[#E196A1] border-[#E196A1] text-[#170C10] font-semibold'
                : 'border-white/[0.12] text-white/60 hover:text-white'
            }`}
          >
            All Z
          </button>
        </div>

        <div className="flex items-center gap-2.5 h-44">
          <div className="relative h-full flex items-center justify-center w-6">
            <input
              type="range"
              min={-8.0}
              max={7.5}
              step={0.25}
              value={depthFocusM ?? -2.0}
              onChange={(e) => setDepthFocusM(parseFloat(e.target.value))}
              aria-label="Elevation and depth slice focus metres"
              className="w-40 accent-[#E196A1] cursor-pointer"
              style={{
                transform: 'rotate(-90deg)',
                transformOrigin: 'center',
              }}
            />
          </div>

          <div className="flex-1 flex flex-col justify-between h-full py-1">
            {DEPTH_MARKS.map((m) => {
              const active = depthFocusM !== null && Math.abs(depthFocusM - m.z) < 0.7;
              return (
                <button
                  key={m.label}
                  onClick={() => setDepthFocusM(m.z)}
                  className={`flex items-center gap-2 text-left text-[10.5px] font-mono rounded-lg px-2 py-1 transition-colors ${
                    active ? 'bg-white/[0.08] text-white font-semibold' : 'text-white/55 hover:text-white'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: m.color }} />
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="text-[10.5px] font-mono tabular text-[#F2C8CE] border-t border-white/[0.08] pt-1.5 text-center">
          {depthFocusM === null
            ? 'All strata (+7.2..-8.0m)'
            : `Focus Z = ${depthFocusM >= 0 ? '+' : ''}${depthFocusM.toFixed(2)} m`}
        </div>
      </aside>
    </>
  );
}
