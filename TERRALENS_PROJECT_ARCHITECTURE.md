# TerraLens (GroundTruth Bhopal) — Complete Project & Technical Architecture Guide

> **Tagline:** *Making Invisible Infrastructure Visible*  
> **Team:** **CoreFour** — Roshan Parihar · Sajag Shrivastava · Mohit Kamatkar · Priyanshi Rai  
> **Domain:** Urban Infrastructure · 3D GIS · Digital Twins · Smart Cities  

---

## Table of Contents

1. [What This Project Is & Means](#1-what-this-project-is--means)
2. [Application Routes & User Experience](#2-application-routes--user-experience)
3. [Complete Tech Stack & Configuration](#3-complete-tech-stack--configuration)
4. [System Architecture & End-to-End Data Flow](#4-system-architecture--end-to-end-data-flow)
5. [Vertical Z Convention (Indian Overhead vs Underground Standard)](#5-vertical-z-convention-indian-overhead-vs-underground-standard)
6. [File-by-File Deep Walkthrough (`src/`)](#6-file-by-file-deep-walkthrough-src)
7. [Offline Data Pipeline & Scripts (`scripts/`)](#7-offline-data-pipeline--scripts-scripts)
8. [Raw Datasets, Prebuilt Bundles & External Online Links](#8-raw-datasets-prebuilt-bundles--external-online-links)
9. [Build, Validation & Runtime Verification](#9-build-validation--runtime-verification)

---

## 1. What This Project Is & Means

### The Problem It Solves ("Cities Are Digging Blind")
Municipalities, water boards, DISCOMs, and telecom contractors in Indian cities rely on **siloed, static, and outdated paper/CAD drawings**:
1. **Siloed Department Maps:** Water, sewer, power, gas, and telecom records sit in separate offices with no shared 3D coordinate system.
2. **Legacy CAD Drift:** Years of undocumented emergency repairs and valve replacements cause actual buried pipe alignments to drift away from paper plans.
3. **Blind Excavation Strikes:** Road-cutting crews accidentally sever power feeders, gas lines, or water mains because vertical clearances and co-located utilities are invisible before trenching.
4. **Reactive Leak Management:** **35–50%** of urban potable water is lost silently as **Non-Revenue Water (NRW)** before leaks surface as road damage.

### What TerraLens Does
**TerraLens** creates a **Living 3D Subsurface & Overhead Intelligence Layer** over real Indian city geography (demonstrated across **86 wards of Bhopal**):
- **X-Ray 3D City Digital Twin (`/bhopal`):** Makes city terrain translucent (`25%` default ground opacity) so engineers look straight down into **159,518** interconnected 3D pipes and overhead cables stratified by true elevation (`+7.2 m` overhead down to `-8.0 m` underground sewer), anchored to **real water towers, wastewater STPs, substations, and hospitals**.
- **Overhead + Subsurface Separation:** Explicitly models Indian urban utility geometry — **Electrical (`+4.6 m..+7.2 m`)** and **Telecom (`+3.2 m..+4.8 m`)** on overhead poles above the road, while **Gas (`-1.0 m..-1.6 m`)**, **Water (`-1.2 m..-4.0 m`)**, and **Sewer (`-2.0 m..-8.0 m`)** run beneath the street as 3D cylindrical pipes of varying diameters.
- **Per-Location 3D + 2D Geotechnical Cross-Sections:** Clicking *any* segment across Bhopal (or any marker on `/street-a`) dynamically slices the street at that exact spot, rendering an orbitable Three.js 3D cutaway + a calibrated 2D CAD SVG profile showing soil layers, groundwater table, manhole shafts, pipe diameters, and vertical/horizontal **clearance checks** (flagging violations cleanly in red).
- **Live Hydraulics, Electrical Load & Asset Risk Scoring:** Computes per-segment water pressure (`bar`), velocity (`m/s`), sewer slope & silting risk, 11kV/33kV feeder load (`A`), recorded-vs-built CAD drift ghosts, and an explainable `0–100` failure risk score.

### Real Geospatial Data vs Synthesized Utility Networks
> **Important Engineering Distinction:**  
> Indian municipalities do not publish public underground CAD/GIS schematics. Therefore:
> - **100% Real Public Data:** Ward boundaries (`86` wards), all Bhopal road geometries & street names (`34,235` OpenStreetMap ways), `37,050` building footprints, lakes/water bodies, **real infrastructure hubs** (`105` overhead water towers, `3` wastewater STPs, `15` substations/power plants, `299` civic/hospital/railway hubs), Copernicus DEM elevation slopes (`445 m – 587 m`), rainfall, and air quality.
> - **Engineering-Constrained Synthetic Network Twin:** Using graph traversal (`generate-bhopal-graph-twin.mjs`), TerraLens synthesizes realistic, connected underground/overhead conduits over that real city skeleton — ready to swap synthetic layers segment-for-segment when a municipal body onboards its internal CAD, GPR scans, and field-crew updates.

---

## 2. Application Routes & User Experience

| Route | Component Entry | Purpose & Key Capabilities |
| :--- | :--- | :--- |
| **`/`** | `src/app/page.tsx` → `TerraLensLanding` | Holographic landing page built in the product's dark-navy CAD style. Features an interactive orbitable 3D `CorridorCutaway3D` preview (`P-01`, `P-02`, `P-03`, `P-07`) with layer toggles & clash alert pill, the problem narrative, an interactive *"Legacy CAD Only vs TerraLens Twin"* overhead/subsurface SVG diagram, the 4 solution modules, Cheaper/Faster/Better comparison, AMRUT 2.0 scale context (`3,331` cities), Team CoreFour cards, and launch buttons to `/bhopal` & `/street-a`. |
| **`/bhopal`** | `src/app/bhopal/page.tsx` → `BhopalXRayTwinPage` | Full-city **CesiumJS** 3D X-Ray digital twin covering `85/86` mapped Bhopal wards. Supports `1x–10x` GPU vertical exaggeration slider, surface alpha (`5%–60%`) translucency slider, vertical Z-slice focus slider (`+7.5 m` down to `-8.0 m`), layer toggles (`1–5`), `Poles & Risers [M]`, `Critical Risk >=72 [R]`, `Recorded map vs Ground truth` drift toggle, 86-ward camera filter dropdown, instant segment/street search, cursor hover tooltips, right telemetry drawer, and bespoke per-location `3D + 2D` cross-section modal. |
| **`/street-a`** | `src/app/street-a/page.tsx` → `UndergroundStreetAPage` | High-detail **Three.js** holographic corridor twin featuring translucent road deck + curbs, 4 overhead steel utility poles carrying red 11kV & green aerial fiber cables (`+3.75 m..+5.5 m`), 2 wireframe concrete manholes (`MH-01`, `MH-02`), buried blue/yellow/brown pipes, and 9 pulsing interactive inspection nodes (`P-01`..`P-09`). Keyboard navigation: `1–5` toggle utilities, `← / →` jump between points, `Esc` closes modal. |

---

## 3. Complete Tech Stack & Configuration

### Core Packages (`package.json`)
| Category | Package | Version | Exact Role in Project |
| :--- | :--- | :--- | :--- |
| **Framework** | `next` | `^15.1.3` (`15.5.29` installed) | App Router (`/` , `/bhopal`, `/street-a`), static prerendering, webpack bundling (`images: { unoptimized: true }`). |
| **UI Runtime** | `react` / `react-dom` | `^19.0.0` | UI components, SVG cross-sections, modal workflows, interactive HUDs. |
| **Language** | `typescript` | `^5.7.2` | Strict type checking (`"strict": true`, `@/*` path alias to `./src/*` in `tsconfig.json`). |
| **Citywide 3D GIS** | `cesium` | `^1.148.1` | 3D translucent globe, Web-Worker `PolylineVolumeGeometry` cylindrical pipes, custom GLSL `PipeCylinder` shader, `PolylineOutline` overhead cables, `PointPrimitiveCollection` hub beacons, `GeoJsonDataSource` ward/lake vectors. |
| **Corridor 3D** | `three` | `^0.170.0` | Three.js `WebGLRenderer`, `OrbitControls`, `CylinderGeometry` wireframe conduits, raycast hover/click picking, camera tweening (`StreetAScene3D`, `CorridorCutaway3D`). |
| **State** | `zustand` | `^5.0.2` | Global store (`useGroundTruthStore`) streaming JSON layers and coordinating map + HUD + modal state at 60 FPS. |
| **Styling** | `tailwindcss` / `@tailwindcss/postcss` | `^4.0.0` | Utility styling + `@keyframes` holographic scanlines, pulse rings, beam flows, reveal animations. |
| **Icons** | `lucide-react` | `^0.468.0` | Enterprise technical iconography across HUDs, modals, and landing cards. |
| **Fonts** | `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono` | `^5.3.0` | Self-hosted sans-serif & tabular monospace engineering typography. |
| **Legacy 2D Deps** | `maplibre-gl` (`^4.7.1`), `@deck.gl/*` (`^9.1.4`), `@luma.gl/constants` (`^9.1.0`) | Listed in `package.json` | Retained in `package.json` from the earlier 2D stage; active 3D runtime uses CesiumJS & Three.js exclusively. |

### Architecture Notes on Backend / Persistence
- **No Database or Backend Server (`src/app/api/` does not exist):** All routes are statically generated by Next.js (`npm run start`).
- Precomputed datasets live as static JSON bundles inside `public/data/bhopal/` and Cesium runtime workers inside `public/cesium/`.
- Segment telemetry, risk scoring, cross-section synthesis, and crew dispatch actions run 100% client-side in TypeScript.

---

## 4. System Architecture & End-to-End Data Flow

```mermaid
flowchart TD
    subgraph OpenData["1. Public Geospatial & Climate APIs"]
        OSM["OpenStreetMap Overpass API<br/>(Roads, Buildings, Lakes, Plants/Hubs)"]
        DM["DataMeet & BharatViz<br/>(86 Ward Polygons, Zone/Plan Boundaries)"]
        DEM["Open-Meteo Elevation & Archive<br/>(Copernicus DEM, Rainfall, Air Quality)"]
    end

    subgraph FetchScripts["2. Offline Fetchers (scripts/fetch-*.mjs)"]
        F1["fetch-bhopal-datasets.mjs"]
        F2["fetch-86ward-roads.mjs"]
        F3["fetch-bhopal-12cats.mjs / remaining / missing-tiles"]
    end

    subgraph RawStore["3. Local Raw Store (data/bhopal/)"]
        RAW1["osm/bhopal_all_86wards_roads.json<br/>(34,235 OSM ways)"]
        RAW2["osm/bhopal_utilities_and_civic.geojson<br/>(559 facilities: towers, STPs, substations, hospitals)"]
        RAW3["osm/bhopal_core_buildings.geojson<br/>(37,050+ buildings)"]
        RAW4["datameet/Bhopal_wards.geojson & DEM JSONs"]
    end

    subgraph GraphBuilder["4. Graph Twin Compiler (npm run build:data)"]
        GEN["scripts/generate-bhopal-graph-twin.mjs<br/>DSU Connectivity + Bilinear DEM + Divergent BFS + Gravity Sewer Tree + Strict Validation"]
        COPY["scripts/copy-cesium.mjs<br/>Copies Cesium.js & Web Workers -> public/cesium/"]
    end

    subgraph PublicBundles["5. Static Production Assets (public/data/bhopal/)"]
        TJSON["twin_{water,sewage,electricity,gas,telecom}.json<br/>twin_risers.json · twin_hubs.json · twin_meta.json<br/>water_bodies.geojson · wards.geojson"]
    end

    subgraph ClientApp["6. Next.js Client Engines & 3D Views"]
        STORE["Zustand Store (useGroundTruthStore.ts)"]
        ENG["Engines: corridorPhysics.ts · predictor.ts · buildLocationCrossSection.ts"]
        CES["CesiumJS Viewport (/bhopal)<br/>3D PolylineVolume Pipes + PipeCylinder GLSL + Overhead Cables + Hubs"]
        THREE["Three.js Viewport (/street-a & CorridorCutaway3D)<br/>Wireframe Poles + Buried Conduits + P-01..P-09"]
        SVG["CrossSectionModal (Split 3D + Calibrated 2D SVG + Print PDF)"]
        LAND["Landing Page (/ · TerraLensLanding + SubsurfaceStrataDiagram)"]
    end

    OSM & DM & DEM --> FetchScripts --> RawStore --> GEN --> TJSON --> STORE
    STORE --> ENG --> CES & SVG
    THREE --> LAND
```

---

## 5. Vertical `Z` Convention (Indian Overhead vs Underground Standard)

Across both `/bhopal` and `/street-a`, vertical coordinate **`Z`** is strictly measured in metres relative to the street road deck (**`0.00 m`**):

| Utility Layer | ID (`bhopal` / `streetA`) | Color Hex (`bhopal` / `streetA`) | Placement | Validated `Z` Range | 3D Representation on `/bhopal` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Power / Electric** | `electricity` / `electric` | `#D97706` / `#F87171` | **Overhead (+Z)** on utility poles | `+4.6 m` to `+7.2 m` | `PolylineOutline` cables (`2.3–3.6 px`), poles via `risers` |
| **Telecom / Data** | `telecom` / `data` | `#14B8A6` / `#4ADE80` | **Overhead (+Z)** aerial OFC spans | `+3.2 m` to `+4.8 m` | `PolylineOutline` thin cables (`2.0–2.6 px`) |
| **Gas** | `gas` / `gas` | `#EA580C` / `#FACC15` | **Buried (-Z)** beneath shoulders | `-1.0 m` to `-1.6 m` | 3D extruded `PolylineVolumeGeometry` (`0.85–1.35 m` radius) |
| **Water** | `water` / `water` | `#3B82F6` / `#38BDF8` | **Buried (-Z)** distribution & trunks | `-1.2 m` to `-4.0 m` | 3D extruded `PolylineVolumeGeometry` (`0.95–2.30 m` radius) |
| **Sewer** | `sewage` / `sewer` | `#A39857` / `#C68B59` | **Buried (-Z)** downhill gravity tree | `-2.0 m` to `-8.0 m` | 3D extruded `PolylineVolumeGeometry` (`1.15–3.20 m` radius) |

---

## 6. File-by-File Deep Walkthrough (`src/`)

### A. Root Layout, Styling & Pages (`src/app/`)

#### 1. `src/app/layout.tsx`
- Loads self-hosted `@fontsource/ibm-plex-sans` (weights `400/500/600/700`) and `@fontsource/ibm-plex-mono` (`400/500/600`).
- Exports Next.js `metadata` titled **"TerraLens — Making Invisible Infrastructure Visible"**.
- Applies `<html lang="en" className="dark">` and body canvas `bg-[#040B1A] text-[#E5E7EB]`.

#### 2. `src/app/globals.css`
- Imports Tailwind CSS v4 (`@import "tailwindcss";`) and establishes CAD CSS tokens (`--bg-charcoal`, `--panel-bg`, `--panel-elevated`, `--hairline`, `.cad-panel`, `.cad-subpanel`, `.tabular`, `.custom-scrollbar`).
- Hides Cesium default credits strip cleanly (`.cesium-widget-credits { display: none !important; }`) and supports `@media print` (`.no-print { display: none !important; }`) for the modal's **Export PDF** workflow.
- Defines landing animations & holographic textures: `.tl-cad-grid`, `.tl-holo-card`, `@keyframes tlScanSweep` (`.tl-scan-sweep`), `@keyframes tlPulseRing` (`.tl-pulse-ring`), `@keyframes tlBeamFlow` (`.tl-beam-flow`), `@keyframes tlFloatSlow` (`.tl-float-slow`), scroll-reveal states `[data-reveal]`, and `@media (prefers-reduced-motion: reduce)` fallbacks.

#### 3. `src/app/page.tsx`
- Entry landing route (`/`) rendering `<TerraLensLanding />`.

#### 4. `src/app/bhopal/page.tsx`
- Main Bhopal Citywide Digital Twin view (`BhopalXRayTwinPage`).
- Triggers `loadGraphTwin()` once on mount.
- Dynamically calls `buildBhopalLocationCrossSection(selectedSegment, segmentsByUtility, risers)` whenever a user opens a segment cross-section (`crossSectionModalOpen === true`).
- Computes `wardNeighborIds` (up to `60` peer segments in the same ward) so **Previous / Next** and **ArrowLeft / ArrowRight** cycle through nearby pipes inside the same Bhopal ward.
- Keyboard shortcuts bound globally: `1–5` (toggle utilities), `M` (toggle poles/risers), `R` (toggle critical risk heatmap), `← / →` (cycle ward segments while modal is open), `Esc` (close modal or clear selection).
- Renders `<BhopalCesiumViewport />`, `<TopControlBar />`, `<LeftLayerRail />`, `<RightSegmentPanel />`, `<DepthAndExagControls />`, and `<CrossSectionModal />`.

#### 5. `src/app/street-a/page.tsx`
- Interactive Street A corridor demo (`UndergroundStreetAPage`) moved cleanly to `/street-a`.
- Manages `visibleUtilities`, `showRoadSlab`, and `selectedPointId` (`P-01`..`P-09`).
- Binds `1–5`, `← / →` (`handlePrevPoint` / `handleNextPoint`), and `Esc`.
- Renders `<StreetAScene3D />`, `<StreetAHudPanels />`, and `<CrossSectionModal />`.

---

### B. Landing Page Modules (`src/components/landing/`)

#### 6. `src/components/landing/TerraLensLanding.tsx`
- Implements the complete marketing & architecture showcase in TerraLens's holographic dark-navy style using PPT data concisely without deep financial tables:
  - **Sticky Navbar:** Geometric SVG reticle logo + section anchors + links to `/street-a` and `/bhopal`.
  - **Hero Section (`#top`):** Display title *"Making Invisible Infrastructure Visible."*, dual CTAs, 3 telemetry KPI boxes (`35–50%` NRW, `~70%` lower upfront cost vs GPR, `5 Layers`), and an embedded interactive `<CorridorCutaway3D autoRotate hideHint />` card with point-selector pills (`P-01`, `P-02`, `P-03`, `P-07`), clearance badge (`CLASH ALERT` / `CLEARANCE PASS`), live `Z Span` overlay, and clickable layer toggles.
  - **Section 1 (`#problem` — Cities Are Digging Blind):** 4 pain cards (*Disconnected Utility Maps*, *Legacy CAD Drift*, *Preventable Trench Strikes*, *Wait-Until-It-Breaks Leaks*), interactive `<SubsurfaceStrataDiagram />`, and *Who Pays The Price* stakeholder strip.
  - **Section 2 (`#solution` — Living Intelligence Layer):** 4 capability modules (*Confidence-Scored Mapping* Green/Yellow/Red, *Self-Updating Field Loop*, *Cross-Utility Clash Detection*, *Explainable Fault Diagnosis*).
  - **Section 3 (`#why-terralens`):** Traditional vs TerraLens comparison (*Cheaper `~70%`*, *Faster pre-dig checks*, *Better self-healing records*).
  - **Section 4 (`#platform`) & Section 5 (`#team`):** Direct interactive twin launch cards (`/bhopal` & `/street-a`), `3,331` AMRUT 2.0 city focus strip, and Team **CoreFour** cards (`COR-01`..`COR-04`).
- Uses `IntersectionObserver` to drive `[data-reveal="visible"]` scroll animations.

#### 7. `src/components/landing/SubsurfaceStrataDiagram.tsx`
- Interactive animated SVG cross-section toggling between **"Legacy CAD Only"** and **"TerraLens Twin"**:
  - Draws `OVERHEAD CORRIDOR (+Z)` (`11kV Overhead Feeder +5.6 m`, `Aerial OFC Telecom +4.1 m`) on schematic utility poles above the `0.0 m` road deck, and `SUBSURFACE STRATA (-Z)` (`Gas -1.4 m`, `Water -2.1 m`, `Sewer -3.8 m`) below it.
  - Highlights `SAG / POLE DRIFT`, `LEGACY CAD DRIFT`, and `SAG CLASH (< 1.20 m MIN)` while letting users click any layer to inspect live specification and confidence status (`VERIFIED`, `ESTIMATED`, `OUTDATED`, or `UNVERIFIED`).

---

### C. Bhopal CesiumJS 3D Viewport & HUD (`src/components/map/` & `src/components/hud/`)

#### 8. `src/components/map/BhopalCesiumViewport.tsx`
- Dynamically loads self-hosted `/cesium/Cesium.js` + CSS (`loadCesiumRuntime()`).
- Configures `Cesium.Viewer` for underground X-ray visualization:
  - Disables depth test against terrain (`scene.globe.depthTestAgainstTerrain = false`), enables globe translucency (`frontFaceAlpha` bound to slider, default `0.25`; `backFaceAlpha = 0.08`), turns off fog/atmosphere, sets directional overhead lighting (`DirectionalLight`, intensity `2.1`) aligned to Bhopal's radial up-vector `upVec`.
  - Streams Esri Dark Gray Canvas imagery + local `/data/bhopal/water_bodies.geojson` and `/data/bhopal/wards.geojson`.
  - Positions initial camera tilted `-50°` at `14°` heading looking down through Bhopal (`2600 m` range).
- **14 Granular `DEPTH_BINS` Geometry Pipeline (`useEffect #2`):**
  - Splits conduits across 14 elevation/depth bands (`electricity_low/mid/high`, `telecom_low/high`, `gas_branch/main`, `water_shallow/mid/trunk`, `sewage_upper/mid/deep/outfall`).
  - **Buried Pipes (`water`, `sewage`, `gas`):** Extruded as real 3D 8-sided circular volumes (`Cesium.PolylineVolumeGeometry`, `buildPipeCircleShape`, `CornerType.MITERED`) with radii ranging from **`0.85 m`** (branch gas) up to **`3.20 m`** (trunk outfall sewer). Uses `Cesium.MaterialAppearance` with `MaterialSupport.BASIC` (`POSITION_AND_NORMAL`, `flat: false`, `faceForward: true`) and a custom GLSL **`PipeCylinder` Fabric shader** calculating view-normal cylindrical rim shading + axial spine sheen + ambient emission.
  - **Overhead Cables (`electricity`, `telecom`):** Rendered as thin solid dark-outlined cables (`PolylineGeometry` + `PolylineOutline`, widths `2.0–3.6 px`).
- **Instant GPU Controls (`useEffect #3`):** Updates visibility, depth-slice alpha fade (`computeSliceAlpha`), and vertical exaggeration (`Matrix4.fromTranslation(upVec * binMeanDepthM * (exag - 1))`) at 60 FPS without rebuilding geometry.
- **Poles & Risers (`useEffect #4`):** Debounced (`140 ms`) batched vertical lines (`#94A3B8`) connecting underground/overhead vertices `[lon, lat, zBottomM * exag]` to ground `[lon, lat, 0.2]`.
- **Facility Hubs (`useEffect #4B`):** Renders `PointPrimitiveCollection` beacons from `twin_hubs.json` (`water_tower` blue, `stp` olive, `substation` amber, `civic` cyan) with white outlines and hover name tooltips.
- **Risk Heatmap & Drift Ghosting (`useEffect #5 & #6`):** Renders `riskScore >= 72` conduits in glowing `#EF4444` when `[R]` is active; brightens hovered/selected pipes (`#FFFFFF`) and draws an amber dashed offset ghost (`#F59E0B`) whenever `hasRecordedDrift === true`.
- **Picking & Camera Transitions:** Handles `ScreenSpaceEventHandler` `MOUSE_MOVE` (35 ms throttled) & `LEFT_CLICK` for segments vs `HUB:*` beacons, plus `flyTo` on search select, ward filter selection, and camera reset.

#### 9. `src/components/hud/TopControlBar.tsx`
- Houses route links (`TerraLens` → `/`, `Street A` → `/street-a`), `Recorded map` vs `Ground truth` toggle, 86-ward selector dropdown (flying camera to chosen ward), `Reset 50° View`, interactive **Graph Twin Validation** audit popover (showing exact segment counts, riser count, `minSegmentLenM >= 5m`, single connected component check, and seed), and real-time search box across segment IDs & street names.

#### 10. `src/components/hud/LeftLayerRail.tsx`
- Renders `Elevation & Depth (Z)` control list ordered physically top-to-bottom (`Power +4.6..+7.2m OH` → `Telecom +3.2..+4.8m OH` → `Gas -1..-1.6m` → `Water -1.2..-4m` → `Sewer -2..-8m`), displaying live streamed counts per layer, hotkey hints `[1–5]`, `Poles & Risers [M]`, and `Critical Risk (>=72) [R]`.

#### 11. `src/components/hud/RightSegmentPanel.tsx`
- Opens upon clicking or searching a segment on `/bhopal`:
  - Header badge with segment ID (`W-00001`), `TRUNK` / `ABANDONED` badges, street name, ward, length.
  - **Recorded vs Ground Truth Gap** warning banner when `hasRecordedDrift` is true.
  - **Corridor Specs:** Signed `Overhead Elev (Z)` or `Buried Depth (Z)` showing both true metres and exaggerated `Z @ Exag`, material, diameter (`mm`), install year, era zone.
  - **Live Pipe Telemetry (from `corridorPhysics.ts`):** Status badge (`NOMINAL HEAD`, `PRESSURE DROP`, `SILTING RISK`, `LOW SAG ALERT`, etc.), primary pressure/load/grade, flow velocity / clearance, and cover/diameter.
  - **Surrounding Corridor:** Soil profile, water table (`m BGL`), and clickable **Co-Located Utilities Nearby** badges jumping directly to adjacent lines on that street.
  - **Risk Score Breakdown (from `predictor.ts`):** `0–100` tier, top 3 weighted factor progress bars, recommended crew action, **`Open 3D Cross-Section`**, and **`Send Crew to Segment`**.

#### 12. `src/components/hud/DepthAndExagControls.tsx`
- Bottom-left CAD dock: `Z Exaggeration` (`1x True` to `10x`, default `5.0x`) and `Surface Alpha` (`5%` to `60%`, default `25%`).
- Bottom-right `DEPTH SLICE` vertical slider (`-8.0 m` up to `+7.5 m`, using `-90deg` rotation so `+Z` is at top) + clickable quick-focus buttons (`Power +6.0m`, `Telecom +4.1m`, `Gas -1.3m`, `Water -2.0m`, `W-Trunk -3.2m`, `Sewer -2..-8m`, `All Z`), dynamically sliding left `right-[336px]` whenever `RightSegmentPanel` is open.

---

### D. Street A Scene & Universal Cross-Section Inspector (`src/components/streetA/` & `src/data/`)

#### 13. `src/data/inspectionPoints.ts`
- Defines TypeScript types (`StreetUtilityType`, `CrossSectionPipeSpec`, `ClearanceCheck`, `ManholeDetail`, `InspectionPoint`), `formatSignedZ(zM)`, `UTILITY_CONFIG`, and the editable array **`INSPECTION_POINTS` (`P-01`..`P-09`)** spanning Chainage `0+060` to `0+690`:
  - `P-01`: Water Main & Overhead 11kV Pole Span (`water -1.80m`, `electric +5.50m/+4.95m`)
  - `P-02`: West Collector Manhole MH-01 (`sewer -3.40m/-2.55m`, `water -1.75m`, `1200mm` concrete chamber)
  - `P-03`: Overhead 11kV / Fiber Clash & Buried Gas (**Violates CEA overhead clearance:** `electric +5.20m` vs `data +4.55m` = `0.63m < 1.20m min`, plus buried `gas -1.45m` & `sewer -2.35m`)
  - `P-04`: Overhead Fiber Pole & Water Spur Junction
  - `P-05`: 300mm Isolation Sluice Valve V-02
  - `P-06`: East Trunk Manhole MH-02 (`1350mm` intercept chamber)
  - `P-07`: All-Utility 5-Way Overhead & Buried Hub (all 5 layers intersecting at Chainage `0+540`)
  - `P-08`: East Gas Regulator & Overhead SCADA Span
  - `P-09`: 11kV Terminal Pole & Capped Water Stub (`abandoned` 1984 steel pipe)

#### 14. `src/components/streetA/StreetAScene3D.tsx`
- Renders full-viewport Three.js scene (`#050A18` background + exponential fog) featuring:
  - Translucent wireframe road deck slab (`28m x 9.4m`) with curb aprons, grid subdivisions, center dashes, and deep `-4.6m` reference grid.
  - 4 wireframe steel utility poles (`x = -9.2, -1.8, 5.4, 12.4`) with glowing crossarms carrying overhead red `11kV` cables (`+4.95..+5.5m`) and green `ADSS` fiber spans (`+3.75..+4.55m`).
  - 2 vertical wireframe manholes with ladder rungs & covers (`-6.4, -3.7m` and `6.8, -4.15m`) plus buried blue Water, yellow Gas, and sloped brown Sewer wireframe tubes.
  - 9 pulsing concentric multi-ring marker spheres (`P-01`..`P-09`) with vertical tether lines to road `0.18m`, raycast hover enlarge + cursor tooltip, and smooth cubic ease-out camera zoom (`420 ms`) on click.

#### 15. `src/components/streetA/StreetAHudPanels.tsx`
- Renders top navigation badge (`← TerraLens | Bhopal 3D`), holographic centered header, desktop node quick-jump chips (`P-01`..`P-09`, red-highlighted when clearances fail), and bottom-left 3-card dock:
  1. `Layer Visibility` toggles (5 utilities + Road Slab Deck)
  2. `Elevation / Depth (m)` **split-horizon bar chart** around dashed `0.0 m` ground line (`+` bars upward for Electric/Data, `-` bars downward for Water/Gas/Sewer, dynamically reflecting selected point!)
  3. `Project Status` compliance meters + bottom status bar (`Selected: P-03 | Street A | Chainage 0+240`).

#### 16. `src/components/streetA/CorridorCutaway3D.tsx`
- Reusable, self-contained **Three.js 3D subsurface + overhead block widget** (used inside `CrossSectionModal` AND embedded on `/` Hero with `autoRotate={true}` and `ResizeObserver`):
  - Renders translucent road slab, wireframe soil prism block down to `bedrockDepthM`, translucent blue groundwater table plane at `-groundwaterLevelM`, wireframe manhole cylinder if `point.manhole` exists, overhead utility poles & crossarms if any `pipe.depthM > 0`, exact-radius hollow cutaway conduits with beacon rings, and a red 3D alert vector between any violating utility pair.

#### 17. `src/components/streetA/CrossSectionModal.tsx`
- Shared full-detail modal (`78vw–88vw` desktop, responsive bottom sheet mobile) supporting `3D + 2D Split`, `3D Cutaway`, and `2D Slice` modes:
  - **Left Interactive SVG 2D Cross-Section:** Automatically computes sky + subsurface bounding span (`maxElevM` down to `minElevM`), draws `OVERHEAD SPACE (+Z)` + curb utility pole + crossarms (when overhead wires exist), geological strata bands (`ASPHALT` -> `BASE COURSE` diagonal hatch -> `SUB-BASE` -> `SOIL` -> `BEDROCK` cross-hatch), groundwater table dash line, detailed manhole shaft with iron rungs, cover/ground-clearance dashed ticks (`OH +...m` vs `Cov ...m`), pairwise clearance dimension callouts (`PASS` green / `VIOLATION` red), left vertical elevation/depth ruler, and horizontal `0m..2.0m` scale bar.
  - **Right Technical Sidebar:** Soil & groundwater cards, inspection dates, utility specification table (`Type`, `Material`, `Ø / Z`, `Year · Agency`, `Rating · Status`), Clearance Checks list, Risk & Field Notes, clickable attached field document/GPR thumbnails, `Previous Point`, `Next Point`, and `Export PDF` (`window.print()`).

---

### E. State Store, Types & Engines (`src/store/`, `src/types/`, `src/lib/`)

| File | Key Exports & Responsibilities |
| :--- | :--- |
| `src/types/groundtruth.ts` | Type definitions: `UtilityLayer`, `TruthViewMode`, `UndergroundSegment`, `VerticalRiser`, `FacilityHub`, `WardSummary`, `GraphTwinMeta`. |
| `src/store/useGroundTruthStore.ts` | Zustand store (`useGroundTruthStore`). Streams `twin_meta.json`, 5 `twin_<util>.json` columnar arrays (`RawSegmentRow`), `twin_risers.json` (`RawRiserRow`), and `twin_hubs.json` in parallel via `Promise.all`; manages visibility toggles, exaggeration (`5x`), globe alpha (`0.25`), depth focus slice, truth mode, ward filter, selection/hover, and crew dispatches. |
| `src/lib/constants/colors.ts` | Master color palette & `CORE_UTILITIES` specs ordered top-to-bottom (`Power`, `Telecom`, `Gas`, `Water`, `Sewer`), `UTILITY_BY_ID`, sequential amber-to-red `RISK_SEQUENTIAL_RAMP`, and `riskScoreToHex()`. |
| `src/lib/engines/buildLocationCrossSection.ts` | `buildBhopalLocationCrossSection(anchor, segmentsByUtility, risers)`: Computes road tangent & orthogonal cross-street normal vector at `anchor`, finds co-located segments across other utilities within `~35 m` (prioritizing shared `uNode`/`vNode` intersections), deduplicates offsets, calculates same-tier pairwise clearances (overhead `Electric ↔ Data` `1.2 m` min; `Water ↔ Sewer` `0.8 m` min; general `0.45 m`), selects era soil & groundwater profile, and emits a live `InspectionPoint` tailored specifically to that clicked street location. |
| `src/lib/engines/corridorPhysics.ts` | `computeCorridorTelemetry(seg, segmentsByUtility)`: Calculates segment-specific operating metrics (Water `bar` pressure from trunk vs Old Bhopal low-head/leakage + flow `L/s` & `m/s`; Sewer `% grade`, self-cleansing velocity & `% full`; Power `kV`, `Amps`, `% thermal load` & sag clearance; Gas `bar` & `SCM/hr`; Telecom fiber count & `% lit`), local soil & groundwater table, and lists adjacent co-located utility IDs + `ΔZ`. |
| `src/lib/engines/predictor.ts` | `computeSegmentRisk(seg)`: Breaks down segment `riskScore` (`8–97`) into top 3 contributing bar factors from asset age (`2026 - installYear`), material vulnerability (`Cast Iron`, `Brick`, `PILC`, `ACSR`, `Copper`, `RCC`, `Steel`), pre-1975 corridor stress, recorded CAD drift, cover depth / overhead sag, and abandoned dead-end status, returning `CRITICAL` / `HIGH` / `MODERATE` / `LOW` action guidance. |

---

## 7. Offline Data Pipeline & Scripts (`scripts/`)

| Script | Execution | Detailed Behavior |
| :--- | :--- | :--- |
| **`scripts/generate-bhopal-graph-twin.mjs`** | `npm run build:data` | **Primary Compiler (1,180 lines):**<br>1. Loads wards, 86-ward OSM roads (`34,235` ways), civic facilities (`559`), buildings (`37k+`), and 22×22 City/Core DEM grids.<br>2. Builds bilinear DEM elevation sampler (`sampleElev`), ward bounding-box + ray-casting point-in-polygon classifier (`findWard`), Bhopal era classifier (`Old Bhopal Pre-1975`, `1975-90s`, `Post-2000`), and terrain-based soil classifier.<br>3. Snaps intersections within `14 m` (`distM < 11.5 m`) ensuring all road edges `>= 6.0 m`, bridges isolated graph islands via Disjoint Set Union (`DSU`) + spatial bucketing (`bridgedCount`), and contracts linear degree-2 pass-through nodes (`<= 650 m`) over 4 passes into `62,355` continuous topological edges (`57,155` nodes).<br>4. Maps buildings onto nearest graph nodes (`nodeCoords[n][5]`) and parses real OSM tags from `bhopal_utilities_and_civic.geojson` into **105 Water Towers**, **3 Wastewater STPs** (+ 6 low-basin outfalls), **15 Power Substations/Plants**, **299 Civic/Hospital Hubs**, plus high-density residential society clusters (`24`). Exported to **`public/data/bhopal/twin_hubs.json`**.<br>5. Builds **5 utility graphs** with distinct route preferences and deterministic seed-shuffled neighbor traversal:<br>• **Water (`44,895` segs):** Real overhead tanks + civic hubs → arterial trunks → colony loops & Old Bhopal dead-ends.<br>• **Power (`38,660` segs):** Real substations + civic hubs → secondary/tertiary overhead corridors.<br>• **Sewer (`35,434` segs):** Multi-source Dijkstra *uphill* from STPs/basins followed by catchment accumulation (`downstreamAccum`) → strictly downhill gravity river-tributary tree (zero random loops).<br>• **Telecom (`22,447` segs)** & **Gas (`18,082` segs):** Mid/New Bhopal residential/commercial corridors anchored to societies & civic hubs.<br>6. Computes place-driven vertical **`Z`** (using road highway rank `nodeMaxHw`, Bhopal era, Black Cotton Clay swell bonus, and catchment slope), enforces overhead pole vertical clearance (`>= 0.65 m` Electric over Telecom) & buried crossing separation (`>= 0.28 m`), applies `3.5–5.5 m` street-shoulder lateral offsets (`LATERAL_OFFSETS`), and generates vertical risers/poles (`27,816`).<br>7. Runs strict validation (**exits code `1` on failure**): total `>= 30,000` (`159,518`), every segment `>= 5.0 m` (min `11.1 m`), every layer has strictly `1` connected component (`{"water":1,"sewage":1,"electricity":1,"gas":1,"telecom":1}`), all `Z` coordinates within sign/band bounds, and `>= 84` wards (`85/86`).<br>8. Writes columnar JSON payloads to `public/data/bhopal/`. |
| **`scripts/copy-cesium.mjs`** | `npm run build:data` | Copies `Cesium.js`, `Workers`, `ThirdParty`, `Assets`, and `Widgets` from `node_modules/cesium/Build/Cesium/` into `public/cesium/`. |
| **`scripts/fetch-bhopal-datasets.mjs`** | Manual setup | Fetches DataMeet Bhopal folder via GitHub API, BharatViz Ward Gist, Overpass queries (water bodies, major roads, utilities/civic, core streets, core buildings), Copernicus DEM grids, and 2023–2026 rainfall archive; logs summary into `data/bhopal/dataset_report.json`. |
| **`scripts/fetch-86ward-roads.mjs`** | Manual setup | Queries Overpass API (`23.110,77.260,23.340,77.540`) for full 86-ward highway geometry -> `data/bhopal/osm/bhopal_all_86wards_roads.json`. |
| **`scripts/fetch-bhopal-12cats.mjs`**, **`fetch-bhopal-energy-mobility.mjs`**, **`fetch-bhopal-remaining.mjs`**, **`fetch-bhopal-missing-tiles.mjs`** | Manual setup | Multi-tile & fallback Overpass fetchers populating power/gas, telecom towers/masts, bridges/signals/parking, schools/police/landuse, air quality (`bhopal_air_quality.json`), and dense building polygons (`bhopal_core_buildings.geojson`). |
| **`scripts/build-bhopal-twin.mjs`**, **`scripts/generate-bhopal-synthetic.mjs`**, **`scripts/bhopal_generator.py`**, **`scripts/bhopal_graph_twin.py`** | Reference / Legacy | Earlier twin synthesis scripts & Python (`NetworkX` / `OSMnx` / `GeoPandas` / `scikit-learn`) architectural reference scripts. |

---

## 8. Raw Datasets, Prebuilt Bundles & External Online Links

### Local Data Inventory
- **Raw Sources (`data/bhopal/`):**
  - `osm/bhopal_all_86wards_roads.json` (`16.35 MB`)
  - `osm/bhopal_core_buildings.geojson` (`10.57 MB`)
  - `osm/bhopal_utilities_and_civic.geojson` (`577 KB`, `559` features)
  - `osm/bhopal_water_bodies.geojson` (`241 KB`)
  - `osm/bhopal_core_streets.geojson`, `bhopal_major_roads.geojson`, `bhopal_public_emergency_waste_industry.geojson`, `bhopal_transit_and_parks.geojson`, `bhopal_energy_power_gas.geojson`, `bhopal_mobility_details.geojson`, `bhopal_telecom_connectivity.geojson`
  - `datameet/Bhopal_wards.geojson` (`86` wards, `1.73 MB`), `Planning_ Boundary_ 2031.geojson`, `Zone_Boundary.geojson`, `Ward_Offices.geojson`, `Zone_Offices.geojson`, `Ward Map of Bhopal.kml`, `Readme.md`
  - `bharatviz/bhopal.geojson` (`352 KB`)
  - `bhopal_dem_city_22x22.json`, `bhopal_dem_core_22x22.json`, `bhopal_rainfall_2023_2026.json`, `bhopal_air_quality.json`, `dataset_report.json`, `dataset_report_12cats.json`
- **Generated Runtime Assets (`public/data/bhopal/`):**
  - `twin_water.json`, `twin_sewage.json`, `twin_electricity.json`, `twin_gas.json`, `twin_telecom.json`, `twin_risers.json`, `twin_hubs.json`, `twin_meta.json`, plus runtime basemap GeoJSON overlays (`wards.geojson`, `water_bodies.geojson`).

### Direct Online Source Links
- **OpenStreetMap Bhopal Interactive Map:** https://www.openstreetmap.org/#map=13/23.2505/77.4126
- **Overpass Query Runner:** https://overpass-turbo.eu/
- **Overpass APIs used in scripts:** `https://overpass-api.de/api/interpreter` (mirrors: `overpass.kumi.systems`, `maps.mail.ru/osm/tools/overpass`, `overpass.private.coffee`)
- **Sample Live OSM Facilities from `bhopal_utilities_and_civic.geojson`:**
  - Wastewater Treatment Plant (`way/379321104`): https://www.openstreetmap.org/way/379321104
  - Substation `"A.Nagar"` (`way/194108811`): https://www.openstreetmap.org/way/194108811
  - Power Plant (`way/1412678526`): https://www.openstreetmap.org/way/1412678526
  - Overhead Water Tower (`node/3648610591`): https://www.openstreetmap.org/node/3648610591
  - Hospital (`node/2651560704`): https://www.openstreetmap.org/node/2651560704
  - Misrod Railway Station (`node/1114868502`): https://www.openstreetmap.org/node/1114868502
- **DataMeet Municipal Spatial Data (Bhopal):** https://github.com/datameet/Municipal_Spatial_Data/tree/master/Bhopal  
  Raw `Bhopal_wards.geojson`: https://raw.githubusercontent.com/datameet/Municipal_Spatial_Data/master/Bhopal/Bhopal_wards.geojson  
  *(Upstream BMC sources cited in Readme: http://www.bhopalmunicipal.com/city-information/informative-map.html · https://smartmapbhopal.city/bhopalsmartmap/)*
- **BharatViz Bhopal Ward Gist:** https://gist.github.com/081d56fd97703f70c578ff87de677ebc
- **Open-Meteo Elevation (Copernicus DEM):** https://open-meteo.com/en/docs/elevation-api (`https://api.open-meteo.com/v1/elevation?latitude=23.2599&longitude=77.4126`)
- **Open-Meteo Historical Weather & Air Quality:**  
  https://archive-api.open-meteo.com/v1/archive?latitude=23.2599&longitude=77.4126&start_date=2023-01-01&end_date=2026-11-30&daily=precipitation_sum,rain_sum&timezone=Asia%2FKolkata  
  https://air-quality-api.open-meteo.com/v1/air-quality?latitude=23.2599&longitude=77.4126&hourly=pm10,pm2_5,nitrogen_dioxide,sulphur_dioxide,ozone&past_days=7&forecast_days=2&timezone=Asia%2FKolkata
- **ArcGIS World Dark Gray Canvas Tiles:** https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer

---

## 9. Build, Validation & Runtime Verification

### Essential Commands
```powershell
# 1. Regenerate all Bhopal 3D graph datasets, run topology/Z validation, and copy Cesium workers
npm run build:data

# 2. TypeScript verification
npx tsc --noEmit

# 3. Production build
npm run build

# 4. Run production server (serves /, /bhopal, /street-a on port 3000)
npm run start
```

### Latest Verified Build & Runtime Metrics
- **`npm run build:data`:** Validated **`159,518`** segments (`Water: 44,895`, `Power: 38,660`, `Sewer: 35,434`, `Telecom: 22,447`, `Gas: 18,082`), **`27,816`** vertical poles/risers, min length `11.1 m`, `1` connected component per layer, **`85 / 86`** Bhopal wards covered.
- **Anchored Real OSM Hubs (`twin_hubs.json`):** `105` Water Towers, `3` Wastewater STPs, `15` Substations/Power Plants, `299` Civic/Hospital/Railway Hubs.
- **`npx tsc --noEmit` & `npm run build`:** Passed cleanly (`/` `11.4 kB`, `/bhopal` `16.9 kB`, `/street-a` `6.78 kB`).
- **Headless Edge Visual & Console QA (`http://localhost:3000`):** Verified `/` hero & scroll reveals (`overflowX: false`, `hiddenReveals: 0`), `/street-a` + `P-03` clash cutaway, and `/bhopal` overview + zoomed-in cylindrical 3D pipe rendering (`ERRORS: []`).
