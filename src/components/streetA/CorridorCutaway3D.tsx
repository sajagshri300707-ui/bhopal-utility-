'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  UTILITY_CONFIG,
  type CrossSectionPipeSpec,
  type InspectionPoint,
  type StreetUtilityType,
} from '@/data/inspectionPoints';
import { buildCorridorSensorSuite } from '@/lib/engines/sensorTelemetry';
import { evaluatePointFaultHistory, type FaultRepairEvent } from '@/lib/engines/faultHistory';

interface CorridorCutaway3DProps {
  point: InspectionPoint;
  visibleUtilities: Record<StreetUtilityType, boolean>;
  faultEvents?: FaultRepairEvent[];
  autoRotate?: boolean;
  hideHint?: boolean;
  compact?: boolean;
}

function createStrataTexture(
  point: InspectionPoint,
  maxDepthM: number,
  soilHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const { asphaltEndM, baseCourseEndM, subBaseEndM } = point.strata;
  const yFrac = (depthM: number) => Math.max(0, Math.min(1, depthM / maxDepthM)) * 512;

  const yAsph = yFrac(asphaltEndM);
  const yBase = yFrac(baseCourseEndM);
  const ySub = yFrac(subBaseEndM);
  const yBed = yFrac(point.bedrockDepthM);

  ctx.fillStyle = '#25272C';
  ctx.fillRect(0, 0, 512, yAsph);

  ctx.fillStyle = '#33312E';
  ctx.fillRect(0, yAsph, 512, yBase - yAsph);

  ctx.fillStyle = '#2D2824';
  ctx.fillRect(0, yBase, 512, ySub - yBase);

  const soilGrad = ctx.createLinearGradient(0, ySub, 0, yBed);
  soilGrad.addColorStop(0, soilHex);
  soilGrad.addColorStop(1, '#1C191A');
  ctx.fillStyle = soilGrad;
  ctx.fillRect(0, ySub, 512, yBed - ySub);

  for (let i = 0; i < 900; i++) {
    const px = (i * 73) % 512;
    const py = yAsph + ((i * 41) % Math.max(8, 512 - yAsph));
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(225,150,161,0.08)';
    ctx.fillRect(px, py, 2, 1.5);
  }

  ctx.fillStyle = '#151518';
  ctx.fillRect(0, yBed, 512, 512 - yBed);

  for (const [yy, col] of [
    [yAsph, 'rgba(255,255,255,0.45)'],
    [yBase, 'rgba(255,255,255,0.28)'],
    [ySub, 'rgba(255,255,255,0.24)'],
    [yBed, 'rgba(225,150,161,0.52)'],
  ] as [number, string][]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(512, yy);
    ctx.stroke();
  }

  return new THREE.CanvasTexture(canvas);
}

