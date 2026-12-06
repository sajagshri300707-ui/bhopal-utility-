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

const DEFAULT_CAM_POS = new THREE.Vector3(-14.6, 7.2, 16.8);
const DEFAULT_CAM_TARGET = new THREE.Vector3(0.6, 0.8, 0.0);

function buildPbrPipe(
  start: THREE.Vector3,
  end: THREE.Vector3,
  radius: number,
  hexColor: string,
  options: { sag?: number; metalness?: number; roughness?: number; isAbandoned?: boolean; flanges?: boolean } = {}
): THREE.Group {
  const group = new THREE.Group();
  const sag = options.sag ?? 0;

  let curve: THREE.CatmullRomCurve3;
  if (sag > 0) {
    const pQ1 = new THREE.Vector3().lerpVectors(start, end, 0.25);
    pQ1.y -= sag * 0.72;
    const pMid = new THREE.Vector3().lerpVectors(start, end, 0.5);
    pMid.y -= sag;
    const pQ3 = new THREE.Vector3().lerpVectors(start, end, 0.75);
    pQ3.y -= sag * 0.72;
    curve = new THREE.CatmullRomCurve3([start, pQ1, pMid, pQ3, end]);
  } else {
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    curve = new THREE.CatmullRomCurve3([start, mid, end]);
  }

  const color = new THREE.Color(hexColor);
  const len = start.distanceTo(end);
  const tubeGeo = new THREE.TubeGeometry(curve, Math.max(16, Math.round(len * 2)), radius, 18, false);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: options.isAbandoned ? '#64748B' : color,
    metalness: options.metalness ?? 0.45,
    roughness: options.roughness ?? 0.42,
    transparent: options.isAbandoned,
    opacity: options.isAbandoned ? 0.48 : 0.96,
  });
  const mesh = new THREE.Mesh(tubeGeo, bodyMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  // Flanged couplings along main runs
  if (options.flanges && len > 6) {
    const flangeMat = new THREE.MeshStandardMaterial({
      color: color.clone().lerp(new THREE.Color('#FFFFFF'), 0.25),
      metalness: 0.75,
      roughness: 0.28,
    });
    for (const frac of [0.22, 0.5, 0.78]) {
      const pt = curve.getPoint(frac);
      const tan = curve.getTangent(frac);
      const torus = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.12, radius * 0.15, 8, 20), flangeMat);
      torus.position.copy(pt);
      torus.lookAt(pt.clone().add(tan));
      group.add(torus);
    }
  }

  return group;
}

