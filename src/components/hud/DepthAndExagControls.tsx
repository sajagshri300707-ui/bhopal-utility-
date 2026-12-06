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
      {/* Left-Bottom: Vertical Exaggeration (1x-10x, default 5x) & Translucent Surface Alpha */}
      <div className="fixed left-2 bottom-2 z-30 w-56 cad-panel p-2.5 space-y-2.5 select-none">
        <div>
          <div className="flex items-center justify-between text-[12px] mb-1">
            <span className="text-[#9CA3AF] font-medium">Z Exaggeration</span>
            <span className="font-mono tabular text-[#F9FAFB] font-semibold">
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
            className="w-full accent-[#3B82F6] cursor-pointer"
          />
          <div className="flex justify-between text-[10px] font-mono text-[#6B7280] tabular">
            <span>1x True</span>
            <span>5x Default</span>
            <span>10x</span>
          </div>
        </div>

        <div className="pt-2 border-t border-[#2E333D]">
          <div className="flex items-center justify-between text-[12px] mb-1">
            <span className="text-[#9CA3AF] font-medium">Surface Alpha</span>
            <span className="font-mono tabular text-[#E5E7EB]">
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
            className="w-full accent-[#64748B] cursor-pointer"
          />
        </div>
      </div>

      {/* Right-Bottom: Vertical Depth Slice Control (shifts left cleanly whenever RightSegmentPanel is open) */}
      <aside
        className={`fixed bottom-2 z-30 cad-panel p-2.5 flex flex-col gap-2 w-48 select-none transition-all duration-200 ${
          selectedSegmentId ? 'right-[336px]' : 'right-2'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#2E333D] pb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
            Depth Slice
          </span>
          <button
            onClick={() => setDepthFocusM(null)}
            className={`px-1.5 py-0.5 text-[10px] font-mono rounded-[2px] border ${
              depthFocusM === null
                ? 'bg-[#2C313C] border-[#4B5563] text-[#F9FAFB]'
                : 'border-[#2E333D] text-[#9CA3AF] hover:text-[#F9FAFB]'
            }`}
          >
            All Z
          </button>
        </div>

        <div className="flex items-center gap-2.5 h-44">
          {/* Vertical range slider: +7.5m overhead at top down to -8.0m sewer at bottom */}
          <div className="relative h-full flex items-center justify-center w-6">
            <input
              type="range"
              min={-8.0}
              max={7.5}
              step={0.25}
              value={depthFocusM ?? -2.0}
              onChange={(e) => setDepthFocusM(parseFloat(e.target.value))}
              aria-label="Elevation and depth slice focus metres"
              className="w-40 accent-[#3B82F6] cursor-pointer"
              style={{
                transform: 'rotate(-90deg)',
                transformOrigin: 'center',
              }}
            />
          </div>

          {/* Clickable depth stratum ruler */}
          <div className="flex-1 flex flex-col justify-between h-full py-1">
            {DEPTH_MARKS.map((m) => {
              const active = depthFocusM !== null && Math.abs(depthFocusM - m.z) < 0.7;
              return (
                <button
                  key={m.label}
                  onClick={() => setDepthFocusM(m.z)}
                  className={`flex items-center gap-1.5 text-left text-[11px] font-mono rounded-[2px] px-1 py-0.5 transition-colors ${
                    active ? 'bg-[#262B36] text-[#F9FAFB]' : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: m.color }} />
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="text-[11px] font-mono tabular text-[#9CA3AF] border-t border-[#2E333D] pt-1 text-center">
          {depthFocusM === null
            ? 'All strata (+7.2..-8.0m)'
            : `Focus Z = ${depthFocusM >= 0 ? '+' : ''}${depthFocusM.toFixed(2)} m`}
        </div>
      </aside>
    </>
  );
}
