'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  INSPECTION_POINTS,
  UTILITY_CONFIG,
  type InspectionPoint,
  type StreetUtilityType,
} from '@/data/inspectionPoints';

interface StreetAScene3DProps {
  visibleUtilities: Record<StreetUtilityType, boolean>;
  selectedPointId: string | null;
  onSelectPoint: (id: string) => void;
  showRoadSlab?: boolean;
  isModalOpen: boolean;
}

const DEFAULT_CAM_POS = new THREE.Vector3(-14.2, 6.8, 16.5);
const DEFAULT_CAM_TARGET = new THREE.Vector3(0.6, 0.8, 0.0);

function buildWireframeTube(
  start: THREE.Vector3,
  end: THREE.Vector3,
  radius: number,
  hexColor: string,
  segments = 18
): THREE.Group {
  const group = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(end, start);
  const length = dir.length();
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);

  const color = new THREE.Color(hexColor);
  const cylGeo = new THREE.CylinderGeometry(radius, radius, length, segments, Math.max(4, Math.round(length * 0.9)), true);

  // Translucent luminous tube wall
  const bodyMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const bodyMesh = new THREE.Mesh(cylGeo, bodyMat);

  // Crisp holographic wireframe ribs
  const wireMat = new THREE.MeshBasicMaterial({
    color,
    wireframe: true,
    transparent: true,
    opacity: 0.58,
  });
  const wireMesh = new THREE.Mesh(cylGeo, wireMat);

  // Bright end-cap rings at both openings (like Blender cutaway rings)
  const ringGeo = new THREE.RingGeometry(radius * 0.78, radius * 1.05, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: color.clone().lerp(new THREE.Color('#ffffff'), 0.35),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  const capA = new THREE.Mesh(ringGeo, ringMat);
  capA.position.y = length / 2;
  capA.rotation.x = Math.PI / 2;

  const capB = new THREE.Mesh(ringGeo, ringMat);
  capB.position.y = -length / 2;
  capB.rotation.x = Math.PI / 2;

  group.add(bodyMesh, wireMesh, capA, capB);
  group.position.copy(mid);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  return group;
}

