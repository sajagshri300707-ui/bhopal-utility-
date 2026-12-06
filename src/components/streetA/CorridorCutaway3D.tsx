'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  UTILITY_CONFIG,
  type InspectionPoint,
  type StreetUtilityType,
} from '@/data/inspectionPoints';

interface CorridorCutaway3DProps {
  point: InspectionPoint;
  visibleUtilities: Record<StreetUtilityType, boolean>;
  autoRotate?: boolean;
  hideHint?: boolean;
}

/**
 * Dynamically builds a Three.js 3D holographic cutaway specifically for the given
 * InspectionPoint (showing only that street's real pipes, depths, diameters,
 * manhole shaft if present, soil base plane, and violation indicator).
 */
export function CorridorCutaway3D({
  point,
  visibleUtilities,
  autoRotate = false,
  hideHint = false,
}: CorridorCutaway3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040B1A');

    const visibleOverhead = point.pipes.filter((p) => visibleUtilities[p.utility] && p.depthM > 0);
    const maxOverheadY = visibleOverhead.length > 0 ? Math.max(...visibleOverhead.map((p) => p.depthM)) : 0;
    const hasOverhead = maxOverheadY > 0;

    const w = container.clientWidth || 560;
    const h = container.clientHeight || 420;
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    camera.position.set(hasOverhead ? -10.8 : -7.6, hasOverhead ? 6.2 : 3.4, hasOverhead ? 11.4 : 7.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    const buriedCenterY = -Math.min(2.6, Math.abs(point.summaryDepthM) * 0.65);
    controls.target.set(0, hasOverhead ? maxOverheadY * 0.25 : buriedCenterY, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 0.9;
    controls.update();

    const maxD = Math.max(3.6, point.bedrockDepthM);

    // Build Overhead Steel Utility Poles at both ends of cutaway when Power/Telecom overhead lines are present
    if (hasOverhead) {
      const poleTop = maxOverheadY + 0.55;
      const poleXs = [-3.6, 3.6];
      const avgLat = visibleOverhead.reduce((s, p) => s + p.lateralOffsetM, 0) / visibleOverhead.length;
      const poleZ = Math.max(-2.6, Math.min(2.6, avgLat));
      for (const px of poleXs) {
        const poleGeo = new THREE.CylinderGeometry(0.08, 0.11, poleTop - 0.16, 10);
        const poleMesh = new THREE.LineSegments(
          new THREE.WireframeGeometry(poleGeo),
          new THREE.LineBasicMaterial({ color: '#94A3B8', transparent: true, opacity: 0.72 })
        );
        poleMesh.position.set(px, (poleTop + 0.16) / 2, poleZ);
        scene.add(poleMesh);

        // Crossarms at each unique overhead conductor elevation
        for (const op of visibleOverhead) {
          const arm = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(px, op.depthM, op.lateralOffsetM - 0.35),
              new THREE.Vector3(px, op.depthM, op.lateralOffsetM + 0.35),
            ]),
            new THREE.LineBasicMaterial({ color: '#BAE6FD', transparent: true, opacity: 0.85 })
          );
          scene.add(arm);
        }
      }
    }

    // Subtle bedrock / bottom blueprint grid
    const baseGrid = new THREE.GridHelper(12, 16, '#1E3A8A', '#0D1F40');
    baseGrid.position.set(0, -maxD, 0);
    if (!Array.isArray(baseGrid.material)) {
      baseGrid.material.transparent = true;
      baseGrid.material.opacity = 0.45;
    }
    scene.add(baseGrid);

    // Transparent Cutaway Soil Prism Block Outline
    const blockGeo = new THREE.BoxGeometry(8.5, maxD, 6.4);
    const soilEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(blockGeo),
      new THREE.LineBasicMaterial({ color: '#0284C7', transparent: true, opacity: 0.35 })
    );
    soilEdges.position.set(0, -maxD / 2, 0);
    scene.add(soilEdges);

    // Road Slab on Top (y = 0)
    const roadSlab = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 0.16, 6.4),
      new THREE.MeshBasicMaterial({ color: '#1E293B', transparent: true, opacity: 0.3, depthWrite: false })
    );
    roadSlab.position.set(0, 0.08, 0);
    const roadWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(8.5, 0.16, 6.4)),
      new THREE.LineBasicMaterial({ color: '#67E8F9', transparent: true, opacity: 0.65 })
    );
    roadWire.position.copy(roadSlab.position);
    scene.add(roadSlab, roadWire);

    // Road center lane stripes
    for (let x = -3.4; x <= 3.4; x += 1.6) {
      const dash = new THREE.Mesh(
        new THREE.PlaneGeometry(0.85, 0.1),
        new THREE.MeshBasicMaterial({ color: '#E2E8F0', side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
      );
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.17, 0);
      scene.add(dash);
    }

    // Groundwater translucent plane if groundwaterLevelM <= maxD
    if (point.groundwaterLevelM <= maxD) {
      const gwMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(8.4, 6.3),
        new THREE.MeshBasicMaterial({
          color: '#0EA5E9',
          transparent: true,
          opacity: 0.1,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      gwMesh.rotation.x = -Math.PI / 2;
      gwMesh.position.set(0, -point.groundwaterLevelM, 0);
      scene.add(gwMesh);
    }

    // Build Vertical Manhole Shaft if present at this place
    if (point.manhole) {
      const mhX = 1.6;
      const mhZ = point.pipes.find((p) => p.utility === 'sewer')?.lateralOffsetM ?? 0;
      const r = point.manhole.chamberDiameterMm / 2000;
      const hShaft = point.manhole.invertDepthM + 0.18;
      const cylGeo = new THREE.CylinderGeometry(r, r, hShaft, 18, 5, true);
      const wire = new THREE.LineSegments(
        new THREE.WireframeGeometry(cylGeo),
        new THREE.LineBasicMaterial({ color: '#93C5FD', transparent: true, opacity: 0.65 })
      );
      wire.position.set(mhX, 0.18 - hShaft / 2, mhZ);
      scene.add(wire);

      const lid = new THREE.Mesh(
        new THREE.RingGeometry(r * 0.55, r * 1.04, 20),
        new THREE.MeshBasicMaterial({ color: '#BAE6FD', side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
      );
      lid.rotation.x = -Math.PI / 2;
      lid.position.set(mhX, 0.19, mhZ);
      scene.add(lid);
    }

    // Build ONLY the actual pipes present at this location with exact depth & scaled diameters
    const pipeLen = 8.4;
    const beaconMeshes: THREE.Mesh[] = [];

    for (const pipe of point.pipes) {
      if (!visibleUtilities[pipe.utility]) continue;
      const cfg = UTILITY_CONFIG[pipe.utility];
      const color = new THREE.Color(cfg.hex);
      const isOh = pipe.depthM >= 0;
      const radius = isOh
        ? Math.max(0.045, Math.min(0.085, pipe.diameterMm / 650))
        : Math.max(0.08, Math.min(0.42, pipe.diameterMm / 1200));
      const yPos = pipe.depthM;
      const zPos = pipe.lateralOffsetM;
      const isAnchor = pipe.id === point.id;

      // Cross-crossing pipes skew slightly across corridor if same street has perpendicular junction
      const isCrossPipe = !isOh && pipe.utility === 'water' && point.kind === 'crossing' && pipe.id !== point.id;
      const cylGeo = new THREE.CylinderGeometry(radius, radius, pipeLen, 18, 6, true);

      const body = new THREE.Mesh(
        cylGeo,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: pipe.status === 'abandoned' ? 0.12 : isAnchor ? 0.34 : 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const wire = new THREE.Mesh(
        cylGeo,
        new THREE.MeshBasicMaterial({
          color,
          wireframe: true,
          transparent: true,
          opacity: isAnchor ? 0.85 : 0.6,
        })
      );

      // Cutaway end rings
      const capGeo = new THREE.RingGeometry(radius * 0.74, radius * 1.05, 24);
      const capMat = new THREE.MeshBasicMaterial({
        color: color.clone().lerp(new THREE.Color('#ffffff'), isAnchor ? 0.5 : 0.28),
        side: THREE.DoubleSide,
      });
      const capA = new THREE.Mesh(capGeo, capMat);
      capA.position.y = pipeLen / 2;
      capA.rotation.x = Math.PI / 2;
      const capB = new THREE.Mesh(capGeo, capMat);
      capB.position.y = -pipeLen / 2;
      capB.rotation.x = Math.PI / 2;

      const pipeGroup = new THREE.Group();
      pipeGroup.add(body, wire, capA, capB);
      pipeGroup.position.set(0, yPos, zPos);
      pipeGroup.rotation.z = Math.PI / 2;
      if (isCrossPipe) pipeGroup.rotation.y = Math.PI / 4;
      scene.add(pipeGroup);

      // Vertical surface drop tick
      const tick = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-4.2, 0.16, zPos),
          new THREE.Vector3(-4.2, yPos, zPos),
        ]),
        new THREE.LineBasicMaterial({ color: cfg.hex, transparent: true, opacity: 0.6 })
      );
      scene.add(tick);

      // Active pulse collar on primary/anchor pipe
      if (isAnchor || point.pipes.length === 1) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(radius + 0.14, 0.028, 10, 28),
          new THREE.MeshBasicMaterial({ color: '#67E8F9', transparent: true, opacity: 0.9 })
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0, yPos, zPos);
        scene.add(ring);
        beaconMeshes.push(ring);
      }
    }

    // Clearance violation line in 3D space between violating pair
    for (const clr of point.clearances) {
      if (clr.passed) continue;
      const pA = point.pipes.find((p) => p.utility === clr.utilityA);
      const pB = point.pipes.find((p) => p.utility === clr.utilityB);
      if (!pA || !pB) continue;
      const alertLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-1.4, pA.depthM, pA.lateralOffsetM),
          new THREE.Vector3(-1.4, pB.depthM, pB.lateralOffsetM),
        ]),
        new THREE.LineBasicMaterial({ color: '#EF4444' })
      );
      scene.add(alertLine);
    }

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 560;
      const nh = container.clientHeight || 420;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);
    const resizeObs =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => onResize()) : null;
    resizeObs?.observe(container);

    let animId = 0;
    const renderLoop = (now: number) => {
      animId = requestAnimationFrame(renderLoop);
      const pulse = 1 + Math.sin(now * 0.005) * 0.14;
      for (const b of beaconMeshes) b.scale.set(pulse, pulse, pulse);
      controls.update();
      renderer.render(scene, camera);
    };
    animId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(animId);
      resizeObs?.disconnect();
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [point, visibleUtilities, autoRotate]);

  return (
    <div className="relative w-full h-full min-h-[260px] bg-[#040B1A] rounded-[2px] overflow-hidden border border-cyan-500/25">
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      {!hideHint && (
        <div className="pointer-events-none absolute top-2 left-2.5 text-[10px] font-mono text-cyan-300/85 bg-[#040B1A]/80 px-2 py-0.5 border border-cyan-500/30 rounded-[2px]">
          3D CORRIDOR CUTAWAY · DRAG TO ORBIT · {point.pipes.length} CONDUIT(S)
        </div>
      )}
    </div>
  );
}
