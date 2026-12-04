'use client';

import React, { useEffect } from 'react';
import { BhopalCesiumViewport } from '@/components/map/BhopalCesiumViewport';
import { TopControlBar } from '@/components/hud/TopControlBar';
import { LeftLayerRail } from '@/components/hud/LeftLayerRail';
import { RightSegmentPanel } from '@/components/hud/RightSegmentPanel';
import { DepthAndExagControls } from '@/components/hud/DepthAndExagControls';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';

export default function BhopalXRayTwinPage() {
  const {
    loadGraphTwin,
    loadError,
    toggleUtility,
    setShowRiskHeatmap,
    setShowRisers,
    showRiskHeatmap,
    showRisers,
    selectSegment,
  } = useGroundTruthStore();

  useEffect(() => {
    loadGraphTwin();
  }, [loadGraphTwin]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '1') toggleUtility('water');
      else if (e.key === '2') toggleUtility('sewage');
      else if (e.key === '3') toggleUtility('electricity');
      else if (e.key === '4') toggleUtility('gas');
      else if (e.key === '5') toggleUtility('telecom');
      else if (e.key === 'r' || e.key === 'R') setShowRiskHeatmap(!showRiskHeatmap);
      else if (e.key === 'm' || e.key === 'M') setShowRisers(!showRisers);
      else if (e.key === 'Escape') selectSegment(null, false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleUtility, setShowRiskHeatmap, setShowRisers, showRiskHeatmap, showRisers, selectSegment]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#080A0F] text-[#E5E7EB]">
      <BhopalCesiumViewport />
      <TopControlBar />
      <LeftLayerRail />
      <RightSegmentPanel />
      <DepthAndExagControls />

      {loadError && (
        <div className="fixed bottom-14 left-1/2 -translate-x-1/2 z-50 cad-panel px-4 py-2 text-[12px] font-mono text-[#FCA5A5] border-[#DC2626]">
          Load error: {loadError}
        </div>
      )}
    </main>
  );
}