function buildCutawayManhole(x: number, z: number, bottomY: number): THREE.Group {
  const group = new THREE.Group();
  const rOuter = 0.72;
  const rInner = 0.62;
  const topY = 0.24;
  const height = topY - bottomY;

  const concMat = new THREE.MeshStandardMaterial({
    color: '#78716C',
    roughness: 0.85,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // 270° cutaway translucent chamber facing camera cleanly
  const thetaStart = Math.PI * 0.5;
  const thetaLen = Math.PI * 1.5;
  const shaftGeo = new THREE.CylinderGeometry(rOuter, rOuter, height, 24, 3, true, thetaStart, thetaLen);
  const outerShaft = new THREE.Mesh(shaftGeo, concMat);
  outerShaft.position.set(x, (topY + bottomY) / 2, z);

  const wireShaft = new THREE.LineSegments(
    new THREE.WireframeGeometry(shaftGeo),
    new THREE.LineBasicMaterial({ color: '#94A3B8', transparent: true, opacity: 0.34 })
  );
  wireShaft.position.copy(outerShaft.position);

  const floorSlab = new THREE.Mesh(new THREE.CylinderGeometry(rOuter * 1.06, rOuter * 1.08, 0.16, 24), concMat);
  floorSlab.position.set(x, bottomY + 0.06, z);

  // Heavy cast-iron lid + rose-gold ring accent on surface
  const coverMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rOuter * 0.72, rOuter * 0.78, 0.08, 24),
    new THREE.MeshStandardMaterial({ color: '#52525B', metalness: 0.78, roughness: 0.35 })
  );
  coverMesh.position.set(x, topY + 0.03, z);

  const ringAccent = new THREE.Mesh(
    new THREE.RingGeometry(rOuter * 0.45, rOuter * 0.64, 24),
    new THREE.MeshBasicMaterial({ color: '#E196A1', side: THREE.DoubleSide })
  );
  ringAccent.rotation.x = -Math.PI / 2;
  ringAccent.position.set(x, topY + 0.075, z);

  group.add(outerShaft, wireShaft, floorSlab, coverMesh, ringAccent);

  // Step irons down chamber
  const rungMat = new THREE.MeshStandardMaterial({ color: '#E196A1', metalness: 0.78, roughness: 0.28 });
  for (let y = topY - 0.4; y > bottomY + 0.3; y -= 0.45) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 8), rungMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(x, y, z - rInner * 0.8);
    group.add(rung);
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
    scene.background = new THREE.Color('#0A0B0E');

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 200);
    camera.position.copy(DEFAULT_CAM_POS);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_CAM_TARGET);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.78;
    controls.minDistance = 4;
    controls.maxDistance = 45;
    controls.update();
    controlsRef.current = controls;

    // 1. Clean Studio Architectural Lighting
    scene.add(new THREE.HemisphereLight('#E2E8F0', '#18181B', 1.05));
    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.65);
    keyLight.position.set(14, 22, 16);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#CBD5E1', 0.75);
    rimLight.position.set(-16, 10, -14);
    scene.add(rimLight);

    // 2. Clean CAD Architectural Grid Plane
    const grid = new THREE.GridHelper(36, 36, '#333742', '#1B1E24');
    grid.position.set(1.2, -4.6, 0);
    if (Array.isArray(grid.material)) {
      grid.material.forEach((m) => { m.transparent = true; m.opacity = 0.5; });
    } else {
      grid.material.transparent = true;
      grid.material.opacity = 0.5;
    }
    scene.add(grid);

    // 3. Transparent X-Ray CAD Road Deck + Curbs + Sidewalks
    const slabGroup = new THREE.Group();
    const roadLen = 28;
    const roadWidth = 9.4;

    const asphaltSlab = new THREE.Mesh(
      new THREE.BoxGeometry(roadLen, 0.16, roadWidth),
      new THREE.MeshStandardMaterial({ color: '#272930', roughness: 0.85, transparent: true, opacity: 0.18, depthWrite: false })
    );
    asphaltSlab.position.set(1.2, 0.08, 0);
    slabGroup.add(asphaltSlab);

    const slabWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(roadLen, 0.16, roadWidth)),
      new THREE.LineBasicMaterial({ color: '#94A3B8', transparent: true, opacity: 0.52 })
    );
    slabWire.position.copy(asphaltSlab.position);
    slabGroup.add(slabWire);

    for (const sideZ of [-5.25, 5.25]) {
      const curbBox = new THREE.BoxGeometry(roadLen, 0.22, 1.15);
      const curbMesh = new THREE.Mesh(
        curbBox,
        new THREE.MeshStandardMaterial({ color: '#383A42', roughness: 0.8, transparent: true, opacity: 0.16, depthWrite: false })
      );
      curbMesh.position.set(1.2, 0.11, sideZ);
      const curbEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(curbBox),
        new THREE.LineBasicMaterial({ color: '#94A3B8', transparent: true, opacity: 0.42 })
      );
      curbEdges.position.copy(curbMesh.position);
      slabGroup.add(curbMesh, curbEdges);
    }

    for (let x = -11.5; x <= 13.5; x += 2.6) {
      const dash = new THREE.Mesh(
        new THREE.PlaneGeometry(1.3, 0.14),
        new THREE.MeshBasicMaterial({ color: '#F2E7EA', side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
      );
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.19, 0);
      slabGroup.add(dash);
    }

    scene.add(slabGroup);
    slabGroupRef.current = slabGroup;

    // 4. Cutaway Concrete Manholes
    scene.add(buildCutawayManhole(-6.4, -2.95, -3.7));
    scene.add(buildCutawayManhole(6.8, 2.75, -4.15));

    // 5. Detailed PBR Conduits, Catenary Conductors, Poles & Transformers
    const utilityGroups: Record<StreetUtilityType, THREE.Group> = {
      water: new THREE.Group(),
      electric: new THREE.Group(),
      data: new THREE.Group(),
      gas: new THREE.Group(),
      sewer: new THREE.Group(),
    };

    // WATER (Blue): 300mm Trunk + Curb Line + Crossing Spur + Abandoned Stub + House Service Sub-Pipes
    utilityGroups.water.add(
      buildPbrPipe(new THREE.Vector3(-12.5, -1.8, -2.4), new THREE.Vector3(14.8, -1.85, -2.4), 0.24, UTILITY_CONFIG.water.hex, { metalness: 0.65, roughness: 0.32, flanges: true }),
      buildPbrPipe(new THREE.Vector3(-12.5, -1.7, -3.45), new THREE.Vector3(9.5, -1.7, -3.45), 0.15, UTILITY_CONFIG.water.hex, { metalness: 0.65, roughness: 0.32 }),
      buildPbrPipe(new THREE.Vector3(1.1, -1.88, -2.4), new THREE.Vector3(1.1, -1.88, 1.2), 0.16, UTILITY_CONFIG.water.hex, { metalness: 0.65, roughness: 0.32 }),
      buildPbrPipe(new THREE.Vector3(11.6, -1.62, -1.35), new THREE.Vector3(13.6, -1.62, -1.35), 0.12, '#94A3B8', { isAbandoned: true }),
      // Water property service ferrule sub-pipes to curb
      buildPbrPipe(new THREE.Vector3(-8.2, -1.8, -2.4), new THREE.Vector3(-8.2, -0.85, -4.75), 0.045, '#7DD3FC'),
      buildPbrPipe(new THREE.Vector3(-3.6, -1.8, -2.4), new THREE.Vector3(-3.6, -0.85, -4.75), 0.045, '#7DD3FC'),
      buildPbrPipe(new THREE.Vector3(4.5, -1.82, -2.4), new THREE.Vector3(4.5, -0.85, -4.75), 0.045, '#7DD3FC')
    );

    // ELECTRIC (Overhead +Z with Natural Catenary Sag between Poles)
    const poleXs = [-12.5, -9.2, -1.8, 5.4, 12.4];
    for (let i = 0; i < poleXs.length - 1; i++) {
      utilityGroups.electric.add(
        buildPbrPipe(new THREE.Vector3(poleXs[i], 5.5, -1.1), new THREE.Vector3(poleXs[i + 1], 5.38, -1.1), 0.058, UTILITY_CONFIG.electric.hex, { sag: 0.24, metalness: 0.72 }),
        buildPbrPipe(new THREE.Vector3(poleXs[i], 4.95, -1.55), new THREE.Vector3(poleXs[i + 1], 4.95, -1.55), 0.048, UTILITY_CONFIG.electric.hex, { sag: 0.2, metalness: 0.72 })
      );
    }
    utilityGroups.electric.add(
      buildPbrPipe(new THREE.Vector3(-1.8, 5.2, -1.1), new THREE.Vector3(-1.8, 5.2, 1.55), 0.05, UTILITY_CONFIG.electric.hex, { sag: 0.12 }),
      buildPbrPipe(new THREE.Vector3(12.4, 5.35, -1.1), new THREE.Vector3(14.5, 5.35, -3.6), 0.055, UTILITY_CONFIG.electric.hex, { sag: 0.14 })
    );

    // Tapered Steel Utility Poles + Insulators + Transformer
    const poleSteel = new THREE.MeshStandardMaterial({ color: '#9CA3AF', metalness: 0.78, roughness: 0.3 });
    const insMat = new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.25 });
    for (const px of [-9.2, -1.8, 5.4, 12.4]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 5.75, 12), poleSteel);
      pole.position.set(px, 3.05, -1.25);
      pole.castShadow = true;
      const hvArm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1.15), poleSteel);
      hvArm.position.set(px, 5.38, -1.25);
      const telArm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1.85), poleSteel);
      telArm.position.set(px, 4.02, -0.35);
      utilityGroups.electric.add(pole, hvArm);
      utilityGroups.data.add(telArm);

      for (const dz of [-0.35, 0, 0.35]) {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.14, 8), insMat);
        ins.position.set(px, 5.46, -1.25 + dz);
        utilityGroups.electric.add(ins);
      }

      if (px === -9.2 || px === 5.4) {
        const tx = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.68, 0.45), new THREE.MeshStandardMaterial({ color: '#4B5563', metalness: 0.65, roughness: 0.4 }));
        tx.position.set(px - 0.36, 4.1, -1.25);
        utilityGroups.electric.add(tx);
      }
    }

    // DATA (Aerial ADSS Fiber + Splice Closure at P-04 & P-07)
    for (let i = 0; i < poleXs.length - 1; i++) {
      utilityGroups.data.add(
        buildPbrPipe(new THREE.Vector3(poleXs[i], 4.1, -0.25), new THREE.Vector3(poleXs[i + 1], 4.02, -0.25), 0.048, UTILITY_CONFIG.data.hex, { sag: 0.22, metalness: 0.25 }),
        buildPbrPipe(new THREE.Vector3(poleXs[i], 3.75, 0.25), new THREE.Vector3(poleXs[i + 1], 3.75, 0.25), 0.042, UTILITY_CONFIG.data.hex, { sag: 0.18, metalness: 0.25 })
      );
    }
    utilityGroups.data.add(
      buildPbrPipe(new THREE.Vector3(poleXs[poleXs.length - 1], 4.02, -0.25), new THREE.Vector3(14.8, 4.0, -0.25), 0.048, UTILITY_CONFIG.data.hex, { sag: 0.1 }),
      buildPbrPipe(new THREE.Vector3(-1.8, 4.55, 0.25), new THREE.Vector3(-1.8, 4.55, 1.35), 0.042, UTILITY_CONFIG.data.hex),
      buildPbrPipe(new THREE.Vector3(10.9, 3.95, -0.25), new THREE.Vector3(10.9, 3.95, 1.5), 0.042, UTILITY_CONFIG.data.hex)
    );

    // GAS (MDPE Yellow/Gold + Curb House Service Sub-Taps)
    utilityGroups.gas.add(
      buildPbrPipe(new THREE.Vector3(-12.5, -1.42, 1.45), new THREE.Vector3(14.8, -1.38, 1.45), 0.16, UTILITY_CONFIG.gas.hex, { metalness: 0.2, roughness: 0.42, flanges: true }),
      buildPbrPipe(new THREE.Vector3(-4.0, -1.45, 1.45), new THREE.Vector3(-1.8, -1.42, 0.9), 0.14, UTILITY_CONFIG.gas.hex, { metalness: 0.2, roughness: 0.42 }),
      buildPbrPipe(new THREE.Vector3(-1.8, -1.42, 0.9), new THREE.Vector3(1.5, -1.44, 1.45), 0.14, UTILITY_CONFIG.gas.hex, { metalness: 0.2, roughness: 0.42 }),
      buildPbrPipe(new THREE.Vector3(-5.2, -1.42, 1.45), new THREE.Vector3(-5.2, -0.75, 4.75), 0.042, '#FDE047'),
      buildPbrPipe(new THREE.Vector3(2.4, -1.41, 1.45), new THREE.Vector3(2.4, -0.75, 4.75), 0.042, '#FDE047'),
      buildPbrPipe(new THREE.Vector3(10.9, -1.38, 1.45), new THREE.Vector3(10.9, -0.75, 4.75), 0.042, '#FDE047')
    );

    // SEWER (Deep Sloping Concrete Trunk + Roadside Storm Drains + House Gully Laterals)
    utilityGroups.sewer.add(
      buildPbrPipe(new THREE.Vector3(-12.5, -3.25, 2.75), new THREE.Vector3(14.8, -3.95, 2.75), 0.3, UTILITY_CONFIG.sewer.hex, { metalness: 0.08, roughness: 0.85, flanges: true }),
      buildPbrPipe(new THREE.Vector3(-6.4, -3.4, -2.95), new THREE.Vector3(-6.4, -3.45, 2.75), 0.24, UTILITY_CONFIG.sewer.hex, { metalness: 0.08, roughness: 0.85 }),
      buildPbrPipe(new THREE.Vector3(-1.8, -2.35, 1.35), new THREE.Vector3(-1.8, -3.48, 2.75), 0.2, UTILITY_CONFIG.sewer.hex, { metalness: 0.08, roughness: 0.85 }),
      // Twin curb stormwater gutter sub-drains + property gully drops
      buildPbrPipe(new THREE.Vector3(-12.5, -1.1, -4.15), new THREE.Vector3(14.8, -1.3, -4.15), 0.11, '#78716C', { metalness: 0.15 }),
      buildPbrPipe(new THREE.Vector3(-12.5, -1.1, 4.15), new THREE.Vector3(14.8, -1.3, 4.15), 0.11, '#78716C', { metalness: 0.15 }),
      buildPbrPipe(new THREE.Vector3(-3.8, -1.25, 4.75), new THREE.Vector3(-3.8, -3.42, 2.75), 0.07, '#A39857'),
      buildPbrPipe(new THREE.Vector3(9.4, -1.25, 4.75), new THREE.Vector3(9.4, -3.78, 2.75), 0.07, '#A39857')
    );

    for (const u of Object.keys(utilityGroups) as StreetUtilityType[]) {
      scene.add(utilityGroups[u]);
    }
    utilityGroupsRef.current = utilityGroups;

    // 6. Clickable Glowing Pulsing Marker Nodes (P-01 .. P-09)
    const markers: typeof markerObjectsRef.current = [];
    for (const pt of INSPECTION_POINTS) {
      const root = new THREE.Group();
      root.position.set(pt.scenePosition[0], pt.scenePosition[1], pt.scenePosition[2]);

      const primaryColor = new THREE.Color(UTILITY_CONFIG[pt.primaryUtility].hex);
      const coreMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 18, 18),
        new THREE.MeshStandardMaterial({ color: primaryColor, emissive: primaryColor, emissiveIntensity: 0.65 })
      );
      root.add(coreMesh);

      const dropLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0.22 - pt.scenePosition[1], 0),
        ]),
        new THREE.LineBasicMaterial({ color: '#E196A1', transparent: true, opacity: 0.45 })
      );
      root.add(dropLine);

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
          opacity: 0.2,
          depthWrite: false,
        })
      );
      root.add(halo);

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

    // 7. Raycasting Hover & Click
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
      if (dragDist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(markers.map((m) => m.hitMesh), false);
      if (hits.length > 0) {
        onSelectPoint(hits[0].object.userData.pointId as string);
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

    let animId = 0;
    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      const t = now * 0.0025;

      const camAnim = camAnimRef.current;
      if (camAnim?.active) {
        const elapsed = now - camAnim.startTime;
        const raw = Math.min(1, elapsed / camAnim.duration);
        const ease = 1 - Math.pow(1 - raw, 3);
        camera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, ease);
        controls.target.lerpVectors(camAnim.fromTarget, camAnim.toTarget, ease);
        if (raw >= 1) camAnim.active = false;
      }

      for (const m of markers) {
        const isHov = hoveredIdRef.current === m.point.id;
        const isSel = selectedRef.current === m.point.id;
        const targetScale = isSel ? 1.55 : isHov ? 1.42 : 1 + Math.sin(t * 1.4 + m.point.scenePosition[0]) * 0.1;
        m.root.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.18);
        (m.halo.material as THREE.MeshBasicMaterial).opacity = isSel ? 0.45 : isHov ? 0.35 : 0.18 + Math.sin(t * 2) * 0.06;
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
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.LineSegments) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const groups = utilityGroupsRef.current;
    if (!groups) return;
    for (const u of Object.keys(groups) as StreetUtilityType[]) {
      groups[u].visible = visibleUtilities[u];
    }
    if (slabGroupRef.current) slabGroupRef.current.visible = showRoadSlab;
  }, [visibleUtilities, showRoadSlab]);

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
        isModalOpen ? 'brightness-[0.38] blur-[1px]' : 'brightness-100'
      }`}
    >
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {hoveredInfo && (
        <div
          className="fixed z-40 pointer-events-none px-3.5 py-1.5 rounded-full bg-[#120E11]/94 backdrop-blur-md border border-[#E196A1]/50 text-white text-[11.5px] font-mono shadow-[0_12px_32px_rgba(0,0,0,0.65)] whitespace-nowrap"
          style={{
            left: Math.min((typeof window !== 'undefined' ? window.innerWidth - 300 : 900), hoveredInfo.x + 14),
            top: Math.max(16, hoveredInfo.y - 36),
          }}
        >
          <span className="font-bold text-[#E196A1]">{hoveredInfo.point.id}</span>
          <span className="text-white/35"> · </span>
          <span>{hoveredInfo.point.utilitiesPresent.map((u) => UTILITY_CONFIG[u].label).join(' + ')}</span>
          <span className="text-white/35"> · </span>
          <span className="text-[#F2C8CE]">
            {hoveredInfo.point.summaryDepthM >= 0 ? '+' : ''}
            {hoveredInfo.point.summaryDepthM.toFixed(2)} m
          </span>
        </div>
      )}
    </div>
  );
}