function buildWireframeManhole(x: number, z: number, bottomY: number): THREE.Group {
  const group = new THREE.Group();
  const radius = 0.68;
  const topY = 0.24;
  const height = topY - bottomY;

  const cyanWireMat = new THREE.LineBasicMaterial({
    color: '#93C5FD',
    transparent: true,
    opacity: 0.62,
  });

  // Main cylinder shaft wireframe ribs
  const cylGeo = new THREE.CylinderGeometry(radius, radius, height, 20, 6, true);
  const wireGeo = new THREE.WireframeGeometry(cylGeo);
  const shaftLines = new THREE.LineSegments(wireGeo, cyanWireMat);
  shaftLines.position.set(x, (topY + bottomY) / 2, z);
  group.add(shaftLines);

  // Inner faint core cylinder
  const coreMesh = new THREE.Mesh(
    cylGeo,
    new THREE.MeshBasicMaterial({
      color: '#1E3A8A',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  coreMesh.position.copy(shaftLines.position);
  group.add(coreMesh);

  // Manhole cast-iron lid at surface
  const coverRing = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.55, radius * 1.05, 24),
    new THREE.MeshBasicMaterial({ color: '#BAE6FD', side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  coverRing.rotation.x = -Math.PI / 2;
  coverRing.position.set(x, topY + 0.02, z);
  group.add(coverRing);

  // Ladder rungs down the shaft interior
  for (let y = topY - 0.35; y > bottomY + 0.3; y -= 0.45) {
    const rungPts = [new THREE.Vector3(x - 0.22, y, z + radius * 0.75), new THREE.Vector3(x + 0.22, y, z + radius * 0.75)];
    const rungGeo = new THREE.BufferGeometry().setFromPoints(rungPts);
    group.add(new THREE.Line(rungGeo, new THREE.LineBasicMaterial({ color: '#67E8F9', transparent: true, opacity: 0.75 })));
  }

  return group;
}

export function StreetAScene3D({
  visibleUtilities,
  selectedPointId,
  onSelectPoint,
  showRoadSlab = true,
  isModalOpen,
}: StreetAScene3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const utilityGroupsRef = useRef<Record<StreetUtilityType, THREE.Group> | null>(null);
  const slabGroupRef = useRef<THREE.Group | null>(null);
  const markerObjectsRef = useRef<
    {
      point: InspectionPoint;
      root: THREE.Group;
      hitMesh: THREE.Mesh;
      rings: THREE.Mesh[];
      halo: THREE.Mesh;
    }[]
  >([]);

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const camAnimRef = useRef<{
    active: boolean;
    startTime: number;
    duration: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
  } | null>(null);

  const selectedRef = useRef<string | null>(selectedPointId);
  selectedRef.current = selectedPointId;

  const [hoveredInfo, setHoveredInfo] = useState<{
    point: InspectionPoint;
    x: number;
    y: number;
  } | null>(null);
  const hoveredIdRef = useRef<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#050A18');
    scene.fog = new THREE.FogExp2('#050A18', 0.014);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 200);
    camera.position.copy(DEFAULT_CAM_POS);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_CAM_TARGET);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.minDistance = 4;
    controls.maxDistance = 42;
    controls.update();
    controlsRef.current = controls;

    // 1. Subtle Blueprint Grid Plane beneath deep sewer level
    const grid = new THREE.GridHelper(34, 34, '#1E3A8A', '#0F2347');
    grid.position.set(0, -4.6, 0);
    if (Array.isArray(grid.material)) {
      grid.material.forEach((m) => { m.transparent = true; m.opacity = 0.45; });
    } else {
      grid.material.transparent = true;
      grid.material.opacity = 0.45;
    }
    scene.add(grid);

    // 2. Transparent Holographic Road Slab on top + Curbs + Lane Stripes + Leader Drops
    const slabGroup = new THREE.Group();
    const roadLen = 28;
    const roadWidth = 9.4;

    const asphaltSlab = new THREE.Mesh(
      new THREE.BoxGeometry(roadLen, 0.18, roadWidth),
      new THREE.MeshBasicMaterial({ color: '#1E293B', transparent: true, opacity: 0.22, depthWrite: false })
    );
    asphaltSlab.position.set(1.2, 0.08, 0);
    slabGroup.add(asphaltSlab);

    const slabWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(roadLen, 0.18, roadWidth)),
      new THREE.LineBasicMaterial({ color: '#67E8F9', transparent: true, opacity: 0.45 })
    );
    slabWire.position.copy(asphaltSlab.position);
    slabGroup.add(slabWire);

    // Subtle deck subdivision grid lines on road top
    const deckGrid = new THREE.GridHelper(roadLen, 20, '#38BDF8', '#1E3A5F');
    deckGrid.scale.set(1, 1, roadWidth / roadLen);
    deckGrid.position.set(1.2, 0.18, 0);
    (deckGrid.material as THREE.Material).transparent = true;
    (deckGrid.material as THREE.Material).opacity = 0.28;
    slabGroup.add(deckGrid);

    // Left & Right raised concrete sidewalk curb aprons
    for (const sideZ of [-5.25, 5.25]) {
      const curbBox = new THREE.BoxGeometry(roadLen, 0.28, 1.15);
      const curbMesh = new THREE.Mesh(
        curbBox,
        new THREE.MeshBasicMaterial({ color: '#334155', transparent: true, opacity: 0.18, depthWrite: false })
      );
      curbMesh.position.set(1.2, 0.14, sideZ);
      const curbEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(curbBox),
        new THREE.LineBasicMaterial({ color: '#94A3B8', transparent: true, opacity: 0.45 })
      );
      curbEdges.position.copy(curbMesh.position);
      slabGroup.add(curbMesh, curbEdges);
    }

    // Road center white dashed lines
    for (let x = -11.5; x <= 13.5; x += 2.6) {
      const dash = new THREE.Mesh(
        new THREE.PlaneGeometry(1.3, 0.14),
        new THREE.MeshBasicMaterial({ color: '#E2E8F0', side: THREE.DoubleSide, transparent: true, opacity: 0.42 })
      );
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.19, 0);
      slabGroup.add(dash);
    }

    scene.add(slabGroup);
    slabGroupRef.current = slabGroup;

    // 3. Two Wireframe Manholes (matching screenshot left & right manholes)
    scene.add(buildWireframeManhole(-6.4, -2.95, -3.7));
    scene.add(buildWireframeManhole(6.8, 2.75, -4.15));

    // 4. Color-Coded Buried Utility Pipes (Water Blue, Electric Red, Data Green, Gas Yellow, Sewer Brown)
    const utilityGroups: Record<StreetUtilityType, THREE.Group> = {
      water: new THREE.Group(),
      electric: new THREE.Group(),
      data: new THREE.Group(),
      gas: new THREE.Group(),
      sewer: new THREE.Group(),
    };

    // WATER (Blue): 300mm Main Trunk + Curb Distribution Line + Crossing Spur
    utilityGroups.water.add(
      buildWireframeTube(new THREE.Vector3(-12.5, -1.8, -2.4), new THREE.Vector3(14.8, -1.85, -2.4), 0.24, UTILITY_CONFIG.water.hex),
      buildWireframeTube(new THREE.Vector3(-12.5, -1.7, -3.45), new THREE.Vector3(9.5, -1.7, -3.45), 0.15, UTILITY_CONFIG.water.hex),
      buildWireframeTube(new THREE.Vector3(1.1, -1.88, -2.4), new THREE.Vector3(1.1, -1.88, 1.2), 0.16, UTILITY_CONFIG.water.hex)
    );

    // ELECTRIC (Red, Overhead +Z on Poles): 11kV Three-Phase & LT Circuit + Cross-Street Span at P-03 + Terminal Bend at P-09
    utilityGroups.electric.add(
      buildWireframeTube(new THREE.Vector3(-12.5, 5.5, -1.1), new THREE.Vector3(12.4, 5.35, -1.1), 0.075, UTILITY_CONFIG.electric.hex, 12),
      buildWireframeTube(new THREE.Vector3(-12.5, 4.95, -1.55), new THREE.Vector3(8.8, 4.95, -1.55), 0.06, UTILITY_CONFIG.electric.hex, 12),
      buildWireframeTube(new THREE.Vector3(-1.8, 5.2, -1.1), new THREE.Vector3(-1.8, 5.2, 1.55), 0.065, UTILITY_CONFIG.electric.hex, 12),
      buildWireframeTube(new THREE.Vector3(12.4, 5.35, -1.1), new THREE.Vector3(14.5, 5.35, -3.6), 0.07, UTILITY_CONFIG.electric.hex, 12)
    );
    // Overhead Utility Poles with Crossarms carrying Electric (+5.5m) & Telecom (+4.0m) along Street A
    for (const px of [-9.2, -1.8, 5.4, 12.4]) {
      const poleMesh = buildWireframeTube(new THREE.Vector3(px, 0.25, -1.25), new THREE.Vector3(px, 5.85, -1.25), 0.11, '#94A3B8', 12);
      const hvArm = buildWireframeTube(new THREE.Vector3(px, 5.45, -1.75), new THREE.Vector3(px, 5.45, -0.75), 0.045, '#BAE6FD', 8);
      const telArm = buildWireframeTube(new THREE.Vector3(px, 4.05, -1.25), new THREE.Vector3(px, 4.05, 0.55), 0.04, '#67E8F9', 8);
      utilityGroups.electric.add(poleMesh, hvArm);
      utilityGroups.data.add(telArm);
    }

    // DATA (Green, Overhead Aerial Fiber +Z): Dual ADSS Fiber + P-03 Crossover Sag + Telemetry Span to P-08
    utilityGroups.data.add(
      buildWireframeTube(new THREE.Vector3(-12.5, 4.1, -0.25), new THREE.Vector3(14.8, 4.0, -0.25), 0.06, UTILITY_CONFIG.data.hex, 12),
      buildWireframeTube(new THREE.Vector3(-12.5, 3.75, 0.25), new THREE.Vector3(12.2, 3.75, 0.25), 0.055, UTILITY_CONFIG.data.hex, 12),
      buildWireframeTube(new THREE.Vector3(-1.8, 4.55, 0.25), new THREE.Vector3(-1.8, 4.55, 1.35), 0.05, UTILITY_CONFIG.data.hex, 12),
      buildWireframeTube(new THREE.Vector3(10.9, 3.95, -0.25), new THREE.Vector3(10.9, 3.95, 1.5), 0.045, UTILITY_CONFIG.data.hex, 12)
    );

    // GAS (Yellow): MP-Gas Main + Jog toward P-03 Electric Conflict
    utilityGroups.gas.add(
      buildWireframeTube(new THREE.Vector3(-12.5, -1.42, 1.45), new THREE.Vector3(14.8, -1.38, 1.45), 0.17, UTILITY_CONFIG.gas.hex),
      buildWireframeTube(new THREE.Vector3(-4.0, -1.45, 1.45), new THREE.Vector3(-1.8, -1.42, 0.9), 0.15, UTILITY_CONFIG.gas.hex),
      buildWireframeTube(new THREE.Vector3(-1.8, -1.42, 0.9), new THREE.Vector3(1.5, -1.44, 1.45), 0.15, UTILITY_CONFIG.gas.hex)
    );

    // SEWER (Brown): Deep Sloping Gravity Trunk + Manhole Connector Lateral
    utilityGroups.sewer.add(
      buildWireframeTube(new THREE.Vector3(-12.5, -3.25, 2.75), new THREE.Vector3(14.8, -3.95, 2.75), 0.30, UTILITY_CONFIG.sewer.hex),
      buildWireframeTube(new THREE.Vector3(-6.4, -3.4, -2.95), new THREE.Vector3(-6.4, -3.45, 2.75), 0.24, UTILITY_CONFIG.sewer.hex),
      buildWireframeTube(new THREE.Vector3(-1.8, -2.35, 1.35), new THREE.Vector3(-1.8, -3.48, 2.75), 0.20, UTILITY_CONFIG.sewer.hex)
    );

    for (const u of Object.keys(utilityGroups) as StreetUtilityType[]) {
      scene.add(utilityGroups[u]);
    }
    utilityGroupsRef.current = utilityGroups;

    // 5. Clickable Glowing Pulsing Marker Nodes (P-01 .. P-09)
    const markers: typeof markerObjectsRef.current = [];
    for (const pt of INSPECTION_POINTS) {
      const root = new THREE.Group();
      root.position.set(pt.scenePosition[0], pt.scenePosition[1], pt.scenePosition[2]);

      const primaryColor = new THREE.Color(UTILITY_CONFIG[pt.primaryUtility].hex);
      const coreMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 18, 18),
        new THREE.MeshBasicMaterial({ color: primaryColor })
      );
      root.add(coreMesh);

      // Vertical holographic drop-line up to road surface
      const dropLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0.22 - pt.scenePosition[1], 0),
        ]),
        new THREE.LineBasicMaterial({ color: '#67E8F9', transparent: true, opacity: 0.45 })
      );
      root.add(dropLine);

      // Single ring or nested Multi-Ring Marker when multiple utilities cross
      const rings: THREE.Mesh[] = [];
      const utilsToRing = pt.utilitiesPresent.length > 1 ? pt.utilitiesPresent : [pt.primaryUtility];
      utilsToRing.forEach((u, idx) => {
        const innerR = 0.34 + idx * 0.14;
        const outerR = innerR + 0.065;
        const rMesh = new THREE.Mesh(
          new THREE.RingGeometry(innerR, outerR, 32),
          new THREE.MeshBasicMaterial({
            color: UTILITY_CONFIG[u].hex,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.92,
          })
        );
        rMesh.rotation.x = -Math.PI / 2;
        root.add(rMesh);
        rings.push(rMesh);
      });

      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 16, 16),
        new THREE.MeshBasicMaterial({
          color: primaryColor,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
        })
      );
      root.add(halo);

      // Generous invisible raycast collider so markers are effortless to hover/click
      const hitMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.68, 12, 12),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.userData = { pointId: pt.id };
      root.add(hitMesh);

      scene.add(root);
      markers.push({ point: pt, root, hitMesh, rings, halo });
    }
    markerObjectsRef.current = markers;

    // 6. Raycasting Hover & Click Handling
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerMove = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(markers.map((m) => m.hitMesh), false);
      if (hits.length > 0) {
        const pid = hits[0].object.userData.pointId as string;
        const found = markers.find((m) => m.point.id === pid);
        if (found) {
          hoveredIdRef.current = pid;
          renderer.domElement.style.cursor = 'pointer';
          setHoveredInfo({ point: found.point, x: ev.clientX, y: ev.clientY });
          return;
        }
      }
      if (hoveredIdRef.current !== null) {
        hoveredIdRef.current = null;
        renderer.domElement.style.cursor = 'grab';
        setHoveredInfo(null);
      }
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dragDist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (dragDist > 6) return; // was orbit drag, not click
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(markers.map((m) => m.hitMesh), false);
      if (hits.length > 0) {
        const pid = hits[0].object.userData.pointId as string;
        onSelectPoint(pid);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || window.innerWidth;
      const nh = container.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    // 7. Render & Pulsing Marker + Smooth 420ms Camera Fly-To Loop
    let animId = 0;
    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      const t = now * 0.0025;

      // Smooth camera interpolation (420ms cubic ease-out)
      const camAnim = camAnimRef.current;
      if (camAnim?.active) {
        const elapsed = now - camAnim.startTime;
        const raw = Math.min(1, elapsed / camAnim.duration);
        const ease = 1 - Math.pow(1 - raw, 3);
        camera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, ease);
        controls.target.lerpVectors(camAnim.fromTarget, camAnim.toTarget, ease);
        if (raw >= 1) camAnim.active = false;
      }

      // Pulse & enlarge hovered / selected markers
      for (const m of markers) {
        const isHov = hoveredIdRef.current === m.point.id;
        const isSel = selectedRef.current === m.point.id;
        const targetScale = isSel ? 1.55 : isHov ? 1.42 : 1 + Math.sin(t * 1.4 + m.point.scenePosition[0]) * 0.1;
        m.root.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.18);
        (m.halo.material as THREE.MeshBasicMaterial).opacity = isSel ? 0.45 : isHov ? 0.35 : 0.16 + Math.sin(t * 2) * 0.06;
        m.rings.forEach((r, idx) => {
          r.rotation.z = t * (idx % 2 === 0 ? 0.45 : -0.35);
        });
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync Layer Visibility toggles with 3D Pipe Groups
  useEffect(() => {
    const groups = utilityGroupsRef.current;
    if (!groups) return;
    for (const u of Object.keys(groups) as StreetUtilityType[]) {
      groups[u].visible = visibleUtilities[u];
    }
    if (slabGroupRef.current) slabGroupRef.current.visible = showRoadSlab;
  }, [visibleUtilities, showRoadSlab]);

  // Smooth Camera Zoom on Selected Point / Return to Original View on Close
  useEffect(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    const pt = selectedPointId ? INSPECTION_POINTS.find((p) => p.id === selectedPointId) : null;
    if (pt) {
      const target = new THREE.Vector3(...pt.scenePosition);
      const camDest = new THREE.Vector3(pt.scenePosition[0] - 4.2, pt.scenePosition[1] + 3.2, pt.scenePosition[2] + 5.8);
      camAnimRef.current = {
        active: true,
        startTime: performance.now(),
        duration: 420,
        fromPos: camera.position.clone(),
        toPos: camDest,
        fromTarget: controls.target.clone(),
        toTarget: target,
      };
    } else {
      camAnimRef.current = {
        active: true,
        startTime: performance.now(),
        duration: 450,
        fromPos: camera.position.clone(),
        toPos: DEFAULT_CAM_POS.clone(),
        fromTarget: controls.target.clone(),
        toTarget: DEFAULT_CAM_TARGET.clone(),
      };
    }
  }, [selectedPointId]);

  return (
    <div
      className={`relative w-full h-full transition-all duration-400 ${
        isModalOpen ? 'brightness-[0.42] blur-[1px]' : 'brightness-100'
      }`}
    >
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Marker Hover Tooltip */}
      {hoveredInfo && (
        <div
          className="fixed z-40 pointer-events-none px-3 py-1.5 rounded-[3px] bg-[#071024]/95 border border-cyan-400/60 text-cyan-50 text-[12px] font-mono shadow-[0_0_16px_rgba(34,211,238,0.28)] whitespace-nowrap"
          style={{
            left: Math.min((typeof window !== 'undefined' ? window.innerWidth - 280 : 900), hoveredInfo.x + 14),
            top: Math.max(16, hoveredInfo.y - 36),
          }}
        >
          <span className="font-semibold text-cyan-300">{hoveredInfo.point.id}</span>
          <span className="text-slate-400"> · </span>
          <span>
            {hoveredInfo.point.utilitiesPresent.map((u) => UTILITY_CONFIG[u].label).join(' + ')}
          </span>
          <span className="text-slate-400"> · </span>
          <span className="text-cyan-200">
            {hoveredInfo.point.summaryDepthM >= 0 ? '+' : ''}
            {hoveredInfo.point.summaryDepthM.toFixed(2)} m
          </span>
        </div>
      )}
    </div>
  );
}