function createGprRadarTexture(
  point: InspectionPoint,
  visibleUtilities: Record<StreetUtilityType, boolean>,
  spanZ: number,
  maxDepthM: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgba(11, 12, 16, 0.58)';
  ctx.fillRect(0, 0, 512, 384);

  const buried = point.pipes.filter((p) => visibleUtilities[p.utility] && p.depthM < 0);
  for (const bp of buried) {
    const u = (bp.lateralOffsetM + spanZ / 2) / spanZ;
    const v = Math.abs(bp.depthM) / maxDepthM;
    const cx = Math.max(24, Math.min(488, u * 512));
    const cy = Math.max(24, Math.min(350, v * 384));
    const colHex = UTILITY_CONFIG[bp.utility].hex;

    for (let ring = 0; ring < 2; ring++) {
      ctx.beginPath();
      const spread = 52 + bp.diameterMm / 12 + ring * 8;
      ctx.strokeStyle = ring === 0 ? '#E5E7EB' : colHex;
      ctx.lineWidth = ring === 0 ? 2.4 : 1.5;
      ctx.globalAlpha = ring === 0 ? 0.78 : 0.48;
      for (let dx = -spread; dx <= spread; dx += 4) {
        const yCurve = cy + ring * 8 + (dx * dx) / (spread * 1.15);
        if (yCurve > 382) continue;
        if (dx === -spread) ctx.moveTo(cx + dx, yCurve);
        else ctx.lineTo(cx + dx, yCurve);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  return new THREE.CanvasTexture(canvas);
}

function buildAlignedPipeCurve(
  pipe: CrossSectionPipeSpec,
  halfLen: number,
  gradeRatio: number,
  poleHalfSpan: number
): THREE.CatmullRomCurve3 {
  const isOh = pipe.depthM > 0;
  const y0 = pipe.depthM;
  const z0 = pipe.lateralOffsetM;
  const isCross = Math.abs(pipe.skewAngleDeg ?? 0) >= 45;

  if (isCross) {
    const spanZ = Math.min(halfLen, 3.6);
    const pA = new THREE.Vector3(0, y0, -spanZ);
    const pMid = new THREE.Vector3(0, y0, 0);
    const pB = new THREE.Vector3(0, y0, spanZ);
    return new THREE.CatmullRomCurve3([pA, pMid, pB]);
  }

  const lenX = isOh ? poleHalfSpan : halfLen;
  const pStart = new THREE.Vector3(-lenX, isOh ? y0 : y0 - lenX * gradeRatio, z0);
  const pEnd = new THREE.Vector3(lenX, isOh ? y0 : y0 + lenX * gradeRatio, z0);

  if (isOh) {
    const sag = 0.2;
    const pQ1 = new THREE.Vector3(-lenX * 0.5, y0 - sag * 0.72, z0);
    const pMid = new THREE.Vector3(0, y0 - sag, z0);
    const pQ3 = new THREE.Vector3(lenX * 0.5, y0 - sag * 0.72, z0);
    return new THREE.CatmullRomCurve3([pStart, pQ1, pMid, pQ3, pEnd]);
  }

  return new THREE.CatmullRomCurve3([pStart, new THREE.Vector3(0, y0, z0), pEnd]);
}

export function CorridorCutaway3D({
  point,
  visibleUtilities,
  faultEvents,
  autoRotate = false,
  hideHint = false,
  compact = false,
}: CorridorCutaway3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gprGroupRef = useRef<THREE.Group | null>(null);
  const sensorGroupRef = useRef<THREE.Group | null>(null);
  const clashGroupRef = useRef<THREE.Group | null>(null);
  const soilSolidRef = useRef<THREE.Group | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  // Clean CAD defaults: pure transparent architectural cutaway without cyberpunk hologram sheets
  const [showGpr, setShowGpr] = useState(false);
  const [showSensors, setShowSensors] = useState(false);
  const [showClashes, setShowClashes] = useState(true);
  const [solidSoil, setSolidSoil] = useState(false);
  const [orbitAuto, setOrbitAuto] = useState(autoRotate);
  const defaultCamStateRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 }>({
    pos: new THREE.Vector3(-10, 5, 10),
    target: new THREE.Vector3(0, -1, 0),
  });

  const sensorSuite = useMemo(() => buildCorridorSensorSuite(point), [point]);
  const resolvedFaults = useMemo(
    () => faultEvents ?? evaluatePointFaultHistory(point).events,
    [faultEvents, point]
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const disposables: { dispose: () => void }[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposables.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposables.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      disposables.push(t);
      return t;
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0A0B0E');

    const arch = point.corridor;
    const roadW = arch?.roadWidthM ?? 6.4;
    const sidewalkW = arch?.hasSidewalks !== false ? arch?.sidewalkWidthM ?? 1.0 : 0;
    const totalPrismW = roadW + sidewalkW * 2;
    const prismLen = 9.0;
    const halfLen = prismLen / 2;
    const gradeRatio = ((arch?.gradePct ?? 0) / 100) * 1.1;

    const visibleOverhead = point.pipes.filter((p) => visibleUtilities[p.utility] && p.depthM > 0);
    const maxOverheadY = visibleOverhead.length > 0 ? Math.max(...visibleOverhead.map((p) => p.depthM)) : 0;
    const hasOverhead = maxOverheadY > 0;
    const maxD = Math.max(3.8, point.bedrockDepthM + 0.55);

    const w = container.clientWidth || 640;
    const h = container.clientHeight || 440;
    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 140);
    const camPos = hasOverhead
      ? new THREE.Vector3(-11.4, maxOverheadY * 0.68 + 2.6, 12.2)
      : new THREE.Vector3(-8.4, 3.8, 8.8);
    const camTarget = hasOverhead
      ? new THREE.Vector3(0, maxOverheadY * 0.2 - 0.65, 0)
      : new THREE.Vector3(0, -Math.min(2.1, maxD * 0.42), 0);
    camera.position.copy(camPos);
    cameraRef.current = camera;
    defaultCamStateRef.current = { pos: camPos.clone(), target: camTarget.clone() };

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(camTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.autoRotate = orbitAuto;
    controls.autoRotateSpeed = 0.65;
    controls.minDistance = 4.2;
    controls.maxDistance = 32;
    controls.maxPolarAngle = Math.PI * 0.85;
    controls.update();
    controlsRef.current = controls;

    // --- 1. CLEAN STUDIO ARCHITECTURAL LIGHTING (Zero neon glare) ---
    scene.add(new THREE.HemisphereLight('#E2E8F0', '#18181B', 1.05));

    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.65);
    keyLight.position.set(9, 15, 10);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -8;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#CBD5E1', 0.75);
    rimLight.position.set(-10, 6, -10);
    scene.add(rimLight);

    // --- 2. ARCHITECTURAL SCALE BASE GRID ---
    const floorGrid = new THREE.GridHelper(16, 20, '#333742', '#1B1E24');
    floorGrid.position.set(0, -maxD - 0.02, 0);
    if (!Array.isArray(floorGrid.material)) {
      floorGrid.material.transparent = true;
      floorGrid.material.opacity = 0.5;
    }
    scene.add(floorGrid);

    // --- 3. TRANSLUCENT X-RAY GEOLOGICAL STRATA BLOCK (Full visibility from 360°) ---
    const soilGroup = new THREE.Group();
    const soilTex = trackTex(createStrataTexture(point, maxD, arch?.soilColorHex ?? '#2B221D'));

    // Translucent strata slice planes (never obscures buried pipes unless Solid Soil toggled ON)
    const backWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: soilTex,
        roughness: 0.9,
        transparent: true,
        opacity: solidSoil ? 0.88 : 0.2,
        depthWrite: solidSoil,
        side: THREE.DoubleSide,
      })
    );
    const backWall = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(prismLen, maxD)), backWallMat);
    backWall.position.set(0, -maxD / 2, -totalPrismW / 2);
    backWall.userData = { isStrataBack: true };
    soilGroup.add(backWall);

    const sideMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: soilTex,
        roughness: 0.9,
        transparent: true,
        opacity: solidSoil ? 0.35 : 0.1,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    for (const sx of [-halfLen, halfLen]) {
      const sidePlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(totalPrismW, maxD)), sideMat);
      sidePlane.rotation.y = Math.PI / 2;
      sidePlane.position.set(sx, -maxD / 2, 0);
      sidePlane.userData = { isStrataSide: true };
      soilGroup.add(sidePlane);
    }

    // Translucent bedrock datum plate + prism edges
    const dipRad = ((arch?.strataDipDeg ?? 0) * Math.PI) / 180;
    const bedrockSlab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(prismLen, 0.14, totalPrismW)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#1A1C22', roughness: 0.9, transparent: true, opacity: 0.45, depthWrite: false }))
    );
    bedrockSlab.position.set(0, -maxD + 0.07, 0);
    bedrockSlab.rotation.z = dipRad;
    soilGroup.add(bedrockSlab);

    const prismEdges = new THREE.LineSegments(
      trackGeo(new THREE.EdgesGeometry(trackGeo(new THREE.BoxGeometry(prismLen, maxD, totalPrismW)))),
      trackMat(new THREE.LineBasicMaterial({ color: '#64748B', transparent: true, opacity: 0.38 }))
    );
    prismEdges.position.set(0, -maxD / 2, 0);
    soilGroup.add(prismEdges);

    // Subtle elevation boundary hairlines along the cutaway perimeter
    for (const depthVal of [point.strata.baseCourseEndM, point.strata.subBaseEndM, point.bedrockDepthM]) {
      if (depthVal >= maxD) continue;
      const ringEdges = new THREE.LineSegments(
        trackGeo(new THREE.EdgesGeometry(trackGeo(new THREE.BoxGeometry(prismLen, 0.01, totalPrismW)))),
        trackMat(new THREE.LineBasicMaterial({ color: '#E196A1', transparent: true, opacity: 0.22 }))
      );
      ringEdges.position.set(0, -depthVal, 0);
      soilGroup.add(ringEdges);
    }

    scene.add(soilGroup);
    soilSolidRef.current = soilGroup;

    // --- 4. GROUNDWATER TABLE PLANE (Subtle Translucent Blue Horizon) ---
    if (point.groundwaterLevelM <= maxD) {
      const gwMesh = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(prismLen - 0.1, totalPrismW - 0.1)),
        trackMat(
          new THREE.MeshBasicMaterial({
            color: '#38BDF8',
            transparent: true,
            opacity: 0.08,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        )
      );
      gwMesh.rotation.x = -Math.PI / 2;
      gwMesh.position.set(0, -point.groundwaterLevelM, 0);
      const gwRim = new THREE.LineSegments(
        trackGeo(new THREE.EdgesGeometry(trackGeo(new THREE.BoxGeometry(prismLen - 0.08, 0.01, totalPrismW - 0.08)))),
        trackMat(new THREE.LineBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.42 }))
      );
      gwRim.position.set(0, -point.groundwaterLevelM, 0);
      scene.add(gwMesh, gwRim);
    }

    // --- 5. TRANSPARENT ARCHITECTURAL ROAD DECK, SIDEWALKS & MEDIAN (100% See-Through Above Pipes!) ---
    const roadGroup = new THREE.Group();
    const asphaltH = Math.max(0.14, point.strata.asphaltEndM);

    const roadGlassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#272930',
        roughness: 0.85,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      })
    );
    const roadDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(prismLen, asphaltH, roadW)), roadGlassMat);
    roadDeck.position.set(0, asphaltH / 2, 0);
    roadGroup.add(roadDeck);

    const roadRim = new THREE.LineSegments(
      trackGeo(new THREE.EdgesGeometry(trackGeo(new THREE.BoxGeometry(prismLen, asphaltH, roadW)))),
      trackMat(new THREE.LineBasicMaterial({ color: '#94A3B8', transparent: true, opacity: 0.55 }))
    );
    roadRim.position.copy(roadDeck.position);
    roadGroup.add(roadRim);

    if (arch?.hasMedian) {
      const median = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(prismLen - 0.1, 0.2, 0.44)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#3F3F46', transparent: true, opacity: 0.34, depthWrite: false }))
      );
      median.position.set(0, asphaltH + 0.1, 0);
      const medianWire = new THREE.LineSegments(
        trackGeo(new THREE.EdgesGeometry(trackGeo(new THREE.BoxGeometry(prismLen - 0.1, 0.2, 0.44)))),
        trackMat(new THREE.LineBasicMaterial({ color: '#E196A1', transparent: true, opacity: 0.45 }))
      );
      medianWire.position.copy(median.position);
      roadGroup.add(median, medianWire);
    } else {
      const dashMat = trackMat(new THREE.MeshBasicMaterial({ color: '#E2E8F0', transparent: true, opacity: 0.48 }));
      for (let x = -3.6; x <= 3.6; x += 1.6) {
        const dash = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.82, 0.012, 0.1)), dashMat);
        dash.position.set(x, asphaltH + 0.01, 0);
        roadGroup.add(dash);
      }
    }

    if (arch?.hasCrossStreetCut) {
      const crossStrip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.6, asphaltH, totalPrismW + 0.4)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#272930', transparent: true, opacity: 0.16, depthWrite: false }))
      );
      crossStrip.position.set(0, asphaltH / 2 + 0.005, 0);
      const crossWire = new THREE.LineSegments(
        trackGeo(new THREE.EdgesGeometry(trackGeo(new THREE.BoxGeometry(2.6, asphaltH, totalPrismW + 0.4)))),
        trackMat(new THREE.LineBasicMaterial({ color: '#94A3B8', transparent: true, opacity: 0.32 }))
      );
      crossWire.position.copy(crossStrip.position);
      roadGroup.add(crossStrip, crossWire);
    }

    if (sidewalkW > 0) {
      const walkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#383A42', transparent: true, opacity: 0.2, depthWrite: false }));
      const curbWireMat = trackMat(new THREE.LineBasicMaterial({ color: '#94A3B8', transparent: true, opacity: 0.45 }));
      for (const sideSign of [-1, 1]) {
        const walkZ = sideSign * (roadW / 2 + sidewalkW / 2);
        const walk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(prismLen, 0.18, sidewalkW)), walkMat);
        walk.position.set(0, 0.11, walkZ);
        const walkEdges = new THREE.LineSegments(
          trackGeo(new THREE.EdgesGeometry(trackGeo(new THREE.BoxGeometry(prismLen, 0.18, sidewalkW)))),
          curbWireMat
        );
        walkEdges.position.copy(walk.position);
        roadGroup.add(walk, walkEdges);
      }

      // Stormwater Catch Basin Grate over north storm sub-drain
      const gRim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.64, 0.04, 0.42)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#52525B', metalness: 0.7, roughness: 0.4 }))
      );
      gRim.position.set(-2.2, asphaltH + 0.02, -roadW / 2 + 0.3);
      roadGroup.add(gRim);
    }

    if (Math.abs(gradeRatio) > 0.002) {
      roadGroup.rotation.z = Math.atan(gradeRatio);
    }
    scene.add(roadGroup);

    // --- 6. TRANSLUCENT 270° CUTAWAY MANHOLE CHAMBER (Reveals Internal Ladder & Sewer Pipes) ---
    if (point.manhole) {
      const mhX = 1.45;
      const mhZ = Math.max(-roadW * 0.36, Math.min(roadW * 0.36, point.pipes.find((p) => p.utility === 'sewer')?.lateralOffsetM ?? 0));
      const rOuter = Math.max(0.45, point.manhole.chamberDiameterMm / 2000 + 0.08);
      const rInner = Math.max(0.36, point.manhole.chamberDiameterMm / 2000);
      const hShaft = Math.max(2.0, point.manhole.invertDepthM);
      const coneH = 0.6;
      const cylH = Math.max(1.2, hShaft - coneH);

      const chamberGlassMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#78716C',
          roughness: 0.85,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );

      const thetaStart = Math.PI * 0.55;
      const thetaLen = Math.PI * 1.48;
      const cylGeo = trackGeo(new THREE.CylinderGeometry(rOuter, rOuter, cylH, 24, 3, true, thetaStart, thetaLen));
      const cylMesh = new THREE.Mesh(cylGeo, chamberGlassMat);
      cylMesh.position.set(mhX, -coneH - cylH / 2, mhZ);

      const cylWire = new THREE.LineSegments(
        trackGeo(new THREE.WireframeGeometry(cylGeo)),
        trackMat(new THREE.LineBasicMaterial({ color: '#CBD5E1', transparent: true, opacity: 0.36 }))
      );
      cylWire.position.copy(cylMesh.position);

      const cone = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(rOuter * 0.68, rOuter, coneH, 24, 1, true, thetaStart, thetaLen)),
        chamberGlassMat
      );
      cone.position.set(mhX, -coneH / 2, mhZ);

      const floorSlab = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(rOuter * 1.06, rOuter * 1.08, 0.16, 24)),
        chamberGlassMat
      );
      floorSlab.position.set(mhX, -hShaft + 0.08, mhZ);

      const lid = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(rOuter * 0.66, rOuter * 0.72, 0.07, 24)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#52525B', metalness: 0.75, roughness: 0.35 }))
      );
      lid.position.set(mhX, asphaltH + 0.025, mhZ);

      const rungMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E2E8F0', metalness: 0.72, roughness: 0.3 }));
      for (let d = 0.55; d < hShaft - 0.35; d += 0.34) {
        const rung = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.32, 8)), rungMat);
        rung.rotation.z = Math.PI / 2;
        rung.position.set(mhX, -d, mhZ - rInner * 0.85);
        scene.add(rung);
      }

      scene.add(cylMesh, cylWire, cone, floorSlab, lid);
    }

    // --- 7. OVERHEAD POLES, CROSSARMS, INSULATORS & TRANSFORMER (CLEAN STEEL CAD) ---
    const poleHalfSpan = 3.65;
    if (hasOverhead) {
      const poleTop = maxOverheadY + 0.7;
      const poleXs = [-poleHalfSpan, poleHalfSpan];
      const avgLat = visibleOverhead.reduce((s, p) => s + p.lateralOffsetM, 0) / visibleOverhead.length;
      const poleZ = Math.max(-roadW * 0.46, Math.min(roadW * 0.46, avgLat));

      const galvMat = trackMat(new THREE.MeshStandardMaterial({ color: '#9CA3AF', metalness: 0.72, roughness: 0.34 }));
      const darkSteelMat = trackMat(new THREE.MeshStandardMaterial({ color: '#52525B', metalness: 0.68, roughness: 0.4 }));
      const insulatorMat = trackMat(new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.28 }));

      for (const [pIdx, px] of poleXs.entries()) {
        const plinth = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.2, 0.25, 0.38, 12)),
          trackMat(new THREE.MeshStandardMaterial({ color: '#52525B', roughness: 0.85, transparent: true, opacity: 0.7 }))
        );
        plinth.position.set(px, asphaltH + 0.14, poleZ);
        scene.add(plinth);

        const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.125, poleTop - 0.1, 12)), galvMat);
        pole.position.set(px, (poleTop + 0.1) / 2, poleZ);
        pole.castShadow = true;
        scene.add(pole);

        for (const op of visibleOverhead) {
          const armCenterZ = op.lateralOffsetM;
          const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.075, 0.86)), darkSteelMat);
          arm.position.set(px, op.depthM - 0.08, armCenterZ);
          scene.add(arm);

          const bridgeLen = Math.abs(poleZ - armCenterZ);
          if (bridgeLen > 0.15) {
            const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.055, bridgeLen)), darkSteelMat);
            bridge.position.set(px, op.depthM - 0.08, (poleZ + armCenterZ) / 2);
            scene.add(bridge);
          }

          for (const dZ of [-0.3, 0, 0.3]) {
            const ins = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.044, 0.11, 8)), insulatorMat);
            ins.position.set(px, op.depthM - 0.01, armCenterZ + dZ);
            scene.add(ins);
          }
        }

        // Transformer + galvanized cable riser down pole to underground sub-duct
        const hasTx = visibleOverhead.some((op) => op.utility === 'electric' && op.hasTransformer);
        if (hasTx && pIdx === 1) {
          const txY = Math.max(2.9, maxOverheadY - 1.4);
          const txTank = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.5, 0.65, 0.42)),
            trackMat(new THREE.MeshStandardMaterial({ color: '#4B5563', metalness: 0.62, roughness: 0.45 }))
          );
          txTank.position.set(px - 0.34, txY, poleZ);
          scene.add(txTank);

          // Cable riser conduit from transformer down into ground sub-duct (-0.95m)
          const riserPipe = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.035, 0.035, txY + 0.95, 10)),
            trackMat(new THREE.MeshStandardMaterial({ color: '#D97706', metalness: 0.4, roughness: 0.4 }))
          );
          riserPipe.position.set(px - 0.18, (txY - 0.95) / 2, poleZ);
          scene.add(riserPipe);
        }
      }
    }

    // --- Helper for clean Sub-Pipe / Lateral Construction ---
    const addSubPipe = (
      pts: THREE.Vector3[],
      radius: number,
      hex: string,
      opts: { opacity?: number; metalness?: number; collarAtStart?: boolean } = {}
    ) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const col = new THREE.Color(hex);
      const mat = trackMat(
        new THREE.MeshStandardMaterial({
          color: col,
          metalness: opts.metalness ?? 0.35,
          roughness: 0.45,
          transparent: (opts.opacity ?? 1) < 1,
          opacity: opts.opacity ?? 0.92,
        })
      );
      const mesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 14, radius, 12, false)), mat);
      scene.add(mesh);

      if (opts.collarAtStart) {
        const collar = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(radius * 1.45, 12, 10)),
          trackMat(new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color('#E5E7EB'), 0.25), metalness: 0.65, roughness: 0.35 }))
        );
        collar.position.copy(pts[0]);
        scene.add(collar);
      }
    };

    // --- 8. ALIGNED PRIMARY CONDUITS + COMPLEX ENGINEERED SUB-PIPE NETWORK ---
    const sensorGroup = new THREE.Group();
    const curbNorthZ = -(roadW / 2 + 0.25);
    const curbSouthZ = roadW / 2 + 0.25;

    // Continuous Roadside Twin Stormwater Curb Sub-Drains (gives genuine corridor multi-pipe complexity!)
    for (const gutterZ of [-(roadW / 2 - 0.3), roadW / 2 - 0.3]) {
      const stormY = -1.15;
      addSubPipe(
        [new THREE.Vector3(-halfLen, stormY - gradeRatio * halfLen, gutterZ), new THREE.Vector3(halfLen, stormY + gradeRatio * halfLen, gutterZ)],
        0.095,
        '#78716C',
        { metalness: 0.15, opacity: 0.88 }
      );
      // Catch basin vertical drop sub-pipe on north curb
      if (gutterZ < 0) {
        addSubPipe(
          [new THREE.Vector3(-2.2, 0.05, gutterZ), new THREE.Vector3(-2.2, stormY, gutterZ)],
          0.075,
          '#78716C',
          { metalness: 0.2 }
        );
      }
    }

    for (const pipe of point.pipes) {
      if (!visibleUtilities[pipe.utility]) continue;
      const cfg = UTILITY_CONFIG[pipe.utility];
      const baseColor = new THREE.Color(cfg.hex);
      const isOh = pipe.depthM >= 0;
      const isAbandoned = pipe.status === 'abandoned';
      const radius = isOh
        ? Math.max(0.036, Math.min(0.068, pipe.diameterMm / 740))
        : Math.max(0.095, Math.min(0.36, pipe.diameterMm / 1300));

      const curve = buildAlignedPipeCurve(pipe, halfLen, isOh ? 0 : gradeRatio, poleHalfSpan);
      const isMetal = pipe.material === 'Ductile Iron' || pipe.material === 'Steel' || pipe.material === 'ACSR';
      const pipeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: isAbandoned ? '#64748B' : baseColor,
          metalness: isMetal ? 0.62 : 0.22,
          roughness: isMetal ? 0.36 : pipe.material === 'Concrete' ? 0.82 : 0.46,
          transparent: isAbandoned,
          opacity: isAbandoned ? 0.52 : 0.96,
        })
      );

      const tubeMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, isOh ? 28 : 22, radius, 22, false)), pipeMat);
      tubeMesh.castShadow = true;
      tubeMesh.receiveShadow = true;
      scene.add(tubeMesh);

      // Flanking 3-phase conductors for overhead Electric
      if (isOh && pipe.utility === 'electric') {
        for (const offsetZ of [-0.3, 0.3]) {
          const phaseCurve = new THREE.CatmullRomCurve3(curve.getPoints(8).map((pt) => new THREE.Vector3(pt.x, pt.y, pt.z + offsetZ)));
          scene.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(phaseCurve, 24, radius * 0.7, 10, false)), pipeMat));
        }
      }

      if (!isOh) {
        // Annular cutaway bore + wall rings at ends
        const startPt = curve.getPoint(0);
        const endPt = curve.getPoint(1);
        const tanStart = curve.getTangent(0);
        const tanEnd = curve.getTangent(1);
        const wallRingMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: baseColor.clone().lerp(new THREE.Color('#FFFFFF'), 0.36),
            metalness: 0.4,
            roughness: 0.32,
            side: THREE.DoubleSide,
          })
        );
        const boreMat = trackMat(new THREE.MeshBasicMaterial({ color: '#090A0D', side: THREE.DoubleSide }));
        for (const [pt, tan] of [[startPt, tanStart], [endPt, tanEnd]] as [THREE.Vector3, THREE.Vector3][]) {
          const capGroup = new THREE.Group();
          capGroup.add(
            new THREE.Mesh(trackGeo(new THREE.RingGeometry(radius * 0.72, radius * 1.1, 24)), wallRingMat),
            new THREE.Mesh(trackGeo(new THREE.CircleGeometry(radius * 0.72, 20)), boreMat)
          );
          capGroup.position.copy(pt);
          capGroup.lookAt(pt.clone().add(tan));
          scene.add(capGroup);
        }

        // Coupling flange rings along main conduit
        const flangeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#CBD5E1', metalness: 0.72, roughness: 0.3 }));
        for (const frac of [0.22, 0.78]) {
          const fPt = curve.getPoint(frac);
          const fTan = curve.getTangent(frac);
          const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(radius * 1.07, radius * 0.14, 10, 22)), flangeMat);
          collar.position.copy(fPt);
          collar.lookAt(fPt.clone().add(fTan));
          scene.add(collar);
        }

        // Compact Concrete Cradle Saddle under trunk mains
        if (pipe.diameterMm >= 240 || pipe.utility === 'sewer') {
          const midPt = curve.getPoint(0.5);
          const cradle = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.4, radius * 0.7, radius * 2.3)),
            trackMat(new THREE.MeshStandardMaterial({ color: '#52525B', roughness: 0.88 }))
          );
          cradle.position.set(midPt.x, midPt.y - radius * 0.9, midPt.z);
          scene.add(cradle);
        }

        // ENGINEERED SUB-PIPES & HOUSEHOLD SERVICE LATERALS (Clean Orthogonal Branches!)
        if (!isAbandoned && Math.abs(pipe.skewAngleDeg ?? 0) < 45) {
          if (pipe.utility === 'water') {
            // Two orthogonal ferrule service sub-pipes branching off toward north/south property sidewalks
            for (const [sx, targetCurb] of [[-2.4, curbNorthZ], [1.9, curbSouthZ]] as [number, number][]) {
              const branchY = pipe.depthM;
              const riserTargetY = -0.82;
              addSubPipe(
                [
                  new THREE.Vector3(sx, branchY, pipe.lateralOffsetM),
                  new THREE.Vector3(sx, branchY, (pipe.lateralOffsetM + targetCurb) * 0.55),
                  new THREE.Vector3(sx, riserTargetY, targetCurb),
                  new THREE.Vector3(sx, -0.15, targetCurb),
                ],
                0.036,
                '#7DD3FC',
                { collarAtStart: true }
              );
            }
            // Curb secondary sub-distribution header parallel to main water trunk
            addSubPipe(
              [new THREE.Vector3(-halfLen, -1.05, curbNorthZ * 0.85), new THREE.Vector3(halfLen, -1.05, curbNorthZ * 0.85)],
              0.055,
              '#60A5FA'
            );
          } else if (pipe.utility === 'sewer') {
            // Two 45°-sloped 110mm house/property inspection lateral sub-pipes entering sewer main
            for (const [sx, originZ] of [[-2.7, curbSouthZ], [2.8, curbNorthZ * 0.7]] as [number, number][]) {
              addSubPipe(
                [
                  new THREE.Vector3(sx, -1.25, originZ),
                  new THREE.Vector3(sx, (pipe.depthM - 1.25) * 0.55, (originZ + pipe.lateralOffsetM) * 0.5),
                  new THREE.Vector3(sx, pipe.depthM + radius * 0.35, pipe.lateralOffsetM),
                ],
                0.052,
                '#A39857',
                { collarAtStart: false }
              );
            }
          } else if (pipe.utility === 'gas') {
            // Gas MDPE house regulator tap sub-pipes + EF collar branching to sidewalk
            for (const sx of [-1.2, 2.3]) {
              addSubPipe(
                [
                  new THREE.Vector3(sx, pipe.depthM, pipe.lateralOffsetM),
                  new THREE.Vector3(sx, -0.78, curbSouthZ * 0.88),
                  new THREE.Vector3(sx, asphaltH + 0.32, curbSouthZ * 0.88),
                ],
                0.032,
                '#FACC15',
                { collarAtStart: true }
              );
            }
          }
        }

        // Multi-Way HDPE Sub-Duct Bundle (2x2 tight rack) for buried Electric/Data or Telecom hubs
        if (pipe.hasDuctBank) {
          for (const dy of [-0.07, 0.07]) {
            for (const dz of [-0.07, 0.07]) {
              addSubPipe(
                [new THREE.Vector3(-halfLen, pipe.depthM + dy, pipe.lateralOffsetM + dz), new THREE.Vector3(halfLen, pipe.depthM + dy, pipe.lateralOffsetM + dz)],
                0.032,
                cfg.hex
              );
            }
          }
        }

        // Gate Valve Bonnet, Spindle & Curb Box
        if (pipe.hasValveAssembly) {
          const vPt = curve.getPoint(0.5);
          const valveMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E196A1', metalness: 0.72, roughness: 0.3 }));
          const bonnet = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(radius * 0.9, radius * 1.1, radius * 1.5, 14)), pipeMat);
          bonnet.position.set(vPt.x, vPt.y + radius * 0.85, vPt.z);

          const stemH = Math.abs(vPt.y) - 0.1;
          const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, stemH, 10)), valveMat);
          stem.position.set(vPt.x, vPt.y + stemH / 2 + 0.1, vPt.z);

          const handwheel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.16, 0.022, 10, 20)), valveMat);
          handwheel.rotation.x = Math.PI / 2;
          handwheel.position.set(vPt.x, -0.18, vPt.z);

          const sBox = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.38, 0.06, 0.38)),
            trackMat(new THREE.MeshStandardMaterial({ color: '#3F3F46', metalness: 0.8, roughness: 0.35 }))
          );
          sBox.position.set(vPt.x, asphaltH + 0.02, vPt.z);
          scene.add(bonnet, stem, handwheel, sBox);
        }

        // Tee Junction Collar
        if (pipe.hasTeeJunction) {
          const tPt = curve.getPoint(0.5);
          const teeBall = new THREE.Mesh(
            trackGeo(new THREE.SphereGeometry(radius * 1.25, 16, 14)),
            trackMat(new THREE.MeshStandardMaterial({ color: baseColor, metalness: 0.65, roughness: 0.32 }))
          );
          teeBall.position.copy(tPt);
          scene.add(teeBall);
        }
      } else {
        // Overhead Fiber: also render a neat 4-way buried fiber micro-duct bank along sidewalk when FOSC is present!
        if (pipe.utility === 'data' && pipe.hasSpliceClosure) {
          const sPt = curve.getPoint(0.5);
          const fosc = new THREE.Mesh(
            trackGeo(new THREE.CapsuleGeometry(0.08, 0.28, 6, 12)),
            trackMat(new THREE.MeshStandardMaterial({ color: '#27272A', metalness: 0.4, roughness: 0.4 }))
          );
          fosc.rotation.z = Math.PI / 2;
          fosc.position.set(sPt.x, sPt.y - 0.08, sPt.z);
          scene.add(fosc);

          // Curb Underground 3-way Optical Sub-Duct Trio
          for (const dOff of [-0.08, 0, 0.08]) {
            addSubPipe(
              [new THREE.Vector3(-halfLen, -0.78, curbNorthZ * 0.72 + dOff), new THREE.Vector3(halfLen, -0.78, curbNorthZ * 0.72 + dOff)],
              0.028,
              '#4ADE80'
            );
          }
        }
      }

        // Subtle Instrument Pod for Sensor View (only visible when Sensors button toggled ON)
      const nodePt = curve.getPoint(0.32);
      const pod = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.14, 0.09, 0.14)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#E196A1', metalness: 0.6, roughness: 0.3 }))
      );
      pod.position.set(nodePt.x, nodePt.y + radius + 0.07, nodePt.z);
      sensorGroup.add(pod);

      // Physical Historical Repair Sleeves / Patchwork Clamps on the primary conduit
      if (pipe.id === point.id || (pipe.utility === point.primaryUtility && point.pipes[0]?.id === pipe.id)) {
        for (const ev of resolvedFaults) {
          const tRatio = Math.max(0.15, Math.min(0.85, ev.stationRatio));
          const evPt = curve.getPoint(tRatio);
          const evTan = curve.getTangent(tRatio);
          const isPatch = ev.repairQuality === 'patchwork';
          const collarMat = trackMat(
            new THREE.MeshStandardMaterial({
              color: isPatch ? '#F59E0B' : '#10B981',
              metalness: 0.65,
              roughness: 0.35,
            })
          );
          const sleeve = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(radius * 1.24, radius * 1.24, isPatch ? 0.32 : 0.65, 18)),
            collarMat
          );
          sleeve.position.copy(evPt);
          sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), evTan.clone().normalize());
          scene.add(sleeve);
        }
      }
    }

    // Piezometer Borehole Standpipe (toggled via Sensors button)
    const pzZ = -(roadW / 2 + 0.35);
    const pzLen = Math.min(maxD - 0.1, point.groundwaterLevelM + 0.25);
    const pzPipe = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.028, 0.028, pzLen, 10)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#38BDF8', metalness: 0.5, roughness: 0.35 }))
    );
    pzPipe.position.set(-2.95, -pzLen / 2 + asphaltH, pzZ);
    sensorGroup.add(pzPipe);
    scene.add(sensorGroup);
    sensorGroupRef.current = sensorGroup;

    // --- 9. OPTIONAL GPR B-SCAN SLICE (OFF by default, zero clutter!) ---
    const gprGroup = new THREE.Group();
    const gprTex = trackTex(createGprRadarTexture(point, visibleUtilities, totalPrismW, maxD));
    const gprCurtain = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(totalPrismW - 0.12, maxD)),
      trackMat(new THREE.MeshBasicMaterial({ map: gprTex, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false }))
    );
    gprCurtain.rotation.y = Math.PI / 2;
    gprCurtain.position.set(-0.75, -maxD / 2, 0);
    gprGroup.add(gprCurtain);
    scene.add(gprGroup);
    gprGroupRef.current = gprGroup;

    // --- 10. CLEAN CLEARANCE DIMENSION CALIPER RODS ---
    const clashGroup = new THREE.Group();
    for (const clr of point.clearances) {
      const pA = point.pipes.find((p) => p.utility === clr.utilityA);
      const pB = point.pipes.find((p) => p.utility === clr.utilityB);
      if (!pA || !pB) continue;
      const vA = new THREE.Vector3(-1.8, pA.depthM, pA.lateralOffsetM);
      const vB = new THREE.Vector3(-1.8, pB.depthM, pB.lateralOffsetM);
      const cCol = clr.passed ? '#34D399' : '#FB7185';
      const dist = vA.distanceTo(vB) || 0.2;
      const mid = new THREE.Vector3().addVectors(vA, vB).multiplyScalar(0.5);

      const rod = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(clr.passed ? 0.012 : 0.022, clr.passed ? 0.012 : 0.022, dist, 8)),
        trackMat(new THREE.MeshBasicMaterial({ color: cCol, transparent: true, opacity: clr.passed ? 0.48 : 0.92 }))
      );
      rod.position.copy(mid);
      rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(vB, vA).normalize());
      clashGroup.add(rod);
    }
    scene.add(clashGroup);
    clashGroupRef.current = clashGroup;

    gprGroup.visible = showGpr;
    sensorGroup.visible = showSensors;
    clashGroup.visible = showClashes;

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 640;
      const nh = container.clientHeight || 440;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);
    const resizeObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => onResize()) : null;
    resizeObs?.observe(container);

    let animId = 0;
    const renderLoop = () => {
      animId = requestAnimationFrame(renderLoop);
      controls.update();
      renderer.render(scene, camera);
    };
    animId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(animId);
      resizeObs?.disconnect();
      window.removeEventListener('resize', onResize);
      controls.dispose();
      for (const d of disposables) d.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [point, visibleUtilities, resolvedFaults]);

  useEffect(() => {
    if (gprGroupRef.current) gprGroupRef.current.visible = showGpr;
    if (sensorGroupRef.current) sensorGroupRef.current.visible = showSensors;
    if (clashGroupRef.current) clashGroupRef.current.visible = showClashes;
    if (controlsRef.current) controlsRef.current.autoRotate = orbitAuto;
    if (soilSolidRef.current) {
      soilSolidRef.current.children.forEach((child) => {
        if (child instanceof THREE.Mesh && child.userData?.isStrataBack) {
          const mat = child.material as THREE.MeshStandardMaterial;
          mat.opacity = solidSoil ? 0.88 : 0.2;
          mat.depthWrite = solidSoil;
          mat.needsUpdate = true;
        }
        if (child instanceof THREE.Mesh && child.userData?.isStrataSide) {
          const mat = child.material as THREE.MeshStandardMaterial;
          mat.opacity = solidSoil ? 0.35 : 0.1;
          mat.needsUpdate = true;
        }
      });
    }
  }, [showGpr, showSensors, showClashes, solidSoil, orbitAuto]);

  const handleResetView = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    cam.position.copy(defaultCamStateRef.current.pos);
    ctrl.target.copy(defaultCamStateRef.current.target);
    ctrl.update();
  };

  return (
    <div className="relative w-full h-full min-h-[260px] bg-[#0A0B0E] rounded-xl overflow-hidden border border-white/[0.09]">
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {!hideHint && (
        <div className="pointer-events-none absolute top-2.5 left-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-mono text-[#E196A1] bg-[#120D10]/85 backdrop-blur-md px-2.5 py-1 border border-white/[0.1] rounded-full">
            {point.corridor?.corridorLabel ?? '3D CAD Cutaway'} · {point.pipes.length} Mains + Sub-Pipes
          </span>
          <span className="text-[10px] font-mono text-white/65 bg-[#120D10]/85 backdrop-blur-md px-2.5 py-1 border border-white/[0.08] rounded-full">
            GPR {sensorSuite.gpr.frequencyMhz} MHz · {sensorSuite.sensorsOnline} Sensors
          </span>
        </div>
      )}

      {!compact && (
        <div className="absolute bottom-2.5 left-3 right-3 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none">
          <div className="pointer-events-auto inline-flex flex-wrap items-center gap-1 bg-[#120D10]/85 backdrop-blur-md border border-white/[0.1] p-1 rounded-full">
            {[
              { label: 'Clashes', active: showClashes, toggle: () => setShowClashes((v) => !v) },
              { label: 'Solid Soil', active: solidSoil, toggle: () => setSolidSoil((v) => !v) },
              { label: 'GPR Slice', active: showGpr, toggle: () => setShowGpr((v) => !v) },
              { label: 'IoT Probes', active: showSensors, toggle: () => setShowSensors((v) => !v) },
              { label: 'Orbit', active: orbitAuto, toggle: () => setOrbitAuto((v) => !v) },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={btn.toggle}
                className={`px-2.5 py-0.5 text-[10px] font-mono rounded-full transition-colors ${
                  btn.active
                    ? 'bg-[#E196A1] text-[#170C10] font-semibold'
                    : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleResetView}
            className="pointer-events-auto px-2.5 py-1 text-[10px] font-mono rounded-full bg-[#120D10]/85 backdrop-blur-md border border-white/[0.1] text-white/75 hover:text-white hover:border-[#E196A1]/50 transition-colors"
          >
            Reset Angle
          </button>
        </div>
      )}
    </div>
  );
}
