"""
Bhopal Synthetic 3D Underground Utility Generator (Python Reference)
Dependencies: pip install osmnx geopandas networkx scikit-learn numpy shapely
Usage: python scripts/bhopal_generator.py --seed 42
"""
import argparse
import numpy as np
import networkx as nx
import osmnx as ox
import geopandas as gpd
from shapely.geometry import LineString
from sklearn.linear_model import LogisticRegression


def classify_era(lat: float, lon: float) -> str:
    if lat >= 23.245 and lon <= 77.435:
        return "OLD_BHOPAL_PRE_1975"
    if lat < 23.214 or lon >= 77.448:
        return "NEW_DEV_POST_2000"
    return "COLONY_1975_2000"


def generate_bhopal_synthetic(seed: int = 42, out_geojson: str = "bhopal_synthetic_3d.geojson"):
    rng = np.random.default_rng(seed)

    # 1. Fetch real Bhopal street graph & surface anchors from OSM
    G = ox.graph_from_bbox(bbox=(77.388, 23.208, 77.458, 23.262), network_type="drive")
    nodes_gdf, edges_gdf = ox.graph_to_gdfs(G)

    # Note: Attach DEM elevation (e.g., from Copernicus / SRTM raster via rasterio) to nodes_gdf["elev"]
    if "elev" not in nodes_gdf.columns:
        nodes_gdf["elev"] = 510.0 + (nodes_gdf.geometry.y - 23.23) * 180.0

    features = []
    for (u, v, k), row in edges_gdf.iterrows():
        geom = row.geometry
        if not isinstance(geom, LineString):
            continue
        mid = geom.interpolate(0.5, normalized=True)
        era = classify_era(mid.y, mid.x)

        # Era-driven material & age rules
        if era == "OLD_BHOPAL_PRE_1975":
            material = rng.choice(["Cast Iron (CI)", "Asbestos Cement (AC)"], p=[0.7, 0.3])
            install_year = int(rng.integers(1962, 1976))
        elif era == "COLONY_1975_2000":
            material = rng.choice(["Cast Iron (CI)", "Ductile Iron (DI)"], p=[0.45, 0.55])
            install_year = int(rng.integers(1978, 2000))
        else:
            material = rng.choice(["Ductile Iron (DI)", "HDPE PE100"], p=[0.5, 0.5])
            install_year = int(rng.integers(2004, 2025))

        # Water line
        features.append({
            "utility": "water",
            "era_zone": era,
            "material": str(material),
            "diameter_mm": int(rng.choice([150, 200, 300])),
            "install_year": install_year,
            "depth_m": round(-float(rng.uniform(1.1, 1.9)), 2),
            "seed": seed,
            "geometry": geom,
        })

        # Gravity-directed sewer (orient downhill using DEM node elevations)
        eu, ev = float(nodes_gdf.loc[u, "elev"]), float(nodes_gdf.loc[v, "elev"])
        sewer_geom = geom if eu >= ev else LineString(list(geom.coords)[::-1])
        features.append({
            "utility": "sewage",
            "era_zone": era,
            "material": "RCC NP3" if era != "OLD_BHOPAL_PRE_1975" else "Stoneware / Brick",
            "diameter_mm": 300,
            "install_year": install_year + 2,
            "depth_m": round(-float(rng.uniform(2.1, 3.4)), 2),
            "seed": seed,
            "geometry": sewer_geom,
        })

    gdf = gpd.GeoDataFrame(features, crs="EPSG:4326")

    # 2. Simulate 10-year synthetic failures & train predictor
    age = 2026 - gdf["install_year"].to_numpy()
    old_mat = gdf["material"].str.contains("Cast Iron|Asbestos|Stoneware").to_numpy().astype(float)
    hazard = 1.0 / (1.0 + np.exp(-(-3.6 + 0.045 * age + 1.3 * old_mat)))
    y_train = (rng.random((len(gdf), 8)) < hazard[:, None]).any(axis=1).astype(int)
    X = np.column_stack([age / 60.0, old_mat])
    clf = LogisticRegression().fit(X, y_train)
    gdf["risk_score"] = np.round(clf.predict_proba(X)[:, 1] * 100).astype(int)

    gdf.to_file(out_geojson, driver="GeoJSON")
    print(f"Exported {len(gdf)} synthetic segments to {out_geojson} (seed={seed})")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    generate_bhopal_synthetic(seed=args.seed)
