'use client';

import React, { useEffect, useRef, useState } from 'react';
import type * as CesiumType from 'cesium';
import { UTILITY_BY_ID, CORE_UTILITIES } from '@/lib/constants/colors';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';
import type { UndergroundSegment, UtilityLayer } from '@/types/groundtruth';

function loadCesiumRuntime(): Promise<typeof CesiumType> {
  const win = window as unknown as {
    CESIUM_BASE_URL?: string;
    Cesium?: typeof CesiumType;
  };
  win.CESIUM_BASE_URL = '/cesium/';
  if (win.Cesium) return Promise.resolve(win.Cesium);

  return new Promise((resolve, reject) => {
    if (!document.querySelector('link[data-cesium-css="1"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = '/cesium/Widgets/widgets.css';
      link.dataset.cesiumCss = '1';
      document.head.appendChild(link);
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-cesium-js="1"]');
    if (existing) {
      existing.addEventListener('load', () => {
        if (win.Cesium) resolve(win.Cesium);
        else reject(new Error('Cesium global missing after script load'));
      });
      existing.addEventListener('error', () => reject(new Error('Failed to load /cesium/Cesium.js')));
      return;
    }

    const script = document.createElement('script');
    script.src = '/cesium/Cesium.js';
    script.async = true;
    script.dataset.cesiumJs = '1';
    script.onload = () => {
      if (win.Cesium) resolve(win.Cesium);
      else reject(new Error('Cesium global missing after /cesium/Cesium.js load'));
    };
    script.onerror = () => reject(new Error('Failed to load /cesium/Cesium.js'));
    document.head.appendChild(script);
  });
}

interface DepthBin {
  label: string;
  utility: UtilityLayer;
  binMeanDepthM: number;
  widthPx: number;
  pipeRadiusM: number; // > 0 => 3D extruded cylindrical pipe; 0 => thin overhead cable wire
  isTrunk: boolean;
  match: (seg: UndergroundSegment) => boolean;
}

const DEPTH_BINS: DepthBin[] = [
  {
    label: 'electricity_low',
    utility: 'electricity',
    binMeanDepthM: 5.05,
    widthPx: 2.3,
    pipeRadiusM: 0,
    isTrunk: false,
    match: (s) => s.meanDepthM <= 5.5,
  },
  {
    label: 'electricity_mid',
    utility: 'electricity',
    binMeanDepthM: 5.9,
    widthPx: 2.9,
    pipeRadiusM: 0,
    isTrunk: false,
    match: (s) => s.meanDepthM > 5.5 && s.meanDepthM <= 6.35,
  },
  {
    label: 'electricity_high',
    utility: 'electricity',
    binMeanDepthM: 6.75,
    widthPx: 3.6,
    pipeRadiusM: 0,
    isTrunk: true,
    match: (s) => s.meanDepthM > 6.35,
  },
  {
    label: 'telecom_low',
    utility: 'telecom',
    binMeanDepthM: 3.55,
    widthPx: 2.0,
    pipeRadiusM: 0,
    isTrunk: false,
    match: (s) => s.meanDepthM <= 3.95,
  },
  {
    label: 'telecom_high',
    utility: 'telecom',
    binMeanDepthM: 4.35,
    widthPx: 2.6,
    pipeRadiusM: 0,
    isTrunk: true,
    match: (s) => s.meanDepthM > 3.95,
  },
  {
    label: 'gas_branch',
    utility: 'gas',
    binMeanDepthM: -1.15,
    widthPx: 5.0,
    pipeRadiusM: 0.85,
    isTrunk: false,
    match: (s) => s.meanDepthM > -1.35,
  },
  {
    label: 'gas_main',
    utility: 'gas',
    binMeanDepthM: -1.48,
    widthPx: 7.5,
    pipeRadiusM: 1.35,
    isTrunk: true,
    match: (s) => s.meanDepthM <= -1.35,
  },
  {
    label: 'water_shallow',
    utility: 'water',
    binMeanDepthM: -1.5,
    widthPx: 5.2,
    pipeRadiusM: 0.95,
    isTrunk: false,
    match: (s) => s.meanDepthM > -1.85,
  },
  {
    label: 'water_mid',
    utility: 'water',
    binMeanDepthM: -2.2,
    widthPx: 8.2,
    pipeRadiusM: 1.45,
    isTrunk: false,
    match: (s) => s.meanDepthM <= -1.85 && s.meanDepthM > -2.65,
  },
  {
    label: 'water_trunk',
    utility: 'water',
    binMeanDepthM: -3.35,
    widthPx: 12.0,
    pipeRadiusM: 2.3,
    isTrunk: true,
    match: (s) => s.meanDepthM <= -2.65,
  },
  {
    label: 'sewage_upper',
    utility: 'sewage',
    binMeanDepthM: -2.45,
    widthPx: 6.5,
    pipeRadiusM: 1.15,
    isTrunk: false,
    match: (s) => s.meanDepthM > -3.2,
  },
  {
    label: 'sewage_mid',
    utility: 'sewage',
    binMeanDepthM: -3.9,
    widthPx: 10.0,
    pipeRadiusM: 1.9,
    isTrunk: true,
    match: (s) => s.meanDepthM <= -3.2 && s.meanDepthM > -4.8,
  },
  {
    label: 'sewage_deep',
    utility: 'sewage',
    binMeanDepthM: -5.5,
    widthPx: 13.0,
    pipeRadiusM: 2.5,
    isTrunk: true,
    match: (s) => s.meanDepthM <= -4.8 && s.meanDepthM > -6.3,
  },
  {
    label: 'sewage_outfall',
    utility: 'sewage',
    binMeanDepthM: -7.1,
    widthPx: 16.0,
    pipeRadiusM: 3.2,
    isTrunk: true,
    match: (s) => s.meanDepthM <= -6.3,
  },
];

function buildPipeCircleShape(Cesium: typeof CesiumType, radiusM: number, sides = 8): CesiumType.Cartesian2[] {
  const shape: CesiumType.Cartesian2[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2;
    shape.push(new Cesium.Cartesian2(radiusM * Math.cos(angle), radiusM * Math.sin(angle)));
  }
  return shape;
}

interface BuiltBinHandle {
  bin: DepthBin;
  primitives: CesiumType.Primitive[];
  materials: CesiumType.Material[];
  baseHex: string;
}

const BHOPAL_CENTER_LON = 77.4126;
const BHOPAL_CENTER_LAT = 23.2505;
const CHUNK_LIMIT = 14000;

export function BhopalCesiumViewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<CesiumType.Viewer | null>(null);
  const cesiumModRef = useRef<typeof CesiumType | null>(null);
  const [viewerReady, setViewerReady] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);

  const builtBinsRef = useRef<BuiltBinHandle[]>([]);
  const mountedUtilitiesRef = useRef<Set<UtilityLayer>>(new Set());
  const riserPrimitiveRef = useRef<CesiumType.Primitive | null>(null);
  const riskPrimitiveRef = useRef<CesiumType.Primitive | null>(null);
  const stressWavePrimsRef = useRef<CesiumType.Primitive[]>([]);
  const stressWaveMetaRef = useRef<{ exag: number; maskKey: string; wavesRef: UndergroundSegment[][] | null }>({
    exag: 5,
    maskKey: '',
    wavesRef: null,
  });
  const highlightCollectionRef = useRef<CesiumType.PolylineCollection | null>(null);
  const hubCollectionRef = useRef<CesiumType.PointPrimitiveCollection | null>(null);
  const bhopalUpVecRef = useRef<CesiumType.Cartesian3 | null>(null);
  const [hoveredHubId, setHoveredHubId] = useState<string | null>(null);
  const [hubHoverPos, setHubHoverPos] = useState<{ x: number; y: number } | null>(null);

  const {
    meta,
    segmentsByUtility,
    segmentsById,
    loadedUtilities,
    risers,
    hubs,
    visibleUtilities,
    showRisers,
    showRiskHeatmap,
    verticalExaggeration,
    depthFocusM,
    globeAlpha,
    truthView,
    selectedWardFilter,
    hoveredSegmentId,
    hoverScreenPos,
    selectedSegmentId,
    flyToNonce,
    resetCameraNonce,
    stressRedMapActive,
    stressFailureWaves,
    stressSummary,
    setHoveredSegment,
    selectSegment,
  } = useGroundTruthStore();

  // Compute alpha modulation from vertical Depth/Elevation Slice slider
  const computeSliceAlpha = (binDepthM: number, isLegacyDriftView: boolean) => {
    const modeMul = isLegacyDriftView ? 0.68 : 1.0;
    if (depthFocusM === null) return 0.78 * modeMul;
    const dist = Math.abs(binDepthM - depthFocusM);
    if (dist <= 0.9) return 0.95 * modeMul;
    if (dist >= 2.6) return 0.08 * modeMul;
    const t = 1 - (dist - 0.9) / (2.6 - 0.9);
    return (0.08 + t * 0.87) * modeMul;
  };

  // 1. Mount CesiumJS Viewer once
  useEffect(() => {
    let cancelled = false;
    let handler: CesiumType.ScreenSpaceEventHandler | null = null;
    let lastHoverTime = 0;

    (async () => {
      try {
        if (!containerRef.current || viewerRef.current) return;
        const Cesium = await loadCesiumRuntime();
        if (cancelled || !containerRef.current) return;
        cesiumModRef.current = Cesium;

        const viewer = new Cesium.Viewer(containerRef.current, {
          animation: false,
          timeline: false,
          baseLayerPicker: false,
          geocoder: false,
          homeButton: false,
          sceneModePicker: false,
          navigationHelpButton: false,
          fullscreenButton: false,
          infoBox: false,
          selectionIndicator: false,
          shadows: false,
          terrainProvider: new Cesium.EllipsoidTerrainProvider(),
          baseLayer: false,
          requestRenderMode: false,
          msaaSamples: 4,
        });

        const scene = viewer.scene;
        scene.backgroundColor = Cesium.Color.fromCssColorString('#080A0F');
        scene.globe.baseColor = Cesium.Color.fromCssColorString('#1C222E');
        scene.globe.showGroundAtmosphere = false;
        if (scene.skyAtmosphere) scene.skyAtmosphere.show = false;
        if (scene.skyBox) scene.skyBox.show = false;
        if (scene.sun) scene.sun.show = false;
        if (scene.moon) scene.moon.show = false;
        scene.fog.enabled = false;

        // Critical below-ground X-ray settings
        scene.globe.depthTestAgainstTerrain = false;
        scene.globe.translucency.enabled = true;
        scene.globe.translucency.frontFaceAlpha = useGroundTruthStore.getState().globeAlpha;
        scene.globe.translucency.backFaceAlpha = 0.08;

        // Allow camera closer to/through shallow strata cleanly
        scene.screenSpaceCameraController.enableCollisionDetection = false;
        scene.screenSpaceCameraController.minimumZoomDistance = 18;
        scene.screenSpaceCameraController.maximumZoomDistance = 55000;

        // Clean dark canvas tiles (no API-key watermark) above translucent globe + Bhopal lakes/wards
        try {
          const darkImagery = new Cesium.UrlTemplateImageryProvider({
            url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
            maximumLevel: 16,
            credit: '',
          });
          const imgLayer = viewer.imageryLayers.addImageryProvider(darkImagery);
          imgLayer.brightness = 1.05;
          imgLayer.contrast = 1.25;
          imgLayer.alpha = 0.82;
        } catch {
          // Offline fallback handled cleanly by baseColor + local vector lakes/wards below
        }

        // Load subtle local Bhopal lakes & ward outlines so surface structure stays visible through translucency
        Cesium.GeoJsonDataSource.load('/data/bhopal/water_bodies.geojson', {
          stroke: Cesium.Color.fromCssColorString('#1E4E79').withAlpha(0.55),
          fill: Cesium.Color.fromCssColorString('#0F2A44').withAlpha(0.38),
          strokeWidth: 1.5,
          clampToGround: false,
        })
          .then((ds) => {
            if (!viewer.isDestroyed()) viewer.dataSources.add(ds);
          })
          .catch(() => {});

        Cesium.GeoJsonDataSource.load('/data/bhopal/wards.geojson', {
          stroke: Cesium.Color.fromCssColorString('#475569').withAlpha(0.42),
          fill: Cesium.Color.TRANSPARENT,
          strokeWidth: 1.2,
          clampToGround: false,
        })
          .then((ds) => {
            if (!viewer.isDestroyed()) viewer.dataSources.add(ds);
          })
          .catch(() => {});

        // Compute radial local-Up normal at Bhopal center for crisp vertical exaggeration matrix & overhead cylindrical pipe lighting
        const centerPos = Cesium.Cartesian3.fromDegrees(BHOPAL_CENTER_LON, BHOPAL_CENTER_LAT, 0);
        const upVec = Cesium.Cartesian3.normalize(centerPos, new Cesium.Cartesian3());
        bhopalUpVecRef.current = upVec;
        const lightDir = Cesium.Cartesian3.normalize(
          new Cesium.Cartesian3(-upVec.x - 0.35, -upVec.y - 0.25, -upVec.z + 0.15),
          new Cesium.Cartesian3()
        );
        scene.light = new Cesium.DirectionalLight({ direction: lightDir, intensity: 2.1 });

        // Camera starts tilted at 50 degrees looking down through translucent ground
        viewer.camera.lookAt(
          Cesium.Cartesian3.fromDegrees(BHOPAL_CENTER_LON, BHOPAL_CENTER_LAT, 0),
          new Cesium.HeadingPitchRange(Cesium.Math.toRadians(14), Cesium.Math.toRadians(-50), 2600)
        );
        viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);

        const hl = new Cesium.PolylineCollection();
        scene.primitives.add(hl);
        highlightCollectionRef.current = hl;

        const hubPts = new Cesium.PointPrimitiveCollection();
        scene.primitives.add(hubPts);
        hubCollectionRef.current = hubPts;

        // Hover & Click interaction via scene.pick
        handler = new Cesium.ScreenSpaceEventHandler(scene.canvas);
        handler.setInputAction((movement: CesiumType.ScreenSpaceEventHandler.MotionEvent) => {
          const now = performance.now();
          if (now - lastHoverTime < 35) return;
          lastHoverTime = now;
          const picked = scene.pick(movement.endPosition);
          if (picked && typeof picked.id === 'string') {
            if (picked.id.startsWith('HUB:')) {
              setHoveredHubId(picked.id.slice(4));
              setHubHoverPos({ x: movement.endPosition.x, y: movement.endPosition.y });
              if (useGroundTruthStore.getState().hoveredSegmentId !== null) setHoveredSegment(null, null);
            } else {
              setHoveredHubId(null);
              setHubHoverPos(null);
              setHoveredSegment(picked.id, { x: movement.endPosition.x, y: movement.endPosition.y });
            }
          } else {
            setHoveredHubId(null);
            setHubHoverPos(null);
            if (useGroundTruthStore.getState().hoveredSegmentId !== null) {
              setHoveredSegment(null, null);
            }
          }
        }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

        handler.setInputAction((click: CesiumType.ScreenSpaceEventHandler.PositionedEvent) => {
          const picked = scene.pick(click.position);
          if (picked && typeof picked.id === 'string' && !picked.id.startsWith('HUB:')) {
            selectSegment(picked.id, false);
          }
        }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

        viewerRef.current = viewer;
        setViewerReady(true);
      } catch (err) {
        setRenderError(err instanceof Error ? err.message : 'Cesium initialization failed');
      }
    })();

    return () => {
      cancelled = true;
      handler?.destroy();
      if (viewerRef.current && !viewerRef.current.isDestroyed()) {
        viewerRef.current.destroy();
      }
      viewerRef.current = null;
      mountedUtilitiesRef.current.clear();
      builtBinsRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Mount streamed utilities: real 3D cylindrical PolylineVolumeGeometry pipes for buried conduits, crisp PolylineOutline cables overhead
  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumModRef.current;
    const upVec = bhopalUpVecRef.current;
    if (!viewer || !Cesium || !upVec) return;

    const exag = useGroundTruthStore.getState().verticalExaggeration;

    for (const u of ['telecom', 'electricity', 'gas', 'water', 'sewage'] as UtilityLayer[]) {
      if (!loadedUtilities[u] || mountedUtilitiesRef.current.has(u)) continue;
      const segs = segmentsByUtility[u];
      if (!segs || segs.length === 0) continue;
      mountedUtilitiesRef.current.add(u);

      const uHex = UTILITY_BY_ID[u].hex;
      const utilBins = DEPTH_BINS.filter((b) => b.utility === u);

      for (const bin of utilBins) {
        const matched = segs.filter(bin.match);
        if (matched.length === 0) continue;

        const baseColor = Cesium.Color.fromCssColorString(uHex);
        const shift = Cesium.Cartesian3.multiplyByScalar(upVec, bin.binMeanDepthM * (exag - 1), new Cesium.Cartesian3());
        const modelMatrix = Cesium.Matrix4.fromTranslation(shift);

        const prims: CesiumType.Primitive[] = [];
        const mats: CesiumType.Material[] = [];
        const isPipe3D = bin.pipeRadiusM > 0;
        const chunkSize = isPipe3D ? 4500 : CHUNK_LIMIT;
        const pipeShape = isPipe3D ? buildPipeCircleShape(Cesium, bin.pipeRadiusM, 8) : null;

        for (let start = 0; start < matched.length; start += chunkSize) {
          const slice = matched.slice(start, start + chunkSize);
          const instances: CesiumType.GeometryInstance[] = [];
          for (const seg of slice) {
            const pts = seg.pts3D;
            if (pts.length < 6) continue;
            if (isPipe3D && pipeShape) {
              instances.push(
                new Cesium.GeometryInstance({
                  id: seg.id,
                  geometry: new Cesium.PolylineVolumeGeometry({
                    polylinePositions: Cesium.Cartesian3.fromDegreesArrayHeights(pts),
                    shapePositions: pipeShape,
                    cornerType: Cesium.CornerType.MITERED,
                    vertexFormat: Cesium.MaterialAppearance.MaterialSupport.BASIC.vertexFormat,
                  }),
                })
              );
            } else {
              instances.push(
                new Cesium.GeometryInstance({
                  id: seg.id,
                  geometry: new Cesium.PolylineGeometry({
                    positions: Cesium.Cartesian3.fromDegreesArrayHeights(pts),
                    width: seg.isTrunk ? bin.widthPx + 0.8 : bin.widthPx,
                    arcType: Cesium.ArcType.NONE,
                    vertexFormat: Cesium.PolylineMaterialAppearance.VERTEX_FORMAT,
                  }),
                })
              );
            }
          }
          if (instances.length === 0) continue;

          const sliceAlpha = computeSliceAlpha(bin.binMeanDepthM, truthView === 'recorded_map');
          const mat = isPipe3D
            ? new Cesium.Material({
                fabric: {
                  type: 'PipeCylinder',
                  uniforms: {
                    color: baseColor.withAlpha(Math.min(0.96, sliceAlpha + 0.16)),
                  },
                  source: `
                    uniform vec4 color;
                    czm_material czm_getMaterial(czm_materialInput materialInput) {
                      czm_material m = czm_getDefaultMaterial(materialInput);
                      vec3 N = normalize(materialInput.normalEC);
                      vec3 V = normalize(materialInput.positionToEyeEC);
                      float facing = clamp(abs(dot(N, V)), 0.0, 1.0);
                      float rim = 0.38 + 0.62 * facing;
                      float sheen = pow(facing, 3.0) * 0.34;
                      m.diffuse = color.rgb * rim + mix(color.rgb, vec3(1.0), 0.35) * sheen;
                      m.emission = color.rgb * (0.28 * rim + sheen * 0.35);
                      m.specular = 0.32;
                      m.shininess = 24.0;
                      m.alpha = color.a;
                      return m;
                    }
                  `,
                },
              })
            : Cesium.Material.fromType('PolylineOutline', {
                color: baseColor.withAlpha(sliceAlpha),
                outlineColor: Cesium.Color.fromCssColorString('#0B1220').withAlpha(sliceAlpha * 0.72),
                outlineWidth: 1.0,
              });

          const prim = new Cesium.Primitive({
            geometryInstances: instances,
            appearance: isPipe3D
              ? new Cesium.MaterialAppearance({
                  materialSupport: Cesium.MaterialAppearance.MaterialSupport.BASIC,
                  translucent: true,
                  flat: false,
                  faceForward: true,
                  material: mat,
                })
              : new Cesium.PolylineMaterialAppearance({
                  translucent: true,
                  material: mat,
                }),
            asynchronous: true,
            modelMatrix,
            show: visibleUtilities[u],
          });

          viewer.scene.primitives.add(prim);
          prims.push(prim);
          mats.push(mat);
        }

        builtBinsRef.current.push({ bin, primitives: prims, materials: mats, baseHex: uHex });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerReady, loadedUtilities, segmentsByUtility]);

  // 3. Instant 60 FPS GPU update for Vertical Exaggeration (1x..10x), Depth Slice Fade & Layer Toggles
  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumModRef.current;
    const upVec = bhopalUpVecRef.current;
    if (!viewer || !Cesium || !upVec) return;

    viewer.scene.globe.translucency.frontFaceAlpha = globeAlpha;

    for (const handle of builtBinsRef.current) {
      const { bin, primitives, materials, baseHex } = handle;
      const isShown = visibleUtilities[bin.utility];
      const waveDim =
        stressRedMapActive && stressSummary.activeWaveIndex > 0
          ? Math.max(0.24, 1 - stressSummary.activeWaveIndex * 0.06)
          : 1.0;
      const alpha = computeSliceAlpha(bin.binMeanDepthM, truthView === 'recorded_map') * waveDim;
      const finalAlpha = bin.pipeRadiusM > 0 ? Math.min(0.95, alpha + 0.14 * waveDim) : alpha;
      const color = Cesium.Color.fromCssColorString(baseHex).withAlpha(finalAlpha);
      const shift = Cesium.Cartesian3.multiplyByScalar(upVec, bin.binMeanDepthM * (verticalExaggeration - 1), new Cesium.Cartesian3());
      const mm = Cesium.Matrix4.fromTranslation(shift);

      for (let i = 0; i < primitives.length; i++) {
        primitives[i].show = isShown && alpha > 0.03;
        primitives[i].modelMatrix = mm;
        materials[i].uniforms.color = color;
        if (materials[i].uniforms.outlineColor) {
          materials[i].uniforms.outlineColor = Cesium.Color.fromCssColorString('#050A14').withAlpha(alpha * 0.85);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerReady, verticalExaggeration, depthFocusM, visibleUtilities, globeAlpha, truthView, loadedUtilities, stressRedMapActive, stressSummary.activeWaveIndex]);

  // 4. Vertical Risers (manholes / valves / junctions) — debounced cleanly on vertical exaggeration
  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumModRef.current;
    if (!viewer || !Cesium || risers.length === 0) return;

    const timer = setTimeout(() => {
      if (!viewerRef.current || viewerRef.current.isDestroyed()) return;
      if (riserPrimitiveRef.current) {
        viewer.scene.primitives.remove(riserPrimitiveRef.current);
        riserPrimitiveRef.current = null;
      }
      if (!showRisers) return;

      const instances: CesiumType.GeometryInstance[] = [];
      // Render every manhole/valve riser sampled smoothly for crisp citywide readability (~12,000 risers)
      const stride = risers.length > 14000 ? Math.ceil(risers.length / 12000) : 1;
      for (let i = 0; i < risers.length; i += stride) {
        const r = risers[i];
        if (!visibleUtilities[r.utility]) continue;
        instances.push(
          new Cesium.GeometryInstance({
            geometry: new Cesium.PolylineGeometry({
              positions: Cesium.Cartesian3.fromDegreesArrayHeights([
                r.lon,
                r.lat,
                r.zBottomM * verticalExaggeration,
                r.lon,
                r.lat,
                0.2,
              ]),
              width: r.kind === 'manhole' ? 3.8 : 2.8,
              arcType: Cesium.ArcType.NONE,
              vertexFormat: Cesium.PolylineMaterialAppearance.VERTEX_FORMAT,
            }),
          })
        );
      }
      if (instances.length === 0) return;

      const riserPrim = new Cesium.Primitive({
        geometryInstances: instances,
        appearance: new Cesium.PolylineMaterialAppearance({
          translucent: true,
          material: Cesium.Material.fromType('Color', {
            color: Cesium.Color.fromCssColorString('#94A3B8').withAlpha(0.55),
          }),
        }),
        asynchronous: true,
      });
      viewer.scene.primitives.add(riserPrim);
      riserPrimitiveRef.current = riserPrim;
    }, 140);

    return () => clearTimeout(timer);
  }, [viewerReady, risers, showRisers, visibleUtilities, verticalExaggeration]);

  // 4B. Real Bhopal Plants, Overhead Tanks, STPs, Substations & Civic Hubs (twin_hubs.json)
  useEffect(() => {
    const Cesium = cesiumModRef.current;
    const col = hubCollectionRef.current;
    if (!viewerReady || !Cesium || !col) return;
    col.removeAll();
    if (!hubs || hubs.length === 0) return;

    const hubColors: Record<string, string> = {
      water_tower: '#3B82F6',
      stp: '#A39857',
      substation: '#F59E0B',
      civic: '#38BDF8',
    };

    for (const h of hubs) {
      const elev = h.kind === 'substation' ? 7.5 * verticalExaggeration : h.kind === 'water_tower' ? 12 : 4;
      col.add({
        id: `HUB:${h.id}`,
        position: Cesium.Cartesian3.fromDegrees(h.lon, h.lat, elev),
        color: Cesium.Color.fromCssColorString(hubColors[h.kind] || '#38BDF8'),
        outlineColor: Cesium.Color.fromCssColorString('#FFFFFF'),
        outlineWidth: h.kind === 'civic' ? 1 : 2,
        pixelSize: h.kind === 'civic' ? 6 : h.kind === 'stp' ? 12 : 10,
      });
    }
  }, [viewerReady, hubs, verticalExaggeration]);

  // 5. High-Risk Overlay Toggle (R key or HUD button: renders critical segments >= 72 as deep red glowing tubes)
  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumModRef.current;
    if (!viewer || !Cesium) return;

    if (riskPrimitiveRef.current) {
      viewer.scene.primitives.remove(riskPrimitiveRef.current);
      riskPrimitiveRef.current = null;
    }
    if (!showRiskHeatmap) return;

    const instances: CesiumType.GeometryInstance[] = [];
    for (const u of ['water', 'sewage', 'electricity', 'gas', 'telecom'] as UtilityLayer[]) {
      if (!visibleUtilities[u]) continue;
      for (const seg of segmentsByUtility[u]) {
        if (seg.riskScore < 72 || seg.pts3D.length < 6) continue;
        const scaledPts: number[] = [];
        for (let i = 0; i < seg.pts3D.length; i += 3) {
          scaledPts.push(seg.pts3D[i], seg.pts3D[i + 1], seg.pts3D[i + 2] * verticalExaggeration);
        }
        instances.push(
          new Cesium.GeometryInstance({
            id: seg.id,
            geometry: new Cesium.PolylineGeometry({
              positions: Cesium.Cartesian3.fromDegreesArrayHeights(scaledPts),
              width: seg.riskScore >= 85 ? 11 : 8.5,
              arcType: Cesium.ArcType.NONE,
              vertexFormat: Cesium.PolylineMaterialAppearance.VERTEX_FORMAT,
            }),
          })
        );
        if (instances.length >= 16000) break;
      }
    }
    if (instances.length === 0) return;

    const rp = new Cesium.Primitive({
      geometryInstances: instances,
      appearance: new Cesium.PolylineMaterialAppearance({
        translucent: true,
        material: Cesium.Material.fromType('PolylineGlow', {
          glowPower: 0.45,
          taperPower: 1.0,
          color: Cesium.Color.fromCssColorString('#EF4444').withAlpha(0.95),
        }),
      }),
      asynchronous: true,
    });
    viewer.scene.primitives.add(rp);
    riskPrimitiveRef.current = rp;
  }, [viewerReady, showRiskHeatmap, visibleUtilities, segmentsByUtility, verticalExaggeration]);

  // 5B. Live Progressive Stress Failure Red Waves (turns failing pipes red wave-by-wave across Bhopal)
  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumModRef.current;
    if (!viewer || !Cesium || viewer.isDestroyed()) return;

    const clearStressPrims = () => {
      for (const p of stressWavePrimsRef.current) {
        if (!viewer.isDestroyed()) viewer.scene.primitives.remove(p);
      }
      stressWavePrimsRef.current = [];
    };

    if (!stressRedMapActive || stressFailureWaves.length === 0 || stressSummary.activeWaveIndex <= 0) {
      clearStressPrims();
      stressWaveMetaRef.current = { exag: verticalExaggeration, maskKey: '', wavesRef: null };
      return;
    }

    const maskKey = `${visibleUtilities.water}${visibleUtilities.sewage}${visibleUtilities.electricity}${visibleUtilities.gas}${visibleUtilities.telecom}`;
    const prev = stressWaveMetaRef.current;
    if (prev.exag !== verticalExaggeration || prev.maskKey !== maskKey || prev.wavesRef !== stressFailureWaves) {
      clearStressPrims();
      stressWaveMetaRef.current = { exag: verticalExaggeration, maskKey, wavesRef: stressFailureWaves };
    }

    const targetWaves = Math.min(stressSummary.activeWaveIndex, stressFailureWaves.length);
    const waveColors = [
      '#FF1E42', // Wave 1: Neon Crimson Critical First-to-Fail
      '#FF2A3B', // Wave 2
      '#FB3232', // Wave 3
      '#F43F3F', // Wave 4
      '#EF4444', // Wave 5
      '#E53935', // Wave 6
      '#DC2626', // Wave 7
      '#D32F2F', // Wave 8
      '#C62828', // Wave 9
      '#B91C1C', // Wave 10
      '#A61B1B', // Wave 11
      '#991B1B', // Wave 12: Terminal 100% Citywide Failure
    ];

    for (let wIdx = stressWavePrimsRef.current.length; wIdx < targetWaves; wIdx++) {
      const waveSegs = stressFailureWaves[wIdx];
      const instances: CesiumType.GeometryInstance[] = [];
      for (const seg of waveSegs) {
        if (!visibleUtilities[seg.utility] || seg.pts3D.length < 6) continue;
        const scaledPts: number[] = [];
        for (let i = 0; i < seg.pts3D.length; i += 3) {
          scaledPts.push(seg.pts3D[i], seg.pts3D[i + 1], seg.pts3D[i + 2] * verticalExaggeration);
        }
        instances.push(
          new Cesium.GeometryInstance({
            id: seg.id,
            geometry: new Cesium.PolylineGeometry({
              positions: Cesium.Cartesian3.fromDegreesArrayHeights(scaledPts),
              width: wIdx < 3 ? (seg.isTrunk ? 9.0 : 7.0) : seg.isTrunk ? 7.2 : 5.2,
              arcType: Cesium.ArcType.NONE,
              vertexFormat: Cesium.PolylineMaterialAppearance.VERTEX_FORMAT,
            }),
          })
        );
      }

      if (instances.length === 0) {
        const emptyPrim = new Cesium.Primitive({ geometryInstances: [], asynchronous: false, show: false });
        viewer.scene.primitives.add(emptyPrim);
        stressWavePrimsRef.current.push(emptyPrim);
        continue;
      }

      const hex = waveColors[wIdx] || '#EF4444';
      const isEarlyHotspot = wIdx < 3;
      const wp = new Cesium.Primitive({
        geometryInstances: instances,
        appearance: new Cesium.PolylineMaterialAppearance({
          translucent: true,
          material: isEarlyHotspot
            ? Cesium.Material.fromType('PolylineGlow', {
                glowPower: 0.45,
                taperPower: 1.0,
                color: Cesium.Color.fromCssColorString(hex).withAlpha(0.98),
              })
            : Cesium.Material.fromType('Color', {
                color: Cesium.Color.fromCssColorString(hex).withAlpha(0.92),
              }),
        }),
        asynchronous: true,
      });
      viewer.scene.primitives.add(wp);
      stressWavePrimsRef.current.push(wp);
    }
  }, [viewerReady, stressRedMapActive, stressFailureWaves, stressSummary.activeWaveIndex, visibleUtilities, verticalExaggeration]);

  // 6. Brighten on Hover & Selected Segment Highlight Overlay + Ghost Recorded Alignment
  useEffect(() => {
    const Cesium = cesiumModRef.current;
    const hl = highlightCollectionRef.current;
    if (!Cesium || !hl) return;

    hl.removeAll();
    const addHighlight = (segId: string | null, isSelected: boolean) => {
      if (!segId) return;
      const seg = segmentsById.get(segId);
      if (!seg || seg.pts3D.length < 6) return;
      const scaled: number[] = [];
      for (let i = 0; i < seg.pts3D.length; i += 3) {
        scaled.push(seg.pts3D[i], seg.pts3D[i + 1], seg.pts3D[i + 2] * verticalExaggeration);
      }
      const spec = CORE_UTILITIES.find((c) => c.id === seg.utility);
      const brightColor = isSelected ? '#FFFFFF' : spec?.hoverHex || '#FFFFFF';

      hl.add({
        positions: Cesium.Cartesian3.fromDegreesArrayHeights(scaled),
        width: isSelected ? 15 : 13,
        material: Cesium.Material.fromType('PolylineGlow', {
          glowPower: isSelected ? 0.65 : 0.55,
          taperPower: 1.0,
          color: Cesium.Color.fromCssColorString(brightColor),
        }),
      });

      // If recorded map differs from ground truth, show amber recorded ghost offset
      if (isSelected && seg.hasRecordedDrift) {
        const ghost: number[] = [];
        for (let i = 0; i < seg.pts3D.length; i += 3) {
          ghost.push(seg.pts3D[i] + 0.000042, seg.pts3D[i + 1] - 0.000032, (seg.pts3D[i + 2] + 0.35) * verticalExaggeration);
        }
        hl.add({
          positions: Cesium.Cartesian3.fromDegreesArrayHeights(ghost),
          width: 6,
          material: Cesium.Material.fromType('PolylineDash', {
            color: Cesium.Color.fromCssColorString('#F59E0B'),
            dashLength: 16,
          }),
        });
      }
    };

    if (hoveredSegmentId && hoveredSegmentId !== selectedSegmentId) {
      addHighlight(hoveredSegmentId, false);
    }
    if (selectedSegmentId) {
      addHighlight(selectedSegmentId, true);
    }
  }, [hoveredSegmentId, selectedSegmentId, segmentsById, verticalExaggeration]);

  // 7. Fly to selected segment or reset tilted 50-deg Bhopal camera
  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumModRef.current;
    if (!viewer || !Cesium || !selectedSegmentId || flyToNonce === 0) return;
    const seg = segmentsById.get(selectedSegmentId);
    if (!seg || seg.pts3D.length < 6) return;
    const midIdx = Math.floor(seg.pts3D.length / 6) * 3;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(seg.pts3D[midIdx], seg.pts3D[midIdx + 1] - 0.0022, 420),
      orientation: {
        heading: Cesium.Math.toRadians(14),
        pitch: Cesium.Math.toRadians(-52),
        roll: 0,
      },
      duration: 0.75,
    });
  }, [flyToNonce, selectedSegmentId, segmentsById]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumModRef.current;
    if (!viewer || !Cesium || resetCameraNonce === 0) return;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(BHOPAL_CENTER_LON, BHOPAL_CENTER_LAT - 0.018, 2150),
      orientation: {
        heading: Cesium.Math.toRadians(14),
        pitch: Cesium.Math.toRadians(-50),
        roll: 0,
      },
      duration: 0.8,
    });
  }, [resetCameraNonce]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumModRef.current;
    if (!viewer || !Cesium || !meta || selectedWardFilter === null) return;
    const ward = meta.wards.find((w) => w.wardNumber === selectedWardFilter);
    if (!ward) return;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(ward.center[0], ward.center[1] - 0.011, 1350),
      orientation: {
        heading: Cesium.Math.toRadians(14),
        pitch: Cesium.Math.toRadians(-50),
        roll: 0,
      },
      duration: 0.8,
    });
  }, [selectedWardFilter, meta]);

  const hoveredSeg = hoveredSegmentId ? segmentsById.get(hoveredSegmentId) : null;
  const hoverSpec = hoveredSeg ? CORE_UTILITIES.find((c) => c.id === hoveredSeg.utility) : null;
  const hoveredHub = hoveredHubId ? hubs.find((h) => h.id === hoveredHubId) : null;

  return (
    <div className="relative w-full h-full bg-[#080A0F]">
      <div ref={containerRef} className="w-full h-full min-h-screen" />

      {renderError && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 cad-panel px-4 py-2 text-[12px] font-mono text-[#FCA5A5] border-[#DC2626]">
          Cesium WebGL error: {renderError}
        </div>
      )}

      {/* One-line cursor hover engineering tooltip */}
      {hoveredHub && hubHoverPos && (
        <div
          className="fixed z-40 pointer-events-none bg-[#120E11]/92 backdrop-blur-md border border-[#E196A1]/50 px-3 py-1.5 rounded-full text-[11.5px] font-mono text-white whitespace-nowrap shadow-[0_10px_30px_rgba(0,0,0,0.6)]"
          style={{
            left: Math.min((typeof window !== 'undefined' ? window.innerWidth - 340 : 900), hubHoverPos.x + 14),
            top: Math.max(12, hubHoverPos.y - 30),
          }}
        >
          <span className="text-[#E196A1] font-semibold">{hoveredHub.kind.replace('_', ' ').toUpperCase()}</span>
          <span className="text-white/35"> · </span>
          <span>{hoveredHub.name}</span>
        </div>
      )}
      {hoveredSeg && hoverScreenPos && (
        <div
          className="fixed z-40 pointer-events-none bg-[#120E11]/92 backdrop-blur-md border border-white/[0.15] px-3 py-1.5 rounded-full text-[11.5px] font-mono text-white whitespace-nowrap shadow-[0_10px_30px_rgba(0,0,0,0.6)]"
          style={{
            left: Math.min((typeof window !== 'undefined' ? window.innerWidth - 360 : 900), hoverScreenPos.x + 14),
            top: Math.max(12, hoverScreenPos.y - 30),
          }}
        >
          <span className="inline-block w-2 h-2 rounded-full mr-2" style={{ backgroundColor: hoverSpec?.hex }} />
          <span className="font-semibold">{hoveredSeg.id}</span>
          <span className="text-white/50"> · {hoverSpec?.label} · </span>
          <span className="text-[#F2C8CE]">Z={hoveredSeg.meanDepthM >= 0 ? '+' : ''}{hoveredSeg.meanDepthM.toFixed(2)}m</span>
          <span className="text-white/50"> · </span>
          <span>{hoveredSeg.material}</span>
          <span className="text-white/50"> · Risk </span>
          <span className={hoveredSeg.riskScore >= 75 ? 'text-rose-400 font-bold' : 'text-amber-300 font-semibold'}>
            {hoveredSeg.riskScore}
          </span>
        </div>
      )}

      {/* Non-blocking status bar while streaming utility layers */}
      {!meta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090709]/92 backdrop-blur-sm">
          <div className="cad-panel px-6 py-4 font-mono text-[12.5px] text-[#F2C8CE] flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E196A1] animate-ping" />
            <span>Loading Bhopal 3D Underground X-Ray Graph...</span>
          </div>
        </div>
      )}
    </div>
  );
}
